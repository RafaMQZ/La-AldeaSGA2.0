import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import {
  RedSincronizacion,
  Usuario,
  HistorialRiego,
  Compra,
  Venta,
  DeudaCliente,
  ResultadoTransacciones,
  ResultadoComparacionPrecios,
  Actividad,
  ReporteDiarioActividades,
  Parcela,
  Notificacion,
  NodoAgua,
  TuberiaAgua
} from '../models/water.models';

@Injectable({
  providedIn: 'root'
})
export class WaterService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:3000/api';

  // Control de conexión (soporta tanto desconexión real de red como simulación en la UI para HU-11 y HU-2)
  public modoOfflineSimulado = false;
  public simularFalloSincronizacion = false;

  private readonly STORAGE_KEY = 'sga_la_aldea_local_cache_v2';
  private readonly OFFLINE_ACTIVIDADES_KEY = 'sga_cola_actividades_offline_v2';
  private readonly OFFLINE_LLAVES_KEY = 'sga_cola_llaves_offline_v2';

  get estaEnLinea(): boolean {
    return navigator.onLine && !this.modoOfflineSimulado;
  }

  private getTodayStr(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  // --- COLAS OFFLINE (HU-11 y HU-2) ---
  obtenerColaActividadesOffline(): Actividad[] {
    try {
      const raw = localStorage.getItem(this.OFFLINE_ACTIVIDADES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  guardarColaActividadesOffline(cola: Actividad[]): void {
    localStorage.setItem(this.OFFLINE_ACTIVIDADES_KEY, JSON.stringify(cola));
  }

  obtenerColaLlavesOffline(): any[] {
    try {
      const raw = localStorage.getItem(this.OFFLINE_LLAVES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  guardarColaLlavesOffline(cola: any[]): void {
    localStorage.setItem(this.OFFLINE_LLAVES_KEY, JSON.stringify(cola));
  }

  // --- RED HIDRÁULICA (HU-2, HU-3, HU-4) ---
  obtenerRed(): Observable<RedSincronizacion> {
    return this.http.get<RedSincronizacion>(`${this.apiUrl}/agua/obtener-red`).pipe(
      tap(red => {
        localStorage.setItem('sga_red_cache', JSON.stringify(red));
      }),
      catchError(() => {
        const cached = localStorage.getItem('sga_red_cache');
        if (cached) return of(JSON.parse(cached));
        return of(this.obtenerRedSemilla());
      })
    );
  }

  guardarRed(payload: RedSincronizacion): Observable<{ status: string; mensaje: string }> {
    const errores = this.validarConectividadLocal(payload.nodos, payload.tuberias);
    if (errores.length > 0) {
      return throwError(() => ({ error: { error: errores[0], reglasVioladas: errores } }));
    }
    localStorage.setItem('sga_red_cache', JSON.stringify(payload));
    return this.http.post<{ status: string; mensaje: string }>(`${this.apiUrl}/agua/guardar-red`, payload).pipe(
      catchError(err => {
        if (err.status === 400) return throwError(() => err);
        return of({ status: 'ok', mensaje: 'Red hidráulica validada y guardada localmente.' });
      })
    );
  }

  validarConectividadLocal(nodos: NodoAgua[], tuberias: TuberiaAgua[]): string[] {
    const errores: string[] = [];
    const mapa = new Map<string, NodoAgua>(nodos.map(n => [n.id, n]));
    const pares = new Set<string>();

    for (const t of tuberias) {
      const na = mapa.get(t.nodoAId);
      const nb = mapa.get(t.nodoBId);
      if (!na || !nb) {
        errores.push('Existe una tubería conectada a un elemento que ya no existe.');
        continue;
      }
      if (na.id === nb.id) {
        errores.push(`El elemento "${na.codigoEtiqueta}" no puede conectarse consigo mismo.`);
      }
      const key = [na.id, nb.id].sort().join('::');
      if (pares.has(key)) {
        errores.push(`Conexión duplicada entre "${na.codigoEtiqueta}" y "${nb.codigoEtiqueta}".`);
      }
      pares.add(key);

      if (na.tipo === 'POZO' && nb.tipo === 'POZO') {
        errores.push(`Regla de conectividad inválida: No se pueden conectar dos Pozos directamente ("${na.codigoEtiqueta}" con "${nb.codigoEtiqueta}").`);
      }
      if (na.tipo === 'SECTOR_RIEGO' && nb.tipo === 'SECTOR_RIEGO') {
        errores.push(`Regla de conectividad inválida: No se pueden conectar dos Sectores de Riego directamente ("${na.codigoEtiqueta}" con "${nb.codigoEtiqueta}") sin una llave intermedia.`);
      }
      if (
        (na.tipo === 'POZO' && nb.tipo === 'SECTOR_RIEGO') ||
        (na.tipo === 'SECTOR_RIEGO' && nb.tipo === 'POZO')
      ) {
        errores.push(`Regla de conectividad inválida: Un Pozo no puede conectarse directamente a un Sector de Riego sin pasar por al menos una Válvula (llave) de control.`);
      }
    }
    return errores;
  }

  cambiarEstadoValvula(payload: {
    id_registro: string;
    nodo_id: string;
    codigo_etiqueta: string;
    estado_anterior: 'ABIERTA' | 'CERRADA';
    estado_nuevo: 'ABIERTA' | 'CERRADA';
    usuario_id: string;
    usuario_nombre: string;
    fecha_hora: string;
    sincronizado_offline?: boolean;
    motivo?: string;
  }): Observable<any> {
    if (!this.estaEnLinea) {
      const cola = this.obtenerColaLlavesOffline();
      cola.push({ ...payload, sincronizado_offline: true });
      this.guardarColaLlavesOffline(cola);
      return of({
        offline: true,
        mensaje: 'Sin conexión: cambio de llave guardado en el dispositivo. Se enviará al recuperar internet.',
        registro: { ...payload, id: payload.id_registro, pendiente_sincronizar: true }
      });
    }
    return this.http.post(`${this.apiUrl}/agua/valvulas/cambio`, payload);
  }

  sincronizarLlavesOffline(cambios: any[]): Observable<any> {
    return this.http.post(`${this.apiUrl}/agua/valvulas/sincronizar`, { cambios });
  }

  obtenerHistorialRiego(): Observable<HistorialRiego[]> {
    return this.http.get<HistorialRiego[]>(`${this.apiUrl}/agua/historial-riego`);
  }

  // --- USUARIOS Y ROLES (HU-1) ---
  obtenerUsuarios(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(`${this.apiUrl}/usuarios`);
  }

  crearUsuario(payload: Partial<Usuario>): Observable<{ mensaje: string; usuario: Usuario }> {
    return this.http.post<{ mensaje: string; usuario: Usuario }>(`${this.apiUrl}/usuarios`, payload);
  }

  login(payload: { username?: string; password?: string; usuario_id?: string }): Observable<{
    usuario: Usuario;
    modulosPermitidos: string[];
  }> {
    return this.http.post<{ usuario: Usuario; modulosPermitidos: string[] }>(`${this.apiUrl}/auth/login`, payload);
  }

  // --- COMPRAS / EGRESOS (HU-8, HU-9) ---
  obtenerCompras(): Observable<Compra[]> {
    return this.http.get<Compra[]>(`${this.apiUrl}/egresos`);
  }

  crearCompra(payload: any): Observable<{ mensaje: string; compra: Compra }> {
    return this.http.post<{ mensaje: string; compra: Compra }>(`${this.apiUrl}/egresos`, payload);
  }

  actualizarNotaCompra(id: string, anotacion: string | null): Observable<{ mensaje: string; compra: Compra }> {
    return this.http.patch<{ mensaje: string; compra: Compra }>(`${this.apiUrl}/egresos/${id}/nota`, { anotacion });
  }

  // --- VENTAS Y DEUDAS DE CLIENTES (HU-7, HU-9) ---
  obtenerVentas(): Observable<Venta[]> {
    return this.http.get<Venta[]>(`${this.apiUrl}/ventas`);
  }

  crearVenta(payload: any): Observable<{ mensaje: string; venta: Venta }> {
    return this.http.post<{ mensaje: string; venta: Venta }>(`${this.apiUrl}/ventas`, payload);
  }

  actualizarNotaVenta(id: string, anotacion: string | null): Observable<{ mensaje: string; venta: Venta }> {
    return this.http.patch<{ mensaje: string; venta: Venta }>(`${this.apiUrl}/ventas/${id}/nota`, { anotacion });
  }

  obtenerDeudasClientes(): Observable<DeudaCliente[]> {
    return this.http.get<DeudaCliente[]>(`${this.apiUrl}/clientes/deudas`);
  }

  registrarAbono(payload: {
    tipo_flujo: 'INGRESO_VENTA' | 'PAGO_COMPRA';
    venta_id?: string;
    egreso_id?: string;
    monto: number;
    metodo_pago?: string;
    anotacion?: string;
    creado_por?: string;
    registrado_por?: string;
  }): Observable<any> {
    return this.http.post(`${this.apiUrl}/abonos`, payload);
  }

  // --- TRANSACCIONES Y REPORTES (HU-5) ---
  consultarTransacciones(params: {
    modo: 'dia' | 'rango';
    fecha?: string;
    fecha_inicio?: string;
    fecha_fin?: string;
    tipo?: string;
  }): Observable<ResultadoTransacciones> {
    const query = new URLSearchParams();
    query.set('modo', params.modo);
    if (params.fecha) query.set('fecha', params.fecha);
    if (params.fecha_inicio) query.set('fecha_inicio', params.fecha_inicio);
    if (params.fecha_fin) query.set('fecha_fin', params.fecha_fin);
    if (params.tipo) query.set('tipo', params.tipo);
    return this.http.get<ResultadoTransacciones>(`${this.apiUrl}/transacciones?${query.toString()}`);
  }

  // --- COMPARADOR DE PRECIOS (HU-6) ---
  compararPrecios(params: {
    producto?: string;
    fecha_inicio?: string;
    fecha_fin?: string;
  }): Observable<ResultadoComparacionPrecios> {
    const query = new URLSearchParams();
    if (params.producto) query.set('producto', params.producto);
    if (params.fecha_inicio) query.set('fecha_inicio', params.fecha_inicio);
    if (params.fecha_fin) query.set('fecha_fin', params.fecha_fin);
    return this.http.get<ResultadoComparacionPrecios>(`${this.apiUrl}/precios/comparar?${query.toString()}`);
  }

  // --- ACTIVIDADES, MODO OFFLINE Y REPORTE DIARIO (HU-10, HU-11) ---
  obtenerActividades(fecha?: string): Observable<Actividad[]> {
    const q = fecha ? `?fecha=${encodeURIComponent(fecha)}` : '';
    return this.http.get<Actividad[]>(`${this.apiUrl}/actividades${q}`);
  }

  registrarActividad(actividad: Partial<Actividad>): Observable<{ mensaje: string; actividad: Actividad; offline?: boolean }> {
    const idUnico = actividad.id || `act-local-${crypto.randomUUID().substring(0, 8)}`;
    const ahora = new Date();
    const fecha = actividad.fecha || this.getTodayStr();
    const hora = actividad.hora || ahora.toTimeString().substring(0, 5);

    const registroCompleto: Actividad = {
      id: idUnico,
      tipo_actividad: (actividad.tipo_actividad as any) || 'RIEGO',
      descripcion: String(actividad.descripcion || '').trim(),
      parcela_id: actividad.parcela_id || null,
      parcela_nombre: actividad.parcela_nombre || 'Área General del Rancho',
      trabajador_id: actividad.trabajador_id || 'usr-trab-01',
      trabajador_nombre: actividad.trabajador_nombre || 'Trabajador',
      fecha,
      hora,
      fecha_hora: `${fecha}T${hora}:00`,
      creada_offline: !this.estaEnLinea,
      estado_sincronizacion: this.estaEnLinea ? 'SINCRONIZADA' : 'PENDIENTE_SINCRONIZACION'
    };

    if (!this.estaEnLinea) {
      const cola = this.obtenerColaActividadesOffline();
      // Evitar duplicados por ID
      if (!cola.some(x => x.id === registroCompleto.id)) {
        cola.unshift(registroCompleto);
        this.guardarColaActividadesOffline(cola);
      }
      return of({
        offline: true,
        mensaje: 'Actividad almacenada localmente en el dispositivo (Pendiente de sincronización).',
        actividad: registroCompleto
      });
    }

    return this.http.post<{ mensaje: string; actividad: Actividad }>(`${this.apiUrl}/actividades`, registroCompleto).pipe(
      catchError(() => {
        registroCompleto.creada_offline = true;
        registroCompleto.estado_sincronizacion = 'PENDIENTE_SINCRONIZACION';
        const cola = this.obtenerColaActividadesOffline();
        if (!cola.some(x => x.id === registroCompleto.id)) {
          cola.unshift(registroCompleto);
          this.guardarColaActividadesOffline(cola);
        }
        return of({
          offline: true,
          mensaje: 'Sin respuesta del servidor: actividad guardada localmente para sincronización posterior.',
          actividad: registroCompleto
        });
      })
    );
  }

  sincronizarActividadesPendientes(actividades: Actividad[]): Observable<{ mensaje: string; sincronizadas: Actividad[] }> {
    if (this.simularFalloSincronizacion) {
      return throwError(() => new Error('Error de red simulado durante la sincronización. Los registros se conservan localmente sin duplicarse.'));
    }
    return this.http.post<{ mensaje: string; sincronizadas: Actividad[] }>(`${this.apiUrl}/actividades/sincronizar`, {
      actividades
    });
  }

  obtenerReporteDiario(fecha: string): Observable<ReporteDiarioActividades> {
    return this.http.get<ReporteDiarioActividades>(`${this.apiUrl}/actividades/reporte-diario?fecha=${encodeURIComponent(fecha)}`);
  }

  generarCorteReporteDiario(fecha: string, hora_corte: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/actividades/reporte-diario/generar`, { fecha, hora_corte });
  }

  // --- PARCELAS, CULTIVOS E HISTORIAL Y NOTAS (HU-12, HU-13) ---
  obtenerParcelas(): Observable<Parcela[]> {
    return this.http.get<Parcela[]>(`${this.apiUrl}/parcelas`);
  }

  crearParcela(payload: Partial<Parcela>): Observable<{ mensaje: string; parcela: Parcela }> {
    return this.http.post<{ mensaje: string; parcela: Parcela }>(`${this.apiUrl}/parcelas`, payload);
  }

  registrarCultivoEnParcela(
    parcelaId: string,
    payload: {
      nombre_cultivo: string;
      variedad?: string;
      fecha_inicio: string;
      datos_ciclo: string;
      registrado_por?: string;
    }
  ): Observable<any> {
    return this.http.post(`${this.apiUrl}/parcelas/${parcelaId}/cultivos`, payload);
  }

  agregarNotaAParcela(
    parcelaId: string,
    payload: {
      contenido: string;
      usuario_id: string;
      usuario_nombre: string;
    }
  ): Observable<any> {
    return this.http.post(`${this.apiUrl}/parcelas/${parcelaId}/notas`, payload);
  }

  // --- NOTIFICACIONES (HU-2, HU-7, HU-10) ---
  obtenerNotificaciones(): Observable<{ noLeidas: number; notificaciones: Notificacion[] }> {
    return this.http.get<{ noLeidas: number; notificaciones: Notificacion[] }>(`${this.apiUrl}/notificaciones`);
  }

  marcarNotificacionLeida(id: string): Observable<any> {
    return this.http.patch(`${this.apiUrl}/notificaciones/${id}/leer`, {});
  }

  marcarTodasNotificacionesLeidas(): Observable<any> {
    return this.http.post(`${this.apiUrl}/notificaciones/leer-todas`, {});
  }

  private obtenerRedSemilla(): RedSincronizacion {
    return {
      nodos: [
        { id: 'pozo-1', codigoEtiqueta: 'POZ-Norte-1', tipo: 'POZO', posXPorcentaje: 18, posYPorcentaje: 24, estadoOperativo: 'OPERATIVO', estadoValvula: 'ABIERTA' },
        { id: 'pozo-2', codigoEtiqueta: 'POZ-Sur-2', tipo: 'POZO', posXPorcentaje: 20, posYPorcentaje: 75, estadoOperativo: 'OPERATIVO', estadoValvula: 'ABIERTA' },
        { id: 'val-1', codigoEtiqueta: 'VAL-Principal-A', tipo: 'VALVULA', posXPorcentaje: 36, posYPorcentaje: 28, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
        { id: 'val-2', codigoEtiqueta: 'VAL-Crucero-Central', tipo: 'VALVULA', posXPorcentaje: 52, posYPorcentaje: 45, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
        { id: 'val-3', codigoEtiqueta: 'VAL-Derivacion-Norte', tipo: 'VALVULA', posXPorcentaje: 64, posYPorcentaje: 25, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
        { id: 'val-4', codigoEtiqueta: 'VAL-Derivacion-Sur', tipo: 'VALVULA', posXPorcentaje: 45, posYPorcentaje: 72, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
        { id: 'val-5', codigoEtiqueta: 'VAL-Acceso-Este', tipo: 'VALVULA', posXPorcentaje: 68, posYPorcentaje: 62, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
        { id: 'sec-1', codigoEtiqueta: 'SEC-Parcela-Norte', tipo: 'SECTOR_RIEGO', posXPorcentaje: 82, posYPorcentaje: 24, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
        { id: 'sec-2', codigoEtiqueta: 'SEC-Parcela-Central', tipo: 'SECTOR_RIEGO', posXPorcentaje: 83, posYPorcentaje: 48, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' },
        { id: 'sec-3', codigoEtiqueta: 'SEC-Parcela-Sur', tipo: 'SECTOR_RIEGO', posXPorcentaje: 82, posYPorcentaje: 74, estadoOperativo: 'OPERATIVO', estadoValvula: 'CERRADA' }
      ],
      tuberias: [
        { id: 'tub-1', nodoAId: 'pozo-1', nodoBId: 'val-1', operativa: true, puntosControl: [] },
        { id: 'tub-2', nodoAId: 'val-1', nodoBId: 'val-3', operativa: true, puntosControl: [] },
        { id: 'tub-3', nodoAId: 'val-3', nodoBId: 'sec-1', operativa: true, puntosControl: [] },
        { id: 'tub-4', nodoAId: 'val-1', nodoBId: 'val-2', operativa: true, puntosControl: [] },
        { id: 'tub-5', nodoAId: 'val-2', nodoBId: 'sec-2', operativa: true, puntosControl: [] },
        { id: 'tub-6', nodoAId: 'pozo-2', nodoBId: 'val-4', operativa: true, puntosControl: [] },
        { id: 'tub-7', nodoAId: 'val-4', nodoBId: 'val-2', operativa: true, puntosControl: [] },
        { id: 'tub-8', nodoAId: 'val-4', nodoBId: 'val-5', operativa: true, puntosControl: [] },
        { id: 'tub-9', nodoAId: 'val-5', nodoBId: 'sec-3', operativa: true, puntosControl: [] },
        { id: 'tub-10', nodoAId: 'val-2', nodoBId: 'val-5', operativa: true, puntosControl: [] }
      ]
    };
  }
}
