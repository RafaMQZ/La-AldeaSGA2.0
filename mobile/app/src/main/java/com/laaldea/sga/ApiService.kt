package com.laaldea.sga

import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Query

data class RedSincronizacion(
    val mapa_id: String = "mapa-principal-01",
    val usuario_id: String = "usr-admin-01",
    val nodos: List<NodoAgua>,
    val tuberias: List<TuberiaAgua>
)

data class RespuestaGeneral(
    val status: String,
    val mensaje: String
)

interface ApiService {
    @POST("agua/guardar-red")
    suspend fun guardarRed(@Body body: RedSincronizacion): Response<RespuestaGeneral>

    @GET("agua/obtener-red")
    suspend fun obtenerRed(@Query("mapa_id") mapaId: String = "mapa-principal-01"): Response<RedSincronizacion>

    companion object {
        // Usa 10.0.2.2 si pruebas en Emulador. Si pruebas en celular físico por Wi-Fi, pon la IP de tu PC (ej. 192.168.1.XX)
        private const val BASE_URL = "http://10.0.2.2:3000/api/"

        fun create(): ApiService {
            return Retrofit.Builder()
                .baseUrl(BASE_URL)
                .addConverterFactory(GsonConverterFactory.create())
                .build()
                .create(ApiService::class.java)
        }
    }
}