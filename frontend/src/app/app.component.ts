import { Component, ElementRef, ViewChild, AfterViewInit, HostListener, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { WaterService } from './services/water.service';
import {
  NodoAgua,
  TuberiaAgua,
  ModoEdicion,
  TipoNodo,
  RedSincronizacion,
  Punto2D,
  ModuloSistema,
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
  TipoActividad
} from './models/water.models';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html'
})
export class AppComponent implements OnInit, AfterViewInit {
  @ViewChild('mapCanvas') canvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('container') containerRef!: ElementRef<HTMLDivElement>;

  public waterService = inject(WaterService);

  // --- Navegación y Sesión / Roles (HU-1) ---
  moduloActual: ModuloSistema = 'MAPA_RIEGO';
  usuarios: Usuario[] = [];
  usuarioActual: Usuario = {
    id: 'usr-admin-01',
    nombre_completo: 'Rafael Administrador General',
    username: 'admin',
    rol: 'ADMINISTRADOR',
    telefono: '614-100-2000',
    activo: true,
    fecha_creacion: new Date().toISOString()
  };

  mostrarModalLogin = false;
  errorLogin = '';
  loginForm = { username: '', password: '' };

  nuevoUsuario = {
    nombre_completo: '',
    username: '',
    password: '',
    rol: '' as any,
    telefono: ''
  };
  camposFaltantesUsuario: string[] = [];

  // --- Alertas Globales ---
  mensajeGlobal = '';
  tipoMensajeGlobal: 'success' | 'warning' | 'error' = 'success';

  // --- Mapa Hidráulico, Válvulas e Historial de Riego (HU-2, HU-3, HU-4) ---
  modoActual: ModoEdicion = 'VER_Y_MOVER';
  nodos: NodoAgua[] = [];
  tuberias: TuberiaAgua[] = [];
  caminoActivoIds = new Set<string>();

  valvulasAbrir: NodoAgua[] = [];
  valvulasCerrar: NodoAgua[] = [];
  rutaDescripcion = '';
  mostrarPanel = false;
  mostrarHistorialRiego = false;
  modalRiegoVisible = false;

  historialRiego: HistorialRiego[] = [];
  colaLlavesOffline: any[] = [];

  nodoSeleccionadoModal: NodoAgua | null = null;
  confirmandoEliminarNodo = false;
  motivoCambioValvula = '';

  tuberiaSeleccionada: TuberiaAgua | null = null;
  confirmandoEliminarTuberia = false;

  pozoSeleccionadoId = '';
  sectorSeleccionadoId = '';

  private ctx!: CanvasRenderingContext2D;
  private bgImage = new Image();
  private baseWidth = 0;
  private baseHeight = 0;

  private scale = 1;
  private panX = 0;
  private panY = 0;
  private isDragging = false;
  private nodoArrastrando: NodoAgua | null = null;
  private startX = 0;
  private startY = 0;
  private lastTouchDist = 0;
  private nodoSeleccionadoParaTubo: NodoAgua | null = null;

  historial: { nodos: NodoAgua[]; tuberias: TuberiaAgua[] }[] = [];

  // --- Actividades y Sincronización Offline / Reporte Diario (HU-10 y HU-11) ---
  actividadesServidor: Actividad[] = [];
  colaActividadesOffline: Actividad[] = [];
  nuevaActividad: {
    tipo_actividad: TipoActividad;
    parcela_id: string;
    fecha: string;
    hora: string;
    descripcion: string;
  } = {
    tipo_actividad: 'RIEGO',
    parcela_id: '',
    fecha: this.obtenerFechaHoy(),
    hora: new Date().toTimeString().substring(0, 5),
    descripcion: ''
  };

  fechaReporteDiario = this.obtenerFechaHoy();
  horaCorteReporte = '18:00';
  reporteDiario: ReporteDiarioActividades | null = null;

  // --- Parcelas, Cultivos e Historial y Notas (HU-12 y HU-13) ---
  parcelas: Parcela[] = [];
  parcelaSeleccionada: Parcela | null = null;
  mostrarFormNuevaParcela = false;
  nuevaParcelaForm = {
    codigo: '',
    nombre: '',
    superficie_ha: 10,
    ubicacion: ''
  };
  nuevoCultivoForm = {
    nombre_cultivo: '',
    variedad: '',
    fecha_inicio: this.obtenerFechaHoy(),
    datos_ciclo: ''
  };
  nuevaNotaParcelaTexto = '';

  // --- Compras y Adeudos (HU-8 y HU-9) ---
  compras: Compra[] = [];
  filtroEstadoCompras: 'TODAS' | 'PENDIENTES' | 'LIQUIDADAS' = 'TODAS';
  nuevaCompra = {
    producto_concepto: '',
    categoria_nombre: 'Fertilizantes e Insumos',
    proveedor_acreedor: '',
    cantidad: 1,
    unidad_medida: 'Tonelada',
    precio_unitario: 0,
    monto_total: 0,
    fecha_operacion: this.obtenerFechaHoy(),
    pagada_completamente: false,
    monto_pagado: 0,
    anotacion: ''
  };

  // --- Ventas y Deudas de Clientes (HU-7 y HU-9) ---
  ventas: Venta[] = [];
  deudasClientes: DeudaCliente[] = [];
  nuevaVenta = {
    producto: 'Alfalfa Achicalada (Paca)',
    cliente: '',
    cantidad: 1,
    unidad_medida: 'Tonelada',
    precio_unitario: 4500,
    monto_cobrado: 0,
    anotacion: ''
  };

  // --- Modales de Detalles/Notas (HU-9) y Abonos (HU-7, HU-8) ---
  transaccionDetalleModal: any = null;
  tipoDetalleModal: 'COMPRA' | 'VENTA' = 'COMPRA';
  notaEditandoTexto = '';

  modalAbonoVisible = false;
  tipoAbonoModal: 'COMPRA' | 'VENTA' = 'VENTA';
  itemParaAbono: any = null;
  montoAbonoInput = 0;
  metodoPagoAbonoInput = 'EFECTIVO';
  notaAbonoInput = '';

  // --- Reporte de Transacciones (HU-5) ---
  filtroTransacciones: {
    modo: 'dia' | 'rango';
    fecha: string;
    fecha_inicio: string;
    fecha_fin: string;
  } = {
    modo: 'dia',
    fecha: this.obtenerFechaHoy(),
    fecha_inicio: '2026-01-01',
    fecha_fin: this.obtenerFechaHoy()
  };
  reporteTransacciones: ResultadoTransacciones | null = null;

  // --- Comparador de Precios (HU-6) ---
  filtroPrecios = {
    producto: 'Fertilizante Urea 46%',
    fecha_inicio: '2026-01-01',
    fecha_fin: this.obtenerFechaHoy()
  };
  comparacionPrecios: ResultadoComparacionPrecios | null = null;

  // --- Notificaciones del Administrador (HU-2, HU-7, HU-10) ---
  notificaciones: Notificacion[] = [];
  notificacionesNoLeidas = 0;
  mostrarModalNotificaciones = false;

  // --- Getters ---
  get esAdmin(): boolean {
    return this.usuarioActual.rol === 'ADMINISTRADOR';
  }

  get estaEnLinea(): boolean {
    return this.waterService.estaEnLinea;
  }

  get totalPendientesOffline(): number {
    return this.colaActividadesOffline.length + this.colaLlavesOffline.length;
  }

  get pozos(): NodoAgua[] {
    return this.nodos.filter(n => n.tipo === 'POZO');
  }

