package com.laaldea.sga

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Bundle
import android.widget.Button
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.LinkedList
import java.util.Queue

class MainActivity : AppCompatActivity() {

    private lateinit var mapView: WaterMapView
    private val apiService by lazy { ApiService.create() }
    private val gson = Gson()
    private val PREF_NAME = "sga_la_aldea_map_data"
    private val KEY_NODOS = "saved_nodos"
    private val KEY_TUBERIAS = "saved_tuberias"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        mapView = findViewById(R.id.waterMapView)

        val bitmap = cargarBitmapOptimizado(R.drawable.fototierras, 2048, 2048)
        mapView.imagenFondo = bitmap

        // 1. Cargar caché local primero para respuesta inmediata offline
        cargarRedLocal()

        // 2. Descargar la versión más reciente del servidor
        descargarRedDelServidor()

        // Listeners locales
        mapView.onNuevoNodoCreado = { guardarRedLocal() }
        mapView.onNuevaTuberiaCreada = { guardarRedLocal() }
        mapView.onNodoClick = { nodo -> mostrarDialogoNodo(nodo) }

        findViewById<Button>(R.id.btnMover).setOnClickListener {
            mapView.modoActual = WaterMapView.Modo.VER_Y_MOVER
            Toast.makeText(this, "Modo: Mover y Zoom con dos dedos", Toast.LENGTH_SHORT).show()
        }

        findViewById<Button>(R.id.btnAgregarPozo).setOnClickListener {
            mapView.modoActual = WaterMapView.Modo.AGREGAR_POZO
            Toast.makeText(this, "Toca la pantalla para colocar un Pozo", Toast.LENGTH_SHORT).show()
        }

        findViewById<Button>(R.id.btnAgregarValvula).setOnClickListener {
            mapView.modoActual = WaterMapView.Modo.AGREGAR_VALVULA
            Toast.makeText(this, "Toca la pantalla para colocar una Llave", Toast.LENGTH_SHORT).show()
        }

        findViewById<Button>(R.id.btnAgregarSector).setOnClickListener {
            mapView.modoActual = WaterMapView.Modo.AGREGAR_SECTOR
            Toast.makeText(this, "Toca la pantalla para colocar un Lote/Sector", Toast.LENGTH_SHORT).show()
        }

        findViewById<Button>(R.id.btnConectarTubo).setOnClickListener {
            mapView.modoActual = WaterMapView.Modo.CONECTAR_TUBO
            Toast.makeText(this, "Toca el primer nodo y luego el segundo para unirlos", Toast.LENGTH_LONG).show()
        }

        findViewById<Button>(R.id.btnCalcularRuta).setOnClickListener {
            iniciarSeleccionDeRiego()
        }

