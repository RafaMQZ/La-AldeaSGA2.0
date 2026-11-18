package com.laaldea.sga

import java.util.UUID

enum class TipoNodo {
    POZO, VALVULA, SECTOR_RIEGO, UNION_T
}

enum class EstadoOperativo {
    OPERATIVO, AVERIADO_BLOQUEADO, MANTENIMIENTO
}

enum class EstadoValvula {
    ABIERTA, CERRADA
}

data class NodoAgua(
    val id: String = UUID.randomUUID().toString(),
    var codigoEtiqueta: String,
    val tipo: TipoNodo,
    var posXPorcentaje: Float, // 0.0f a 100.0f
    var posYPorcentaje: Float, // 0.0f a 100.0f
    var estadoOperativo: EstadoOperativo = EstadoOperativo.OPERATIVO,
    var estadoValvula: EstadoValvula = EstadoValvula.CERRADA
)

data class TuberiaAgua(
    val id: String = UUID.randomUUID().toString(),
    val nodoAId: String,
    val nodoBId: String,
    val etiqueta: String? = null,
    val diametroPulgadas: Float? = null,
    var operativa: Boolean = true
)

data class RutaRespuesta(
    val posible: Boolean,
    val camino_nodos: List<NodoAgua>?,
    val valvulas_a_abrir: List<NodoAgua>?,
    val valvulas_a_cerrar: List<NodoAgua>?,
    val mensaje: String?
)