  get sectores(): NodoAgua[] {
    return this.nodos.filter(n => n.tipo === 'SECTOR_RIEGO');
  }

  get saldoPendienteNuevaCompra(): number {
    const total = Number(this.nuevaCompra.monto_total) || 0;
    const pagado = this.nuevaCompra.pagada_completamente ? total : Number(this.nuevaCompra.monto_pagado) || 0;
    return Math.max(0, Number((total - pagado).toFixed(2)));
  }

  get saldoPendienteNuevaVenta(): number {
    const total = (Number(this.nuevaVenta.cantidad) || 0) * (Number(this.nuevaVenta.precio_unitario) || 0);
    const cobrado = Number(this.nuevaVenta.monto_cobrado) || 0;
    return Math.max(0, Number((total - cobrado).toFixed(2)));
  }

  get comprasPendientesCount(): number {
    return this.compras.filter(c => c.saldo_pendiente > 0).length;
  }

  get totalAdeudoCompras(): number {
    return this.compras.reduce((acc, c) => acc + (c.saldo_pendiente || 0), 0);
  }

  get comprasFiltradas(): Compra[] {
    if (this.filtroEstadoCompras === 'PENDIENTES') {
      return this.compras.filter(c => c.saldo_pendiente > 0);
    }
    if (this.filtroEstadoCompras === 'LIQUIDADAS') {
      return this.compras.filter(c => c.saldo_pendiente <= 0);
    }
    return this.compras;
  }

  get todasLasActividadesVista(): Actividad[] {
    const idsOffline = new Set(this.colaActividadesOffline.map(a => a.id));
    const combinadas = [
      ...this.colaActividadesOffline,
      ...this.actividadesServidor.filter(a => !idsOffline.has(a.id))
    ];
    return combinadas.sort((a, b) => new Date(b.fecha_hora).getTime() - new Date(a.fecha_hora).getTime());
  }

  // --- Ciclo de Vida ---
  ngOnInit(): void {
    this.colaActividadesOffline = this.waterService.obtenerColaActividadesOffline();
    this.colaLlavesOffline = this.waterService.obtenerColaLlavesOffline();
    this.cargarDatosIniciales();

    window.addEventListener('online', () => {
      if (!this.waterService.modoOfflineSimulado) {
        this.intentarSincronizacionAutomatica();
      }
    });
  }

  ngAfterViewInit(): void {
    this.ctx = this.canvasRef.nativeElement.getContext('2d')!;
    this.bgImage.onload = () => {
      this.resizeCanvas();
      this.cargarRed();
    };
    this.bgImage.src = 'mapa_aldea.jpg';

    if (typeof ResizeObserver !== 'undefined' && this.containerRef?.nativeElement) {
      const ro = new ResizeObserver(() => {
        this.actualizarDimensionesCanvasSinDistorsion();
      });
      ro.observe(this.containerRef.nativeElement);
    }
  }

