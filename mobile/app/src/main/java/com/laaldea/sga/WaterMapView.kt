package com.laaldea.sga

import android.content.Context
import android.graphics.*
import android.util.AttributeSet
import android.view.GestureDetector
import android.view.MotionEvent
import android.view.ScaleGestureDetector
import android.view.View
import kotlin.math.max

class WaterMapView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : View(context, attrs, defStyleAttr) {

    enum class Modo {
        VER_Y_MOVER, AGREGAR_POZO, AGREGAR_VALVULA, AGREGAR_SECTOR, CONECTAR_TUBO
    }

    var modoActual: Modo = Modo.VER_Y_MOVER
    var imagenFondo: Bitmap? = null
        set(value) {
            field = value
            ajustarVistaInicial()
            invalidate()
        }

    val nodos = mutableListOf<NodoAgua>()
    val tuberias = mutableListOf<TuberiaAgua>()
    val caminoActivoIds = mutableSetOf<String>()

    private var nodoSeleccionadoParaTubo: NodoAgua? = null
    var onNodoClick: ((NodoAgua) -> Unit)? = null
    var onNuevoNodoCreado: ((NodoAgua) -> Unit)? = null

    var onNuevaTuberiaCreada: ((TuberiaAgua) -> Unit)? = null

    // Dimensiones de la imagen en escala base
    private var baseWidth = 0f
    private var baseHeight = 0f

    // Transformaciones
    private val matrizTransformacion = Matrix()
    private val matrizInversa = Matrix()
    private var escala = 1.0f
    private var posX = 0.0f
    private var posY = 0.0f

    // Brochas de dibujo
    private val paintFondo = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