        // Botón para subir todo a MySQL
        findViewById<Button>(R.id.btnSincronizarNube).setOnClickListener {
            subirRedAlServidor()
        }
        binding.btnDeshacer.setOnClickListener {
            mapaView.deshacer()
        }
    }

    override fun onPause() {
        super.onPause()
        guardarRedLocal()
    }

    // =========================================================================
    // COMUNICACIÓN CON EL SERVIDOR (RETROFIT + MYSQL)
    // =========================================================================

    private fun descargarRedDelServidor() {
        lifecycleScope.launch(Dispatchers.IO) {
            try {
                val response = apiService.obtenerRed()
                if (response.isSuccessful && response.body() != null) {
                    val datos = response.body()!!
                    if (datos.nodos.isNotEmpty() || datos.tuberias.isNotEmpty()) {
                        withContext(Dispatchers.Main) {
                            mapView.nodos.clear()
                            mapView.nodos.addAll(datos.nodos)
                            mapView.tuberias.clear()
                            mapView.tuberias.addAll(datos.tuberias)
                            mapView.invalidate()
                            guardarRedLocal() // Actualizar respaldo local
                            Toast.makeText(this@MainActivity, "Red actualizada desde el servidor", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    Toast.makeText(this@MainActivity, "Modo sin conexión: usando datos locales", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    private fun subirRedAlServidor() {
        val payload = RedSincronizacion(
            nodos = mapView.nodos,
            tuberias = mapView.tuberias
        )

        Toast.makeText(this, "Sincronizando con el servidor...", Toast.LENGTH_SHORT).show()

        lifecycleScope.launch(Dispatchers.IO) {
            try {
                val response = apiService.guardarRed(payload)
                withContext(Dispatchers.Main) {
                    if (response.isSuccessful) {
                        guardarRedLocal()
                        Toast.makeText(this@MainActivity, "☁️ Red guardada en el servidor central", Toast.LENGTH_LONG).show()
                    } else {
                        Toast.makeText(this@MainActivity, "Error del servidor: ${response.code()}", Toast.LENGTH_LONG).show()
                    }
                }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) {
                    Toast.makeText(this@MainActivity, "Error de conexión con el backend: ${e.localizedMessage}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    // =========================================================================
    // PERSISTENCIA LOCAL Y MANEJO DE IMÁGENES
    // =========================================================================

    private fun guardarRedLocal() {
        val sharedPref = getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        sharedPref.edit()
            .putString(KEY_NODOS, gson.toJson(mapView.nodos))
            .putString(KEY_TUBERIAS, gson.toJson(mapView.tuberias))
            .apply()
    }

    private fun cargarRedLocal() {
        val sharedPref = getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
        val jsonNodos = sharedPref.getString(KEY_NODOS, null)
        val jsonTuberias = sharedPref.getString(KEY_TUBERIAS, null)

        if (!jsonNodos.isNullOrEmpty()) {
            val tipoLista = object : TypeToken<MutableList<NodoAgua>>() {}.type
            mapView.nodos.clear()
            mapView.nodos.addAll(gson.fromJson(jsonNodos, tipoLista))
        }

        if (!jsonTuberias.isNullOrEmpty()) {
            val tipoLista = object : TypeToken<MutableList<TuberiaAgua>>() {}.type
            mapView.tuberias.clear()
            mapView.tuberias.addAll(gson.fromJson(jsonTuberias, tipoLista))
        }

        mapView.invalidate()
    }

    private fun cargarBitmapOptimizado(resId: Int, reqWidth: Int, reqHeight: Int): Bitmap? {
        val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeResource(resources, resId, options)

        var inSampleSize = 1
        if (options.outHeight > reqHeight || options.outWidth > reqWidth) {
            val halfH = options.outHeight / 2
            val halfW = options.outWidth / 2
            while ((halfH / inSampleSize) >= reqHeight && (halfW / inSampleSize) >= reqWidth) {
                inSampleSize *= 2
            }
        }

        options.inSampleSize = inSampleSize
        options.inJustDecodeBounds = false
        options.inPreferredConfig = Bitmap.Config.RGB_565
        return BitmapFactory.decodeResource(resources, resId, options)
    }

    private fun mostrarDialogoNodo(nodo: NodoAgua) {
        val opciones = arrayOf(
            "Marcar como OPERATIVO 🟢",
            "Marcar como AVERIADO / BLOQUEADO 🔴",
            "Eliminar Nodo 🗑️"
        )
        AlertDialog.Builder(this)
            .setTitle("${nodo.codigoEtiqueta} (${nodo.tipo})")
            .setItems(opciones) { _, index ->
                when (index) {
                    0 -> nodo.estadoOperativo = EstadoOperativo.OPERATIVO
                    1 -> nodo.estadoOperativo = EstadoOperativo.AVERIADO_BLOQUEADO
                    2 -> {
                        mapView.nodos.remove(nodo)
                        mapView.tuberias.removeAll { it.nodoAId == nodo.id || it.nodoBId == nodo.id }
                        mapView.caminoActivoIds.remove(nodo.id)
                    }
                }
                guardarRedLocal()
                mapView.invalidate()
            }
            .show()
    }

    private fun iniciarSeleccionDeRiego() {
        val pozos = mapView.nodos.filter { it.tipo == TipoNodo.POZO }
        val sectores = mapView.nodos.filter { it.tipo == TipoNodo.SECTOR_RIEGO }

        if (pozos.isEmpty() || sectores.isEmpty()) {
            Toast.makeText(this, "Debes tener al menos 1 Pozo y 1 Sector en el mapa", Toast.LENGTH_LONG).show()
            return
        }

        val nombresPozos = pozos.map { it.codigoEtiqueta }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle("1. Selecciona el Pozo de Origen 💧")
            .setItems(nombresPozos) { _, indexPozo ->
                val pozoSeleccionado = pozos[indexPozo]

                val nombresSectores = sectores.map { it.codigoEtiqueta }.toTypedArray()
                AlertDialog.Builder(this)
                    .setTitle("2. ¿A qué Sector quieres enviar agua? 🌾")
                    .setItems(nombresSectores) { _, indexSector ->
                        val sectorSeleccionado = sectores[indexSector]
                        ejecutarCalculoRuta(pozoSeleccionado, sectorSeleccionado)
                    }
                    .show()
            }
            .show()
    }

    private fun ejecutarCalculoRuta(origen: NodoAgua, destino: NodoAgua) {
        val resultado = resolverRutaLocal(origen.id, destino.id)

        if (!resultado.posible || resultado.camino_nodos.isNullOrEmpty()) {
            mapView.caminoActivoIds.clear()
            mapView.invalidate()

            AlertDialog.Builder(this)
                .setTitle("⚠️ Sin Ruta Disponible")
                .setMessage(resultado.mensaje ?: "No hay conexión continua de tuberías o las llaves intermedias están averiadas.")
                .setPositiveButton("Entendido", null)
                .show()
            return
        }

        mapView.caminoActivoIds.clear()
        mapView.caminoActivoIds.addAll(resultado.camino_nodos.map { it.id })
        mapView.invalidate()

        val textoAbrir = if (resultado.valvulas_a_abrir.isNullOrEmpty()) {
            "• Ninguna llave intermedia requerida"
        } else {
            resultado.valvulas_a_abrir.joinToString("\n") { "• ${it.codigoEtiqueta} (Abrir)" }
        }

        val textoCerrar = if (resultado.valvulas_a_cerrar.isNullOrEmpty()) {
            "• Ninguna llave lateral que cerrar"
        } else {
            resultado.valvulas_a_cerrar.joinToString("\n") { "• ${it.codigoEtiqueta} (Cerrar / Bloquear)" }
        }

        val mensajeDetalle = """
Ruta: ${origen.codigoEtiqueta} ➔ ${destino.codigoEtiqueta}

🟢 LLAVES QUE DEBEN ESTAR ABIERTAS:
$textoAbrir

🔴 LLAVES QUE DEBEN ESTAR CERRADAS (Evitar desvíos):
$textoCerrar
        """.trimIndent()

        AlertDialog.Builder(this)
            .setTitle("🚜 Guía de Operación de Válvulas")
            .setMessage(mensajeDetalle)
            .setPositiveButton("Listo, Aplicar en Campo") { _, _ ->
                Toast.makeText(this, "Ruta de agua activa en pantalla", Toast.LENGTH_SHORT).show()
            }
            .setNeutralButton("Limpiar Ruta") { _, _ ->
                mapView.caminoActivoIds.clear()
                mapView.invalidate()
            }
            .show()
    }

    private fun resolverRutaLocal(origenId: String, destinoId: String): RutaRespuesta {
        val mapaNodos = mapView.nodos.associateBy { it.id }
        val adyacencia = mutableMapOf<String, MutableList<String>>()

        for (nodo in mapView.nodos) {
            adyacencia[nodo.id] = mutableListOf()
        }

        for (tubo in mapView.tuberias) {
            if (!tubo.operativa) continue

            val nodoA = mapaNodos[tubo.nodoAId]
            val nodoB = mapaNodos[tubo.nodoBId]

            if (nodoA == null || nodoB == null) continue
            if (nodoA.estadoOperativo == EstadoOperativo.AVERIADO_BLOQUEADO || nodoB.estadoOperativo == EstadoOperativo.AVERIADO_BLOQUEADO) {
                continue
            }

            adyacencia[tubo.nodoAId]?.add(tubo.nodoBId)
            adyacencia[tubo.nodoBId]?.add(tubo.nodoAId)
        }

        val cola: Queue<String> = LinkedList()
        val visitados = mutableSetOf<String>()
        val predecesor = mutableMapOf<String, String>()

        cola.add(origenId)
        visitados.add(origenId)
        var encontrado = false

        while (cola.isNotEmpty()) {
            val actual = cola.poll()!!
            if (actual == destinoId) {
                encontrado = true
                break
            }

            for (vecino in adyacencia[actual] ?: emptyList()) {
                if (!visitados.contains(vecino)) {
                    visitados.add(vecino)
                    predecesor[vecino] = actual
                    cola.add(vecino)
                }
            }
        }

        if (!encontrado) {
            return RutaRespuesta(false, null, null, null, "No existe conexión continua de tuberías hasta este sector.")
        }

        val caminoIds = mutableListOf<String>()
        var curr: String? = destinoId
        while (curr != null) {
            caminoIds.add(0, curr)
            curr = predecesor[curr]
        }

        val caminoNodos = caminoIds.mapNotNull { mapaNodos[it] }
        val setCaminoIds = caminoIds.toSet()

        val valvulasAAbrir = mutableListOf<NodoAgua>()
        val valvulasACerrar = mutableListOf<NodoAgua>()

        for (nodo in caminoNodos) {
            if (nodo.tipo == TipoNodo.VALVULA) {
                valvulasAAbrir.add(nodo)
            }
        }

        for (idEnCamino in caminoIds) {
            for (vecinoId in adyacencia[idEnCamino] ?: emptyList()) {
                if (!setCaminoIds.contains(vecinoId)) {
                    val vecinoNodo = mapaNodos[vecinoId]
                    if (vecinoNodo != null && vecinoNodo.tipo == TipoNodo.VALVULA) {
                        if (!valvulasACerrar.any { it.id == vecinoNodo.id }) {
                            valvulasACerrar.add(vecinoNodo)
                        }
                    }
                }
            }
        }

        return RutaRespuesta(true, caminoNodos, valvulasAAbrir, valvulasACerrar, null)
    }

}