  private obtenerFechaHoy(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  mostrarAlerta(mensaje: string, tipo: 'success' | 'warning' | 'error' = 'success'): void {
    this.mensajeGlobal = mensaje;
    this.tipoMensajeGlobal = tipo;
    setTimeout(() => {
      if (this.mensajeGlobal === mensaje) {
        this.mensajeGlobal = '';
      }
    }, 6500);
  }

  cargarDatosIniciales(): void {
    this.waterService.obtenerUsuarios().subscribe({
      next: u => (this.usuarios = u),
      error: () => {}
    });
    this.cargarHistorialRiego();
    this.cargarActividadesYReporte();
    this.cargarParcelas();
    this.cargarFinanzasYDeudas();
    this.cargarReporteTransacciones();
    this.cargarComparacionPrecios();
    this.cargarNotificaciones();
  }

  // =========================================================================
  // HU-1: NAVEGACIÓN POR ROL, LOGIN Y ALTA DE USUARIOS
  // =========================================================================
  cambiarModulo(modulo: ModuloSistema): void {
    // HU-1 Criterio 3 y 4: Si un trabajador intenta acceder a un módulo no permitido, se impide
    const modulosTrabajador: ModuloSistema[] = ['MAPA_RIEGO', 'ACTIVIDADES'];
    if (!this.esAdmin && !modulosTrabajador.includes(modulo)) {
      this.moduloActual = 'MAPA_RIEGO';
      this.mostrarAlerta('Acceso restringido: Tu rol de TRABAJADOR solo permite acceder a Riego y Actividades.', 'warning');
      return;
    }

    this.moduloActual = modulo;
    if (modulo === 'MAPA_RIEGO') {
      setTimeout(() => this.resizeCanvas(), 50);
    } else if (modulo === 'TRANSACCIONES') {
      this.cargarReporteTransacciones();
    } else if (modulo === 'PRECIOS') {
      this.cargarComparacionPrecios();
    } else if (modulo === 'ACTIVIDADES') {
      this.cargarActividadesYReporte();
    } else if (modulo === 'VENTAS_DEUDAS' || modulo === 'COMPRAS') {
      this.cargarFinanzasYDeudas();
    } else if (modulo === 'PARCELAS') {
      this.cargarParcelas();
    }
  }

  cambiarUsuarioRapido(usuarioId: string): void {
    const encontrado = this.usuarios.find(u => u.id === usuarioId);
    if (!encontrado) return;
    this.aplicarCambioSesion(encontrado);
  }

  abrirModalLogin(): void {
    this.errorLogin = '';
    this.loginForm = { username: '', password: '' };
    this.mostrarModalLogin = true;
  }

  ejecutarLogin(): void {
    this.waterService.login(this.loginForm).subscribe({
      next: res => {
        this.mostrarModalLogin = false;
        this.aplicarCambioSesion(res.usuario);
      },
      error: err => {
        this.errorLogin = err?.error?.error || 'Usuario o contraseña incorrectos.';
      }
    });
  }

  private aplicarCambioSesion(usuario: Usuario): void {
    this.usuarioActual = usuario;
    if (usuario.rol === 'TRABAJADOR') {
      this.modoActual = 'VER_Y_MOVER';
      if (this.moduloActual !== 'MAPA_RIEGO' && this.moduloActual !== 'ACTIVIDADES') {
        this.moduloActual = 'MAPA_RIEGO';
        setTimeout(() => this.resizeCanvas(), 50);
      }
    }
    this.mostrarAlerta(`Sesión activa: ${usuario.nombre_completo} (Rol: ${usuario.rol})`, 'success');
  }

  registrarNuevoUsuario(): void {
    // HU-1 Criterio 2: Validar campos obligatorios y mostrar los que requieren información
    const faltantes: string[] = [];
    if (!this.nuevoUsuario.nombre_completo.trim()) faltantes.push('Nombre Completo');
    if (!this.nuevoUsuario.username.trim()) faltantes.push('Nombre de Usuario');
    if (!this.nuevoUsuario.password.trim()) faltantes.push('Contraseña');
    if (!this.nuevoUsuario.rol) faltantes.push('Rol de Usuario');

    this.camposFaltantesUsuario = faltantes;
    if (faltantes.length > 0) {
      this.mostrarAlerta(`Por favor complete los campos obligatorios: ${faltantes.join(', ')}`, 'error');
      return;
    }

    this.waterService.crearUsuario(this.nuevoUsuario).subscribe({
      next: res => {
        this.usuarios.push(res.usuario);
        this.nuevoUsuario = { nombre_completo: '', username: '', password: '', rol: '' as any, telefono: '' };
        this.camposFaltantesUsuario = [];
        this.mostrarAlerta(`Usuario "${res.usuario.nombre_completo}" registrado con rol ${res.usuario.rol}.`, 'success');
      },
      error: err => {
        this.camposFaltantesUsuario = err?.error?.camposFaltantes || [];
        this.mostrarAlerta(err?.error?.error || 'Error al registrar usuario', 'error');
      }
    });
  }

  // =========================================================================
  // HU-2 y HU-11: CONEXIÓN A INTERNET Y SINCRONIZACIÓN AUTOMÁTICA OFFLINE
  // =========================================================================
  toggleModoOffline(): void {
    this.waterService.modoOfflineSimulado = !this.waterService.modoOfflineSimulado;
    if (this.estaEnLinea) {
      this.mostrarAlerta('Conexión a internet restablecida. Sincronizando registros pendientes...', 'success');
      this.intentarSincronizacionAutomatica();
    } else {
      this.mostrarAlerta(
        'Modo Sin Internet activado: Las actividades y los cambios en llaves se guardarán en el dispositivo.',
        'warning'
      );
    }
  }

  intentarSincronizacionAutomatica(): void {
    if (!this.estaEnLinea) return;

    // 1. Sincronizar actividades pendientes (HU-11)
    if (this.colaActividadesOffline.length > 0) {
      this.waterService.sincronizarActividadesPendientes(this.colaActividadesOffline).subscribe({
        next: res => {
          this.colaActividadesOffline = [];
          this.waterService.guardarColaActividadesOffline([]);
          this.cargarActividadesYReporte();
          this.mostrarAlerta(res.mensaje, 'success');
        },
        error: err => {
          // HU-11 Criterio 5: Conservar información localmente y permitir nuevo intento sin duplicar
          this.mostrarAlerta(
            err.message || 'Error al sincronizar actividades: se conservan localmente para reintentar.',
            'error'
          );
        }
      });
    }

    // 2. Sincronizar cambios de llaves pendientes (HU-2)
    if (this.colaLlavesOffline.length > 0) {
      this.waterService.sincronizarLlavesOffline(this.colaLlavesOffline).subscribe({
        next: () => {
          this.colaLlavesOffline = [];
          this.waterService.guardarColaLlavesOffline([]);
          this.cargarHistorialRiego();
          this.cargarNotificaciones();
          this.mostrarAlerta('Cambios de apertura de llaves sincronizados y notificados al administrador.', 'success');
        },
        error: () => {}
      });
    }
  }

  sincronizarTodoOfflineManual(): void {
    this.intentarSincronizacionAutomatica();
  }

  // =========================================================================
  // HU-2, HU-3, HU-4: MAPA DE INFRAESTRUCTURA, LLAVES Y RUTA DE RIEGO
  // =========================================================================
  cambiarModoMapa(nuevoModo: ModoEdicion): void {
    if (!this.esAdmin && nuevoModo !== 'VER_Y_MOVER') {
      return;
    }
    this.modoActual = nuevoModo;
    this.nodoSeleccionadoParaTubo = null;
  }

  togglePanelHistorialRiego(): void {
    this.mostrarHistorialRiego = !this.mostrarHistorialRiego;
    if (this.mostrarHistorialRiego) {
      this.mostrarPanel = false;
    }
  }

  obtenerAyudaModoActual(): string {
    switch (this.modoActual) {
      case 'VER_Y_MOVER':
        return 'Haz clic en una llave para abrirla o cerrarla, o arrastra el mapa para desplazarte.';
      case 'MOVER_ELEMENTO':
        return 'Arrastra cualquier pozo, llave o sector para cambiar su ubicación en el mapa.';
      case 'AGREGAR_POZO':
        return 'Haz clic sobre el mapa donde deseas colocar un nuevo Pozo.';
      case 'AGREGAR_VALVULA':
        return 'Haz clic sobre el mapa donde deseas colocar una nueva Llave / Válvula.';
      case 'AGREGAR_SECTOR':
        return 'Haz clic sobre el mapa donde deseas colocar un nuevo Sector de Riego.';
      case 'CONECTAR_TUBO':
        return this.nodoSeleccionadoParaTubo
          ? `Origen seleccionado (${this.nodoSeleccionadoParaTubo.codigoEtiqueta}): ahora toca el elemento destino para unirlos.`
          : 'Toca el primer elemento y luego el segundo para conectarlos con una tubería.';
      case 'AGREGAR_VERTICE':
        return 'Toca sobre cualquier tramo de tubería para agregar un punto de quiebre.';
      default:
        return '';
    }
  }

  hacerZoom(factor: number): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const prevScale = this.scale;
    this.scale = Math.min(Math.max(1.0, this.scale * factor), 6.0);
    const real = this.scale / prevScale;
    this.panX = centerX - (centerX - this.panX) * real;
    this.panY = centerY - (centerY - this.panY) * real;
    this.limitarDesplazamiento();
    this.draw();
  }

  centrarMapa(): void {
    this.ajustarVistaInicial();
  }

  private actualizarDimensionesCanvasSinDistorsion(): void {
    if (!this.containerRef?.nativeElement || !this.canvasRef?.nativeElement) return;
    const container = this.containerRef.nativeElement;
    const canvas = this.canvasRef.nativeElement;
    if (container.clientWidth === 0 || container.clientHeight === 0) return;
    if (canvas.width === container.clientWidth && canvas.height === container.clientHeight) return;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    if (!this.baseWidth || !this.baseHeight) {
      this.ajustarVistaInicial();
    } else {
      this.limitarDesplazamiento();
      this.draw();
    }
  }

  @HostListener('window:resize')
  resizeCanvas(): void {
    if (!this.containerRef?.nativeElement || !this.canvasRef?.nativeElement) return;
    const container = this.containerRef.nativeElement;
    const canvas = this.canvasRef.nativeElement;
    if (container.clientWidth === 0 || container.clientHeight === 0) return;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    this.ajustarVistaInicial();
  }

  private ajustarVistaInicial(): void {
    const canvas = this.canvasRef.nativeElement;
    if (!canvas.width || !canvas.height) return;

    if (this.bgImage.naturalWidth && this.bgImage.naturalHeight) {
      const factor = Math.max(
        canvas.width / this.bgImage.naturalWidth,
        canvas.height / this.bgImage.naturalHeight
      );
      this.baseWidth = this.bgImage.naturalWidth * factor;
      this.baseHeight = this.bgImage.naturalHeight * factor;
    } else {
      this.baseWidth = canvas.width;
      this.baseHeight = canvas.height;
    }

    this.panX = (canvas.width - this.baseWidth) / 2;
    this.panY = (canvas.height - this.baseHeight) / 2;
    this.scale = 1;
    this.limitarDesplazamiento();
    this.draw();
  }

  private limitarDesplazamiento(): void {
    const canvas = this.canvasRef.nativeElement;
    const currentW = this.baseWidth * this.scale;
    const currentH = this.baseHeight * this.scale;

    const minX = canvas.width - currentW;
    this.panX = currentW <= canvas.width ? (canvas.width - currentW) / 2 : Math.min(Math.max(this.panX, minX), 0);

    const minY = canvas.height - currentH;
    this.panY = currentH <= canvas.height ? (canvas.height - currentH) / 2 : Math.min(Math.max(this.panY, minY), 0);
  }

  cargarRed(): void {
    this.waterService.obtenerRed().subscribe({
      next: (data: RedSincronizacion): void => {
        this.nodos = (data.nodos || []).map(n => ({
          ...n,
          estadoValvula: n.estadoValvula || 'CERRADA'
        }));
        this.tuberias = (data.tuberias || []).map(t => ({
          ...t,
          puntosControl: t.puntosControl || []
        }));
        this.draw();
      },
      error: (e: any): void => {
        console.error('Error al cargar red:', e);
      }
    });
  }