    private val paintTuberiaNormal = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#4A90E2")
        strokeWidth = 10f
        style = Paint.Style.STROKE
    }

    private val paintTuberiaActiva = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#00E676")
        strokeWidth = 14f
        style = Paint.Style.STROKE
    }

    private val paintNodoPozo = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#0D47A1")
        style = Paint.Style.FILL
    }

    private val paintNodoValvula = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#FF9800")
        style = Paint.Style.FILL
    }

    private val paintNodoSector = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#2E7D32")
        style = Paint.Style.FILL
    }

    private val paintNodoAveriado = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#D50000")
        style = Paint.Style.FILL
    }

    private val paintTexto = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = 28f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        setShadowLayer(5f, 2f, 2f, Color.BLACK)
    }

    private val scaleDetector = ScaleGestureDetector(context, object : ScaleGestureDetector.SimpleOnScaleGestureListener() {
        override fun onScale(detector: ScaleGestureDetector): Boolean {
            val escalaAnterior = escala
            escala *= detector.scaleFactor
            escala = escala.coerceIn(1.0f, 6.0f) // No permite hacer zoom out menor al 100% de la pantalla

            // Ajustar posición para hacer zoom centrado en el gesto
            val focusX = detector.focusX
            val focusY = detector.focusY
            val factorReal = escala / escalaAnterior
            posX = focusX - (focusX - posX) * factorReal
            posY = focusY - (focusY - posY) * factorReal

            limitarDesplazamiento()
            invalidate()
            return true
        }
    })

    private val gestureDetector = GestureDetector(context, object : GestureDetector.SimpleOnGestureListener() {
        override fun onScroll(e1: MotionEvent?, e2: MotionEvent, distanceX: Float, distanceY: Float): Boolean {
            if (modoActual == Modo.VER_Y_MOVER) {
                posX -= distanceX
                posY -= distanceY
                limitarDesplazamiento()
                invalidate()
                return true
            }
            return false
        }

        override fun onSingleTapConfirmed(e: MotionEvent): Boolean {
            manejarToqueEnPantalla(e.x, e.y)
            return true
        }
    })

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        ajustarVistaInicial()
    }

    // Calcula las dimensiones iniciales para cubrir la pantalla completa
    private fun ajustarVistaInicial() {
        val bmp = imagenFondo ?: return
        if (width == 0 || height == 0) return

        val factorEscala = max(width.toFloat() / bmp.width.toFloat(), height.toFloat() / bmp.height.toFloat())
        baseWidth = bmp.width * factorEscala
        baseHeight = bmp.height * factorEscala

        // Centrar imagen
        posX = (width - baseWidth) / 2f
        posY = (height - baseHeight) / 2f
        escala = 1.0f

        limitarDesplazamiento()
    }

    // Impide que la imagen se desborde o deje espacios vacíos
    private fun limitarDesplazamiento() {
        if (width == 0 || height == 0 || baseWidth == 0f || baseHeight == 0f) return

        val currentW = baseWidth * escala
        val currentH = baseHeight * escala

        // Límites en X
        val minX = width - currentW
        val maxX = 0f
        posX = if (currentW <= width) (width - currentW) / 2f else posX.coerceIn(minX, maxX)

        // Límites en Y
        val minY = height - currentH
        val maxY = 0f
        posY = if (currentH <= height) (height - currentH) / 2f else posY.coerceIn(minY, maxY)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        scaleDetector.onTouchEvent(event)
        gestureDetector.onTouchEvent(event)
        return true
    }

    private fun manejarToqueEnPantalla(screenX: Float, screenY: Float) {
        if (baseWidth == 0f || baseHeight == 0f) return

        val pts = floatArrayOf(screenX, screenY)
        matrizTransformacion.invert(matrizInversa)
        matrizInversa.mapPoints(pts)

        val porcentajeX = (pts[0] / baseWidth) * 100f
        val porcentajeY = (pts[1] / baseHeight) * 100f

        // Buscar nodo existente
        val nodoTocado = nodos.find { nodo ->
            val nodoRealX = (nodo.posXPorcentaje / 100f) * baseWidth
            val nodoRealY = (nodo.posYPorcentaje / 100f) * baseHeight
            val dist = Math.hypot((pts[0] - nodoRealX).toDouble(), (pts[1] - nodoRealY).toDouble())
            dist <= (40f / escala) // Radio de toque compensado con el zoom
        }

        if (nodoTocado != null) {
            if (modoActual == Modo.CONECTAR_TUBO) {
                if (nodoSeleccionadoParaTubo == null) {
                    nodoSeleccionadoParaTubo = nodoTocado
                } else {
                    if (nodoSeleccionadoParaTubo!!.id != nodoTocado.id) {
                        val nuevoTubo = TuberiaAgua(
                            nodoAId = nodoSeleccionadoParaTubo!!.id,
                            nodoBId = nodoTocado.id
                        )
                        tuberias.add(nuevoTubo)
                        onNuevaTuberiaCreada?.invoke(nuevoTubo) // Dispara el callback para guardar
                        nodoSeleccionadoParaTubo = null
                        invalidate()
                    }
                }
            }   else {
                onNodoClick?.invoke(nodoTocado)
            }
            return
        }

        // Crear nodo nuevo si se tocó sobre el mapa
        val tipoNuevo = when (modoActual) {
            Modo.AGREGAR_POZO -> TipoNodo.POZO
            Modo.AGREGAR_VALVULA -> TipoNodo.VALVULA
            Modo.AGREGAR_SECTOR -> TipoNodo.SECTOR_RIEGO
            else -> null
        }

        tipoNuevo?.let { tipo ->
            val nuevo = NodoAgua(
                codigoEtiqueta = "${tipo.name.take(3)}-${nodos.size + 1}",
                tipo = tipo,
                posXPorcentaje = porcentajeX.coerceIn(0f, 100f),
                posYPorcentaje = porcentajeY.coerceIn(0f, 100f)
            )
            nodos.add(nuevo)
            onNuevoNodoCreado?.invoke(nuevo)
            invalidate()
        }
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)

        matrizTransformacion.reset()
        matrizTransformacion.postScale(escala, escala)
        matrizTransformacion.postTranslate(posX, posY)

        canvas.save()
        canvas.concat(matrizTransformacion)

        // 1. Dibujar Imagen Satelital ocupando el lienzo base
        imagenFondo?.let { bmp ->
            val rectDest = RectF(0f, 0f, baseWidth, baseHeight)
            canvas.drawBitmap(bmp, null, rectDest, paintFondo)
        }

        val mapaNodos = nodos.associateBy { it.id }

        // 2. Dibujar Tuberías
        for (tubo in tuberias) {
            val nodoA = mapaNodos[tubo.nodoAId]
            val nodoB = mapaNodos[tubo.nodoBId]
            if (nodoA != null && nodoB != null) {
                val x1 = (nodoA.posXPorcentaje / 100f) * baseWidth
                val y1 = (nodoA.posYPorcentaje / 100f) * baseHeight
                val x2 = (nodoB.posXPorcentaje / 100f) * baseWidth
                val y2 = (nodoB.posYPorcentaje / 100f) * baseHeight

                val estaEnCaminoActivo = caminoActivoIds.contains(nodoA.id) && caminoActivoIds.contains(nodoB.id)
                val paint = if (estaEnCaminoActivo) paintTuberiaActiva else paintTuberiaNormal
                canvas.drawLine(x1, y1, x2, y2, paint)
            }
        }

        // 3. Dibujar Nodos
        for (nodo in nodos) {
            val cx = (nodo.posXPorcentaje / 100f) * baseWidth
            val cy = (nodo.posYPorcentaje / 100f) * baseHeight

            val paint = when {
                nodo.estadoOperativo == EstadoOperativo.AVERIADO_BLOQUEADO -> paintNodoAveriado
                nodo.tipo == TipoNodo.POZO -> paintNodoPozo
                nodo.tipo == TipoNodo.VALVULA -> paintNodoValvula
                else -> paintNodoSector
            }

            canvas.drawCircle(cx, cy, 26f, paint)
            canvas.drawText(nodo.codigoEtiqueta, cx + 32f, cy + 10f, paintTexto)
        }

        canvas.restore()
    }
}