  cargarHistorialRiego(): void {
    this.waterService.obtenerHistorialRiego().subscribe({
      next: hist => {
        const pendientes: HistorialRiego[] = this.colaLlavesOffline.map(c => ({
          id: c.id_registro,
          nodo_id: c.nodo_id,
          codigo_etiqueta: c.codigo_etiqueta,
          estado_anterior: c.estado_anterior,
          estado_nuevo: c.estado_nuevo,
          usuario_id: c.usuario_id,
          usuario_nombre: c.usuario_nombre,
          fecha_hora: c.fecha_hora,
          sincronizado_offline: true,
          pendiente_sincronizar: true,
          motivo: c.motivo
        }));
        const idsPend = new Set(pendientes.map(p => p.id));
        this.historialRiego = [...pendientes, ...hist.filter(h => !idsPend.has(h.id))];
      },
      error: () => {}
    });
  }

  guardarEnServidor(): void {
    if (!this.esAdmin) return;

    // HU-3 Criterio 4: Validar reglas de conectividad antes de guardar
    const errores = this.waterService.validarConectividadLocal(this.nodos, this.tuberias);
    if (errores.length > 0) {
      this.mostrarAlerta(errores[0], 'error');
      return;
    }

    const payload: RedSincronizacion = {
      nodos: this.nodos,
      tuberias: this.tuberias
    };

    this.waterService.guardarRed(payload).subscribe({
      next: res => {
        this.mostrarAlerta(res.mensaje || 'Mapa de infraestructura actualizado y guardado en el sistema.', 'success');
      },
      error: err => {
        const msg = err?.error?.error || 'La configuración de tuberías/válvulas no cumple con las reglas de conectividad.';
        this.mostrarAlerta(msg, 'error');
      }
    });
  }

  draw(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas || !this.ctx) return;

    this.ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.ctx.save();
    this.ctx.translate(this.panX, this.panY);
    this.ctx.scale(this.scale, this.scale);

    if (this.bgImage.complete && this.bgImage.naturalWidth !== 0) {
      this.ctx.drawImage(this.bgImage, 0, 0, this.baseWidth, this.baseHeight);
    }

    const mapaNodos = Object.fromEntries(this.nodos.map(n => [n.id, n]));

    // 1. Dibujar Tuberías
    for (const tubo of this.tuberias) {
      const na = mapaNodos[tubo.nodoAId];
      const nb = mapaNodos[tubo.nodoBId];
      if (na && nb) {
        const puntos: Punto2D[] = [
          { x: na.posXPorcentaje, y: na.posYPorcentaje },
          ...(tubo.puntosControl || []),
          { x: nb.posXPorcentaje, y: nb.posYPorcentaje }
        ];

        this.ctx.beginPath();
        const startX = (puntos[0].x / 100) * this.baseWidth;
        const startY = (puntos[0].y / 100) * this.baseHeight;
        this.ctx.moveTo(startX, startY);

        for (let i = 1; i < puntos.length; i++) {
          const px = (puntos[i].x / 100) * this.baseWidth;
          const py = (puntos[i].y / 100) * this.baseHeight;
          this.ctx.lineTo(px, py);
        }

        const activa = this.caminoActivoIds.has(na.id) && this.caminoActivoIds.has(nb.id);

        if (!tubo.operativa) {
          this.ctx.setLineDash([8, 6]);
          this.ctx.strokeStyle = '#ef4444';
          this.ctx.lineWidth = 4;
        } else if (activa) {
          this.ctx.setLineDash([]);
          this.ctx.strokeStyle = '#00E676';
          this.ctx.lineWidth = 6;
        } else {
          this.ctx.setLineDash([]);
          this.ctx.strokeStyle = '#38bdf8';
          this.ctx.lineWidth = 4;
        }

        this.ctx.stroke();
        this.ctx.setLineDash([]);

        if (tubo.puntosControl && tubo.puntosControl.length > 0) {
          for (const vertice of tubo.puntosControl) {
            const vx = (vertice.x / 100) * this.baseWidth;
            const vy = (vertice.y / 100) * this.baseHeight;
            this.ctx.beginPath();
            this.ctx.arc(vx, vy, 4, 0, Math.PI * 2);
            this.ctx.fillStyle = '#f8fafc';
            this.ctx.fill();
          }
        }
      }
    }

    // 2. Dibujar Nodos (Pozos, Válvulas con indicador ABIERTA/CERRADA, Sectores)
    for (const nodo of this.nodos) {
      const cx = (nodo.posXPorcentaje / 100) * this.baseWidth;
      const cy = (nodo.posYPorcentaje / 100) * this.baseHeight;

      this.ctx.beginPath();
      this.ctx.arc(cx, cy, 10, 0, Math.PI * 2);

      if (nodo.estadoOperativo === 'AVERIADO_BLOQUEADO') {
        this.ctx.fillStyle = '#ef4444';
      } else if (nodo.tipo === 'POZO') {
        this.ctx.fillStyle = '#0d6efd';
      } else if (nodo.tipo === 'VALVULA') {
        this.ctx.fillStyle = nodo.estadoValvula === 'ABIERTA' ? '#10b981' : '#ffc107';
      } else {
        this.ctx.fillStyle = '#0d9488';
      }

      this.ctx.fill();
      this.ctx.lineWidth = this.nodoSeleccionadoParaTubo?.id === nodo.id ? 4 : 2;
      this.ctx.strokeStyle = this.nodoSeleccionadoParaTubo?.id === nodo.id ? '#00E676' : '#ffffff';
      this.ctx.stroke();

      let etiquetaVisual = nodo.codigoEtiqueta;
      if (nodo.tipo === 'VALVULA') {
        etiquetaVisual += ` [${nodo.estadoValvula || 'CERRADA'}]`;
      }

      this.ctx.fillStyle = '#ffffff';
      this.ctx.font = 'bold 12px sans-serif';
      this.ctx.shadowColor = 'black';
      this.ctx.shadowBlur = 4;
      this.ctx.fillText(etiquetaVisual, cx + 13, cy + 4);
      this.ctx.shadowBlur = 0;
    }

    this.ctx.restore();
  }

  private obtenerCoordenadasCanvas(clientX: number, clientY: number): { clickX: number; clickY: number; pctX: number; pctY: number } {
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    const clickX = (clientX - rect.left - this.panX) / this.scale;
    const clickY = (clientY - rect.top - this.panY) / this.scale;
    const pctX = (clickX / this.baseWidth) * 100;
    const pctY = (clickY / this.baseHeight) * 100;
    return { clickX, clickY, pctX, pctY };
  }

  private buscarNodoEnPunto(clickX: number, clickY: number): NodoAgua | undefined {
    return this.nodos.find(n => {
      const nx = (n.posXPorcentaje / 100) * this.baseWidth;
      const ny = (n.posYPorcentaje / 100) * this.baseHeight;
      return Math.hypot(clickX - nx, clickY - ny) <= 22;
    });
  }

  private manejarToque(clientX: number, clientY: number): void {
    const { clickX, clickY, pctX, pctY } = this.obtenerCoordenadasCanvas(clientX, clientY);
    const nodoTocado = this.buscarNodoEnPunto(clickX, clickY);

    // 1. Si se tocó un nodo existente
    if (nodoTocado) {
      if (this.modoActual === 'CONECTAR_TUBO' && this.esAdmin) {
        if (!this.nodoSeleccionadoParaTubo) {
          this.nodoSeleccionadoParaTubo = nodoTocado;
          this.draw();
        } else {
          // HU-3 Criterio 4: Validar reglas de conectividad antes de crear la tubería
          const nuevaTuberia: TuberiaAgua = {
            id: crypto.randomUUID(),
            nodoAId: this.nodoSeleccionadoParaTubo.id,
            nodoBId: nodoTocado.id,
            operativa: true,
            puntosControl: []
          };
          const errores = this.waterService.validarConectividadLocal(this.nodos, [...this.tuberias, nuevaTuberia]);
          if (errores.length > 0) {
            this.nodoSeleccionadoParaTubo = null;
            this.draw();
            this.mostrarAlerta(errores[0], 'error');
            return;
          }

          this.registrarEstado();
          this.tuberias.push(nuevaTuberia);
          this.nodoSeleccionadoParaTubo = null;
          this.draw();
          this.mostrarAlerta('Tubería conectada correctamente. Recuerda guardar los cambios.', 'success');
        }
        return;
      }

      // En cualquier otro modo: abrir modal del elemento (válvula para abrir/cerrar en HU-2, o editar/eliminar en HU-3)
      this.abrirModalNodo(nodoTocado);
      return;
    }

    // 2. Detectar toque sobre tubería
    const mapaNodos = Object.fromEntries(this.nodos.map(n => [n.id, n]));
    const tuberiaTocada = this.tuberias.find(t => {
      const na = mapaNodos[t.nodoAId];
      const nb = mapaNodos[t.nodoBId];
      if (!na || !nb) return false;

      const pts: Punto2D[] = [
        { x: na.posXPorcentaje, y: na.posYPorcentaje },
        ...(t.puntosControl || []),
        { x: nb.posXPorcentaje, y: nb.posYPorcentaje }
      ];

      for (let i = 0; i < pts.length - 1; i++) {
        const x1 = (pts[i].x / 100) * this.baseWidth;
        const y1 = (pts[i].y / 100) * this.baseHeight;
        const x2 = (pts[i + 1].x / 100) * this.baseWidth;
        const y2 = (pts[i + 1].y / 100) * this.baseHeight;
        if (this.distanciaPuntoASegmento(clickX, clickY, x1, y1, x2, y2) <= 12) {
          return true;
        }
      }
      return false;
    });

    if (tuberiaTocada && this.esAdmin) {
      if (this.modoActual === 'AGREGAR_VERTICE') {
        this.registrarEstado();
        if (!tuberiaTocada.puntosControl) tuberiaTocada.puntosControl = [];
        tuberiaTocada.puntosControl.push({ x: pctX, y: pctY });
        this.draw();
        return;
      } else {
        this.confirmandoEliminarTuberia = false;
        this.tuberiaSeleccionada = tuberiaTocada;
        return;
      }
    }

    // 3. Agregar nuevo elemento (Pozo, Válvula, Sector) - Exclusivo Administrador (HU-3)
    if (!this.esAdmin) return;

    const tipoMap: Record<string, TipoNodo> = {
      AGREGAR_POZO: 'POZO',
      AGREGAR_VALVULA: 'VALVULA',
      AGREGAR_SECTOR: 'SECTOR_RIEGO'
    };

    const tipo = tipoMap[this.modoActual];
    if (tipo) {
      this.registrarEstado();
      this.nodos.push({
        id: crypto.randomUUID(),
        codigoEtiqueta: `${tipo.substring(0, 3)}-${this.nodos.length + 1}`,
        tipo,
        posXPorcentaje: Number(Math.max(0, Math.min(100, pctX)).toFixed(2)),
        posYPorcentaje: Number(Math.max(0, Math.min(100, pctY)).toFixed(2)),
        estadoOperativo: 'OPERATIVO',
        estadoValvula: 'CERRADA'
      });
      this.draw();
    }
  }

  abrirModalNodo(nodo: NodoAgua): void {
    if (!this.esAdmin && nodo.tipo !== 'VALVULA') {
      return;
    }
    this.confirmandoEliminarNodo = false;
    this.motivoCambioValvula = '';
    this.nodoSeleccionadoModal = nodo;
  }

  cerrarModalNodo(): void {
    this.nodoSeleccionadoModal = null;
    this.confirmandoEliminarNodo = false;
  }

  guardarCambiosNodoModal(): void {
    this.draw();
    this.guardarEnServidor();
    this.cerrarModalNodo();
  }

  // HU-3 Criterio 2: Eliminar elemento previa confirmación
  confirmarEliminacionNodo(): void {
    if (!this.nodoSeleccionadoModal || !this.esAdmin) return;
    this.registrarEstado();
    const idBorrar = this.nodoSeleccionadoModal.id;
    const etiqueta = this.nodoSeleccionadoModal.codigoEtiqueta;
    this.nodos = this.nodos.filter(n => n.id !== idBorrar);
    this.tuberias = this.tuberias.filter(t => t.nodoAId !== idBorrar && t.nodoBId !== idBorrar);
    this.cerrarModalNodo();
    this.draw();
    this.guardarEnServidor();
    this.mostrarAlerta(`Elemento "${etiqueta}" eliminado del mapa.`, 'warning');
  }

  // HU-2: Cambiar apertura/cierre de válvula, guardar en historial de riego y notificar al admin
  cambiarAperturaValvula(nodo: NodoAgua, nuevoEstado: 'ABIERTA' | 'CERRADA', motivo = ''): void {
    const estadoAnterior = nodo.estadoValvula || 'CERRADA';
    if (estadoAnterior === nuevoEstado) return;

    nodo.estadoValvula = nuevoEstado;
    this.draw();

    const payload = {
      id_registro: `hr-${crypto.randomUUID().substring(0, 8)}`,
      nodo_id: nodo.id,
      codigo_etiqueta: nodo.codigoEtiqueta,
      estado_anterior: estadoAnterior,
      estado_nuevo: nuevoEstado,
      usuario_id: this.usuarioActual.id,
      usuario_nombre: this.usuarioActual.nombre_completo,
      fecha_hora: new Date().toISOString(),
      motivo: motivo || (nuevoEstado === 'ABIERTA' ? 'Apertura manual en mapa' : 'Cierre manual en mapa')
    };

    this.waterService.cambiarEstadoValvula(payload).subscribe({
      next: res => {
        this.colaLlavesOffline = this.waterService.obtenerColaLlavesOffline();
        this.cargarHistorialRiego();
        this.cargarNotificaciones();
        this.cargarActividadesYReporte();
        if (res.offline) {
          this.mostrarAlerta(res.mensaje, 'warning');
        } else {
          this.mostrarAlerta(res.mensaje, 'success');
        }
      },
      error: () => {}
    });
  }

  aplicarAperturaEnOrdenRuta(): void {
    this.valvulasAbrir.forEach((v, index) => {
      if (v.estadoValvula !== 'ABIERTA') {
        this.cambiarAperturaValvula(v, 'ABIERTA', `Apertura siguiendo ruta de riego (Paso ${index + 1})`);
      }
    });
  }

  cerrarModalTuberia(): void {
    this.tuberiaSeleccionada = null;
    this.confirmandoEliminarTuberia = false;
  }

  toggleEstadoTuberia(): void {
    if (this.tuberiaSeleccionada) {
      this.registrarEstado();
      this.tuberiaSeleccionada.operativa = !this.tuberiaSeleccionada.operativa;
      this.draw();
      this.cerrarModalTuberia();
    }
  }

  limpiarVerticesTuberia(): void {
    if (this.tuberiaSeleccionada) {
      this.registrarEstado();
      this.tuberiaSeleccionada.puntosControl = [];
      this.draw();
      this.cerrarModalTuberia();
    }
  }

  eliminarTuberiaSeleccionada(): void {
    if (this.tuberiaSeleccionada) {
      this.registrarEstado();
      this.tuberias = this.tuberias.filter(t => t.id !== this.tuberiaSeleccionada!.id);
      this.cerrarModalTuberia();
      this.draw();
      this.mostrarAlerta('Tubería eliminada tras confirmación.', 'warning');
    }
  }

  private distanciaPuntoASegmento(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const l2 = Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2);
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  }

  // --- Eventos Mouse / Touch en Mapa (incluyendo MOVER_ELEMENTO para HU-3 Criterio 3) ---
  onMouseDown(e: MouseEvent): void {
    const { clickX, clickY } = this.obtenerCoordenadasCanvas(e.clientX, e.clientY);
    const nodoEnPunto = this.buscarNodoEnPunto(clickX, clickY);

    if (this.modoActual === 'MOVER_ELEMENTO' && this.esAdmin && nodoEnPunto) {
      this.registrarEstado();
      this.nodoArrastrando = nodoEnPunto;
      return;
    }

    if (this.modoActual === 'VER_Y_MOVER') {
      if (nodoEnPunto) {
        this.manejarToque(e.clientX, e.clientY);
        return;
      }
      this.isDragging = true;
      this.startX = e.clientX - this.panX;
      this.startY = e.clientY - this.panY;
    } else {
      this.manejarToque(e.clientX, e.clientY);
    }
  }

  onMouseMove(e: MouseEvent): void {
    if (this.nodoArrastrando && this.esAdmin) {
      const { pctX, pctY } = this.obtenerCoordenadasCanvas(e.clientX, e.clientY);
      this.nodoArrastrando.posXPorcentaje = Number(Math.max(2, Math.min(98, pctX)).toFixed(2));
      this.nodoArrastrando.posYPorcentaje = Number(Math.max(2, Math.min(98, pctY)).toFixed(2));
      this.draw();
      return;
    }

    if (!this.isDragging) return;
    this.panX = e.clientX - this.startX;
    this.panY = e.clientY - this.startY;
    this.limitarDesplazamiento();
    this.draw();
  }

  onMouseUp(): void {
    if (this.nodoArrastrando) {
      this.nodoArrastrando = null;
      this.mostrarAlerta('Ubicación del elemento actualizada en el mapa.', 'success');
    }
    this.isDragging = false;
  }

  onWheel(e: WheelEvent): void {
    e.preventDefault();
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const prevScale = this.scale;
    const factor = e.deltaY < 0 ? 1.15 : 0.85;
    this.scale = Math.min(Math.max(1.0, this.scale * factor), 6.0);

    const real = this.scale / prevScale;
    this.panX = mouseX - (mouseX - this.panX) * real;
    this.panY = mouseY - (mouseY - this.panY) * real;

    this.limitarDesplazamiento();
    this.draw();
  }

  onTouchStart(e: TouchEvent): void {
    if (e.touches.length === 1) {
      const { clickX, clickY } = this.obtenerCoordenadasCanvas(e.touches[0].clientX, e.touches[0].clientY);
      const nodoEnPunto = this.buscarNodoEnPunto(clickX, clickY);

      if (this.modoActual === 'VER_Y_MOVER' && !nodoEnPunto) {
        this.isDragging = true;
        this.startX = e.touches[0].clientX - this.panX;
        this.startY = e.touches[0].clientY - this.panY;
      } else {
        this.manejarToque(e.touches[0].clientX, e.touches[0].clientY);
      }
    } else if (e.touches.length === 2) {
      this.isDragging = false;
      this.lastTouchDist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
    }
  }

  onTouchMove(e: TouchEvent): void {
    e.preventDefault();
    if (e.touches.length === 1 && this.isDragging) {
      this.panX = e.touches[0].clientX - this.startX;
      this.panY = e.touches[0].clientY - this.startY;
      this.limitarDesplazamiento();
      this.draw();
    } else if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      if (this.lastTouchDist > 0) {
        const factor = dist / this.lastTouchDist;
        this.scale = Math.min(Math.max(1.0, this.scale * factor), 6.0);
        this.limitarDesplazamiento();
        this.draw();
      }
      this.lastTouchDist = dist;
    }
  }

  onTouchEnd(): void {
    this.isDragging = false;
    this.lastTouchDist = 0;
  }

  // --- HU-4: Cálculo BFS de Ruta de Riego e Instrucciones Ordenadas ---
  abrirModalRiego(): void {
    if (!this.pozos.length || !this.sectores.length) {
      this.mostrarAlerta('Debe existir al menos un pozo y un sector de destino en el mapa.', 'warning');
      return;
    }
    this.pozoSeleccionadoId = this.pozos[0].id;
    this.sectorSeleccionadoId = this.sectores[0].id;
    this.modalRiegoVisible = true;
  }

  confirmarRuta(): void {
    this.modalRiegoVisible = false;
    const origenId = this.pozoSeleccionadoId;
    const destinoId = this.sectorSeleccionadoId;

    const mapaNodos = Object.fromEntries(this.nodos.map(n => [n.id, n]));
    const adj: Record<string, string[]> = {};
    this.nodos.forEach(n => (adj[n.id] = []));

    // Excluir tanto tuberías averiadas como nodos con estado AVERIADO_BLOQUEADO
    this.tuberias.forEach(t => {
      const na = mapaNodos[t.nodoAId];
      const nb = mapaNodos[t.nodoBId];
      if (
        t.operativa &&
        na &&
        nb &&
        na.estadoOperativo !== 'AVERIADO_BLOQUEADO' &&
        nb.estadoOperativo !== 'AVERIADO_BLOQUEADO'
      ) {
        adj[t.nodoAId]?.push(t.nodoBId);
        adj[t.nodoBId]?.push(t.nodoAId);
      }
    });

    const queue = [origenId];
    const visited = new Set([origenId]);
    const prev: Record<string, string> = {};
    let found = false;

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (curr === destinoId) {
        found = true;
        break;
      }
      for (const v of adj[curr] || []) {
        if (!visited.has(v)) {
          visited.add(v);
          prev[v] = curr;
          queue.push(v);
        }
      }
    }

    if (!found) {
      this.mostrarAlerta(
        'No existe una ruta hidráulica disponible entre el pozo y el sector (existen tuberías o válvulas averiadas bloqueando el paso).',
        'error'
      );
      return;
    }

    const path: string[] = [];
    let c: string | undefined = destinoId;
    while (c) {
      path.unshift(c);
      c = prev[c];
    }

    this.caminoActivoIds = new Set(path);
    this.draw();

    const nodoOrigen = mapaNodos[origenId];
    const nodoDestino = mapaNodos[destinoId];
    this.rutaDescripcion = `${nodoOrigen?.codigoEtiqueta} → ${nodoDestino?.codigoEtiqueta}`;

    // Válvulas en el orden exacto de apertura desde el pozo hasta el sector destino
    this.valvulasAbrir = path.map(id => mapaNodos[id]).filter(n => n && n.tipo === 'VALVULA');

    this.valvulasCerrar = [];
    path.forEach(id => {
      (adj[id] || []).forEach(vId => {
        if (!this.caminoActivoIds.has(vId) && mapaNodos[vId]?.tipo === 'VALVULA') {
          if (!this.valvulasCerrar.some(x => x.id === vId)) {
            this.valvulasCerrar.push(mapaNodos[vId]);
          }
        }
      });
    });

    this.mostrarHistorialRiego = false;
    this.mostrarPanel = true;
  }

  limpiarRuta(): void {
    this.caminoActivoIds.clear();
    this.mostrarPanel = false;
    this.draw();
  }

  private registrarEstado(): void {
    const snapshot = {
      nodos: JSON.parse(JSON.stringify(this.nodos)),
      tuberias: JSON.parse(JSON.stringify(this.tuberias))
    };
    this.historial.push(snapshot);
    if (this.historial.length > 25) {
      this.historial.shift();
    }
  }

  deshacer(): void {
    if (this.historial.length === 0) return;
    const estadoPrevio = this.historial.pop()!;
    this.nodos = estadoPrevio.nodos;
    this.tuberias = estadoPrevio.tuberias;
    this.caminoActivoIds.clear();
    this.draw();
  }

  // =========================================================================
  // HU-10 y HU-11: ACTIVIDADES, MODO OFFLINE Y REPORTE DIARIO
  // =========================================================================
  cargarActividadesYReporte(): void {
    this.waterService.obtenerActividades().subscribe({
      next: acts => (this.actividadesServidor = acts),
      error: () => {}
    });
    this.cargarReporteDiario();
  }

  cargarReporteDiario(): void {
    this.waterService.obtenerReporteDiario(this.fechaReporteDiario).subscribe({
      next: rep => {
        this.reporteDiario = rep;
        if (rep.horaCorteConfigurada) {
          this.horaCorteReporte = rep.horaCorteConfigurada;
        }
      },
      error: () => {}
    });
  }

  obtenerResumenTiposReporte(): { tipo: string; cantidad: number }[] {
    if (!this.reporteDiario?.conteoPorTipo) return [];
    return Object.entries(this.reporteDiario.conteoPorTipo).map(([tipo, cantidad]) => ({ tipo, cantidad }));
  }

  guardarActividad(): void {
    if (!this.nuevaActividad.descripcion.trim()) {
      this.mostrarAlerta('Debe ingresar la descripción de la actividad realizada.', 'error');
      return;
    }

    const parc = this.parcelas.find(p => p.id === this.nuevaActividad.parcela_id);
    const payload: Partial<Actividad> = {
      tipo_actividad: this.nuevaActividad.tipo_actividad,
      parcela_id: this.nuevaActividad.parcela_id || null,
      parcela_nombre: parc ? `${parc.codigo} - ${parc.nombre}` : 'Área General del Rancho',
      fecha: this.nuevaActividad.fecha || this.obtenerFechaHoy(),
      hora: this.nuevaActividad.hora || new Date().toTimeString().substring(0, 5),
      descripcion: this.nuevaActividad.descripcion.trim(),
      trabajador_id: this.usuarioActual.id,
      trabajador_nombre: this.usuarioActual.nombre_completo
    };

    this.waterService.registrarActividad(payload).subscribe({
      next: res => {
        this.colaActividadesOffline = this.waterService.obtenerColaActividadesOffline();
        this.nuevaActividad.descripcion = '';
        if (res.offline) {
          this.mostrarAlerta(res.mensaje, 'warning');
        } else {
          this.cargarActividadesYReporte();
          this.mostrarAlerta(res.mensaje, 'success');
        }
      }
    });
  }

  generarCorteDiarioManual(): void {
    this.waterService.generarCorteReporteDiario(this.fechaReporteDiario, this.horaCorteReporte).subscribe({
      next: res => {
        this.cargarReporteDiario();
        this.cargarNotificaciones();
        this.mostrarAlerta(res.mensaje, 'success');
      }
    });
  }

  // =========================================================================
  // HU-12 y HU-13: PARCELAS, HISTORIAL DE CULTIVOS Y NOTAS DE PARCELAS
  // =========================================================================
  cargarParcelas(): void {
    this.waterService.obtenerParcelas().subscribe({
      next: lista => {
        this.parcelas = lista;
        if (this.parcelaSeleccionada) {
          this.parcelaSeleccionada = lista.find(p => p.id === this.parcelaSeleccionada!.id) || lista[0] || null;
        } else if (lista.length > 0) {
          this.parcelaSeleccionada = lista[0];
        }
      },
      error: () => {}
    });
  }

  seleccionarParcela(p: Parcela): void {
    this.parcelaSeleccionada = p;
  }

  guardarNuevaParcela(): void {
    if (!this.nuevaParcelaForm.nombre.trim()) {
      this.mostrarAlerta('El nombre de la parcela es obligatorio.', 'error');
      return;
    }
    this.waterService.crearParcela(this.nuevaParcelaForm).subscribe({
      next: res => {
        this.mostrarFormNuevaParcela = false;
        this.nuevaParcelaForm = { codigo: '', nombre: '', superficie_ha: 10, ubicacion: '' };
        this.cargarParcelas();
        this.mostrarAlerta(res.mensaje, 'success');
      }
    });
  }

  guardarNuevoCultivo(): void {
    if (!this.parcelaSeleccionada) return;
    if (
      !this.nuevoCultivoForm.nombre_cultivo.trim() ||
      !this.nuevoCultivoForm.fecha_inicio ||
      !this.nuevoCultivoForm.datos_ciclo.trim()
    ) {
      this.mostrarAlerta('Debe completar el nombre del cultivo, fecha de inicio y datos del ciclo.', 'error');
      return;
    }

    this.waterService
      .registrarCultivoEnParcela(this.parcelaSeleccionada.id, {
        ...this.nuevoCultivoForm,
        registrado_por: this.usuarioActual.nombre_completo
      })
      .subscribe({
        next: res => {
          this.nuevoCultivoForm = {
            nombre_cultivo: '',
            variedad: '',
            fecha_inicio: this.obtenerFechaHoy(),
            datos_ciclo: ''
          };
          this.cargarParcelas();
          this.mostrarAlerta(res.mensaje, 'success');
        },
        error: err => {
          this.mostrarAlerta(err?.error?.error || 'Error al registrar cultivo', 'error');
        }
      });
  }

  guardarNotaParcela(): void {
    if (!this.parcelaSeleccionada) return;
    if (!this.nuevaNotaParcelaTexto.trim()) {
      this.mostrarAlerta('Ingrese el contenido de la nota para la parcela.', 'warning');
      return;
    }

    this.waterService
      .agregarNotaAParcela(this.parcelaSeleccionada.id, {
        contenido: this.nuevaNotaParcelaTexto.trim(),
        usuario_id: this.usuarioActual.id,
        usuario_nombre: this.usuarioActual.nombre_completo
      })
      .subscribe({
        next: res => {
          this.nuevaNotaParcelaTexto = '';
          this.cargarParcelas();
          this.mostrarAlerta(res.mensaje, 'success');
        }
      });
  }

  // =========================================================================
  // HU-7, HU-8 y HU-9: COMPRAS, VENTAS, DEUDAS DE CLIENTES, ABONOS Y NOTAS
  // =========================================================================
  cargarFinanzasYDeudas(): void {
    this.waterService.obtenerCompras().subscribe({
      next: c => (this.compras = c),
      error: () => {}
    });
    this.waterService.obtenerVentas().subscribe({
      next: v => (this.ventas = v),
      error: () => {}
    });
    this.waterService.obtenerDeudasClientes().subscribe({
      next: d => (this.deudasClientes = d),
      error: () => {}
    });
    this.cargarNotificaciones();
  }

  recalcularTotalNuevaCompra(): void {
    const cant = Number(this.nuevaCompra.cantidad) || 0;
    const pu = Number(this.nuevaCompra.precio_unitario) || 0;
    this.nuevaCompra.monto_total = Number((cant * pu).toFixed(2));
    if (this.nuevaCompra.pagada_completamente) {
      this.nuevaCompra.monto_pagado = this.nuevaCompra.monto_total;
    }
  }

  alCambiarMontoTotalCompra(): void {
    if (this.nuevaCompra.pagada_completamente) {
      this.nuevaCompra.monto_pagado = this.nuevaCompra.monto_total;
    }
  }

  alCambiarTipoPagoCompra(): void {
    if (this.nuevaCompra.pagada_completamente) {
      this.nuevaCompra.monto_pagado = this.nuevaCompra.monto_total;
    } else {
      this.nuevaCompra.monto_pagado = 0;
    }
  }

  guardarCompra(): void {
    if (!this.nuevaCompra.producto_concepto.trim() || this.nuevaCompra.monto_total <= 0) {
      this.mostrarAlerta('Ingrese el producto/concepto de la compra y un importe total mayor a $0.', 'error');
      return;
    }

    this.waterService
      .crearCompra({
        ...this.nuevaCompra,
        creado_por: this.usuarioActual.id,
        registrado_por: this.usuarioActual.nombre_completo
      })
      .subscribe({
        next: res => {
          this.nuevaCompra = {
            producto_concepto: '',
            categoria_nombre: 'Fertilizantes e Insumos',
            proveedor_acreedor: '',
            cantidad: 1,
            unidad_medida: 'Tonelada',
            precio_unitario: 0,
            monto_total: 0,
            fecha_operacion: this.obtenerFechaHoy(),
            pagada_completamente: false,
            monto_pagado: 0,
            anotacion: ''
          };
          this.cargarFinanzasYDeudas();
          this.cargarReporteTransacciones();
          this.cargarComparacionPrecios();
          this.mostrarAlerta(res.mensaje, 'success');
        }
      });
  }

  guardarVenta(): void {
    if (!this.nuevaVenta.producto.trim() || !this.nuevaVenta.cliente.trim() || this.nuevaVenta.cantidad <= 0) {
      this.mostrarAlerta('Complete los datos de producto, cliente, cantidad y precio unitario.', 'error');
      return;
    }

    this.waterService
      .crearVenta({
        ...this.nuevaVenta,
        creado_por: this.usuarioActual.id,
        registrado_por: this.usuarioActual.nombre_completo
      })
      .subscribe({
        next: res => {
          this.nuevaVenta = {
            producto: 'Alfalfa Achicalada (Paca)',
            cliente: '',
            cantidad: 1,
            unidad_medida: 'Tonelada',
            precio_unitario: 4500,
            monto_cobrado: 0,
            anotacion: ''
          };
          this.cargarFinanzasYDeudas();
          this.cargarReporteTransacciones();
          this.cargarComparacionPrecios();
          this.mostrarAlerta(res.mensaje, 'success');
        }
      });
  }

  abrirDetalleTransaccion(tipo: 'COMPRA' | 'VENTA', item: any): void {
    this.tipoDetalleModal = tipo;
    this.transaccionDetalleModal = item;
    this.notaEditandoTexto = item.anotacion || '';
  }

  guardarNotaTransaccionModal(): void {
    if (!this.transaccionDetalleModal) return;
    const id = this.transaccionDetalleModal.id;
    const nota = this.notaEditandoTexto.trim() || null;

    const onSuccess = (res: { mensaje: string }) => {
      this.transaccionDetalleModal.anotacion = nota;
      this.cargarFinanzasYDeudas();
      this.cargarReporteTransacciones();
      this.mostrarAlerta(res.mensaje, 'success');
    };

    if (this.tipoDetalleModal === 'COMPRA') {
      this.waterService.actualizarNotaCompra(id, nota).subscribe({ next: onSuccess });
    } else {
      this.waterService.actualizarNotaVenta(id, nota).subscribe({ next: onSuccess });
    }
  }

  abrirModalAbono(tipo: 'COMPRA' | 'VENTA', item: any): void {
    this.tipoAbonoModal = tipo;
    this.itemParaAbono = item;
    this.montoAbonoInput = item.saldo_pendiente;
    this.metodoPagoAbonoInput = 'EFECTIVO';
    this.notaAbonoInput = '';
    this.modalAbonoVisible = true;
  }

  confirmarRegistroAbono(): void {
    if (!this.itemParaAbono || this.montoAbonoInput <= 0) {
      this.mostrarAlerta('Ingrese un monto de abono válido mayor a $0.', 'error');
      return;
    }

    const payload =
      this.tipoAbonoModal === 'VENTA'
        ? {
            tipo_flujo: 'INGRESO_VENTA' as const,
            venta_id: this.itemParaAbono.id,
            monto: this.montoAbonoInput,
            metodo_pago: this.metodoPagoAbonoInput,
            anotacion: this.notaAbonoInput,
            creado_por: this.usuarioActual.id,
            registrado_por: this.usuarioActual.nombre_completo
          }
        : {
            tipo_flujo: 'PAGO_COMPRA' as const,
            egreso_id: this.itemParaAbono.id,
            monto: this.montoAbonoInput,
            metodo_pago: this.metodoPagoAbonoInput,
            anotacion: this.notaAbonoInput,
            creado_por: this.usuarioActual.id,
            registrado_por: this.usuarioActual.nombre_completo
          };

    this.waterService.registrarAbono(payload).subscribe({
      next: res => {
        this.modalAbonoVisible = false;
        this.itemParaAbono = null;
        this.cargarFinanzasYDeudas();
        this.cargarReporteTransacciones();
        this.mostrarAlerta(res.mensaje, 'success');
      }
    });
  }

  // =========================================================================
  // HU-5: REPORTES DE TRANSACCIONES (DÍA Y RANGO DE FECHAS)
  // =========================================================================
  cambiarModoFiltroTransacciones(modo: 'dia' | 'rango'): void {
    this.filtroTransacciones.modo = modo;
    this.cargarReporteTransacciones();
  }

  cargarReporteTransacciones(): void {
    this.waterService.consultarTransacciones(this.filtroTransacciones).subscribe({
      next: rep => (this.reporteTransacciones = rep),
      error: () => {}
    });
  }

  // =========================================================================
  // HU-6: COMPARADOR DE PRECIOS POR PRODUCTO Y PERIODO
  // =========================================================================
  cargarComparacionPrecios(): void {
    this.waterService.compararPrecios(this.filtroPrecios).subscribe({
      next: res => {
        this.comparacionPrecios = res;
        if (res.productoSeleccionado) {
          this.filtroPrecios.producto = res.productoSeleccionado;
        }
      },
      error: () => {}
    });
  }

  // =========================================================================
  // NOTIFICACIONES DEL ADMINISTRADOR (HU-2, HU-7, HU-10)
  // =========================================================================
  cargarNotificaciones(): void {
    this.waterService.obtenerNotificaciones().subscribe({
      next: res => {
        this.notificaciones = res.notificaciones;
        this.notificacionesNoLeidas = res.noLeidas;
      },
      error: () => {}
    });
  }

  marcarLeida(n: Notificacion): void {
    this.waterService.marcarNotificacionLeida(n.id).subscribe({
      next: () => this.cargarNotificaciones()
    });
  }

  marcarTodasLeidas(): void {
    this.waterService.marcarTodasNotificacionesLeidas().subscribe({
      next: () => this.cargarNotificaciones()
    });
  }
}
