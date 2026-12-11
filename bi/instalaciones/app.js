/* =========================================================
   ETAPA 1 — LÓGICA BASE DE NAVEGACIÓN Y LAYOUT
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  // Inicializar íconos de Lucide
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // Referencias del DOM
  const sidebar = document.getElementById('sidebar');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const btnCollapseSidebar = document.getElementById('btnCollapseSidebar');
  const btnMobileMenu = document.getElementById('btnMobileMenu');
  const topbarTitle = document.getElementById('topbarTitle');
 const navItems = document.querySelectorAll('.nav-item[data-section]');
  const sections = document.querySelectorAll('.module-section');

  /* -------------------------------------------------------
     1. Cambio de sección desde el menú lateral
     ------------------------------------------------------- */
  function activateSection(sectionKey, title) {
    // Actualizar estado activo en el menú
    navItems.forEach((item) => {
      item.classList.toggle('active', item.dataset.section === sectionKey);
    });

    // Mostrar solo la sección correspondiente
    sections.forEach((section) => {
      section.classList.toggle('active', section.id === `section-${sectionKey}`);
    });

    // Actualizar título en la barra superior
    if (topbarTitle && title) {
      topbarTitle.textContent = title;
    }

    // Notificar cambio de sección al gestor de filtros globales
    GlobalFilters.setActiveSection(sectionKey);

    // Cerrar menú deslizable si está abierto en móvil
    closeMobileMenu();
  }

  navItems.forEach((item) => {
    item.addEventListener('click', () => {
      const sectionKey = item.dataset.section;
      const title = item.dataset.title;
      activateSection(sectionKey, title);
    });
  });

  /* -------------------------------------------------------
     2. Colapsar / expandir barra lateral (Desktop)
     ------------------------------------------------------- */
  if (btnCollapseSidebar) {
    btnCollapseSidebar.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
    });
  }

  /* -------------------------------------------------------
     3. Abrir / cerrar menú deslizable (Móvil)
     ------------------------------------------------------- */
  function openMobileMenu() {
    sidebar.classList.add('mobile-open');
    sidebarOverlay.classList.add('active');
  }

  function closeMobileMenu() {
    sidebar.classList.remove('mobile-open');
    sidebarOverlay.classList.remove('active');
  }

  if (btnMobileMenu) {
    btnMobileMenu.addEventListener('click', () => {
      if (sidebar.classList.contains('mobile-open')) {
        closeMobileMenu();
      } else {
        openMobileMenu();
      }
    });
  }

  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', closeMobileMenu);
  }

  /* -------------------------------------------------------
     4. Navegación global e inicialización de módulos
     ------------------------------------------------------- */
  window.AppNav = { activateSection };
  GlobalFilters.init();
  OrdenesModule.prepareData(); // Normaliza estados y enriquece las OT compartidas
  ClientesModule.init();
  CotizacionesModule.init();
  OrdenesModule.init();
  BodegaModule.init();
  DashboardModule.init();
});

/* =========================================================
   UTILIDADES DE FORMATO Y FECHAS (REUTILIZABLES)
   ========================================================= */
const SUCURSALES_MAP = {
  santiago: 'Casa Matriz — Santiago',
  valparaiso: 'Sucursal Valparaíso',
  concepcion: 'Sucursal Concepción',
  laserena: 'Sucursal La Serena',
};

function formatCLP(amount) {
  const num = Number(amount) || 0;
  return '$' + Math.round(num).toLocaleString('es-CL');
}

function formatVariacion(actual, base) {
  if (base === null || base === undefined || base === 0) {
    return { pct: null, label: 'Sin base', cls: 'delta-flat', arrow: '—' };
  }
  const pct = ((actual - base) / Math.abs(base)) * 100;
  const rounded = Math.round(pct * 10) / 10;
  if (rounded > 0) return { pct: rounded, label: `+${rounded}%`, cls: 'delta-up', arrow: '▲' };
  if (rounded < 0) return { pct: rounded, label: `${rounded}%`, cls: 'delta-down', arrow: '▼' };
  return { pct: 0, label: '0%', cls: 'delta-flat', arrow: '•' };
}

function parseChileanDate(dateStr) {
  if (!dateStr) return new Date(0);
  const [dd, mm, yyyy] = dateStr.split('-').map(Number);
  return new Date(yyyy, mm - 1, dd);
}

function formatDateTodayCL() {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function normalizeRut(rut) {
  return String(rut || '').toLowerCase().replace(/[^0-9k]/g, '');
}

function isDateInPeriod(dateStr, period) {
  if (!dateStr) return false;
  const date = parseChileanDate(dateStr);
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  if (period === 'mes-actual') {
    return date.getFullYear() === year && date.getMonth() === month;
  }
  if (period === 'mes-anterior') {
    const prev = new Date(year, month - 1, 1);
    return date.getFullYear() === prev.getFullYear() && date.getMonth() === prev.getMonth();
  }
  if (period === 'trimestre') {
    const start = new Date(year, month - 2, 1);
    const end = new Date(year, month + 1, 0, 23, 59, 59);
    return date >= start && date <= end;
  }
  if (period === 'anio') {
    return date.getFullYear() === year;
  }
  return true;
}

function formatDateObjCL(d) {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${d.getFullYear()}`;
}

function relDateCL(offsetDays) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return formatDateObjCL(d);
}

function isoToCL(isoStr) {
  if (!isoStr) return '';
  const [yyyy, mm, dd] = isoStr.split('-');
  return `${dd}-${mm}-${yyyy}`;
}

function clToIso(clStr) {
  if (!clStr) return '';
  const [dd, mm, yyyy] = clStr.split('-');
  return `${yyyy}-${mm}-${dd}`;
}

/* Normalización única de estados de OT para todo el sistema */
const OT_ESTADOS = ['Programada', 'En ejecución', 'En pausa', 'Completada', 'Cerrada/Facturada'];

function normalizeOtEstado(raw) {
  if (raw === 'En proceso') return 'En ejecución';
  if (raw === 'Entregada') return 'Completada';
  if (OT_ESTADOS.includes(raw)) return raw;
  return 'Programada';
}

function getOtEstadoClass(estado) {
  const est = normalizeOtEstado(estado);
  const map = {
    Programada: 'state-programada',
    'En ejecución': 'state-ejecucion',
    'En pausa': 'state-pausa',
    Completada: 'state-completada',
    'Cerrada/Facturada': 'state-cerrada',
  };
  return map[est] || 'state-programada';
}

function getOtEstadoBadge(estado) {
  const est = normalizeOtEstado(estado);
  const map = {
    Programada: 'badge-ot-programada',
    'En ejecución': 'badge-ot-ejecucion',
    'En pausa': 'badge-ot-pausa',
    Completada: 'badge-ot-completada',
    'Cerrada/Facturada': 'badge-ot-cerrada',
  };
  return `<span class="badge ${map[est] || 'badge-ot-programada'}">${est}</span>`;
}

function isOtOverdue(ot) {
  const est = normalizeOtEstado(ot.estado);
  if (est === 'Completada' || est === 'Cerrada/Facturada') return false;
  const end = parseChileanDate(ot.fechaTermino || ot.fecha);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return end < today;
}

function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

/* =========================================================
   GESTOR REUTILIZABLE DE FILTROS GLOBALES (TOPBAR)
   ========================================================= */
const GlobalFilters = (() => {
  const state = {
    search: '',
    branch: 'todas',
    period: 'mes-actual',
    activeSection: 'dashboard',
  };

  const subscribers = [];

  function notify() {
    subscribers.forEach((cb) => cb({ ...state }));
  }

  function init() {
    const searchInput = document.getElementById('globalSearchInput');
    const branchSelect = document.getElementById('branchSelect');
    const periodSelect = document.getElementById('periodSelect');

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.search = e.target.value.trim();
        notify();
      });
    }

    if (branchSelect) {
      state.branch = branchSelect.value;
      branchSelect.addEventListener('change', (e) => {
        state.branch = e.target.value;
        notify();
      });
    }

    if (periodSelect) {
      state.period = periodSelect.value;
      periodSelect.addEventListener('change', (e) => {
        state.period = e.target.value;
        notify();
      });
    }
  }

  function subscribe(callback) {
    subscribers.push(callback);
  }

  function setActiveSection(sectionKey) {
    state.activeSection = sectionKey;
    notify();
  }

  function getState() {
    return { ...state };
  }

  return { init, subscribe, setActiveSection, getState };
})();

/* =========================================================
   BLOQUE DE DATOS FICTICIOS — MÓDULO CLIENTES
   (Separado para facilitar reemplazo posterior por API/backend)
   ========================================================= */
const CLIENTES_MOCK_DATA = [
  // 1. CLIENTE COMPLETO (Agrícola, Santiago, Con deuda)
  {
    id: 'CLI-001',
    nombre: 'Agrícola Valle del Maipo SpA',
    rut: '76.412.890-3',
    tipo: 'Agrícola',
    sucursal: 'santiago',
    vendedor: 'Camila Fuentes',
    lineaNegocio: 'Ambos',
    estado: 'Con deuda',
    comuna: 'Pirque',
    direccion: 'Camino El Principal Km 6, Parcela 14',
    contacto: { telefono: '+56 9 8412 5530', email: 'operaciones@valledelmaipo.cl' },
    ubicacionesMeta: {
      'Fundo Santa Rosa - Pozo 1': { profundidad: '85 m', equipoInstalado: 'Bomba sumergible Pedrollo 7.5 HP', caudal: '14 L/s' },
      'Fundo Santa Rosa - Pozo 2': { profundidad: '110 m', equipoInstalado: 'Bomba sumergible Franklin 10 HP', caudal: '18 L/s' },
      'Packing Central': { profundidad: 'N/A (Sala de bombas)', equipoInstalado: 'Sistema hidroneumático doble 5 HP', caudal: '9 L/s' },
    },
    ots: [
      {
        id: 'OT-2026-0412',
        fecha: '08-12-2026',
        fechaTermino: '09-12-2026',
        categoria: 'servicios',
        tipo: 'Mantención preventiva',
        ubicacion: 'Fundo Santa Rosa - Pozo 1',
        equipo: 'Bomba sumergible Pedrollo 7.5 HP',
        estado: 'Completada',
        monto: 480000,
        sucursal: 'santiago',
        tecnicos: 'Luis Morales, Rodrigo Pérez',
        supervisor: 'Andrés Rojas',
        descripcion: 'Revisión de aislamiento eléctrico, limpieza de tablero de comando y medición de caudal y nivel dinámico.',
        materiales: [
          { nombre: 'Kit sellos y o-rings 4"', cantidad: 1, precioUnitario: 65000 },
          { nombre: 'Contactor trifásico 25A', cantidad: 1, precioUnitario: 48000 },
          { nombre: 'Mano de obra cuadrilla técnica', cantidad: 1, precioUnitario: 367000 },
        ],
        notas: [
          { fecha: '09-12-2026', autor: 'Luis Morales', texto: 'Nivel freático estable en 32 m. Se recomienda cambiar cable sumergible en próxima revisión.' },
        ],
      },
      {
        id: 'OT-2026-0398',
        fecha: '02-12-2026',
        fechaTermino: '02-12-2026',
        categoria: 'productos',
        tipo: 'Compra de productos',
        ubicacion: 'Packing Central',
        equipo: 'Sistema hidroneumático doble 5 HP',
        estado: 'Entregada',
        monto: 320000,
        sucursal: 'santiago',
        tecnicos: 'Despacho Bodega Santiago',
        supervisor: 'Camila Fuentes',
        descripcion: 'Venta y despacho de filtros de anillas y válvulas de retención para línea de lavado.',
        materiales: [
          { nombre: 'Filtro de anillas 2" 120 mesh', cantidad: 2, precioUnitario: 95000 },
          { nombre: 'Válvula de retención bronce 2"', cantidad: 2, precioUnitario: 65000 },
        ],
        notas: [
          { fecha: '02-12-2026', autor: 'Camila Fuentes', texto: 'Retirado en mesón por encargado de packing.' },
        ],
      },
      {
        id: 'OT-2026-0365',
        fecha: '18-11-2026',
        fechaTermino: '21-11-2026',
        categoria: 'servicios',
        tipo: 'Instalación de equipo',
        ubicacion: 'Fundo Santa Rosa - Pozo 2',
        equipo: 'Bomba sumergible Franklin 10 HP',
        estado: 'Completada',
        monto: 2450000,
        sucursal: 'santiago',
        tecnicos: 'Luis Morales, Jorge Araya, Matías Silva',
        supervisor: 'Andrés Rojas',
        descripcion: 'Montaje de electrobomba sumergible 10 HP, columna HDPE 3" y puesta en marcha con variador de frecuencia.',
        materiales: [
          { nombre: 'Bomba sumergible Franklin 10 HP', cantidad: 1, precioUnitario: 1450000 },
          { nombre: 'Tubería HDPE PN10 90mm (tramo 6m)', cantidad: 12, precioUnitario: 35000 },
          { nombre: 'Variador de frecuencia 10 HP', cantidad: 1, precioUnitario: 580000 },
        ],
        notas: [
          { fecha: '21-11-2026', autor: 'Andrés Rojas', texto: 'Prueba de bombeo 6 horas sin novedades. Acta firmada por administrador.' },
        ],
      },
      {
        id: 'OT-2026-0340',
        fecha: '05-11-2026',
        fechaTermino: '06-11-2026',
        categoria: 'servicios',
        tipo: 'Reparación de tablero',
        ubicacion: 'Packing Central',
        equipo: 'Tablero control variador 5 HP',
        estado: 'Completada',
        monto: 290000,
        sucursal: 'santiago',
        tecnicos: 'Rodrigo Pérez',
        supervisor: 'Andrés Rojas',
        descripcion: 'Reemplazo de relé de protección por falla de fase y recalibración de presostatos.',
        materiales: [
          { nombre: 'Relé protector de voltaje trifásico', cantidad: 1, precioUnitario: 110000 },
          { nombre: 'Presostato industrial 2-10 bar', cantidad: 2, precioUnitario: 45000 },
          { nombre: 'Servicio técnico eléctrico', cantidad: 1, precioUnitario: 90000 },
        ],
        notas: [],
      },
      {
        id: 'OT-2026-0288',
        fecha: '14-10-2026',
        fechaTermino: '24-10-2026',
        categoria: 'servicios',
        tipo: 'Excavación de pozo',
        ubicacion: 'Fundo Santa Rosa - Pozo 2',
        equipo: 'Perforadora rotativa HP-300',
        estado: 'Completada',
        monto: 6800000,
        sucursal: 'santiago',
        tecnicos: 'Cuadrilla Perforación #1',
        supervisor: 'Andrés Rojas',
        descripcion: 'Perforación de pozo profundo a 110 metros, entubación acero 8", engravillado y desarrollo con aire comprimido.',
        materiales: [
          { nombre: 'Metro lineal perforación + entubación 8"', cantidad: 110, precioUnitario: 52000 },
          { nombre: 'Grava seleccionada (m³)', cantidad: 12, precioUnitario: 45000 },
          { nombre: 'Prueba de bombeo 24h', cantidad: 1, precioUnitario: 540000 },
        ],
        notas: [
          { fecha: '24-10-2026', autor: 'Andrés Rojas', texto: 'Caudal medido de 18 L/s con abatimiento controlado.' },
        ],
      },
      {
        id: 'OT-2026-0210',
        fecha: '12-08-2026',
        fechaTermino: '12-08-2026',
        categoria: 'servicios',
        tipo: 'Limpieza y aforo de pozo',
        ubicacion: 'Fundo Santa Rosa - Pozo 1',
        equipo: 'Bomba sumergible Pedrollo 7.5 HP',
        estado: 'Completada',
        monto: 620000,
        sucursal: 'santiago',
        tecnicos: 'Luis Morales, Jorge Araya',
        supervisor: 'Andrés Rojas',
        descripcion: 'Limpieza de sedimentos con air-lift y verificación de rendimiento hidráulico.',
        materiales: [
          { nombre: 'Servicio compresor air-lift jornada', cantidad: 1, precioUnitario: 620000 },
        ],
        notas: [],
      },
    ],
    facturas: [
      { id: 'FAC-1042', fecha: '25-10-2026', otIds: ['OT-2026-0288'], monto: 6800000, estado: 'Pagada' },
      { id: 'FAC-1068', fecha: '22-11-2026', otIds: ['OT-2026-0365', 'OT-2026-0340'], monto: 2740000, estado: 'Parcial' },
      { id: 'FAC-1091', fecha: '09-12-2026', otIds: ['OT-2026-0412', 'OT-2026-0398'], monto: 800000, estado: 'Pendiente' },
      { id: 'FAC-0985', fecha: '15-08-2026', otIds: ['OT-2026-0210'], monto: 620000, estado: 'Vencida' },
    ],
    pagos: [
      {
        id: 'PAG-501',
        fecha: '30-10-2026',
        medio: 'Transferencia bancaria',
        monto: 6800000,
        imputaciones: [{ facturaId: 'FAC-1042', monto: 6800000 }],
      },
      {
        id: 'PAG-528',
        fecha: '01-12-2026',
        medio: 'Transferencia bancaria',
        monto: 2000000,
        imputaciones: [
          { facturaId: 'FAC-1068', monto: 1700000 },
          { facturaId: 'FAC-0985', monto: 200000 },
        ],
        // Saldo sin imputar: $100.000
      },
    ],
    notas: [
      { id: 'NOT-1', fecha: '09-12-2026', tipo: 'Llamada', autor: 'Camila Fuentes', texto: 'Cliente confirma programación de pago del saldo de FAC-1068 para el 15-12-2026.' },
      { id: 'NOT-2', fecha: '24-11-2026', tipo: 'Visita', autor: 'Andrés Rojas', texto: 'Visita técnica a Pozo 2; cliente evalúa cotizar telemetría para ambos pozos en Q1 2027.' },
      { id: 'NOT-3', fecha: '15-10-2026', tipo: 'Recordatorio', autor: 'Camila Fuentes', texto: 'Enviar certificado de prueba de bombeo para trámite DGA.' },
    ],
  },

  // 2. CLIENTE COMPLETO (Institución/Comunidad, Valparaíso, Activo)
  {
    id: 'CLI-002',
    nombre: 'APR Las Vertientes de Quillota',
    rut: '65.198.440-7',
    tipo: 'Institución/Comunidad',
    sucursal: 'valparaiso',
    vendedor: 'Marcelo Díaz',
    lineaNegocio: 'Ambos',
    estado: 'Activo',
    comuna: 'Quillota',
    direccion: 'Av. Condell 1420, Sector San Pedro',
    contacto: { telefono: '+56 9 7723 1904', email: 'directorio@aprvertientes.cl' },
    ubicacionesMeta: {
      'Estación de Bombeo Norte': { profundidad: '72 m', equipoInstalado: 'Bomba Grundfos SP 15 HP', caudal: '16 L/s' },
      'Estanque Elevado Sector Alto': { profundidad: 'N/A (Estanque 100 m³)', equipoInstalado: 'Dosificador de cloro Grundfos DDA', caudal: '12 L/s' },
    },
    ots: [
      {
        id: 'OT-2026-0410',
        fecha: '06-12-2026',
        fechaTermino: '06-12-2026',
        categoria: 'servicios',
        tipo: 'Mantención correctiva',
        ubicacion: 'Estanque Elevado Sector Alto',
        equipo: 'Dosificador de cloro Grundfos DDA',
        estado: 'Completada',
        monto: 340000,
        sucursal: 'valparaiso',
        tecnicos: 'Cristian Soto',
        supervisor: 'Marcelo Díaz',
        descripcion: 'Cambio de membrana dosificadora y calibración de inyección proporcional.',
        materiales: [
          { nombre: 'Kit cabezal y membrana DDA', cantidad: 1, precioUnitario: 185000 },
          { nombre: 'Servicio técnico especializado', cantidad: 1, precioUnitario: 155000 },
        ],
        notas: [],
      },
      {
        id: 'OT-2026-0389',
        fecha: '28-11-2026',
        fechaTermino: '28-11-2026',
        categoria: 'productos',
        tipo: 'Compra de productos',
        ubicacion: 'Estanque Elevado Sector Alto',
        equipo: 'Dosificador de cloro Grundfos DDA',
        estado: 'Entregada',
        monto: 215000,
        sucursal: 'valparaiso',
        tecnicos: 'Despacho Valparaíso',
        supervisor: 'Marcelo Díaz',
        descripcion: 'Suministro mensual de hipoclorito y medidor de cloro libre digital.',
        materiales: [
          { nombre: 'Fotómetro portátil cloro libre', cantidad: 1, precioUnitario: 165000 },
          { nombre: 'Bidón hipoclorito 20L', cantidad: 2, precioUnitario: 25000 },
        ],
        notas: [],
      },
      {
        id: 'OT-2026-0351',
        fecha: '10-11-2026',
        fechaTermino: '11-11-2026',
        categoria: 'servicios',
        tipo: 'Mantención preventiva',
        ubicacion: 'Estación de Bombeo Norte',
        equipo: 'Bomba Grundfos SP 15 HP',
        estado: 'Completada',
        monto: 520000,
        sucursal: 'valparaiso',
        tecnicos: 'Cristian Soto, Felipe Navarro',
        supervisor: 'Marcelo Díaz',
        descripcion: 'Inspección de tablero eléctrico, chequeo de consumo por fase y limpieza de válvula ventosa.',
        materiales: [
          { nombre: 'Válvula ventosa trifuncional 2"', cantidad: 1, precioUnitario: 140000 },
          { nombre: 'Mano de obra y pruebas', cantidad: 1, precioUnitario: 380000 },
        ],
        notas: [],
      },
      {
        id: 'OT-2026-0312',
        fecha: '19-10-2026',
        fechaTermino: '19-10-2026',
        categoria: 'servicios',
        tipo: 'Instalación de telemetría',
        ubicacion: 'Estación de Bombeo Norte',
        equipo: 'Sensor de nivel ultrasónico',
        estado: 'Completada',
        monto: 890000,
        sucursal: 'valparaiso',
        tecnicos: 'Felipe Navarro',
        supervisor: 'Marcelo Díaz',
        descripcion: 'Instalación de sonda piezométrica y enlace remoto con estanque elevado.',
        materiales: [
          { nombre: 'Sonda nivel sumergible 4-20mA', cantidad: 1, precioUnitario: 420000 },
          { nombre: 'Módulo telemetría GSM', cantidad: 1, precioUnitario: 320000 },
          { nombre: 'Instalación y configuración', cantidad: 1, precioUnitario: 150000 },
        ],
        notas: [],
      },
      {
        id: 'OT-2026-0260',
        fecha: '08-09-2026',
        fechaTermino: '09-09-2026',
        categoria: 'servicios',
        tipo: 'Mantención preventiva',
        ubicacion: 'Estación de Bombeo Norte',
        equipo: 'Bomba Grundfos SP 15 HP',
        estado: 'Completada',
        monto: 450000,
        sucursal: 'valparaiso',
        tecnicos: 'Cristian Soto',
        supervisor: 'Marcelo Díaz',
        descripcion: 'Mantenimiento semestral de bomba principal y respaldo.',
        materiales: [{ nombre: 'Servicio mantención semestral', cantidad: 1, precioUnitario: 450000 }],
        notas: [],
      },
    ],
    facturas: [
      { id: 'FAC-2011', fecha: '10-09-2026', otIds: ['OT-2026-0260'], monto: 450000, estado: 'Pagada' },
      { id: 'FAC-2045', fecha: '21-10-2026', otIds: ['OT-2026-0312'], monto: 890000, estado: 'Pagada' },
      { id: 'FAC-2079', fecha: '29-11-2026', otIds: ['OT-2026-0351', 'OT-2026-0389'], monto: 735000, estado: 'Pagada' },
      { id: 'FAC-2104', fecha: '07-12-2026', otIds: ['OT-2026-0410'], monto: 340000, estado: 'Pagada' },
    ],
    pagos: [
      {
        id: 'PAG-610',
        fecha: '25-10-2026',
        medio: 'Transferencia bancaria',
        monto: 1340000,
        imputaciones: [
          { facturaId: 'FAC-2011', monto: 450000 },
          { facturaId: 'FAC-2045', monto: 890000 },
        ],
      },
      {
        id: 'PAG-642',
        fecha: '08-12-2026',
        medio: 'Transferencia bancaria',
        monto: 1075000,
        imputaciones: [
          { facturaId: 'FAC-2079', monto: 735000 },
          { facturaId: 'FAC-2104', monto: 340000 },
        ],
      },
    ],
    notas: [
      { id: 'NOT-201', fecha: '07-12-2026', tipo: 'Llamada', autor: 'Marcelo Díaz', texto: 'Presidenta del APR agradece rapidez en reparación del dosificador.' },
      { id: 'NOT-202', fecha: '12-11-2026', tipo: 'Recordatorio', autor: 'Marcelo Díaz', texto: 'Renovar contrato de mantención anual en febrero 2027.' },
    ],
  },

  // 3. CLIENTE COMPLETO (Constructora, Concepción, Con deuda)
  {
    id: 'CLI-003',
    nombre: 'Constructora Biobío Sur Ltda.',
    rut: '77.820.115-9',
    tipo: 'Constructora',
    sucursal: 'concepcion',
    vendedor: 'Ignacio Vera',
    lineaNegocio: 'Servicios',
    estado: 'Con deuda',
    comuna: 'San Pedro de la Paz',
    direccion: 'Av. Pedro Aguirre Cerda 890',
    contacto: { telefono: '+56 9 6340 8812', email: 'abastecimiento@biobiosur.cl' },
    ubicacionesMeta: {
      'Obra Loteo San Pedro': { profundidad: '45 m', equipoInstalado: 'Sistema agotamiento napa 2x5 HP', caudal: '22 L/s' },
      'Planta Áridos Coronel': { profundidad: '60 m', equipoInstalado: 'Bomba centrífuga KSB 15 HP', caudal: '25 L/s' },
    },
    ots: [
      {
        id: 'OT-2026-0415',
        fecha: '10-12-2026',
        fechaTermino: '11-12-2026',
        categoria: 'servicios',
        tipo: 'Instalación de equipo',
        ubicacion: 'Obra Loteo San Pedro',
        equipo: 'Sistema agotamiento napa 2x5 HP',
        estado: 'En proceso',
        monto: 1650000,
        sucursal: 'concepcion',
        tecnicos: 'Pedro Alarcón, Daniel Ruiz',
        supervisor: 'Ignacio Vera',
        descripcion: 'Instalación de punteras y bombas de agotamiento para excavación de fundaciones.',
        materiales: [
          { nombre: 'Bomba sumergible drenaje 5 HP', cantidad: 2, precioUnitario: 590000 },
          { nombre: 'Manguera plana descarga 3" (50m)', cantidad: 2, precioUnitario: 110000 },
          { nombre: 'Instalación en faena', cantidad: 1, precioUnitario: 250000 },
        ],
        notas: [
          { fecha: '10-12-2026', autor: 'Pedro Alarcón', texto: 'Equipos instalados; falta conexión definitiva del generador de obra.' },
        ],
      },
      {
        id: 'OT-2026-0377',
        fecha: '20-11-2026',
        fechaTermino: '21-11-2026',
        categoria: 'servicios',
        tipo: 'Mantención correctiva',
        ubicacion: 'Planta Áridos Coronel',
        equipo: 'Bomba centrífuga KSB 15 HP',
        estado: 'Completada',
        monto: 940000,
        sucursal: 'concepcion',
        tecnicos: 'Pedro Alarcón',
        supervisor: 'Ignacio Vera',
        descripcion: 'Cambio de impulsor desgastado por abrasión y sello mecánico carburo de silicio.',
        materiales: [
          { nombre: 'Impulsor bronce KSB', cantidad: 1, precioUnitario: 480000 },
          { nombre: 'Sello mecánico SiC 38mm', cantidad: 1, precioUnitario: 160000 },
          { nombre: 'Mano de obra taller y montaje', cantidad: 1, precioUnitario: 300000 },
        ],
        notas: [],
      },
      {
        id: 'OT-2026-0330',
        fecha: '28-10-2026',
        fechaTermino: '30-10-2026',
        categoria: 'servicios',
        tipo: 'Excavación de pozo',
        ubicacion: 'Obra Loteo San Pedro',
        equipo: 'Perforadora HP-180',
        estado: 'Completada',
        monto: 3100000,
        sucursal: 'concepcion',
        tecnicos: 'Cuadrilla Sur #2',
        supervisor: 'Ignacio Vera',
        descripcion: 'Pozo de monitoreo y abastecimiento de agua de faena 45 m.',
        materiales: [{ nombre: 'Perforación y habilitación 45m', cantidad: 1, precioUnitario: 3100000 }],
        notas: [],
      },
      {
        id: 'OT-2026-0318',
        fecha: '15-10-2026',
        fechaTermino: '15-10-2026',
        categoria: 'productos',
        tipo: 'Compra de productos',
        ubicacion: 'Planta Áridos Coronel',
        equipo: 'Bomba centrífuga KSB 15 HP',
        estado: 'Entregada',
        monto: 280000,
        sucursal: 'concepcion',
        tecnicos: 'Bodega Concepción',
        supervisor: 'Ignacio Vera',
        descripcion: 'Manómetros glicerina y acoples rápidos Bauer 4".',
        materiales: [
          { nombre: 'Acople rápido Bauer 4" juego', cantidad: 4, precioUnitario: 55000 },
          { nombre: 'Manómetro glicerina 0-16 bar', cantidad: 2, precioUnitario: 30000 },
        ],
        notas: [],
      },
    ],
    facturas: [
      { id: 'FAC-3012', fecha: '31-10-2026', otIds: ['OT-2026-0330', 'OT-2026-0318'], monto: 3380000, estado: 'Pagada' },
      { id: 'FAC-3044', fecha: '22-11-2026', otIds: ['OT-2026-0377'], monto: 940000, estado: 'Vencida' },
      { id: 'FAC-3080', fecha: '10-12-2026', otIds: ['OT-2026-0415'], monto: 1650000, estado: 'Pendiente' },
    ],
    pagos: [
      {
        id: 'PAG-705',
        fecha: '15-11-2026',
        medio: 'Cheque a 30 días',
        monto: 3380000,
        imputaciones: [{ facturaId: 'FAC-3012', monto: 3380000 }],
      },
    ],
    notas: [
      { id: 'NOT-301', fecha: '08-12-2026', tipo: 'Llamada', autor: 'Ignacio Vera', texto: 'Se envió estado de cuenta por FAC-3044 vencida a tesorería.' },
    ],
  },

  // 4 a 12: CLIENTES CON DATOS LIVIANOS (1 a 3 OT)
  {
    id: 'CLI-004',
    nombre: 'Viña Elqui Dorado S.A.',
    rut: '96.710.320-1',
    tipo: 'Agrícola',
    sucursal: 'laserena',
    vendedor: 'Paula Araya',
    lineaNegocio: 'Ambos',
    estado: 'Activo',
    comuna: 'Ovalle',
    direccion: 'Ruta D-43 Km 18, Sector El Palqui',
    contacto: { telefono: '+56 9 9120 4411', email: 'riego@elquidorado.cl' },
    ubicacionesMeta: {
      'Sector Cuartel 4': { profundidad: '95 m', equipoInstalado: 'Bomba solar Lorentz 7.5 HP', caudal: '11 L/s' },
    },
    ots: [
      {
        id: 'OT-2026-0404',
        fecha: '04-12-2026',
        fechaTermino: '05-12-2026',
        categoria: 'servicios',
        tipo: 'Mantención preventiva',
        ubicacion: 'Sector Cuartel 4',
        equipo: 'Bomba solar Lorentz 7.5 HP',
        estado: 'Completada',
        monto: 540000,
        sucursal: 'laserena',
        tecnicos: 'Héctor Gómez',
        supervisor: 'Paula Araya',
        descripcion: 'Limpieza de arreglo fotovoltaico y revisión de controlador MPPT.',
        materiales: [{ nombre: 'Servicio mantención bombeo solar', cantidad: 1, precioUnitario: 540000 }],
        notas: [],
      },
    ],
    facturas: [
      { id: 'FAC-4018', fecha: '05-12-2026', otIds: ['OT-2026-0404'], monto: 540000, estado: 'Pagada' },
    ],
    pagos: [
      { id: 'PAG-801', fecha: '09-12-2026', medio: 'Transferencia bancaria', monto: 540000, imputaciones: [{ facturaId: 'FAC-4018', monto: 540000 }] },
    ],
    notas: [],
  },
  {
    id: 'CLI-005',
    nombre: 'Alimentos Procesados del Sur S.A.',
    rut: '76.905.112-4',
    tipo: 'Empresa/Industria',
    sucursal: 'concepcion',
    vendedor: 'Ignacio Vera',
    lineaNegocio: 'Servicios',
    estado: 'Activo',
    comuna: 'Coronel',
    direccion: 'Parque Industrial Escuadrón, Sitio 22',
    contacto: { telefono: '+56 41 275 8890', email: 'mantencion@alimentosdelsur.cl' },
    ubicacionesMeta: {
      'Planta Tratamiento RILES': { profundidad: 'N/A', equipoInstalado: 'Planta ósmosis inversa 20 m³/h', caudal: '5.5 L/s' },
    },
    ots: [
      {
        id: 'OT-2026-0392',
        fecha: '01-12-2026',
        fechaTermino: '02-12-2026',
        categoria: 'servicios',
        tipo: 'Cambio de membranas',
        ubicacion: 'Planta Tratamiento RILES',
        equipo: 'Planta ósmosis inversa 20 m³/h',
        estado: 'Completada',
        monto: 1850000,
        sucursal: 'concepcion',
        tecnicos: 'Pedro Alarcón, Daniel Ruiz',
        supervisor: 'Ignacio Vera',
        descripcion: 'Reemplazo de 4 membranas 8040 y sanitización química.',
        materiales: [{ nombre: 'Membrana RO 8040', cantidad: 4, precioUnitario: 380000 }, { nombre: 'Servicio instalación', cantidad: 1, precioUnitario: 330000 }],
        notas: [],
      },
    ],
    facturas: [
      { id: 'FAC-3071', fecha: '03-12-2026', otIds: ['OT-2026-0392'], monto: 1850000, estado: 'Pagada' },
    ],
    pagos: [
      { id: 'PAG-720', fecha: '06-12-2026', medio: 'Transferencia bancaria', monto: 1850000, imputaciones: [{ facturaId: 'FAC-3071', monto: 1850000 }] },
    ],
    notas: [],
  },
  {
    id: 'CLI-006',
    nombre: 'Carlos Eduardo Muñoz Tapia',
    rut: '12.489.302-5',
    tipo: 'Particular',
    sucursal: 'santiago',
    vendedor: 'Camila Fuentes',
    lineaNegocio: 'Productos',
    estado: 'Activo',
    comuna: 'Colina',
    direccion: 'Parcela 8, Condominio Las Brisas',
    contacto: { telefono: '+56 9 9841 2201', email: 'cmunoz.tapia@gmail.com' },
    ubicacionesMeta: {
      'Parcela Chicureo': { profundidad: '55 m', equipoInstalado: 'Bomba sumergible 2 HP + estanque 300L', caudal: '2.5 L/s' },
    },
    ots: [
      {
        id: 'OT-2026-0381',
        fecha: '24-11-2026',
        fechaTermino: '24-11-2026',
        categoria: 'productos',
        tipo: 'Compra de productos',
        ubicacion: 'Parcela Chicureo',
        equipo: 'Estanque hidroneumático 300L',
        estado: 'Entregada',
        monto: 390000,
        sucursal: 'santiago',
        tecnicos: 'Despacho Santiago',
        supervisor: 'Camila Fuentes',
        descripcion: 'Venta de estanque hidroneumático vertical 300L con membrana intercambiable.',
        materiales: [{ nombre: 'Estanque hidroneumático 300L', cantidad: 1, precioUnitario: 390000 }],
        notas: [],
      },
    ],
    facturas: [
      { id: 'FAC-1075', fecha: '24-11-2026', otIds: ['OT-2026-0381'], monto: 390000, estado: 'Pagada' },
    ],
    pagos: [
      { id: 'PAG-522', fecha: '24-11-2026', medio: 'Tarjeta de débito', monto: 390000, imputaciones: [{ facturaId: 'FAC-1075', monto: 390000 }] },
    ],
    notas: [],
  },
  {
    id: 'CLI-007',
    nombre: 'Frutícola San Vicente Ltda.',
    rut: '78.114.550-2',
    tipo: 'Agrícola',
    sucursal: 'santiago',
    vendedor: 'Camila Fuentes',
    lineaNegocio: 'Servicios',
    estado: 'Con deuda',
    comuna: 'Melipilla',
    direccion: 'Camino Bollenar Km 9',
    contacto: { telefono: '+56 9 8234 9011', email: 'administracion@fruticolasv.cl' },
    ubicacionesMeta: {
      'Pozo Principal': { profundidad: '90 m', equipoInstalado: 'Bomba 12.5 HP', caudal: '15 L/s' },
    },
    ots: [
      {
        id: 'OT-2026-0359',
        fecha: '14-11-2026',
        fechaTermino: '15-11-2026',
        categoria: 'servicios',
        tipo: 'Extracción y rebobinado',
        ubicacion: 'Pozo Principal',
        equipo: 'Bomba 12.5 HP',
        estado: 'Completada',
        monto: 1420000,
        sucursal: 'santiago',
        tecnicos: 'Luis Morales',
        supervisor: 'Andrés Rojas',
        descripcion: 'Extracción de columna, cambio de motor sumergible 12.5 HP y reinstalación.',
        materiales: [{ nombre: 'Motor sumergible 12.5 HP 380V', cantidad: 1, precioUnitario: 980000 }, { nombre: 'Grúa y maniobra extracción', cantidad: 1, precioUnitario: 440000 }],
        notas: [],
      },
    ],
    facturas: [
      { id: 'FAC-1062', fecha: '16-11-2026', otIds: ['OT-2026-0359'], monto: 1420000, estado: 'Vencida' },
    ],
    pagos: [],
    notas: [],
  },
  {
    id: 'CLI-008',
    nombre: 'Hotel Costa Serena SpA',
    rut: '76.332.980-8',
    tipo: 'Empresa/Industria',
    sucursal: 'laserena',
    vendedor: 'Paula Araya',
    lineaNegocio: 'Ambos',
    estado: 'Activo',
    comuna: 'Coquimbo',
    direccion: 'Av. del Mar 4150',
    contacto: { telefono: '+56 51 244 1200', email: 'ingenieria@hotelcostaserena.cl' },
    ubicacionesMeta: {
      'Sala de Bombas Subterráneo': { profundidad: 'N/A', equipoInstalado: 'Grupo presión constante 3 bombas', caudal: '8 L/s' },
    },
    ots: [
      {
        id: 'OT-2026-0302',
        fecha: '11-10-2026',
        fechaTermino: '11-10-2026',
        categoria: 'servicios',
        tipo: 'Mantención preventiva',
        ubicacion: 'Sala de Bombas Subterráneo',
        equipo: 'Grupo presión constante 3 bombas',
        estado: 'Completada',
        monto: 410000,
        sucursal: 'laserena',
        tecnicos: 'Héctor Gómez',
        supervisor: 'Paula Araya',
        descripcion: 'Calibración de transductores de presión y alternancia automática.',
        materiales: [{ nombre: 'Mantención grupo presión constante', cantidad: 1, precioUnitario: 410000 }],
        notas: [],
      },
    ],
    facturas: [
      { id: 'FAC-4005', fecha: '12-10-2026', otIds: ['OT-2026-0302'], monto: 410000, estado: 'Pagada' },
    ],
    pagos: [
      { id: 'PAG-790', fecha: '20-10-2026', medio: 'Transferencia bancaria', monto: 410000, imputaciones: [{ facturaId: 'FAC-4005', monto: 410000 }] },
    ],
    notas: [],
  },
  {
    id: 'CLI-009',
    nombre: 'Junta de Vecinos Lo Vásquez',
    rut: '65.411.209-0',
    tipo: 'Institución/Comunidad',
    sucursal: 'valparaiso',
    vendedor: 'Marcelo Díaz',
    lineaNegocio: 'Servicios',
    estado: 'Activo',
    comuna: 'Casablanca',
    direccion: 'Camino Antiguo Valparaíso s/n',
    contacto: { telefono: '+56 9 7510 6633', email: 'jjvv.lovasquez@gmail.com' },
    ubicacionesMeta: {
      'Sede Comunitaria': { profundidad: '40 m', equipoInstalado: 'Bomba sumergible 3 HP', caudal: '3.5 L/s' },
    },
    ots: [
      {
        id: 'OT-2026-0408',
        fecha: '05-12-2026',
        fechaTermino: '05-12-2026',
        categoria: 'servicios',
        tipo: 'Reparación hidráulica',
        ubicacion: 'Sede Comunitaria',
        equipo: 'Bomba sumergible 3 HP',
        estado: 'Completada',
        monto: 260000,
        sucursal: 'valparaiso',
        tecnicos: 'Cristian Soto',
        supervisor: 'Marcelo Díaz',
        descripcion: 'Reparación de fuga en matriz de impulsión y cambio de llave de paso.',
        materiales: [{ nombre: 'Kit fittings PVC presión 63mm', cantidad: 1, precioUnitario: 85000 }, { nombre: 'Mano de obra', cantidad: 1, precioUnitario: 175000 }],
        notas: [],
      },
    ],
    facturas: [
      { id: 'FAC-2101', fecha: '06-12-2026', otIds: ['OT-2026-0408'], monto: 260000, estado: 'Pendiente' },
    ],
    pagos: [],
    notas: [],
  },
  {
    id: 'CLI-010',
    nombre: 'Inmobiliaria y Constructora Valle Verde S.A.',
    rut: '76.558.410-K',
    tipo: 'Constructora',
    sucursal: 'valparaiso',
    vendedor: 'Marcelo Díaz',
    lineaNegocio: 'Ambos',
    estado: 'Activo',
    comuna: 'Limache',
    direccion: 'Av. Palmira Romano Sur 310',
    contacto: { telefono: '+56 9 8810 3422', email: 'proyectos@valleverde.cl' },
    ubicacionesMeta: {
      'Condominio Los Aromos': { profundidad: '65 m', equipoInstalado: 'Sistema presurización 2x7.5 HP', caudal: '10 L/s' },
    },
    ots: [
      {
        id: 'OT-2026-0225',
        fecha: '22-07-2026',
        fechaTermino: '25-07-2026',
        categoria: 'servicios',
        tipo: 'Instalación de equipo',
        ubicacion: 'Condominio Los Aromos',
        equipo: 'Sistema presurización 2x7.5 HP',
        estado: 'Completada',
        monto: 2950000,
        sucursal: 'valparaiso',
        tecnicos: 'Cristian Soto, Felipe Navarro',
        supervisor: 'Marcelo Díaz',
        descripcion: 'Montaje completo de sala de bombas para condominio de 28 parcelas.',
        materiales: [{ nombre: 'Equipo presurización dúplex 7.5 HP', cantidad: 1, precioUnitario: 2950000 }],
        notas: [],
      },
    ],
    facturas: [
      { id: 'FAC-1980', fecha: '26-07-2026', otIds: ['OT-2026-0225'], monto: 2950000, estado: 'Pagada' },
    ],
    pagos: [
      { id: 'PAG-590', fecha: '10-08-2026', medio: 'Transferencia bancaria', monto: 2950000, imputaciones: [{ facturaId: 'FAC-1980', monto: 2950000 }] },
    ],
    notas: [],
  },
  {
    id: 'CLI-011',
    nombre: 'María Soledad Contreras Vega',
    rut: '15.320.884-6',
    tipo: 'Particular',
    sucursal: 'concepcion',
    vendedor: 'Ignacio Vera',
    lineaNegocio: 'Productos',
    estado: 'Activo',
    comuna: 'Los Ángeles',
    direccion: 'Camino Antuco Km 7, Parcela 3',
    contacto: { telefono: '+56 9 6712 4590', email: 'ms.contreras@outlook.com' },
    ubicacionesMeta: {
      'Casa Parcela Antuco': { profundidad: '35 m', equipoInstalado: 'Ablandador de agua 45L', caudal: '1.5 L/s' },
    },
    ots: [
      {
        id: 'OT-2026-0411',
        fecha: '07-12-2026',
        fechaTermino: '07-12-2026',
        categoria: 'productos',
        tipo: 'Compra de productos',
        ubicacion: 'Casa Parcela Antuco',
        equipo: 'Ablandador de agua 45L',
        estado: 'Entregada',
        monto: 145000,
        sucursal: 'concepcion',
        tecnicos: 'Despacho Concepción',
        supervisor: 'Ignacio Vera',
        descripcion: 'Sacos de sal en pellets y cartuchos filtro sedimentos 20".',
        materiales: [{ nombre: 'Sal en pellets saco 25 kg', cantidad: 6, precioUnitario: 15000 }, { nombre: 'Cartucho polipropileno 20"', cantidad: 5, precioUnitario: 11000 }],
        notas: [],
      },
    ],
    facturas: [
      { id: 'FAC-3078', fecha: '07-12-2026', otIds: ['OT-2026-0411'], monto: 145000, estado: 'Pagada' },
    ],
    pagos: [
      { id: 'PAG-728', fecha: '07-12-2026', medio: 'Tarjeta de crédito', monto: 145000, imputaciones: [{ facturaId: 'FAC-3078', monto: 145000 }] },
    ],
    notas: [],
  },
  {
    id: 'CLI-012',
    nombre: 'Minera y Áridos Norte Chico Ltda.',
    rut: '76.118.670-9',
    tipo: 'Empresa/Industria',
    sucursal: 'laserena',
    vendedor: 'Paula Araya',
    lineaNegocio: 'Servicios',
    estado: 'Inactivo',
    comuna: 'La Serena',
    direccion: 'Camino Islón Km 5',
    contacto: { telefono: '+56 9 9411 7020', email: 'contacto@aridosnortechico.cl' },
    ubicacionesMeta: {
      'Faena Islón': { profundidad: '80 m', equipoInstalado: 'Bomba sumergible 10 HP', caudal: '12 L/s' },
    },
    ots: [
      {
        id: 'OT-2026-0102',
        fecha: '18-03-2026',
        fechaTermino: '19-03-2026',
        categoria: 'servicios',
        tipo: 'Desmontaje de equipo',
        ubicacion: 'Faena Islón',
        equipo: 'Bomba sumergible 10 HP',
        estado: 'Completada',
        monto: 490000,
        sucursal: 'laserena',
        tecnicos: 'Héctor Gómez',
        supervisor: 'Paula Araya',
        descripcion: 'Retiro de bomba por cierre temporal de faena.',
        materiales: [{ nombre: 'Servicio desmontaje y embalaje', cantidad: 1, precioUnitario: 490000 }],
        notas: [],
      },
    ],
    facturas: [
      { id: 'FAC-3910', fecha: '20-03-2026', otIds: ['OT-2026-0102'], monto: 490000, estado: 'Pagada' },
    ],
    pagos: [
      { id: 'PAG-755', fecha: '02-04-2026', medio: 'Transferencia bancaria', monto: 490000, imputaciones: [{ facturaId: 'FAC-3910', monto: 490000 }] },
    ],
    notas: [
      { id: 'NOT-1201', fecha: '25-03-2026', tipo: 'Llamada', autor: 'Paula Araya', texto: 'Faena detenida indefinidamente; marcar como inactivo hasta nuevo aviso.' },
    ],
  },
];

/* =========================================================
   MÓDULO CLIENTES (NIVEL 1, NIVEL 2 Y NIVEL 3)
   ========================================================= */
const ClientesModule = (() => {
  // Datos en memoria
  const clientes = CLIENTES_MOCK_DATA;

  // Estado interno del módulo
  const state = {
    selectedClienteId: null,
    activeDetailTab: 'servicios', // 'servicios' | 'facturas' | 'notas'
    detailFilters: {
      ubicacion: 'todas',
      equipo: 'todos',
      tipo: 'todos',
    },
    expandedPagoIds: new Set(),
    highlightedPagoId: null,
    drawerOtId: null,
    drawerTab: 'detalle',
  };

  // Referencias del DOM
  const els = {};

  function cacheDom() {
    els.listView = document.getElementById('clientesListView');
    els.detailView = document.getElementById('clienteDetailView');

    // Filtros Nivel 1
    els.fTipo = document.getElementById('filterClienteTipo');
    els.fEstado = document.getElementById('filterClienteEstado');
    els.fComuna = document.getElementById('filterClienteComuna');
    els.fLinea = document.getElementById('filterClienteLinea');
    els.tableBody = document.getElementById('clientesTableBody');
    els.emptyState = document.getElementById('clientesEmptyState');

    // Modal Nuevo Cliente
    els.btnNuevo = document.getElementById('btnNuevoCliente');
    els.modal = document.getElementById('modalNuevoCliente');
    els.btnCerrarModal = document.getElementById('btnCerrarModalCliente');
    els.btnCancelarModal = document.getElementById('btnCancelarModalCliente');
    els.formNuevo = document.getElementById('formNuevoCliente');

    // Nivel 2: Ficha
    els.btnVolver = document.getElementById('btnVolverClientes');
    els.summaryContainer = document.getElementById('clienteSummaryContainer');
    els.detailTabs = document.getElementById('clienteDetailTabs');
    els.sharedFilters = document.getElementById('clienteSharedFilters');
    els.dfUbicacion = document.getElementById('detailFilterUbicacion');
    els.dfEquipo = document.getElementById('detailFilterEquipo');
    els.dfTipo = document.getElementById('detailFilterTipo');
    els.ubicacionInfo = document.getElementById('detailUbicacionInfo');

    els.tabServicios = document.getElementById('clienteTabServicios');
    els.tabFacturas = document.getElementById('clienteTabFacturas');
    els.tabNotas = document.getElementById('clienteTabNotas');

    els.otsTableBody = document.getElementById('clienteOtsTableBody');
    els.otsEmpty = document.getElementById('clienteOtsEmpty');
    els.facturasTableBody = document.getElementById('clienteFacturasTableBody');
    els.facturasEmpty = document.getElementById('clienteFacturasEmpty');
    els.pagosTableBody = document.getElementById('clientePagosTableBody');
    els.pagosEmpty = document.getElementById('clientePagosEmpty');
    els.facturasSummary = document.getElementById('clienteFacturasSummary');

    els.notaForm = document.getElementById('clienteNotaForm');
    els.notaTipo = document.getElementById('notaTipo');
    els.notaTexto = document.getElementById('notaTexto');
    els.notasList = document.getElementById('clienteNotasList');

    // Nivel 3: Drawer OT
    els.drawerOverlay = document.getElementById('otDrawerOverlay');
    els.drawer = document.getElementById('otDrawer');
    els.drawerHeader = document.getElementById('otDrawerHeader');
    els.drawerTabs = document.getElementById('otDrawerTabs');
    els.drawerBody = document.getElementById('otDrawerBody');
    els.btnCloseDrawer = document.getElementById('btnCloseOtDrawer');
  }

  /* -------------------------------------------------------
     Helpers de cálculo del dominio Clientes
     ------------------------------------------------------- */
  function getClienteById(id) {
    return clientes.find((c) => c.id === id);
  }

  function getFacturaPaidAmount(cliente, facturaId) {
    return cliente.pagos.reduce((sum, pago) => {
      const imp = pago.imputaciones.find((i) => i.facturaId === facturaId);
      return sum + (imp ? imp.monto : 0);
    }, 0);
  }

  function getPagoUnallocatedAmount(pago) {
    const allocated = pago.imputaciones.reduce((sum, i) => sum + i.monto, 0);
    return Math.max(0, pago.monto - allocated);
  }

  function getClienteMetrics(cliente) {
    const totalFacturado = cliente.facturas.reduce((sum, f) => sum + f.monto, 0);
    const totalPagadoFacturas = cliente.facturas.reduce(
      (sum, f) => sum + getFacturaPaidAmount(cliente, f.id),
      0
    );
    const saldoPendiente = Math.max(0, totalFacturado - totalPagadoFacturas);

    const sortedOts = [...cliente.ots].sort(
      (a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha)
    );
    const ultimoServicio = sortedOts.length ? sortedOts[0].fecha : 'Sin registros';

    return {
      totalFacturado,
      saldoPendiente,
      cantidadOts: cliente.ots.length,
      ultimoServicio,
    };
  }

  function clientHasActivityInPeriod(cliente, period) {
    if (cliente.fechaCreacion && isDateInPeriod(cliente.fechaCreacion, period)) return true;
    const hasOt = cliente.ots.some((ot) => isDateInPeriod(ot.fecha, period));
    if (hasOt) return true;
    const hasFactura = cliente.facturas.some((f) => isDateInPeriod(f.fecha, period));
    if (hasFactura) return true;
    return false;
  }

  function getEstadoClienteBadge(estado) {
    if (estado === 'Con deuda') return '<span class="badge badge-danger">Con deuda</span>';
    if (estado === 'Activo') return '<span class="badge badge-accent">Activo</span>';
    return '<span class="badge">Inactivo</span>';
  }

  function getEstadoOtBadge(estado) {
    if (estado === 'Completada' || estado === 'Entregada') return `<span class="badge badge-accent">${estado}</span>`;
    if (estado === 'En proceso') return `<span class="badge badge-primary">${estado}</span>`;
    return `<span class="badge badge-warning">${estado}</span>`;
  }

  function getEstadoFacturaBadge(estado) {
    if (estado === 'Pagada') return '<span class="badge badge-accent">Pagada</span>';
    if (estado === 'Parcial') return '<span class="badge badge-warning">Parcial</span>';
    if (estado === 'Vencida') return '<span class="badge badge-danger">Vencida</span>';
    return '<span class="badge badge-primary">Pendiente</span>';
  }

  /* -------------------------------------------------------
     NIVEL 1: Filtros y tabla de clientes
     ------------------------------------------------------- */
  function populateComunaFilter() {
    const current = els.fComuna.value;
    const comunas = [...new Set(clientes.map((c) => c.comuna))].sort((a, b) => a.localeCompare(b, 'es'));
    els.fComuna.innerHTML =
      '<option value="todas">Todas las comunas</option>' +
      comunas.map((c) => `<option value="${c}">${c}</option>`).join('');
    if (comunas.includes(current)) {
      els.fComuna.value = current;
    }
  }

  function renderClientesTable() {
    const gf = GlobalFilters.getState();
    const q = normalizeText(gf.search);
    const qRut = normalizeRut(gf.search);

    const fTipo = els.fTipo.value;
    const fEstado = els.fEstado.value;
    const fComuna = els.fComuna.value;
    const fLinea = els.fLinea.value;

    const filtered = clientes.filter((c) => {
      // Filtros globales del index
      if (gf.branch !== 'todas' && c.sucursal !== gf.branch) return false;
      if (!clientHasActivityInPeriod(c, gf.period)) return false;

      if (q) {
        const matchName = normalizeText(c.nombre).includes(q);
        const matchRut = qRut.length > 0 && normalizeRut(c.rut).includes(qRut);
        const matchPhone = normalizeText(c.contacto.telefono).includes(q);
        if (!matchName && !matchRut && !matchPhone) return false;
      }

      // Filtros propios de Clientes
      if (fTipo !== 'todos' && c.tipo !== fTipo) return false;
      if (fEstado !== 'todos' && c.estado !== fEstado) return false;
      if (fComuna !== 'todas' && c.comuna !== fComuna) return false;
      if (fLinea !== 'todas' && c.lineaNegocio !== fLinea) return false;

      return true;
    });

    if (filtered.length === 0) {
      els.tableBody.innerHTML = '';
      els.emptyState.classList.remove('hidden');
      refreshIcons();
      return;
    }

    els.emptyState.classList.add('hidden');
    els.tableBody.innerHTML = filtered
      .map((c) => {
        const m = getClienteMetrics(c);
        return `
          <tr class="clickable-row" data-cliente-id="${c.id}">
            <td>
              <span class="cell-primary">${c.nombre}</span>
              <span class="cell-secondary">${c.rut} · ${c.comuna}</span>
            </td>
            <td>${c.tipo}</td>
            <td>${SUCURSALES_MAP[c.sucursal] || c.sucursal}</td>
            <td>
              <span>${c.contacto.telefono}</span>
              <span class="cell-secondary">${c.contacto.email}</span>
            </td>
            <td>${m.ultimoServicio}</td>
            <td class="text-right"><strong>${formatCLP(m.totalFacturado)}</strong></td>
            <td>${getEstadoClienteBadge(c.estado)}</td>
          </tr>
        `;
      })
      .join('');
  }

  /* -------------------------------------------------------
     Modal: Nuevo Cliente
     ------------------------------------------------------- */
  function openModalNuevoCliente() {
    els.modal.classList.remove('hidden');
    els.modal.setAttribute('aria-hidden', 'false');
    refreshIcons();
  }

  function closeModalNuevoCliente() {
    els.modal.classList.add('hidden');
    els.modal.setAttribute('aria-hidden', 'true');
    els.formNuevo.reset();
  }

  function handleGuardarNuevoCliente(e) {
    e.preventDefault();
    const nuevo = {
      id: `CLI-${String(clientes.length + 1).padStart(3, '0')}`,
      nombre: document.getElementById('ncNombre').value.trim(),
      rut: document.getElementById('ncRut').value.trim(),
      tipo: document.getElementById('ncTipo').value,
      sucursal: document.getElementById('ncSucursal').value,
      vendedor: document.getElementById('ncVendedor').value.trim(),
      lineaNegocio: 'Servicios',
      estado: 'Activo',
      comuna: document.getElementById('ncComuna').value.trim(),
      direccion: document.getElementById('ncDireccion').value.trim(),
      contacto: {
        telefono: document.getElementById('ncTelefono').value.trim(),
        email: document.getElementById('ncEmail').value.trim(),
      },
      fechaCreacion: formatDateTodayCL(),
      ubicacionesMeta: {},
      ots: [],
      facturas: [],
      pagos: [],
      notas: [],
    };

    clientes.unshift(nuevo);
    populateComunaFilter();
    renderClientesTable();
    closeModalNuevoCliente();
  }

  /* -------------------------------------------------------
     NIVEL 2: Ficha del Cliente
     ------------------------------------------------------- */
  function openClienteDetail(clienteId) {
    state.selectedClienteId = clienteId;
    state.activeDetailTab = 'servicios';
    state.detailFilters = { ubicacion: 'todas', equipo: 'todos', tipo: 'todos' };
    state.expandedPagoIds.clear();
    state.highlightedPagoId = null;

    els.listView.classList.add('hidden');
    els.detailView.classList.remove('hidden');

    renderClienteSummary();
    buildDynamicLocationFilter();
    buildDynamicEquipmentFilter();
    els.dfTipo.value = 'todos';
    setActiveDetailTab('servicios');
  }

  function closeClienteDetail() {
    state.selectedClienteId = null;
    closeOtDrawer();
    els.detailView.classList.add('hidden');
    els.listView.classList.remove('hidden');
  }

  function renderClienteSummary() {
    const cliente = getClienteById(state.selectedClienteId);
    if (!cliente) return;
    const m = getClienteMetrics(cliente);

    els.summaryContainer.innerHTML = `
      <div class="cliente-summary-grid">
        <div>
          <div class="cliente-summary-header">
            <h2 class="cliente-summary-name">${cliente.nombre}</h2>
            ${getEstadoClienteBadge(cliente.estado)}
            <span class="badge badge-primary">${cliente.tipo}</span>
          </div>
          <div class="cliente-meta-grid">
            <div class="meta-item">
              <span class="meta-label">RUT</span>
              <span class="meta-value">${cliente.rut}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Sucursal</span>
              <span class="meta-value">${SUCURSALES_MAP[cliente.sucursal] || cliente.sucursal}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Vendedor asignado</span>
              <span class="meta-value">${cliente.vendedor}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Dirección</span>
              <span class="meta-value">${cliente.direccion}, ${cliente.comuna}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Contacto</span>
              <span class="meta-value">${cliente.contacto.telefono} · ${cliente.contacto.email}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Línea de negocio</span>
              <span class="meta-value">${cliente.lineaNegocio}</span>
            </div>
          </div>
        </div>

        <div class="cliente-kpis">
          <div class="mini-kpi">
            <span class="mini-kpi-label">Total facturado</span>
            <span class="mini-kpi-value">${formatCLP(m.totalFacturado)}</span>
          </div>
          <div class="mini-kpi">
            <span class="mini-kpi-label">Saldo pendiente</span>
            <span class="mini-kpi-value ${m.saldoPendiente > 0 ? 'is-debt' : ''}">${formatCLP(m.saldoPendiente)}</span>
          </div>
          <div class="mini-kpi">
            <span class="mini-kpi-label">N° de OT</span>
            <span class="mini-kpi-value">${m.cantidadOts}</span>
          </div>
        </div>
      </div>
    `;
  }

  // Filtros dinámicos de Ubicación y Equipo construidos desde las OT del cliente
  function buildDynamicLocationFilter() {
    const cliente = getClienteById(state.selectedClienteId);
    const ubicaciones = [...new Set(cliente.ots.map((ot) => ot.ubicacion))];
    els.dfUbicacion.innerHTML =
      '<option value="todas">Todas</option>' +
      ubicaciones.map((u) => `<option value="${u}">${u}</option>`).join('');
    els.dfUbicacion.value = state.detailFilters.ubicacion;
    renderUbicacionMeta();
  }

  function buildDynamicEquipmentFilter() {
    const cliente = getClienteById(state.selectedClienteId);
    const selectedUbi = state.detailFilters.ubicacion;
    const otsScope = selectedUbi === 'todas'
      ? cliente.ots
      : cliente.ots.filter((ot) => ot.ubicacion === selectedUbi);

    const equipos = [...new Set(otsScope.map((ot) => ot.equipo))];
    els.dfEquipo.innerHTML =
      '<option value="todos">Todos</option>' +
      equipos.map((eq) => `<option value="${eq}">${eq}</option>`).join('');

    if (!equipos.includes(state.detailFilters.equipo)) {
      state.detailFilters.equipo = 'todos';
    }
    els.dfEquipo.value = state.detailFilters.equipo;
  }

  function renderUbicacionMeta() {
    const cliente = getClienteById(state.selectedClienteId);
    const selectedUbi = state.detailFilters.ubicacion;
    const meta = selectedUbi !== 'todas' ? cliente.ubicacionesMeta?.[selectedUbi] : null;

    if (!meta) {
      els.ubicacionInfo.classList.add('hidden');
      els.ubicacionInfo.innerHTML = '';
      return;
    }

    els.ubicacionInfo.classList.remove('hidden');
    els.ubicacionInfo.innerHTML = `
      <span class="ubicacion-meta-item"><strong>Ubicación:</strong> ${selectedUbi}</span>
      <span class="ubicacion-meta-item"><strong>Profundidad pozo:</strong> ${meta.profundidad}</span>
      <span class="ubicacion-meta-item"><strong>Equipo instalado:</strong> ${meta.equipoInstalado}</span>
      <span class="ubicacion-meta-item"><strong>Caudal ref.:</strong> ${meta.caudal}</span>
    `;
  }

  function getFilteredClienteOts(cliente) {
    const { ubicacion, equipo, tipo } = state.detailFilters;
    return cliente.ots
      .filter((ot) => {
        if (ubicacion !== 'todas' && ot.ubicacion !== ubicacion) return false;
        if (equipo !== 'todos' && ot.equipo !== equipo) return false;
        if (tipo !== 'todos' && ot.categoria !== tipo) return false;
        return true;
      })
      .sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));
  }

  function setActiveDetailTab(tabKey) {
    state.activeDetailTab = tabKey;

    els.detailTabs.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.tab === tabKey;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    // Los filtros compartidos solo se muestran en Servicios y Facturas y pagos
    els.sharedFilters.classList.toggle('hidden', tabKey === 'notas');

    els.tabServicios.classList.toggle('hidden', tabKey !== 'servicios');
    els.tabFacturas.classList.toggle('hidden', tabKey !== 'facturas');
    els.tabNotas.classList.toggle('hidden', tabKey !== 'notas');

    renderActiveDetailTab();
  }

  function renderActiveDetailTab() {
    if (state.activeDetailTab === 'servicios') renderClienteOtsTab();
    if (state.activeDetailTab === 'facturas') renderClienteFacturasTab();
    if (state.activeDetailTab === 'notas') renderClienteNotasTab();
  }

  // D) Pestaña Servicios (OT)
  function renderClienteOtsTab() {
    const cliente = getClienteById(state.selectedClienteId);
    const ots = getFilteredClienteOts(cliente);

    if (ots.length === 0) {
      els.otsTableBody.innerHTML = '';
      els.otsEmpty.classList.remove('hidden');
      return;
    }

    els.otsEmpty.classList.add('hidden');
    els.otsTableBody.innerHTML = ots
      .map((ot) => {
        const tipoBadge = ot.categoria === 'productos'
          ? '<span class="badge badge-accent">Compra de productos</span>'
          : `<span class="badge badge-primary">${ot.tipo}</span>`;
        return `
          <tr class="clickable-row" data-ot-id="${ot.id}">
            <td><strong>${ot.id}</strong></td>
            <td>${ot.fecha}</td>
            <td>${tipoBadge}</td>
            <td>${ot.ubicacion}</td>
            <td>${ot.equipo}</td>
            <td>${getEstadoOtBadge(ot.estado)}</td>
            <td class="text-right"><strong>${formatCLP(ot.monto)}</strong></td>
          </tr>
        `;
      })
      .join('');
  }

  // E) Pestaña Facturas y pagos
  function renderClienteFacturasTab() {
    const cliente = getClienteById(state.selectedClienteId);
    const filteredOts = getFilteredClienteOts(cliente);
    const visibleOtIds = new Set(filteredOts.map((ot) => ot.id));
    const hasFilter =
      state.detailFilters.ubicacion !== 'todas' ||
      state.detailFilters.equipo !== 'todos' ||
      state.detailFilters.tipo !== 'todos';

    // Facturas visibles según OT asociadas
    const visibleFacturas = cliente.facturas
      .filter((f) => (!hasFilter && f.otIds.length === 0) || f.otIds.some((id) => visibleOtIds.has(id)))
      .sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));

    const visibleFacturaIds = new Set(visibleFacturas.map((f) => f.id));

    // Render tabla Facturas
    if (visibleFacturas.length === 0) {
      els.facturasTableBody.innerHTML = '';
      els.facturasEmpty.classList.remove('hidden');
    } else {
      els.facturasEmpty.classList.add('hidden');
      els.facturasTableBody.innerHTML = visibleFacturas
        .map((f) => {
          const pagado = getFacturaPaidAmount(cliente, f.id);
          const saldo = Math.max(0, f.monto - pagado);
          return `
            <tr>
              <td><strong>${f.id}</strong></td>
              <td>${f.fecha}</td>
              <td>${f.otIds.join(', ')}</td>
              <td class="text-right">${formatCLP(f.monto)}</td>
              <td class="text-right">${formatCLP(pagado)}</td>
              <td class="text-right"><strong>${formatCLP(saldo)}</strong></td>
              <td>${getEstadoFacturaBadge(f.estado)}</td>
            </tr>
          `;
        })
        .join('');
    }

    // Pagos visibles si imputan al menos a una factura visible
    const visiblePagos = cliente.pagos
      .filter((p) => p.imputaciones.some((imp) => visibleFacturaIds.has(imp.facturaId)))
      .sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));

    if (visiblePagos.length === 0) {
      els.pagosTableBody.innerHTML = '';
      els.pagosEmpty.classList.remove('hidden');
    } else {
      els.pagosEmpty.classList.add('hidden');
      els.pagosTableBody.innerHTML = visiblePagos
        .map((p) => {
          const isExpanded = state.expandedPagoIds.has(p.id);
          const isHighlighted = state.highlightedPagoId === p.id;
          const sinImputar = getPagoUnallocatedAmount(p);
          const facturasResumen = p.imputaciones.map((i) => i.facturaId).join(', ');

          const detailRow = isExpanded
            ? `
              <tr class="pago-detail-row">
                <td colspan="6">
                  <div class="imputaciones-list">
                    <strong style="font-size:12px; color:var(--color-primary);">Desglose de imputaciones (${p.id}):</strong>
                    ${p.imputaciones
                      .map(
                        (imp) => `
                          <div class="imputacion-item">
                            <span>Factura <strong>${imp.facturaId}</strong></span>
                            <strong>${formatCLP(imp.monto)}</strong>
                          </div>
                        `
                      )
                      .join('')}
                    ${
                      sinImputar > 0
                        ? `<div class="imputacion-item">
                             <span class="badge badge-warning">Saldo sin imputar</span>
                             <strong>${formatCLP(sinImputar)}</strong>
                           </div>`
                        : ''
                    }
                  </div>
                </td>
              </tr>
            `
            : '';

          return `
            <tr class="clickable-row ${isHighlighted ? 'pago-row-highlighted' : ''}" data-pago-id="${p.id}" id="pago-row-${p.id}">
              <td>
                <button class="pago-expand-btn" type="button" aria-label="Expandir detalle de pago">
                  <i data-lucide="${isExpanded ? 'chevron-down' : 'chevron-right'}"></i>
                </button>
              </td>
              <td>${p.fecha}</td>
              <td>${p.medio}</td>
              <td class="text-right"><strong>${formatCLP(p.monto)}</strong></td>
              <td>${facturasResumen}</td>
              <td class="text-right">${sinImputar > 0 ? `<span class="badge badge-warning">${formatCLP(sinImputar)}</span>` : formatCLP(0)}</td>
            </tr>
            ${detailRow}
          `;
        })
        .join('');
    }

    // Resumen financiero de lo filtrado
    const totalFact = visibleFacturas.reduce((s, f) => s + f.monto, 0);
    const totalPag = visibleFacturas.reduce((s, f) => s + getFacturaPaidAmount(cliente, f.id), 0);
    const totalSaldo = Math.max(0, totalFact - totalPag);

    els.facturasSummary.innerHTML = `
      <h3 class="card-subtitle-title">Resumen (filtrado)</h3>
      <div class="summary-row">
        <span class="meta-label">Total facturado</span>
        <span class="summary-amount">${formatCLP(totalFact)}</span>
      </div>
      <div class="summary-row">
        <span class="meta-label">Total pagado</span>
        <span class="summary-amount accent">${formatCLP(totalPag)}</span>
      </div>
      <div class="summary-row">
        <span class="meta-label">Saldo pendiente</span>
        <span class="summary-amount ${totalSaldo > 0 ? 'danger' : ''}">${formatCLP(totalSaldo)}</span>
      </div>
    `;

    refreshIcons();
  }

  // F) Pestaña Notas y seguimiento
  function renderClienteNotasTab() {
    const cliente = getClienteById(state.selectedClienteId);
    const sorted = [...cliente.notas].sort(
      (a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha)
    );

    if (sorted.length === 0) {
      els.notasList.innerHTML = '<p class="text-muted">Aún no hay notas registradas para este cliente.</p>';
      return;
    }

    els.notasList.innerHTML = sorted
      .map((n) => {
        const badgeClass =
          n.tipo === 'Recordatorio' ? 'badge-warning' : n.tipo === 'Visita' ? 'badge-accent' : 'badge-primary';
        return `
          <div class="nota-item">
            <div class="nota-item-header">
              <span class="badge ${badgeClass}">${n.tipo}</span>
              <span class="nota-date">${n.fecha} · ${n.autor}</span>
            </div>
            <p class="nota-text">${n.texto}</p>
          </div>
        `;
      })
      .join('');
  }

  function handleAgregarNota(e) {
    e.preventDefault();
    const cliente = getClienteById(state.selectedClienteId);
    const texto = els.notaTexto.value.trim();
    if (!cliente || !texto) return;

    cliente.notas.unshift({
      id: `NOT-${Date.now()}`,
      fecha: formatDateTodayCL(),
      tipo: els.notaTipo.value,
      autor: 'Andrés Rojas',
      texto,
    });

    els.notaTexto.value = '';
    renderClienteNotasTab();
  }

/* -------------------------------------------------------
     NIVEL 3: Panel Lateral de la OT (delegado a OrdenesModule)
     ------------------------------------------------------- */
  function openOtDrawer(otId) {
    if (typeof OrdenesModule !== 'undefined' && OrdenesModule.openDrawer) {
      OrdenesModule.openDrawer(otId);
    }
  }

  function closeOtDrawer() {
    state.drawerOtId = null;
    els.drawer.classList.remove('open');
    els.drawer.setAttribute('aria-hidden', 'true');
    els.drawerOverlay.classList.add('hidden');
  }

  function setDrawerTab(tabKey) {
    state.drawerTab = tabKey;
    els.drawerTabs.querySelectorAll('.drawer-tab-btn').forEach((btn) => {
      const active = btn.dataset.drawerTab === tabKey;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    renderOtDrawerBody();
  }

  function renderOtDrawerHeader() {
    const cliente = getClienteById(state.selectedClienteId);
    const ot = cliente?.ots.find((o) => o.id === state.drawerOtId);
    if (!ot) return;

    els.drawerHeader.innerHTML = `
      <span class="drawer-ot-code">${ot.id}</span>
      <div class="drawer-badges">
        <span class="badge badge-primary">${ot.tipo}</span>
        ${getEstadoOtBadge(ot.estado)}
      </div>
    `;
  }

  function renderOtDrawerBody() {
    const cliente = getClienteById(state.selectedClienteId);
    const ot = cliente?.ots.find((o) => o.id === state.drawerOtId);
    if (!ot) return;

    if (state.drawerTab === 'detalle') {
      const materialesRows = ot.materiales
        .map(
          (mat) => `
            <tr>
              <td>${mat.nombre}</td>
              <td class="text-right">${mat.cantidad}</td>
              <td class="text-right">${formatCLP(mat.cantidad * mat.precioUnitario)}</td>
            </tr>
          `
        )
        .join('');

      els.drawerBody.innerHTML = `
        <div class="drawer-info-grid">
          <div class="meta-item"><span class="meta-label">Fecha inicio</span><span class="meta-value">${ot.fecha}</span></div>
          <div class="meta-item"><span class="meta-label">Fecha término</span><span class="meta-value">${ot.fechaTermino}</span></div>
          <div class="meta-item"><span class="meta-label">Sucursal</span><span class="meta-value">${SUCURSALES_MAP[ot.sucursal] || ot.sucursal}</span></div>
          <div class="meta-item"><span class="meta-label">Supervisor</span><span class="meta-value">${ot.supervisor}</span></div>
          <div class="meta-item"><span class="meta-label">Técnicos</span><span class="meta-value">${ot.tecnicos}</span></div>
          <div class="meta-item"><span class="meta-label">Ubicación</span><span class="meta-value">${ot.ubicacion}</span></div>
          <div class="meta-item" style="grid-column: span 2;"><span class="meta-label">Equipo</span><span class="meta-value">${ot.equipo}</span></div>
        </div>

        <div>
          <h4 class="drawer-section-title">Descripción</h4>
          <p>${ot.descripcion}</p>
        </div>

        <div>
          <h4 class="drawer-section-title">Materiales / Productos usados</h4>
          <div class="table-responsive" style="border:1px solid var(--border-color); border-radius:var(--radius-md);">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Ítem</th>
                  <th class="text-right">Cant.</th>
                  <th class="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>${materialesRows}</tbody>
            </table>
          </div>
        </div>

        <div class="drawer-total-bar">
          <span>Monto total OT</span>
          <span>${formatCLP(ot.monto)}</span>
        </div>
      `;
    } else if (state.drawerTab === 'facturacion') {
      const otFacturas = cliente.facturas.filter((f) => f.otIds.includes(ot.id));
      const otFacturaIds = new Set(otFacturas.map((f) => f.id));
      const otPagos = cliente.pagos.filter((p) => p.imputaciones.some((i) => otFacturaIds.has(i.facturaId)));

      const facturasHtml = otFacturas.length
        ? otFacturas
            .map((f) => {
              const pagado = getFacturaPaidAmount(cliente, f.id);
              const saldo = Math.max(0, f.monto - pagado);
              return `
                <div class="drawer-card-item">
                  <div class="drawer-card-row">
                    <strong>${f.id}</strong>
                    ${getEstadoFacturaBadge(f.estado)}
                  </div>
                  <div class="drawer-card-row text-muted" style="font-size:12px;">
                    <span>Fecha: ${f.fecha}</span>
                    <span>Monto: ${formatCLP(f.monto)} · Saldo: ${formatCLP(saldo)}</span>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<p class="text-muted">Esta OT aún no tiene facturas asociadas.</p>';

      const pagosHtml = otPagos.length
        ? otPagos
            .map((p) => {
              const aplicado = p.imputaciones
                .filter((i) => otFacturaIds.has(i.facturaId))
                .reduce((s, i) => s + i.monto, 0);
              return `
                <div class="drawer-card-item">
                  <div class="drawer-card-row">
                    <strong>${p.id} · ${p.medio}</strong>
                    <strong>${formatCLP(aplicado)}</strong>
                  </div>
                  <div class="drawer-card-row" style="font-size:12px;">
                    <span class="text-muted">Fecha: ${p.fecha} (Total pago: ${formatCLP(p.monto)})</span>
                    <button type="button" class="link-action" data-ver-pago="${p.id}">Ver pago completo</button>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<p class="text-muted">No hay pagos aplicados a las facturas de esta OT.</p>';

      els.drawerBody.innerHTML = `
        <div>
          <h4 class="drawer-section-title">Facturas asociadas</h4>
          <div style="display:flex; flex-direction:column; gap:10px;">${facturasHtml}</div>
        </div>
        <div>
          <h4 class="drawer-section-title">Pagos aplicados</h4>
          <div style="display:flex; flex-direction:column; gap:10px;">${pagosHtml}</div>
        </div>
      `;
    } else if (state.drawerTab === 'notas') {
      const notasHtml = ot.notas.length
        ? ot.notas
            .map(
              (n) => `
                <div class="nota-item">
                  <div class="nota-item-header">
                    <strong>${n.autor}</strong>
                    <span class="nota-date">${n.fecha}</span>
                  </div>
                  <p class="nota-text">${n.texto}</p>
                </div>
              `
            )
            .join('')
        : '<p class="text-muted">Sin notas técnicas registradas en esta OT.</p>';

      els.drawerBody.innerHTML = `
        <div>
          <h4 class="drawer-section-title">Notas de la orden de trabajo</h4>
          <div class="notas-list">${notasHtml}</div>
        </div>
      `;
    }
  }

  function navigateToFullPayment(pagoId) {
    closeOtDrawer();
    state.expandedPagoIds.add(pagoId);
    state.highlightedPagoId = pagoId;
    setActiveDetailTab('facturas');

    requestAnimationFrame(() => {
      const row = document.getElementById(`pago-row-${pagoId}`);
      if (row) {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }

  /* -------------------------------------------------------
     Eventos e inicialización
     ------------------------------------------------------- */
  function bindEvents() {
    // Suscribirse a filtros globales (solo re-renderiza si Clientes está activo)
    GlobalFilters.subscribe((gf) => {
      if (gf.activeSection === 'clientes') {
        renderClientesTable();
      }
    });

    // Filtros propios de Nivel 1
    [els.fTipo, els.fEstado, els.fComuna, els.fLinea].forEach((el) => {
      el.addEventListener('change', renderClientesTable);
    });

    // Click en fila de cliente -> Nivel 2
    els.tableBody.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-cliente-id]');
      if (row) openClienteDetail(row.dataset.clienteId);
    });

    // Modal Nuevo Cliente
    els.btnNuevo.addEventListener('click', openModalNuevoCliente);
    els.btnCerrarModal.addEventListener('click', closeModalNuevoCliente);
    els.btnCancelarModal.addEventListener('click', closeModalNuevoCliente);
    els.modal.addEventListener('click', (e) => {
      if (e.target === els.modal) closeModalNuevoCliente();
    });
    els.formNuevo.addEventListener('submit', handleGuardarNuevoCliente);

    // Nivel 2: Volver y pestañas
    els.btnVolver.addEventListener('click', closeClienteDetail);
    els.detailTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn[data-tab]');
      if (btn) setActiveDetailTab(btn.dataset.tab);
    });

    // Nivel 2: Filtros compartidos Ubicación / Equipo / Tipo
    els.dfUbicacion.addEventListener('change', (e) => {
      state.detailFilters.ubicacion = e.target.value;
      buildDynamicEquipmentFilter();
      renderUbicacionMeta();
      renderActiveDetailTab();
    });

    els.dfEquipo.addEventListener('change', (e) => {
      state.detailFilters.equipo = e.target.value;
      renderActiveDetailTab();
    });

    els.dfTipo.addEventListener('change', (e) => {
      state.detailFilters.tipo = e.target.value;
      renderActiveDetailTab();
    });

    // Click en OT -> Nivel 3
    els.otsTableBody.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-ot-id]');
      if (row) openOtDrawer(row.dataset.otId);
    });

    // Expandir / contraer pago en Facturas y pagos
    els.pagosTableBody.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-pago-id]');
      if (!row) return;
      const pagoId = row.dataset.pagoId;
      if (state.expandedPagoIds.has(pagoId)) {
        state.expandedPagoIds.delete(pagoId);
      } else {
        state.expandedPagoIds.add(pagoId);
      }
      state.highlightedPagoId = null;
      renderClienteFacturasTab();
    });

    // Formulario Notas
    els.notaForm.addEventListener('submit', handleAgregarNota);

    // Nivel 3: Drawer OT
    els.btnCloseDrawer.addEventListener('click', closeOtDrawer);
    els.drawerOverlay.addEventListener('click', closeOtDrawer);
    els.drawerTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.drawer-tab-btn[data-drawer-tab]');
      if (btn) setDrawerTab(btn.dataset.drawerTab);
    });
    els.drawerBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ver-pago]');
      if (btn) navigateToFullPayment(btn.dataset.verPago);
    });

    // Cierre con tecla Esc (panel lateral OT o modal)
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (els.drawer.classList.contains('open')) {
        closeOtDrawer();
      } else if (!els.modal.classList.contains('hidden')) {
        closeModalNuevoCliente();
      }
    });
  }

  function init() {
    cacheDom();
    populateComunaFilter();
    bindEvents();
renderClientesTable();
  }

  /* Métodos de integración expuestos para otros módulos (Cotizaciones / OT) */
  function openClienteFromExternal(clienteId) {
    if (window.AppNav) window.AppNav.activateSection('clientes', 'Clientes');
    openClienteDetail(clienteId);
  }

  function openOtFromExternal(clienteId, otId) {
    if (window.AppNav) window.AppNav.activateSection('clientes', 'Clientes');
    openClienteDetail(clienteId);
    openOtDrawer(otId);
  }

  function addClienteQuick({ nombre, rut, telefono, sucursal, vendedor }) {
    const nuevo = {
      id: `CLI-${String(clientes.length + 1).padStart(3, '0')}`,
      nombre,
      rut,
      tipo: 'Empresa/Industria',
      sucursal: sucursal || 'santiago',
      vendedor: vendedor || 'Camila Fuentes',
      lineaNegocio: 'Servicios',
      estado: 'Activo',
      comuna: 'Santiago',
      direccion: 'Por definir',
      contacto: { telefono, email: 'sin-correo@cliente.cl' },
      fechaCreacion: formatDateTodayCL(),
      ubicacionesMeta: {},
      ots: [],
      facturas: [],
      pagos: [],
      notas: [],
    };
    clientes.unshift(nuevo);
    populateComunaFilter();
    renderClientesTable();
    return nuevo;
  }

  function getNextOtId() {
    let maxNum = 415;
    clientes.forEach((c) => {
      c.ots.forEach((ot) => {
        const match = ot.id.match(/OT-2026-(\d+)/);
        if (match) maxNum = Math.max(maxNum, Number(match[1]));
      });
    });
    return `OT-2026-${String(maxNum + 1).padStart(4, '0')}`;
  }

  function addOtToCliente(clienteId, otObj) {
    const cliente = getClienteById(clienteId);
    if (!cliente) return null;
    cliente.ots.unshift(otObj);
    if (state.selectedClienteId === clienteId) {
      renderClienteSummary();
      buildDynamicLocationFilter();
      buildDynamicEquipmentFilter();
      renderActiveDetailTab();
    }
    renderClientesTable();
    return otObj;
  }

function navigateToFullPaymentFromExternal(clienteId, pagoId) {
    if (window.AppNav) window.AppNav.activateSection('clientes', 'Clientes');
    openClienteDetail(clienteId);
    navigateToFullPayment(pagoId);
  }

  function refreshView() {
    renderClientesTable();
    if (state.selectedClienteId) {
      renderClienteSummary();
      buildDynamicLocationFilter();
      buildDynamicEquipmentFilter();
      renderActiveDetailTab();
    }
  }

  return {
    init,
    getClientes: () => clientes,
    getClienteById,
    getFacturaPaidAmount,
    getEstadoFacturaBadge,
    openClienteFromExternal,
    openOtFromExternal,
    navigateToFullPaymentFromExternal,
    addClienteQuick,
    getNextOtId,
    addOtToCliente,
    refreshView,
  };
})();

/* =========================================================
   CATÁLOGO DE PRODUCTOS Y DATOS FICTICIOS — COTIZACIONES
   (Separados para facilitar reemplazo posterior por API)
   ========================================================= */
const PRODUCTOS_CATALOGO = [
  { id: 'PROD-01', nombre: 'Bomba sumergible Pedrollo 7.5 HP', precio: 1180000 },
  { id: 'PROD-02', nombre: 'Bomba sumergible Franklin 10 HP', precio: 1450000 },
  { id: 'PROD-03', nombre: 'Bomba sumergible Grundfos SP 15 HP', precio: 2150000 },
  { id: 'PROD-04', nombre: 'Estanque hidroneumático 300L', precio: 390000 },
  { id: 'PROD-05', nombre: 'Estanque hidroneumático 500L', precio: 560000 },
  { id: 'PROD-06', nombre: 'Tubería HDPE PN10 90mm (tramo 6m)', precio: 35000 },
  { id: 'PROD-07', nombre: 'Cañería acero galvanizado 3" (6m)', precio: 62000 },
  { id: 'PROD-08', nombre: 'Filtro de anillas 2" 120 mesh', precio: 95000 },
  { id: 'PROD-09', nombre: 'Tablero de control con variador 10 HP', precio: 680000 },
  { id: 'PROD-10', nombre: 'Sonda de nivel sumergible 4-20mA', precio: 420000 },
];

const COTIZACIONES_MOCK_DATA = [
  // 1. APROBADA — Vinculada a OT existente (OT-2026-0365 de CLI-001)
  {
    id: 'COT-0001',
    tipoDoc: 'Cotización',
    clienteId: 'CLI-001',
    ubicacion: 'Fundo Santa Rosa - Pozo 2',
    sucursal: 'santiago',
    vendedor: 'Camila Fuentes',
    tipoServicio: 'Instalación de equipos',
    lineaNegocio: 'Mixta',
    fechaEmision: '10-11-2026',
    vigenciaDias: 15,
    estado: 'Aprobada',
    otIds: ['OT-2026-0365'],
    motivoRechazo: '',
    visitaTecnica: {
      fecha: '08-11-2026',
      tecnico: 'Andrés Rojas',
      observaciones: 'Pozo de 110 m habilitado. Acceso expedito para camión pluma. Energía trifásica a 15 m del brocal.',
    },
    items: [
      { descripcion: 'Bomba sumergible Franklin 10 HP', tipo: 'Producto', cantidad: 1, precioUnitario: 1450000, descuento: 0 },
      { descripcion: 'Tubería HDPE PN10 90mm (tramo 6m)', tipo: 'Producto', cantidad: 12, precioUnitario: 35000, descuento: 5 },
      { descripcion: 'Instalación y puesta en marcha con variador', tipo: 'Servicio', cantidad: 1, precioUnitario: 580000, descuento: 0 },
    ],
    etapas: [],
    seguimiento: [
      { id: 'SEG-1', fecha: '15-11-2026', tipo: 'Llamada', texto: 'OC recibida por correo, se programa instalación.', recordatorio: '' },
    ],
    historialEstados: [
      { estado: 'Borrador', fecha: '10-11-2026' },
      { estado: 'Enviada', fecha: '10-11-2026' },
      { estado: 'Aprobada', fecha: '15-11-2026' },
    ],
  },
  // 2. APROBADA — Vinculada a OT existente (OT-2026-0312 de CLI-002)
  {
    id: 'COT-0002',
    tipoDoc: 'Cotización',
    clienteId: 'CLI-002',
    ubicacion: 'Estación de Bombeo Norte',
    sucursal: 'valparaiso',
    vendedor: 'Marcelo Díaz',
    tipoServicio: 'Instalación de equipos',
    lineaNegocio: 'Mixta',
    fechaEmision: '12-10-2026',
    vigenciaDias: 15,
    estado: 'Aprobada',
    otIds: ['OT-2026-0312'],
    motivoRechazo: '',
    visitaTecnica: {
      fecha: '10-10-2026',
      tecnico: 'Felipe Navarro',
      observaciones: 'Buena señal celular para módulo GSM. Tablero cuenta con espacio en riel DIN.',
    },
    items: [
      { descripcion: 'Sonda de nivel sumergible 4-20mA', tipo: 'Producto', cantidad: 1, precioUnitario: 420000, descuento: 0 },
      { descripcion: 'Instalación y enlace telemetría GSM', tipo: 'Servicio', cantidad: 1, precioUnitario: 330000, descuento: 0 },
    ],
    etapas: [],
    seguimiento: [
      { id: 'SEG-2', fecha: '16-10-2026', tipo: 'Visita', texto: 'Directiva del APR aprueba presupuesto en reunión.', recordatorio: '' },
    ],
    historialEstados: [
      { estado: 'Borrador', fecha: '12-10-2026' },
      { estado: 'Enviada', fecha: '12-10-2026' },
      { estado: 'Aprobada', fecha: '16-10-2026' },
    ],
  },
  // 3. APROBADA SIN OT CREADA (ideal para probar "Convertir en OT")
  {
    id: 'COT-0003',
    tipoDoc: 'Cotización',
    clienteId: 'CLI-004',
    ubicacion: 'Sector Cuartel 4',
    sucursal: 'laserena',
    vendedor: 'Paula Araya',
    tipoServicio: 'Venta de productos',
    lineaNegocio: 'Productos',
    fechaEmision: '04-12-2026',
    vigenciaDias: 15,
    estado: 'Aprobada',
    otIds: [],
    motivoRechazo: '',
    visitaTecnica: {
      fecha: '02-12-2026',
      tecnico: 'Héctor Gómez',
      observaciones: 'Requieren reposición de estanques y filtros para ampliación de riego tecnificado.',
    },
    items: [
      { descripcion: 'Estanque hidroneumático 500L', tipo: 'Producto', cantidad: 2, precioUnitario: 560000, descuento: 5 },
      { descripcion: 'Filtro de anillas 2" 120 mesh', tipo: 'Producto', cantidad: 4, precioUnitario: 95000, descuento: 0 },
    ],
    etapas: [],
    seguimiento: [
      { id: 'SEG-3', fecha: '09-12-2026', tipo: 'Llamada', texto: 'Aprobada por jefe agrícola; lista para generar OT de despacho.', recordatorio: '12-12-2026' },
    ],
    historialEstados: [
      { estado: 'Borrador', fecha: '04-12-2026' },
      { estado: 'Enviada', fecha: '05-12-2026' },
      { estado: 'Aprobada', fecha: '09-12-2026' },
    ],
  },
  // 4. ENVIADA (vence en menos de 7 días desde 11-12-2026 -> 15-12-2026)
  {
    id: 'COT-0004',
    tipoDoc: 'Cotización',
    clienteId: 'CLI-005',
    ubicacion: 'Planta Tratamiento RILES',
    sucursal: 'concepcion',
    vendedor: 'Ignacio Vera',
    tipoServicio: 'Mantención',
    lineaNegocio: 'Servicios',
    fechaEmision: '30-11-2026',
    vigenciaDias: 15,
    estado: 'Enviada',
    otIds: [],
    motivoRechazo: '',
    visitaTecnica: {
      fecha: '27-11-2026',
      tecnico: 'Pedro Alarcón',
      observaciones: 'Planta requiere mantención anual de bombas dosificadoras y sensores de conductividad.',
    },
    items: [
      { descripcion: 'Plan mantención preventiva anual planta RILES', tipo: 'Servicio', cantidad: 1, precioUnitario: 1250000, descuento: 0 },
      { descripcion: 'Calibración instrumental en línea', tipo: 'Servicio', cantidad: 1, precioUnitario: 340000, descuento: 0 },
    ],
    etapas: [],
    seguimiento: [
      { id: 'SEG-4', fecha: '05-12-2026', tipo: 'Recordatorio', texto: 'Confirmar recepción con área de compras antes del vencimiento.', recordatorio: '13-12-2026' },
    ],
    historialEstados: [
      { estado: 'Borrador', fecha: '30-11-2026' },
      { estado: 'Enviada', fecha: '30-11-2026' },
    ],
  },
  // 5. ENVIADA (vigente > 7 días)
  {
    id: 'COT-0005',
    tipoDoc: 'Cotización',
    clienteId: 'CLI-006',
    ubicacion: 'Parcela Chicureo',
    sucursal: 'santiago',
    vendedor: 'Camila Fuentes',
    tipoServicio: 'Reparación',
    lineaNegocio: 'Mixta',
    fechaEmision: '08-12-2026',
    vigenciaDias: 15,
    estado: 'Enviada',
    otIds: [],
    motivoRechazo: '',
    visitaTecnica: {
      fecha: '07-12-2026',
      tecnico: 'Rodrigo Pérez',
      observaciones: 'Caída de presión intermitente en tablero de comando.',
    },
    items: [
      { descripcion: 'Tablero de control con variador 10 HP', tipo: 'Producto', cantidad: 1, precioUnitario: 680000, descuento: 0 },
      { descripcion: 'Reemplazo de tablero y pruebas de presión', tipo: 'Servicio', cantidad: 1, precioUnitario: 240000, descuento: 0 },
    ],
    etapas: [],
    seguimiento: [],
    historialEstados: [
      { estado: 'Borrador', fecha: '08-12-2026' },
      { estado: 'Enviada', fecha: '08-12-2026' },
    ],
  },
  // 6. EN NEGOCIACIÓN (vence en menos de 7 días -> 14-12-2026)
  {
    id: 'COT-0006',
    tipoDoc: 'Cotización',
    clienteId: 'CLI-008',
    ubicacion: 'Sala de Bombas Subterráneo',
    sucursal: 'laserena',
    vendedor: 'Paula Araya',
    tipoServicio: 'Instalación de equipos',
    lineaNegocio: 'Mixta',
    fechaEmision: '29-11-2026',
    vigenciaDias: 15,
    estado: 'En negociación',
    otIds: [],
    motivoRechazo: '',
    visitaTecnica: {
      fecha: '25-11-2026',
      tecnico: 'Héctor Gómez',
      observaciones: 'Espacio reducido en sala subterránea; se requiere desarme parcial para ingresar bomba.',
    },
    items: [
      { descripcion: 'Bomba sumergible Pedrollo 7.5 HP', tipo: 'Producto', cantidad: 1, precioUnitario: 1180000, descuento: 5 },
      { descripcion: 'Montaje y pruebas en horario nocturno', tipo: 'Servicio', cantidad: 1, precioUnitario: 420000, descuento: 0 },
    ],
    etapas: [],
    seguimiento: [
      { id: 'SEG-6', fecha: '09-12-2026', tipo: 'Llamada', texto: 'Gerencia solicita evaluar 8% de descuento por pago contado.', recordatorio: '12-12-2026' },
    ],
    historialEstados: [
      { estado: 'Borrador', fecha: '29-11-2026' },
      { estado: 'Enviada', fecha: '29-11-2026' },
      { estado: 'En negociación', fecha: '06-12-2026' },
    ],
  },
  // 7. BORRADOR
  {
    id: 'COT-0007',
    tipoDoc: 'Cotización',
    clienteId: 'CLI-009',
    ubicacion: 'Sede Comunitaria',
    sucursal: 'valparaiso',
    vendedor: 'Marcelo Díaz',
    tipoServicio: 'Mantención',
    lineaNegocio: 'Servicios',
    fechaEmision: '10-12-2026',
    vigenciaDias: 20,
    estado: 'Borrador',
    otIds: [],
    motivoRechazo: '',
    visitaTecnica: {
      fecha: '09-12-2026',
      tecnico: 'Cristian Soto',
      observaciones: 'Pozo de 40 m con sedimentación leve; falta confirmar fecha con junta de vecinos.',
    },
    items: [
      { descripcion: 'Limpieza de pozo con air-lift y desinfección', tipo: 'Servicio', cantidad: 1, precioUnitario: 480000, descuento: 0 },
    ],
    etapas: [],
    seguimiento: [],
    historialEstados: [
      { estado: 'Borrador', fecha: '10-12-2026' },
    ],
  },
  // 8. RECHAZADA (por precio)
  {
    id: 'COT-0008',
    tipoDoc: 'Cotización',
    clienteId: 'CLI-007',
    ubicacion: 'Pozo Principal',
    sucursal: 'santiago',
    vendedor: 'Camila Fuentes',
    tipoServicio: 'Venta de productos',
    lineaNegocio: 'Productos',
    fechaEmision: '15-09-2026',
    vigenciaDias: 15,
    estado: 'Rechazada',
    otIds: [],
    motivoRechazo: 'Precio sobre el presupuesto anual del cliente; optaron por reparar equipo antiguo.',
    visitaTecnica: {
      fecha: '12-09-2026',
      tecnico: 'Luis Morales',
      observaciones: 'Motor actual con desgaste en rodamientos; se cotizó reemplazo completo.',
    },
    items: [
      { descripcion: 'Bomba sumergible Grundfos SP 15 HP', tipo: 'Producto', cantidad: 1, precioUnitario: 2150000, descuento: 0 },
    ],
    etapas: [],
    seguimiento: [
      { id: 'SEG-8', fecha: '25-09-2026', tipo: 'Llamada', texto: 'Cliente informa rechazo por presupuesto.', recordatorio: '' },
    ],
    historialEstados: [
      { estado: 'Borrador', fecha: '15-09-2026' },
      { estado: 'Enviada', fecha: '15-09-2026' },
      { estado: 'Rechazada', fecha: '25-09-2026' },
    ],
  },
  // 9. VENCIDA
  {
    id: 'COT-0009',
    tipoDoc: 'Cotización',
    clienteId: 'CLI-011',
    ubicacion: 'Casa Parcela Antuco',
    sucursal: 'concepcion',
    vendedor: 'Ignacio Vera',
    tipoServicio: 'Instalación de equipos',
    lineaNegocio: 'Mixta',
    fechaEmision: '02-10-2026',
    vigenciaDias: 15,
    estado: 'Vencida',
    otIds: [],
    motivoRechazo: '',
    visitaTecnica: {
      fecha: '01-10-2026',
      tecnico: 'Daniel Ruiz',
      observaciones: 'Agua con alta dureza; se propuso estanque adicional y prefiltración.',
    },
    items: [
      { descripcion: 'Estanque hidroneumático 300L', tipo: 'Producto', cantidad: 1, precioUnitario: 390000, descuento: 0 },
      { descripcion: 'Instalación hidráulica domiciliaria', tipo: 'Servicio', cantidad: 1, precioUnitario: 180000, descuento: 0 },
    ],
    etapas: [],
    seguimiento: [],
    historialEstados: [
      { estado: 'Borrador', fecha: '02-10-2026' },
      { estado: 'Enviada', fecha: '02-10-2026' },
      { estado: 'Vencida', fecha: '18-10-2026' },
    ],
  },
  // 10. RECHAZADA (competencia)
  {
    id: 'COT-0010',
    tipoDoc: 'Cotización',
    clienteId: 'CLI-012',
    ubicacion: 'Faena Islón',
    sucursal: 'laserena',
    vendedor: 'Paula Araya',
    tipoServicio: 'Reparación',
    lineaNegocio: 'Servicios',
    fechaEmision: '10-05-2026',
    vigenciaDias: 15,
    estado: 'Rechazada',
    otIds: [],
    motivoRechazo: 'Cliente postergó reactivación de faena indefinidamente.',
    visitaTecnica: {
      fecha: '08-05-2026',
      tecnico: 'Héctor Gómez',
      observaciones: 'Evaluación para rehabilitar pozo de faena.',
    },
    items: [
      { descripcion: 'Diagnóstico y rehabilitación de pozo 80m', tipo: 'Servicio', cantidad: 1, precioUnitario: 1350000, descuento: 0 },
    ],
    etapas: [],
    seguimiento: [],
    historialEstados: [
      { estado: 'Borrador', fecha: '10-05-2026' },
      { estado: 'Enviada', fecha: '10-05-2026' },
      { estado: 'Rechazada', fecha: '22-05-2026' },
    ],
  },

  // === 4 PROYECTOS (3 a 4 etapas cada uno) ===

  // 11. PROYECTO APROBADO (etapas en distintos estados + vinculadas a OT reales + 1 pendiente)
  {
    id: 'PRY-0001',
    tipoDoc: 'Proyecto',
    clienteId: 'CLI-001',
    ubicacion: 'Fundo Santa Rosa - Pozo 2',
    sucursal: 'santiago',
    vendedor: 'Camila Fuentes',
    tipoServicio: 'Excavación de pozos',
    lineaNegocio: 'Mixta',
    fechaEmision: '01-10-2026',
    vigenciaDias: 30,
    estado: 'Aprobada',
    otIds: ['OT-2026-0288', 'OT-2026-0365'],
    motivoRechazo: '',
    visitaTecnica: {
      fecha: '26-09-2026',
      tecnico: 'Andrés Rojas',
      observaciones: 'Estudio hidrogeológico estima napa principal entre 65 y 105 m. Suelo aluvial con bolones. Acceso apto para perforadora rotativa.',
    },
    items: [],
    etapas: [
      {
        id: 'ETP-1',
        nombre: 'Perforación del pozo (110 m)',
        fechaEstimada: '14-10-2026',
        estado: 'Completada',
        otId: 'OT-2026-0288',
        items: [
          { descripcion: 'Perforación rotativa y entubado acero 8" (ml)', tipo: 'Servicio', cantidad: 110, precioUnitario: 48000, descuento: 0 },
          { descripcion: 'Grava seleccionada y desarrollo air-lift', tipo: 'Servicio', cantidad: 1, precioUnitario: 430000, descuento: 0 },
        ],
      },
      {
        id: 'ETP-2',
        nombre: 'Instalación de bomba y columna',
        fechaEstimada: '18-11-2026',
        estado: 'En ejecución',
        otId: 'OT-2026-0365',
        items: [
          { descripcion: 'Bomba sumergible Franklin 10 HP', tipo: 'Producto', cantidad: 1, precioUnitario: 1450000, descuento: 0 },
          { descripcion: 'Tubería HDPE PN10 90mm (tramo 6m)', tipo: 'Producto', cantidad: 12, precioUnitario: 35000, descuento: 0 },
        ],
      },
      {
        id: 'ETP-3',
        nombre: 'Puesta en marcha y telemetría',
        fechaEstimada: '18-12-2026',
        estado: 'Pendiente',
        otId: null,
        items: [
          { descripcion: 'Tablero de control con variador 10 HP', tipo: 'Producto', cantidad: 1, precioUnitario: 680000, descuento: 0 },
          { descripcion: 'Sonda de nivel sumergible 4-20mA', tipo: 'Producto', cantidad: 1, precioUnitario: 420000, descuento: 0 },
          { descripcion: 'Puesta en marcha e informe final DGA', tipo: 'Servicio', cantidad: 1, precioUnitario: 350000, descuento: 0 },
        ],
      },
    ],
    seguimiento: [
      { id: 'SEG-11', fecha: '02-12-2026', tipo: 'Visita', texto: 'Etapa 1 recibida conforme; falta emitir OT de Etapa 3.', recordatorio: '15-12-2026' },
    ],
    historialEstados: [
      { estado: 'Borrador', fecha: '01-10-2026' },
      { estado: 'Enviada', fecha: '02-10-2026' },
      { estado: 'En negociación', fecha: '05-10-2026' },
      { estado: 'Aprobada', fecha: '09-10-2026' },
    ],
  },
  // 12. PROYECTO EN NEGOCIACIÓN
  {
    id: 'PRY-0002',
    tipoDoc: 'Proyecto',
    clienteId: 'CLI-003',
    ubicacion: 'Obra Loteo San Pedro',
    sucursal: 'concepcion',
    vendedor: 'Ignacio Vera',
    tipoServicio: 'Excavación de pozos',
    lineaNegocio: 'Mixta',
    fechaEmision: '01-12-2026',
    vigenciaDias: 20,
    estado: 'En negociación',
    otIds: [],
    motivoRechazo: '',
    visitaTecnica: {
      fecha: '28-11-2026',
      tecnico: 'Pedro Alarcón',
      observaciones: 'Suelo arenoso con napa somera a 12 m; requiere entubado inmediato.',
    },
    items: [],
    etapas: [
      {
        id: 'ETP-21',
        nombre: 'Perforación pozo abastecimiento 60 m',
        fechaEstimada: '05-01-2027',
        estado: 'Pendiente',
        otId: null,
        items: [{ descripcion: 'Perforación y entubado acero 6" (ml)', tipo: 'Servicio', cantidad: 60, precioUnitario: 44000, descuento: 0 }],
      },
      {
        id: 'ETP-22',
        nombre: 'Aforo y análisis fisicoquímico',
        fechaEstimada: '12-01-2027',
        estado: 'Pendiente',
        otId: null,
        items: [{ descripcion: 'Prueba de bombeo 24h y muestreo laboratorio', tipo: 'Servicio', cantidad: 1, precioUnitario: 620000, descuento: 0 }],
      },
      {
        id: 'ETP-23',
        nombre: 'Instalación bomba y caseta',
        fechaEstimada: '20-01-2027',
        estado: 'Pendiente',
        otId: null,
        items: [
          { descripcion: 'Bomba sumergible Pedrollo 7.5 HP', tipo: 'Producto', cantidad: 1, precioUnitario: 1180000, descuento: 5 },
          { descripcion: 'Instalación hidráulica y eléctrica', tipo: 'Servicio', cantidad: 1, precioUnitario: 490000, descuento: 0 },
        ],
      },
    ],
    seguimiento: [
      { id: 'SEG-12', fecha: '08-12-2026', tipo: 'Llamada', texto: 'Constructora revisa carta Gantt para calzar con entrega de urbanización.', recordatorio: '14-12-2026' },
    ],
    historialEstados: [
      { estado: 'Borrador', fecha: '01-12-2026' },
      { estado: 'Enviada', fecha: '02-12-2026' },
      { estado: 'En negociación', fecha: '08-12-2026' },
    ],
  },
  // 13. PROYECTO BORRADOR
  {
    id: 'PRY-0003',
    tipoDoc: 'Proyecto',
    clienteId: 'CLI-010',
    ubicacion: 'Condominio Los Aromos',
    sucursal: 'valparaiso',
    vendedor: 'Marcelo Díaz',
    tipoServicio: 'Instalación de equipos',
    lineaNegocio: 'Mixta',
    fechaEmision: '09-12-2026',
    vigenciaDias: 20,
    estado: 'Borrador',
    otIds: [],
    motivoRechazo: '',
    visitaTecnica: {
      fecha: '08-12-2026',
      tecnico: 'Cristian Soto',
      observaciones: 'Ampliación de etapa 2 del condominio (18 parcelas nuevas).',
    },
    items: [],
    etapas: [
      {
        id: 'ETP-31',
        nombre: 'Obras civiles sala de bombas',
        fechaEstimada: '15-01-2027',
        estado: 'Pendiente',
        otId: null,
        items: [{ descripcion: 'Radier y manifold acero inoxidable', tipo: 'Servicio', cantidad: 1, precioUnitario: 950000, descuento: 0 }],
      },
      {
        id: 'ETP-32',
        nombre: 'Suministro y montaje de bombas',
        fechaEstimada: '25-01-2027',
        estado: 'Pendiente',
        otId: null,
        items: [
          { descripcion: 'Bomba sumergible Grundfos SP 15 HP', tipo: 'Producto', cantidad: 1, precioUnitario: 2150000, descuento: 0 },
          { descripcion: 'Estanque hidroneumático 500L', tipo: 'Producto', cantidad: 2, precioUnitario: 560000, descuento: 0 },
        ],
      },
      {
        id: 'ETP-33',
        nombre: 'Automatización y puesta en marcha',
        fechaEstimada: '02-02-2027',
        estado: 'Pendiente',
        otId: null,
        items: [
          { descripcion: 'Tablero de control con variador 10 HP', tipo: 'Producto', cantidad: 1, precioUnitario: 680000, descuento: 0 },
          { descripcion: 'Pruebas de presión y capacitación', tipo: 'Servicio', cantidad: 1, precioUnitario: 380000, descuento: 0 },
        ],
      },
    ],
    seguimiento: [],
    historialEstados: [
      { estado: 'Borrador', fecha: '09-12-2026' },
    ],
  },
  // 14. PROYECTO VENCIDO
  {
    id: 'PRY-0004',
    tipoDoc: 'Proyecto',
    clienteId: 'CLI-004',
    ubicacion: 'Sector Cuartel 4',
    sucursal: 'laserena',
    vendedor: 'Paula Araya',
    tipoServicio: 'Excavación de pozos',
    lineaNegocio: 'Mixta',
    fechaEmision: '10-08-2026',
    vigenciaDias: 30,
    estado: 'Vencida',
    otIds: [],
    motivoRechazo: '',
    visitaTecnica: {
      fecha: '05-08-2026',
      tecnico: 'Héctor Gómez',
      observaciones: 'Profundidad estimada 120 m en roca fracturada; acceso con pendiente moderada.',
    },
    items: [],
    etapas: [
      {
        id: 'ETP-41',
        nombre: 'Perforación DTH 120 m',
        fechaEstimada: '15-09-2026',
        estado: 'Pendiente',
        otId: null,
        items: [{ descripcion: 'Perforación en roca 8" (ml)', tipo: 'Servicio', cantidad: 120, precioUnitario: 58000, descuento: 0 }],
      },
      {
        id: 'ETP-42',
        nombre: 'Entubado y prueba de bombeo',
        fechaEstimada: '28-09-2026',
        estado: 'Pendiente',
        otId: null,
        items: [{ descripcion: 'Cañería acero galvanizado 3" (6m)', tipo: 'Producto', cantidad: 20, precioUnitario: 62000, descuento: 0 }],
      },
      {
        id: 'ETP-43',
        nombre: 'Equipamiento bombeo solar',
        fechaEstimada: '10-10-2026',
        estado: 'Pendiente',
        otId: null,
        items: [{ descripcion: 'Instalación sistema bombeo solar 10 HP', tipo: 'Servicio', cantidad: 1, precioUnitario: 1850000, descuento: 0 }],
      },
    ],
    seguimiento: [
      { id: 'SEG-14', fecha: '12-09-2026', tipo: 'Llamada', texto: 'Cliente pospuso decisión por espera de subsidio CNR.', recordatorio: '' },
    ],
    historialEstados: [
      { estado: 'Borrador', fecha: '10-08-2026' },
      { estado: 'Enviada', fecha: '11-08-2026' },
      { estado: 'Vencida', fecha: '10-09-2026' },
    ],
  },
];

/* =========================================================
   MÓDULO COTIZACIONES / PROYECTOS
   ========================================================= */
const CotizacionesModule = (() => {
  const docs = COTIZACIONES_MOCK_DATA;
  const ESTADOS_KANBAN = ['Borrador', 'Enviada', 'En negociación', 'Aprobada', 'Rechazada', 'Vencida'];

  const state = {
    viewMode: 'lista', // 'lista' | 'kanban'
    activeScreen: 'main', // 'main' | 'detail' | 'form'
    selectedDocId: null,
    pendingActionDocId: null,
    formItems: [],
    formEtapas: [],
  };

  const els = {};
  let toastTimer = null;

  function cacheDom() {
    els.mainView = document.getElementById('cotizacionesMainView');
    els.detailView = document.getElementById('cotizacionDetailView');
    els.formView = document.getElementById('cotizacionFormView');

    els.viewTabs = document.getElementById('cotViewTabs');
    els.btnNueva = document.getElementById('btnNuevaCotizacion');

    // Filtros propios
    els.fEstado = document.getElementById('filterCotEstado');
    els.fServicio = document.getElementById('filterCotServicio');
    els.fVendedor = document.getElementById('filterCotVendedor');
    els.fTipoDoc = document.getElementById('filterCotTipoDoc');

    // Lista y Kanban
    els.listaContainer = document.getElementById('cotListaContainer');
    els.listaBody = document.getElementById('cotListaBody');
    els.listaEmpty = document.getElementById('cotListaEmpty');
    els.kanbanContainer = document.getElementById('cotKanbanContainer');
    els.kanbanBoard = document.getElementById('cotKanbanBoard');
    els.kanbanEmpty = document.getElementById('cotKanbanEmpty');

    // Detalle
    els.btnVolver = document.getElementById('btnVolverCotizaciones');
    els.detailContent = document.getElementById('cotDetailContent');

    // Formulario
    els.btnCancelarForm = document.getElementById('btnCancelarFormCot');
    els.form = document.getElementById('formNuevaCotizacion');
    els.fcTipoDoc = document.getElementById('fcTipoDoc');
    els.fcTipoServicio = document.getElementById('fcTipoServicio');
    els.fcLineaNegocio = document.getElementById('fcLineaNegocio');
    els.fcClienteSearch = document.getElementById('fcClienteSearch');
    els.fcClienteSelect = document.getElementById('fcClienteSelect');
    els.fcVigenciaDias = document.getElementById('fcVigenciaDias');
    els.btnToggleClienteRapido = document.getElementById('btnToggleClienteRapido');
    els.btnCerrarClienteRapido = document.getElementById('btnCerrarClienteRapido');
    els.fcClienteRapidoBox = document.getElementById('fcClienteRapidoBox');
    els.btnGuardarClienteRapido = document.getElementById('btnGuardarClienteRapido');
    els.fcUbicacionSelect = document.getElementById('fcUbicacionSelect');
    els.fcUbicacionNuevaWrap = document.getElementById('fcUbicacionNuevaWrap');
    els.fcUbicacionNueva = document.getElementById('fcUbicacionNueva');
    els.fcSucursal = document.getElementById('fcSucursal');
    els.fcVendedor = document.getElementById('fcVendedor');
    els.fcItemsTitle = document.getElementById('fcItemsSectionTitle');
    els.btnAgregarItemOEtapa = document.getElementById('btnAgregarItemOEtapa');
    els.btnAgregarItemOEtapaLabel = document.getElementById('btnAgregarItemOEtapaLabel');
    els.fcItemsBuilder = document.getElementById('fcItemsBuilder');
    els.fcTotalsBox = document.getElementById('fcTotalsBox');
    els.btnGuardarBorrador = document.getElementById('btnGuardarBorrador');
    els.btnGuardarEnviada = document.getElementById('btnGuardarEnviada');

    // Modales y Toast
    els.modalRechazo = document.getElementById('modalCotRechazo');
    els.formRechazo = document.getElementById('formCotRechazo');
    els.inputMotivoRechazo = document.getElementById('inputMotivoRechazo');
    els.btnCerrarModalRechazo = document.getElementById('btnCerrarModalRechazo');
    els.btnCancelarRechazo = document.getElementById('btnCancelarRechazo');

    els.modalAprobada = document.getElementById('modalCotAprobada');
    els.modalAprobadaTexto = document.getElementById('modalAprobadaTexto');
    els.btnCerrarModalAprobada = document.getElementById('btnCerrarModalAprobada');
    els.btnAprobadaDespues = document.getElementById('btnAprobadaDespues');
    els.btnAprobadaConvertir = document.getElementById('btnAprobadaConvertir');

    els.modalVigencia = document.getElementById('modalExtenderVigencia');
    els.formVigencia = document.getElementById('formExtenderVigencia');
    els.inputDiasExtension = document.getElementById('inputDiasExtension');
    els.btnCerrarModalVigencia = document.getElementById('btnCerrarModalVigencia');
    els.btnCancelarVigencia = document.getElementById('btnCancelarVigencia');

    els.toast = document.getElementById('appToast');
  }

  /* -------------------------------------------------------
     Helpers de cálculo, vigencia y badges
     ------------------------------------------------------- */
  function showToast(htmlMessage, duration = 4500) {
    els.toast.innerHTML = htmlMessage;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add('hidden');
    }, duration);
  }

  function addDaysCL(dateStr, days) {
    const d = parseChileanDate(dateStr);
    d.setDate(d.getDate() + Number(days || 0));
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}-${mm}-${d.getFullYear()}`;
  }

  function getVigenciaInfo(doc) {
    const fechaVenc = doc.fechaVencimientoCustom || addDaysCL(doc.fechaEmision, doc.vigenciaDias);
    const vencDate = parseChileanDate(fechaVenc);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((vencDate - today) / 86400000);
    const isTerminal = doc.estado === 'Aprobada' || doc.estado === 'Rechazada';
    const soon = !isTerminal && doc.estado !== 'Vencida' && diffDays >= 0 && diffDays < 7;
    const expired = doc.estado === 'Vencida' || (!isTerminal && diffDays < 0);
    return { fechaVenc, diffDays, soon, expired };
  }

  function calcItemsTotals(items) {
    let bruto = 0;
    let descuentoTotal = 0;
    (items || []).forEach((it) => {
      const lineBruto = (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
      const lineDesc = lineBruto * ((Number(it.descuento) || 0) / 100);
      bruto += lineBruto;
      descuentoTotal += lineDesc;
    });
    const neto = Math.max(0, bruto - descuentoTotal);
    const iva = Math.round(neto * 0.19);
    return { bruto, descuentoTotal, neto, iva, totalConIva: neto + iva };
  }

  function getDocTotals(doc) {
    if (doc.tipoDoc === 'Proyecto') {
      const allItems = doc.etapas.flatMap((e) => e.items || []);
      return calcItemsTotals(allItems);
    }
    return calcItemsTotals(doc.items);
  }

  function getEstadoBadge(estado) {
    const map = {
      Borrador: 'badge-borrador',
      Enviada: 'badge-enviada',
      'En negociación': 'badge-negociacion',
      Aprobada: 'badge-aprobada',
      Rechazada: 'badge-rechazada',
      Vencida: 'badge-vencida',
    };
    return `<span class="badge ${map[estado] || ''}">${estado}</span>`;
  }

  function getEtapaBadge(estado) {
    const map = {
      Pendiente: 'badge-borrador',
      'OT creada': 'badge-enviada',
      'En ejecución': 'badge-negociacion',
      Completada: 'badge-aprobada',
    };
    return `<span class="badge ${map[estado] || ''}">${estado}</span>`;
  }

  function getDocById(id) {
    return docs.find((d) => d.id === id);
  }

  function getNextDocId(tipoDoc) {
    const prefix = tipoDoc === 'Proyecto' ? 'PRY' : 'COT';
    let maxNum = 0;
    docs.forEach((d) => {
      const m = d.id.match(new RegExp(`^${prefix}-(\\d+)$`));
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    });
    return `${prefix}-${String(maxNum + 1).padStart(4, '0')}`;
  }

  function hasPendingOtToCreate(doc) {
    if (doc.estado !== 'Aprobada') return false;
    if (doc.tipoDoc === 'Proyecto') {
      return doc.etapas.some((e) => !e.otId);
    }
    return !doc.otIds || doc.otIds.length === 0;
  }

  /* -------------------------------------------------------
     Filtros y vistas principales (Lista y Kanban)
     ------------------------------------------------------- */
  function populateVendedorFilter() {
    const current = els.fVendedor.value;
    const vendedores = [...new Set(docs.map((d) => d.vendedor))].sort((a, b) => a.localeCompare(b, 'es'));
    els.fVendedor.innerHTML =
      '<option value="todos">Todos los vendedores</option>' +
      vendedores.map((v) => `<option value="${v}">${v}</option>`).join('');
    if (vendedores.includes(current)) els.fVendedor.value = current;
  }

  function getFilteredDocs() {
    const gf = GlobalFilters.getState();
    const q = normalizeText(gf.search);
    const qRut = normalizeRut(gf.search);

    const fEstado = els.fEstado.value;
    const fServicio = els.fServicio.value;
    const fVendedor = els.fVendedor.value;
    const fTipoDoc = els.fTipoDoc.value;

    return docs
      .filter((d) => {
        const cliente = ClientesModule.getClienteById(d.clienteId);

        // Filtros globales del index
        if (gf.branch !== 'todas' && d.sucursal !== gf.branch) return false;
        if (!isDateInPeriod(d.fechaEmision, gf.period)) return false;
        if (q) {
          const matchId = normalizeText(d.id).includes(q);
          const matchClient = cliente && normalizeText(cliente.nombre).includes(q);
          const matchRut = cliente && qRut.length > 0 && normalizeRut(cliente.rut).includes(qRut);
          if (!matchId && !matchClient && !matchRut) return false;
        }

        // Filtros propios
        if (fEstado !== 'todos' && d.estado !== fEstado) return false;
        if (fServicio !== 'todos' && d.tipoServicio !== fServicio) return false;
        if (fVendedor !== 'todos' && d.vendedor !== fVendedor) return false;
        if (fTipoDoc !== 'todos' && d.tipoDoc !== fTipoDoc) return false;

        return true;
      })
      .sort((a, b) => parseChileanDate(b.fechaEmision) - parseChileanDate(a.fechaEmision));
  }

  function renderMainView() {
    const filtered = getFilteredDocs();
    els.listaContainer.classList.toggle('hidden', state.viewMode !== 'lista');
    els.kanbanContainer.classList.toggle('hidden', state.viewMode !== 'kanban');

    if (state.viewMode === 'lista') {
      renderLista(filtered);
    } else {
      renderKanban(filtered);
    }
    refreshIcons();
  }

  function renderLista(list) {
    if (list.length === 0) {
      els.listaBody.innerHTML = '';
      els.listaEmpty.classList.remove('hidden');
      return;
    }

    els.listaEmpty.classList.add('hidden');
    els.listaBody.innerHTML = list
      .map((d) => {
        const cliente = ClientesModule.getClienteById(d.clienteId);
        const totals = getDocTotals(d);
        const vig = getVigenciaInfo(d);
        const docBadge =
          d.tipoDoc === 'Proyecto'
            ? '<span class="badge badge-accent">Proyecto</span>'
            : '<span class="badge badge-primary">Cotización</span>';

        let vigBadge = '';
        if (vig.soon) {
          vigBadge = `<span class="vigencia-alerta">Vence en ${vig.diffDays === 0 ? 'hoy' : vig.diffDays + ' d'}</span>`;
        } else if (d.estado === 'Vencida') {
          vigBadge = '<span class="vigencia-alerta vencida">Vencida</span>';
        }

        return `
          <tr class="clickable-row" data-doc-id="${d.id}">
            <td><strong>${d.id}</strong></td>
            <td>
              <span class="cell-primary">${cliente ? cliente.nombre : d.clienteId}</span>
              <span class="cell-secondary">${cliente ? cliente.rut : ''}</span>
            </td>
            <td>${docBadge}</td>
            <td>${d.tipoServicio}</td>
            <td>${d.vendedor}</td>
            <td>${SUCURSALES_MAP[d.sucursal] || d.sucursal}</td>
            <td class="text-right"><strong>${formatCLP(totals.totalConIva)}</strong></td>
            <td>${d.fechaEmision}</td>
            <td>
              <span>${vig.fechaVenc}</span>
              ${vigBadge}
            </td>
            <td>${getEstadoBadge(d.estado)}</td>
          </tr>
        `;
      })
      .join('');
  }

  function renderKanban(list) {
    if (list.length === 0) {
      els.kanbanBoard.innerHTML = '';
      els.kanbanEmpty.classList.remove('hidden');
      return;
    }

    els.kanbanEmpty.classList.add('hidden');
    els.kanbanBoard.innerHTML = ESTADOS_KANBAN.map((estado) => {
      const colDocs = list.filter((d) => d.estado === estado);
      const colTotal = colDocs.reduce((sum, d) => sum + getDocTotals(d).totalConIva, 0);

      const cardsHtml = colDocs
        .map((d) => {
          const cliente = ClientesModule.getClienteById(d.clienteId);
          const totals = getDocTotals(d);
          const vig = getVigenciaInfo(d);
          const docTag = d.tipoDoc === 'Proyecto' ? '<span class="badge badge-accent">Proyecto</span>' : '<span class="badge badge-primary">Cotización</span>';
          const vigAlert = vig.soon
            ? `<span class="vigencia-alerta">Vence en ${vig.diffDays === 0 ? 'hoy' : vig.diffDays + ' d'}</span>`
            : '';

          return `
            <div class="kanban-card" draggable="true" data-doc-id="${d.id}">
              <div class="kanban-card-top">
                <span class="kanban-card-id">${d.id}</span>
                ${docTag}
              </div>
              <div class="kanban-card-client">${cliente ? cliente.nombre : d.clienteId}</div>
              <div class="kanban-card-amount">${formatCLP(totals.totalConIva)}</div>
              ${vigAlert}
              <div class="kanban-card-meta">
                <span>${d.vendedor}</span>
                <span>Vig: ${vig.fechaVenc}</span>
              </div>
            </div>
          `;
        })
        .join('');

      return `
        <div class="kanban-column" data-estado="${estado}">
          <div class="kanban-col-header">
            <div class="kanban-col-top">
              <span class="kanban-col-title">${estado}</span>
              <span class="kanban-col-count">${colDocs.length}</span>
            </div>
            <span class="kanban-col-total">${formatCLP(colTotal)}</span>
          </div>
          <div class="kanban-col-body" data-estado="${estado}">
            ${cardsHtml}
          </div>
        </div>
      `;
    }).join('');

    bindKanbanDragEvents();
  }

  function bindKanbanDragEvents() {
    els.kanbanBoard.querySelectorAll('.kanban-card').forEach((card) => {
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', card.dataset.docId);
        card.classList.add('dragging');
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        els.kanbanBoard.querySelectorAll('.kanban-column').forEach((col) => col.classList.remove('drag-over'));
      });
    });

    els.kanbanBoard.querySelectorAll('.kanban-column').forEach((col) => {
      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.classList.add('drag-over');
      });
      col.addEventListener('dragleave', (e) => {
        if (!col.contains(e.relatedTarget)) col.classList.remove('drag-over');
      });
      col.addEventListener('drop', (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        const docId = e.dataTransfer.getData('text/plain');
        const targetEstado = col.dataset.estado;
        if (docId && targetEstado) requestEstadoChange(docId, targetEstado);
      });
    });
  }

  /* -------------------------------------------------------
     Reglas de transición de estado (Rechazada / Aprobada / Vencida)
     ------------------------------------------------------- */
  function requestEstadoChange(docId, targetEstado) {
    const doc = getDocById(docId);
    if (!doc || doc.estado === targetEstado) return;

    // Regla: Vencida no pasa a Aprobada sin extender vigencia
    if (doc.estado === 'Vencida' && targetEstado === 'Aprobada') {
      state.pendingActionDocId = docId;
      els.inputDiasExtension.value = 15;
      els.modalVigencia.classList.remove('hidden');
      refreshIcons();
      return;
    }

    // Regla: Rechazada exige motivo obligatorio
    if (targetEstado === 'Rechazada') {
      state.pendingActionDocId = docId;
      els.inputMotivoRechazo.value = '';
      els.modalRechazo.classList.remove('hidden');
      refreshIcons();
      return;
    }

    // Aplicar cambio normal
    applyEstadoChange(doc, targetEstado);

    // Regla: Al pasar a Aprobada, ofrecer convertir en OT ahora o después
    if (targetEstado === 'Aprobada' && hasPendingOtToCreate(doc)) {
      state.pendingActionDocId = docId;
      els.modalAprobadaTexto.textContent =
        doc.tipoDoc === 'Proyecto'
          ? `El proyecto ${doc.id} fue aprobado. ¿Deseas crear las OT para sus etapas pendientes ahora o hacerlo después?`
          : `La cotización ${doc.id} fue aprobada. ¿Deseas convertirla en Orden de Trabajo ahora o hacerlo después?`;
      els.modalAprobada.classList.remove('hidden');
      refreshIcons();
    }
  }

  function applyEstadoChange(doc, newEstado) {
    doc.estado = newEstado;
    doc.historialEstados.push({ estado: newEstado, fecha: formatDateTodayCL() });
    if (typeof BodegaModule !== 'undefined') {
      if (newEstado === 'Aprobada') BodegaModule.reservarPorCotizacion(doc);
      if (newEstado === 'Rechazada' || newEstado === 'Vencida') BodegaModule.liberarReservasPorDocumento(doc.id);
    }
    refreshCurrentScreen();
  }

  /* -------------------------------------------------------
     Conversión en OT (Cotización simple o Proyecto por etapas)
     ------------------------------------------------------- */
  function convertCotizacionToOt(docId, stageId = null) {
    const doc = getDocById(docId);
    if (!doc || doc.estado !== 'Aprobada') return;

    const createdOts = [];

    if (doc.tipoDoc === 'Cotización') {
      if (doc.otIds.length > 0) return;
      const totals = calcItemsTotals(doc.items);
      const otId = ClientesModule.getNextOtId();
      const otObj = {
        id: otId,
        fecha: formatDateTodayCL(),
        fechaTermino: formatDateTodayCL(),
        categoria: doc.lineaNegocio === 'Productos' ? 'productos' : 'servicios',
        tipo: doc.tipoServicio,
        ubicacion: doc.ubicacion,
        equipo: doc.items[0]?.descripcion || 'Por definir en terreno',
        estado: 'Programada',
        monto: totals.totalConIva,
        sucursal: doc.sucursal,
        tecnicos: 'Por asignar',
        supervisor: doc.visitaTecnica.tecnico || doc.vendedor,
        descripcion: `OT generada desde ${doc.id} (${doc.tipoServicio}).`,
        materiales: doc.items.map((it) => ({
          nombre: it.descripcion,
          cantidad: it.cantidad,
          precioUnitario: Math.round(it.precioUnitario * (1 - (it.descuento || 0) / 100)),
        })),
        notas: [],
        cotizacionId: doc.id,
        etapaNombre: null,
      };
      ClientesModule.addOtToCliente(doc.clienteId, otObj);
      doc.otIds.push(otId);
      createdOts.push(otObj);
    } else {
      // Proyecto: una etapa puntual o todas las pendientes
      const targetStages = stageId
        ? doc.etapas.filter((e) => e.id === stageId && !e.otId)
        : doc.etapas.filter((e) => !e.otId);

      targetStages.forEach((etapa) => {
        const totals = calcItemsTotals(etapa.items);
        const otId = ClientesModule.getNextOtId();
        const otObj = {
          id: otId,
          fecha: etapa.fechaEstimada || formatDateTodayCL(),
          fechaTermino: etapa.fechaEstimada || formatDateTodayCL(),
          categoria: doc.lineaNegocio === 'Productos' ? 'productos' : 'servicios',
          tipo: `${doc.tipoServicio} — ${etapa.nombre}`,
          ubicacion: doc.ubicacion,
          equipo: etapa.items[0]?.descripcion || 'Equipo de proyecto',
          estado: 'Programada',
          monto: totals.totalConIva,
          sucursal: doc.sucursal,
          tecnicos: 'Por asignar',
          supervisor: doc.visitaTecnica.tecnico || doc.vendedor,
          descripcion: `OT generada desde ${doc.id} · Etapa: ${etapa.nombre}.`,
          materiales: etapa.items.map((it) => ({
            nombre: it.descripcion,
            cantidad: it.cantidad,
            precioUnitario: Math.round(it.precioUnitario * (1 - (it.descuento || 0) / 100)),
          })),
          notas: [],
          cotizacionId: doc.id,
          etapaNombre: etapa.nombre,
        };
        ClientesModule.addOtToCliente(doc.clienteId, otObj);
        etapa.otId = otId;
        etapa.estado = 'OT creada';
        doc.otIds.push(otId);
        createdOts.push(otObj);
      });
    }

    if (createdOts.length > 0) {
      const firstOt = createdOts[0];
      const msg =
        createdOts.length === 1
          ? `OT <strong>${firstOt.id}</strong> creada exitosamente.`
          : `Se crearon <strong>${createdOts.length} OT</strong> para las etapas pendientes.`;
      showToast(
        `${msg} <button type="button" class="toast-link" data-open-ot="${firstOt.id}" data-open-cli="${doc.clienteId}">Ver ${firstOt.id}</button>`,
        6500
      );
      refreshCurrentScreen();
    }
  }

  /* -------------------------------------------------------
     VISTA DETALLE
     ------------------------------------------------------- */
  function openDetail(docId) {
    state.selectedDocId = docId;
    state.activeScreen = 'detail';
    els.mainView.classList.add('hidden');
    els.formView.classList.add('hidden');
    els.detailView.classList.remove('hidden');
    renderDetail();
  }

  function backToMain() {
    state.activeScreen = 'main';
    state.selectedDocId = null;
    els.detailView.classList.add('hidden');
    els.formView.classList.add('hidden');
    els.mainView.classList.remove('hidden');
    renderMainView();
  }

  function refreshCurrentScreen() {
    populateVendedorFilter();
    if (state.activeScreen === 'detail') {
      renderDetail();
    } else if (state.activeScreen === 'main') {
      renderMainView();
    }
  }

  function renderDetail() {
    const doc = getDocById(state.selectedDocId);
    if (!doc) return;

    const cliente = ClientesModule.getClienteById(doc.clienteId);
    const totals = getDocTotals(doc);
    const vig = getVigenciaInfo(doc);
    const canConvert = hasPendingOtToCreate(doc);

    const estadoOptions = ESTADOS_KANBAN.map(
      (st) => `<option value="${st}" ${doc.estado === st ? 'selected' : ''}>${st}</option>`
    ).join('');

    // Bloque C: Tabla de ítems (simple o agrupada por etapa)
    let itemsRowsHtml = '';
    if (doc.tipoDoc === 'Proyecto') {
      itemsRowsHtml = doc.etapas
        .map((etapa, idx) => {
          const etTotals = calcItemsTotals(etapa.items);
          const rows = etapa.items
            .map((it) => {
              const sub = Math.round(it.cantidad * it.precioUnitario * (1 - (it.descuento || 0) / 100));
              const stockInd = it.tipo === 'Producto' && typeof BodegaModule !== 'undefined'
                ? ' ' + BodegaModule.getItemStockBadge(it.descripcion, doc.sucursal, it.cantidad, doc.id)
                : '';
              return `
                <tr>
                  <td>${it.descripcion}${stockInd}</td>
                  <td><span class="badge ${it.tipo === 'Producto' ? 'badge-accent' : 'badge-primary'}">${it.tipo}</span></td>
                  <td class="text-right">${it.cantidad}</td>
                  <td class="text-right">${formatCLP(it.precioUnitario)}</td>
                  <td class="text-right">${it.descuento || 0}%</td>
                  <td class="text-right"><strong>${formatCLP(sub)}</strong></td>
                </tr>
              `;
            })
            .join('');
          return `
            <tr class="etapa-group-row"><td colspan="6">Etapa ${idx + 1}: ${etapa.nombre}</td></tr>
            ${rows}
            <tr class="etapa-subtotal-row">
              <td colspan="5" class="text-right">Subtotal neto etapa:</td>
              <td class="text-right">${formatCLP(etTotals.neto)}</td>
            </tr>
          `;
        })
        .join('');
    } else {
      itemsRowsHtml = doc.items
        .map((it) => {
          const sub = Math.round(it.cantidad * it.precioUnitario * (1 - (it.descuento || 0) / 100));
          return `
            <tr>
              <td>${it.descripcion}</td>
              <td><span class="badge ${it.tipo === 'Producto' ? 'badge-accent' : 'badge-primary'}">${it.tipo}</span></td>
              <td class="text-right">${it.cantidad}</td>
              <td class="text-right">${formatCLP(it.precioUnitario)}</td>
              <td class="text-right">${it.descuento || 0}%</td>
              <td class="text-right"><strong>${formatCLP(sub)}</strong></td>
            </tr>
          `;
        })
        .join('');
    }

    // Bloque D: Etapas (solo Proyectos)
    let etapasBlockHtml = '';
    if (doc.tipoDoc === 'Proyecto') {
      const completedCount = doc.etapas.filter((e) => e.estado === 'Completada').length;
      const pct = doc.etapas.length ? Math.round((completedCount / doc.etapas.length) * 100) : 0;

      const etapasCards = doc.etapas
        .map((et, i) => {
          const etTotals = calcItemsTotals(et.items);
          const otAction = et.otId
            ? `<button type="button" class="link-action" data-open-ot="${et.otId}" data-open-cli="${doc.clienteId}">Ver ${et.otId}</button>`
            : doc.estado === 'Aprobada'
              ? `<button type="button" class="btn btn-accent" data-create-stage-ot="${et.id}">Crear OT</button>`
              : '<span class="text-muted" style="font-size:12px;">Requiere aprobación</span>';

          return `
            <div class="etapa-card">
              <div class="etapa-info">
                <span class="etapa-title">${i + 1}. ${et.nombre}</span>
                <span class="text-muted" style="font-size:12px;">Fecha estimada: ${et.fechaEstimada || 'Por definir'}</span>
              </div>
              <div class="etapa-actions">
                ${getEtapaBadge(et.estado)}
                <strong>${formatCLP(etTotals.totalConIva)}</strong>
                ${otAction}
              </div>
            </div>
          `;
        })
        .join('');

      etapasBlockHtml = `
        <div class="card">
          <h3 class="card-subtitle-title mb-4">Etapas del proyecto</h3>
          <div class="progress-wrap">
            <div class="progress-header">
              <span>Avance del proyecto</span>
              <span>${completedCount} / ${doc.etapas.length} etapas completadas (${pct}%)</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
          </div>
          <div class="etapas-list">${etapasCards}</div>
        </div>
      `;
    }

    // OT vinculadas (si es Cotización simple y ya tiene OT)
    const otSimpleLink =
      doc.tipoDoc === 'Cotización' && doc.otIds.length > 0
        ? `<div class="meta-item">
             <span class="meta-label">OT generada</span>
             <span class="meta-value"><button type="button" class="link-action" data-open-ot="${doc.otIds[0]}" data-open-cli="${doc.clienteId}">${doc.otIds[0]}</button></span>
           </div>`
        : '';

    // Seguimiento ordenado más reciente primero
    const segSorted = [...doc.seguimiento].sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));
    const segHtml = segSorted.length
      ? segSorted
          .map(
            (s) => `
              <div class="nota-item">
                <div class="nota-item-header">
                  <span class="badge ${s.tipo === 'Recordatorio' ? 'badge-warning' : 'badge-primary'}">${s.tipo}</span>
                  <span class="nota-date">${s.fecha}${s.recordatorio ? ` · Recordatorio: ${s.recordatorio}` : ''}</span>
                </div>
                <p class="nota-text">${s.texto}</p>
              </div>
            `
          )
          .join('')
      : '<p class="text-muted">Sin notas de seguimiento registradas.</p>';

    // Historial de estados
    const histHtml = doc.historialEstados
      .map((h) => `<div class="status-history-item">${getEstadoBadge(h.estado)}<span class="text-muted">${h.fecha}</span></div>`)
      .join('<i data-lucide="arrow-right" style="width:14px;height:14px;color:var(--text-muted);"></i>');

    els.detailContent.innerHTML = `
      <div class="cot-detail-stack">
        <!-- Encabezado del detalle -->
        <div class="card cot-detail-header">
          <div class="cot-detail-id-group">
            <h2 class="section-title">${doc.id}</h2>
            <span class="badge ${doc.tipoDoc === 'Proyecto' ? 'badge-accent' : 'badge-primary'}">${doc.tipoDoc}</span>
            <select id="detailEstadoSelect" class="select-control" aria-label="Cambiar estado">${estadoOptions}</select>
          </div>
          <div class="cot-detail-actions">
            ${
              canConvert
                ? `<button type="button" class="btn btn-accent" id="btnDetailConvertirOt">
                     <i data-lucide="wrench"></i>
                     <span>${doc.tipoDoc === 'Proyecto' ? 'Convertir etapas en OT' : 'Convertir en OT'}</span>
                   </button>`
                : ''
            }
            <button type="button" class="btn btn-secondary" id="btnDetailPdf">
              <i data-lucide="file-down"></i>
              <span>Generar PDF</span>
            </button>
            <button type="button" class="btn btn-secondary" id="btnDetailDuplicar">
              <i data-lucide="copy"></i>
              <span>Duplicar</span>
            </button>
          </div>
        </div>

        ${
          doc.estado === 'Rechazada' && doc.motivoRechazo
            ? `<div class="cot-reject-banner"><strong>Motivo de rechazo:</strong> ${doc.motivoRechazo}</div>`
            : ''
        }

        <!-- A) Datos generales -->
        <div class="card">
          <h3 class="card-subtitle-title mb-4">Datos generales</h3>
          <div class="cliente-meta-grid">
            <div class="meta-item">
              <span class="meta-label">Cliente</span>
              <span class="meta-value">
                <button type="button" class="link-action" data-open-cliente="${doc.clienteId}">${cliente ? cliente.nombre : doc.clienteId}</button>
              </span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Ubicación</span>
              <span class="meta-value">${doc.ubicacion}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Vendedor</span>
              <span class="meta-value">${doc.vendedor}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Sucursal</span>
              <span class="meta-value">${SUCURSALES_MAP[doc.sucursal] || doc.sucursal}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Fecha de emisión</span>
              <span class="meta-value">${doc.fechaEmision}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Vigencia</span>
              <span class="meta-value">
                ${vig.fechaVenc} (${doc.vigenciaDias} días)
                ${vig.soon ? `<span class="vigencia-alerta">Vence en ${vig.diffDays} d</span>` : ''}
              </span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Línea de negocio</span>
              <span class="meta-value">${doc.lineaNegocio}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Tipo de servicio</span>
              <span class="meta-value">${doc.tipoServicio}</span>
            </div>
            ${otSimpleLink}
          </div>
        </div>

        <!-- B) Visita técnica (editable) -->
        <form class="card" id="formVisitaTecnica">
          <div class="card-header-inline" style="padding:0 0 var(--space-3) 0; margin-bottom:var(--space-4);">
            <h3 class="card-subtitle-title">Visita técnica</h3>
            <button type="submit" class="btn btn-secondary">Guardar visita</button>
          </div>
          <div class="form-grid-2 mb-3">
            <div class="filter-group">
              <label class="filter-label" for="vtFecha">Fecha visita (dd-mm-aaaa)</label>
              <input type="text" id="vtFecha" class="input-control" value="${doc.visitaTecnica.fecha || ''}" placeholder="Ej: 10-12-2026" />
            </div>
            <div class="filter-group">
              <label class="filter-label" for="vtTecnico">Técnico / Supervisor</label>
              <input type="text" id="vtTecnico" class="input-control" value="${doc.visitaTecnica.tecnico || ''}" placeholder="Ej: Andrés Rojas" />
            </div>
          </div>
          <div class="filter-group">
            <label class="filter-label" for="vtObs">Observaciones previas (profundidad, tipo de suelo, acceso, napa, etc.)</label>
            <textarea id="vtObs" class="textarea-control" rows="3">${doc.visitaTecnica.observaciones || ''}</textarea>
          </div>
        </form>

        <!-- C) Ítems -->
        <div class="card">
          <h3 class="card-subtitle-title mb-4">Ítems presupuestados</h3>
          <div class="table-responsive" style="border:1px solid var(--border-color); border-radius:var(--radius-md);">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Descripción</th>
                  <th>Tipo</th>
                  <th class="text-right">Cant.</th>
                  <th class="text-right">P. Unitario</th>
                  <th class="text-right">Desc. %</th>
                  <th class="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>${itemsRowsHtml}</tbody>
            </table>
          </div>
          <div class="cot-totals-box">
            <div class="cot-total-line"><span>Subtotal</span><span>${formatCLP(totals.bruto)}</span></div>
            <div class="cot-total-line"><span>Descuento total</span><span>-${formatCLP(totals.descuentoTotal)}</span></div>
            <div class="cot-total-line"><span>Neto</span><span>${formatCLP(totals.neto)}</span></div>
            <div class="cot-total-line"><span>IVA (19%)</span><span>${formatCLP(totals.iva)}</span></div>
            <div class="cot-total-line grand-total"><span>Total</span><span>${formatCLP(totals.totalConIva)}</span></div>
          </div>
        </div>

        <!-- D) Etapas (solo Proyectos) -->
        ${etapasBlockHtml}

        <!-- E) Seguimiento -->
        <div class="notas-layout">
          <form class="card" id="formCotSeguimiento">
            <h3 class="card-subtitle-title mb-3">Agregar seguimiento</h3>
            <div class="filter-group mb-3">
              <label class="filter-label" for="segTipo">Tipo</label>
              <select id="segTipo" class="select-control">
                <option value="Llamada">Llamada</option>
                <option value="Visita">Visita</option>
                <option value="Recordatorio">Recordatorio</option>
              </select>
            </div>
            <div class="filter-group mb-3">
              <label class="filter-label" for="segRecordatorio">Fecha recordatorio (opcional)</label>
              <input type="text" id="segRecordatorio" class="input-control" placeholder="dd-mm-aaaa" />
            </div>
            <div class="filter-group mb-3">
              <label class="filter-label" for="segTexto">Detalle *</label>
              <textarea id="segTexto" class="textarea-control" rows="3" required placeholder="Registra acuerdos o próximos pasos..."></textarea>
            </div>
            <button type="submit" class="btn btn-primary">Guardar nota</button>
          </form>

          <div class="card">
            <h3 class="card-subtitle-title mb-4">Notas y seguimiento</h3>
            <div class="notas-list">${segHtml}</div>
          </div>
        </div>

        <!-- F) Historial de estados -->
        <div class="card">
          <h3 class="card-subtitle-title mb-3">Historial de estados</h3>
          <div class="status-history-list">${histHtml}</div>
        </div>
      </div>
    `;

    bindDetailEvents(doc);
    refreshIcons();
  }

  function bindDetailEvents(doc) {
    const estadoSelect = document.getElementById('detailEstadoSelect');
    if (estadoSelect) {
      estadoSelect.addEventListener('change', (e) => {
        const target = e.target.value;
        e.target.value = doc.estado; // Se actualiza solo si pasa validación/modal
        requestEstadoChange(doc.id, target);
      });
    }

    const btnConvert = document.getElementById('btnDetailConvertirOt');
    if (btnConvert) {
      btnConvert.addEventListener('click', () => convertCotizacionToOt(doc.id));
    }

    const btnPdf = document.getElementById('btnDetailPdf');
    if (btnPdf) {
      btnPdf.addEventListener('click', () => showToast('Función disponible próximamente.'));
    }

    const btnDup = document.getElementById('btnDetailDuplicar');
    if (btnDup) {
      btnDup.addEventListener('click', () => duplicateDoc(doc));
    }

    const formVt = document.getElementById('formVisitaTecnica');
    if (formVt) {
      formVt.addEventListener('submit', (e) => {
        e.preventDefault();
        doc.visitaTecnica.fecha = document.getElementById('vtFecha').value.trim();
        doc.visitaTecnica.tecnico = document.getElementById('vtTecnico').value.trim();
        doc.visitaTecnica.observaciones = document.getElementById('vtObs').value.trim();
        showToast('Datos de visita técnica actualizados.');
      });
    }

    const formSeg = document.getElementById('formCotSeguimiento');
    if (formSeg) {
      formSeg.addEventListener('submit', (e) => {
        e.preventDefault();
        const texto = document.getElementById('segTexto').value.trim();
        if (!texto) return;
        doc.seguimiento.unshift({
          id: `SEG-${Date.now()}`,
          fecha: formatDateTodayCL(),
          tipo: document.getElementById('segTipo').value,
          recordatorio: document.getElementById('segRecordatorio').value.trim(),
          texto,
        });
        renderDetail();
      });
    }
  }

  function duplicateDoc(doc) {
    const copy = JSON.parse(JSON.stringify(doc));
    copy.id = getNextDocId(doc.tipoDoc);
    copy.estado = 'Borrador';
    copy.fechaEmision = formatDateTodayCL();
    copy.fechaVencimientoCustom = null;
    copy.otIds = [];
    copy.motivoRechazo = '';
    copy.historialEstados = [{ estado: 'Borrador', fecha: formatDateTodayCL() }];
    if (copy.tipoDoc === 'Proyecto') {
      copy.etapas.forEach((et, idx) => {
        et.id = `ETP-${Date.now()}-${idx}`;
        et.estado = 'Pendiente';
        et.otId = null;
      });
    }
    docs.unshift(copy);
    populateVendedorFilter();
    showToast(`Documento duplicado como <strong>${copy.id}</strong> (Borrador).`);
    openDetail(copy.id);
  }

  /* -------------------------------------------------------
     FORMULARIO: NUEVA COTIZACIÓN / PROYECTO
     ------------------------------------------------------- */
  function openNewForm() {
    state.activeScreen = 'form';
    els.mainView.classList.add('hidden');
    els.detailView.classList.add('hidden');
    els.formView.classList.remove('hidden');

    els.form.reset();
    els.fcTipoDoc.value = 'Cotización';
    els.fcVigenciaDias.value = 15;
    els.fcClienteRapidoBox.classList.add('hidden');
    els.fcClienteSearch.value = '';

    populateFormClientes('');
    populateFormUbicaciones();

    state.formItems = [{ tipo: 'Servicio', productoId: '', descripcion: '', cantidad: 1, precioUnitario: 0, descuento: 0 }];
    state.formEtapas = [
      {
        nombre: 'Etapa 1: Perforación / Obras iniciales',
        fechaEstimada: '',
        items: [{ tipo: 'Servicio', productoId: '', descripcion: '', cantidad: 1, precioUnitario: 0, descuento: 0 }],
      },
    ];

    renderFormBuilder();
    refreshIcons();
  }

  function populateFormClientes(searchTerm = '', selectId = null) {
    const q = normalizeText(searchTerm);
    const qRut = normalizeRut(searchTerm);
    const list = ClientesModule.getClientes().filter((c) => {
      if (!q) return true;
      return normalizeText(c.nombre).includes(q) || (qRut && normalizeRut(c.rut).includes(qRut));
    });

    els.fcClienteSelect.innerHTML = list.length
      ? list.map((c) => `<option value="${c.id}">${c.nombre} (${c.rut})</option>`).join('')
      : '<option value="">Sin coincidencias</option>';

    if (selectId) els.fcClienteSelect.value = selectId;
  }

  function populateFormUbicaciones() {
    const cliente = ClientesModule.getClienteById(els.fcClienteSelect.value);
    const ubis = new Set();
    if (cliente) {
      Object.keys(cliente.ubicacionesMeta || {}).forEach((u) => ubis.add(u));
      (cliente.ots || []).forEach((ot) => ubis.add(ot.ubicacion));
      els.fcSucursal.value = cliente.sucursal;
      els.fcVendedor.value = cliente.vendedor;
    }

    const opts = [...ubis].map((u) => `<option value="${u}">${u}</option>`).join('');
    els.fcUbicacionSelect.innerHTML = opts + '<option value="__nueva__">+ Ingresar nueva ubicación...</option>';
    toggleNuevaUbicacionInput();
  }

  function toggleNuevaUbicacionInput() {
    const isNew = els.fcUbicacionSelect.value === '__nueva__';
    els.fcUbicacionNuevaWrap.classList.toggle('hidden', !isNew);
    els.fcUbicacionNueva.required = isNew;
  }

  function renderItemRowHtml(item, stageIdx, itemIdx) {
    const catOpts =
      '<option value="">Catálogo (opcional)...</option>' +
      PRODUCTOS_CATALOGO.map(
        (p) => `<option value="${p.id}" ${item.productoId === p.id ? 'selected' : ''}>${p.nombre} (${formatCLP(p.precio)})</option>`
      ).join('');
    const sub = Math.round((Number(item.cantidad) || 0) * (Number(item.precioUnitario) || 0) * (1 - (Number(item.descuento) || 0) / 100));

    return `
      <div class="builder-item-row" data-stage-idx="${stageIdx}" data-item-idx="${itemIdx}">
        <select class="select-control" data-field="tipo">
          <option value="Servicio" ${item.tipo === 'Servicio' ? 'selected' : ''}>Servicio</option>
          <option value="Producto" ${item.tipo === 'Producto' ? 'selected' : ''}>Producto</option>
        </select>
        <select class="select-control" data-field="productoId" ${item.tipo !== 'Producto' ? 'disabled' : ''}>${catOpts}</select>
        <input type="text" class="input-control" data-field="descripcion" value="${item.descripcion}" placeholder="Descripción del ítem" required />
        <input type="number" class="input-control" data-field="cantidad" min="1" value="${item.cantidad}" />
        <input type="number" class="input-control" data-field="precioUnitario" min="0" step="1000" value="${item.precioUnitario}" />
        <input type="number" class="input-control" data-field="descuento" min="0" max="100" value="${item.descuento}" />
        <strong class="text-right" data-line-subtotal>${formatCLP(sub)}</strong>
        <button type="button" class="btn-icon" data-remove-item aria-label="Eliminar ítem"><i data-lucide="trash-2"></i></button>
      </div>
    `;
  }

  function renderFormBuilder() {
    const isProyecto = els.fcTipoDoc.value === 'Proyecto';
    els.fcItemsTitle.textContent = isProyecto ? 'Etapas e ítems del proyecto' : 'Ítems de la cotización';
    els.btnAgregarItemOEtapaLabel.textContent = isProyecto ? 'Agregar etapa' : 'Agregar ítem';

    const headerHtml = `
      <div class="builder-item-row builder-item-header">
        <span>Tipo</span><span>Catálogo</span><span>Descripción</span><span>Cant.</span><span>P. Unitario</span><span>Desc %</span><span class="text-right">Subtotal</span><span></span>
      </div>
    `;

    if (!isProyecto) {
      els.fcItemsBuilder.innerHTML =
        headerHtml + state.formItems.map((it, idx) => renderItemRowHtml(it, -1, idx)).join('');
    } else {
      els.fcItemsBuilder.innerHTML = state.formEtapas
        .map(
          (et, sIdx) => `
            <div class="builder-stage-block" data-stage-block="${sIdx}">
              <div class="builder-stage-header">
                <div class="filter-group">
                  <label class="filter-label">Nombre de la etapa *</label>
                  <input type="text" class="input-control" data-stage-field="nombre" data-sidx="${sIdx}" value="${et.nombre}" required />
                </div>
                <div class="filter-group">
                  <label class="filter-label">Fecha estimada</label>
                  <input type="text" class="input-control" data-stage-field="fechaEstimada" data-sidx="${sIdx}" value="${et.fechaEstimada}" placeholder="dd-mm-aaaa" />
                </div>
                <div style="display:flex; gap:6px;">
                  <button type="button" class="btn btn-secondary" data-add-stage-item="${sIdx}">+ Ítem</button>
                  <button type="button" class="btn-icon" data-remove-stage="${sIdx}" aria-label="Eliminar etapa"><i data-lucide="trash-2"></i></button>
                </div>
              </div>
              ${headerHtml}
              ${et.items.map((it, iIdx) => renderItemRowHtml(it, sIdx, iIdx)).join('')}
            </div>
          `
        )
        .join('');
    }

    renderFormTotals();
    refreshIcons();
  }

  function renderFormTotals() {
    const isProyecto = els.fcTipoDoc.value === 'Proyecto';
    const allItems = isProyecto ? state.formEtapas.flatMap((e) => e.items) : state.formItems;
    const t = calcItemsTotals(allItems);
    els.fcTotalsBox.innerHTML = `
      <div class="cot-total-line"><span>Subtotal</span><span>${formatCLP(t.bruto)}</span></div>
      <div class="cot-total-line"><span>Descuento total</span><span>-${formatCLP(t.descuentoTotal)}</span></div>
      <div class="cot-total-line"><span>Neto</span><span>${formatCLP(t.neto)}</span></div>
      <div class="cot-total-line"><span>IVA (19%)</span><span>${formatCLP(t.iva)}</span></div>
      <div class="cot-total-line grand-total"><span>Total</span><span>${formatCLP(t.totalConIva)}</span></div>
    `;
  }

  function saveNewCotizacion(estadoInicial) {
    if (!els.form.reportValidity()) return;

    const tipoDoc = els.fcTipoDoc.value;
    const clienteId = els.fcClienteSelect.value;
    if (!clienteId) {
      showToast('Debes seleccionar o crear un cliente.');
      return;
    }

    const ubicacion =
      els.fcUbicacionSelect.value === '__nueva__'
        ? els.fcUbicacionNueva.value.trim()
        : els.fcUbicacionSelect.value;

    const today = formatDateTodayCL();
    const newId = getNextDocId(tipoDoc);

    const newDoc = {
      id: newId,
      tipoDoc,
      clienteId,
      ubicacion,
      sucursal: els.fcSucursal.value,
      vendedor: els.fcVendedor.value.trim(),
      tipoServicio: els.fcTipoServicio.value,
      lineaNegocio: els.fcLineaNegocio.value,
      fechaEmision: today,
      vigenciaDias: Number(els.fcVigenciaDias.value) || 15,
      estado: estadoInicial,
      otIds: [],
      motivoRechazo: '',
      visitaTecnica: { fecha: '', tecnico: '', observaciones: '' },
      items: tipoDoc === 'Cotización' ? JSON.parse(JSON.stringify(state.formItems)) : [],
      etapas:
        tipoDoc === 'Proyecto'
          ? state.formEtapas.map((et, idx) => ({
              id: `ETP-${Date.now()}-${idx}`,
              nombre: et.nombre.trim(),
              fechaEstimada: et.fechaEstimada.trim(),
              estado: 'Pendiente',
              otId: null,
              items: JSON.parse(JSON.stringify(et.items)),
            }))
          : [],
      seguimiento: [],
      historialEstados:
        estadoInicial === 'Enviada'
          ? [{ estado: 'Borrador', fecha: today }, { estado: 'Enviada', fecha: today }]
          : [{ estado: 'Borrador', fecha: today }],
    };

    docs.unshift(newDoc);
    populateVendedorFilter();
    showToast(`${tipoDoc} <strong>${newId}</strong> guardada como ${estadoInicial}.`);
    backToMain();
  }

  /* -------------------------------------------------------
     Eventos e inicialización
     ------------------------------------------------------- */
  function bindEvents() {
    // Suscripción a filtros globales del index
    GlobalFilters.subscribe((gf) => {
      if (gf.activeSection === 'cotizaciones' && state.activeScreen === 'main') {
        renderMainView();
      }
    });

    // Selector de vista Lista | Kanban
    els.viewTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn[data-view]');
      if (!btn) return;
      state.viewMode = btn.dataset.view;
      els.viewTabs.querySelectorAll('.tab-btn').forEach((b) => {
        const active = b.dataset.view === state.viewMode;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderMainView();
    });

    // Filtros propios
    [els.fEstado, els.fServicio, els.fVendedor, els.fTipoDoc].forEach((el) => {
      el.addEventListener('change', renderMainView);
    });

    // Abrir detalle desde Lista o Kanban
    els.listaBody.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-doc-id]');
      if (row) openDetail(row.dataset.docId);
    });

    els.kanbanBoard.addEventListener('click', (e) => {
      const card = e.target.closest('.kanban-card[data-doc-id]');
      if (card) openDetail(card.dataset.docId);
    });

    // Botones Volver y Nueva Cotización
    els.btnVolver.addEventListener('click', backToMain);
    els.btnNueva.addEventListener('click', openNewForm);
    els.btnCancelarForm.addEventListener('click', backToMain);

    // Delegación en detalle (enlaces a Cliente, OT y Crear OT por etapa)
    els.detailContent.addEventListener('click', (e) => {
      const cliBtn = e.target.closest('[data-open-cliente]');
      if (cliBtn) {
        ClientesModule.openClienteFromExternal(cliBtn.dataset.openCliente);
        return;
      }
const otBtn = e.target.closest('[data-open-ot]');
      if (otBtn) {
        OrdenesModule.openOtFromExternal(otBtn.dataset.openOt);
        return;
      }
      const stageBtn = e.target.closest('[data-create-stage-ot]');
      if (stageBtn) {
        convertCotizacionToOt(state.selectedDocId, stageBtn.dataset.createStageOt);
      }
    });

    // Delegación en Toast (enlace a OT recién creada)
    els.toast.addEventListener('click', (e) => {
      const otBtn = e.target.closest('[data-open-ot]');
      if (otBtn) {
        els.toast.classList.add('hidden');
        OrdenesModule.openOtFromExternal(otBtn.dataset.openOt);
      }
    });

    // Formulario: tipo doc, cliente, ubicación y creación rápida de cliente
    els.fcTipoDoc.addEventListener('change', renderFormBuilder);
    els.fcClienteSearch.addEventListener('input', (e) => {
      populateFormClientes(e.target.value);
      populateFormUbicaciones();
    });
    els.fcClienteSelect.addEventListener('change', populateFormUbicaciones);
    els.fcUbicacionSelect.addEventListener('change', toggleNuevaUbicacionInput);

    els.btnToggleClienteRapido.addEventListener('click', () => els.fcClienteRapidoBox.classList.remove('hidden'));
    els.btnCerrarClienteRapido.addEventListener('click', () => els.fcClienteRapidoBox.classList.add('hidden'));
    els.btnGuardarClienteRapido.addEventListener('click', () => {
      const nombre = document.getElementById('qcNombre').value.trim();
      const rut = document.getElementById('qcRut').value.trim();
      const telefono = document.getElementById('qcTelefono').value.trim();
      if (!nombre || !rut || !telefono) {
        showToast('Completa nombre, RUT y teléfono para crear el cliente.');
        return;
      }
      const nuevo = ClientesModule.addClienteQuick({
        nombre,
        rut,
        telefono,
        sucursal: els.fcSucursal.value,
        vendedor: els.fcVendedor.value.trim(),
      });
      els.fcClienteSearch.value = '';
      populateFormClientes('', nuevo.id);
      populateFormUbicaciones();
      els.fcClienteRapidoBox.classList.add('hidden');
      document.getElementById('qcNombre').value = '';
      document.getElementById('qcRut').value = '';
      document.getElementById('qcTelefono').value = '';
      showToast(`Cliente <strong>${nuevo.nombre}</strong> agregado a Clientes.`);
    });

    // Builder dinámico de ítems y etapas
    els.btnAgregarItemOEtapa.addEventListener('click', () => {
      if (els.fcTipoDoc.value === 'Proyecto') {
        state.formEtapas.push({
          nombre: `Etapa ${state.formEtapas.length + 1}`,
          fechaEstimada: '',
          items: [{ tipo: 'Servicio', productoId: '', descripcion: '', cantidad: 1, precioUnitario: 0, descuento: 0 }],
        });
      } else {
        state.formItems.push({ tipo: 'Servicio', productoId: '', descripcion: '', cantidad: 1, precioUnitario: 0, descuento: 0 });
      }
      renderFormBuilder();
    });

    els.fcItemsBuilder.addEventListener('click', (e) => {
      const addStageItemBtn = e.target.closest('[data-add-stage-item]');
      if (addStageItemBtn) {
        const sIdx = Number(addStageItemBtn.dataset.addStageItem);
        state.formEtapas[sIdx].items.push({ tipo: 'Servicio', productoId: '', descripcion: '', cantidad: 1, precioUnitario: 0, descuento: 0 });
        renderFormBuilder();
        return;
      }
      const remStageBtn = e.target.closest('[data-remove-stage]');
      if (remStageBtn) {
        const sIdx = Number(remStageBtn.dataset.removeStage);
        if (state.formEtapas.length > 1) {
          state.formEtapas.splice(sIdx, 1);
          renderFormBuilder();
        }
        return;
      }
      const remItemBtn = e.target.closest('[data-remove-item]');
      if (remItemBtn) {
        const row = remItemBtn.closest('.builder-item-row');
        const sIdx = Number(row.dataset.stageIdx);
        const iIdx = Number(row.dataset.itemIdx);
        const arr = sIdx >= 0 ? state.formEtapas[sIdx].items : state.formItems;
        if (arr.length > 1) {
          arr.splice(iIdx, 1);
          renderFormBuilder();
        }
      }
    });

    els.fcItemsBuilder.addEventListener('input', handleBuilderFieldChange);
    els.fcItemsBuilder.addEventListener('change', handleBuilderFieldChange);

    els.btnGuardarBorrador.addEventListener('click', () => saveNewCotizacion('Borrador'));
    els.btnGuardarEnviada.addEventListener('click', () => saveNewCotizacion('Enviada'));

    // Modal Motivo de rechazo
    const closeRechazo = () => {
      els.modalRechazo.classList.add('hidden');
      state.pendingActionDocId = null;
    };
    els.btnCerrarModalRechazo.addEventListener('click', closeRechazo);
    els.btnCancelarRechazo.addEventListener('click', closeRechazo);
    els.formRechazo.addEventListener('submit', (e) => {
      e.preventDefault();
      const doc = getDocById(state.pendingActionDocId);
      const motivo = els.inputMotivoRechazo.value.trim();
      if (!doc || !motivo) return;
      doc.motivoRechazo = motivo;
      applyEstadoChange(doc, 'Rechazada');
      closeRechazo();
    });

    // Modal Aprobada -> Convertir en OT
    const closeAprobada = () => {
      els.modalAprobada.classList.add('hidden');
      state.pendingActionDocId = null;
    };
    els.btnCerrarModalAprobada.addEventListener('click', closeAprobada);
    els.btnAprobadaDespues.addEventListener('click', closeAprobada);
    els.btnAprobadaConvertir.addEventListener('click', () => {
      const docId = state.pendingActionDocId;
      closeAprobada();
      if (docId) convertCotizacionToOt(docId);
    });

    // Modal Extender vigencia (para Vencida -> Aprobada)
    const closeVigencia = () => {
      els.modalVigencia.classList.add('hidden');
      state.pendingActionDocId = null;
    };
    els.btnCerrarModalVigencia.addEventListener('click', closeVigencia);
    els.btnCancelarVigencia.addEventListener('click', closeVigencia);
    els.formVigencia.addEventListener('submit', (e) => {
      e.preventDefault();
      const doc = getDocById(state.pendingActionDocId);
      const dias = Number(els.inputDiasExtension.value) || 15;
      if (!doc) return;
      doc.vigenciaDias = dias;
      doc.fechaVencimientoCustom = addDaysCL(formatDateTodayCL(), dias);
      applyEstadoChange(doc, 'Aprobada');
      const docId = doc.id;
      closeVigencia();
      if (hasPendingOtToCreate(doc)) {
        state.pendingActionDocId = docId;
        els.modalAprobadaTexto.textContent = `Vigencia extendida y ${doc.id} aprobada. ¿Deseas convertirla en OT ahora?`;
        els.modalAprobada.classList.remove('hidden');
      }
    });
  }

  function handleBuilderFieldChange(e) {
    // Campos de etapa
    if (e.target.dataset.stageField) {
      const sIdx = Number(e.target.dataset.sidx);
      state.formEtapas[sIdx][e.target.dataset.stageField] = e.target.value;
      return;
    }

    const row = e.target.closest('.builder-item-row');
    if (!row || !e.target.dataset.field) return;

    const sIdx = Number(row.dataset.stageIdx);
    const iIdx = Number(row.dataset.itemIdx);
    const item = sIdx >= 0 ? state.formEtapas[sIdx].items[iIdx] : state.formItems[iIdx];
    const field = e.target.dataset.field;

    if (field === 'tipo') {
      item.tipo = e.target.value;
      if (item.tipo !== 'Producto') item.productoId = '';
      renderFormBuilder();
      return;
    }

    if (field === 'productoId') {
      item.productoId = e.target.value;
      const prod = PRODUCTOS_CATALOGO.find((p) => p.id === item.productoId);
      if (prod) {
        item.descripcion = prod.nombre;
        item.precioUnitario = prod.precio;
      }
      renderFormBuilder();
      return;
    }

    item[field] = field === 'descripcion' ? e.target.value : Number(e.target.value) || 0;
    const sub = Math.round((Number(item.cantidad) || 0) * (Number(item.precioUnitario) || 0) * (1 - (Number(item.descuento) || 0) / 100));
    const subEl = row.querySelector('[data-line-subtotal]');
    if (subEl) subEl.textContent = formatCLP(sub);
    renderFormTotals();
  }

function openDocFromExternal(docId) {
    if (window.AppNav) window.AppNav.activateSection('cotizaciones', 'Cotizaciones / Proyectos');
    openDetail(docId);
  }

  function syncStageFromOt(ot) {
    const est = normalizeOtEstado(ot.estado);
    docs.forEach((d) => {
      if (d.tipoDoc !== 'Proyecto') return;
      d.etapas.forEach((et) => {
        if (et.otId !== ot.id) return;
        if (est === 'En ejecución' || est === 'En pausa') et.estado = 'En ejecución';
        else if (est === 'Completada' || est === 'Cerrada/Facturada') et.estado = 'Completada';
        else et.estado = 'OT creada';
      });
    });
    if (state.activeScreen === 'detail') renderDetail();
  }

  function init() {
    cacheDom();
    populateVendedorFilter();
    bindEvents();
    renderMainView();
  }

  return { init, openDocFromExternal, syncStageFromOt, showToast };
})();

/* =========================================================
   CATÁLOGO DE RECURSOS ASIGNABLES — ÓRDENES DE TRABAJO
   (Bloque separado y comentado para fácil reemplazo por API)
   ========================================================= */
const RECURSOS_CATALOGO = [
  // PERSONAL DE TERRENO (2 supervisores por sucursal + técnicos, operadores, ayudantes)
  { id: 'PER-01', nombre: 'Andrés Rojas', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Perforación y Bombeo', sucursal: 'santiago', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-02', nombre: 'Rodrigo Pérez', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Tableros y Automatización', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: null },
  { id: 'PER-03', nombre: 'Luis Morales', categoria: 'Personal', cargo: 'Técnico Senior', especialidad: 'Electrobombas', sucursal: 'santiago', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-04', nombre: 'Jorge Araya', categoria: 'Personal', cargo: 'Operador Maquinaria', especialidad: 'Perforadora Rotativa', sucursal: 'santiago', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-05', nombre: 'Matías Silva', categoria: 'Personal', cargo: 'Ayudante', especialidad: 'Terreno General', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: null },

  { id: 'PER-06', nombre: 'Marcelo Díaz', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Proyectos APR', sucursal: 'valparaiso', estado: 'Disponible', proximaMantencion: null },
  { id: 'PER-07', nombre: 'Cristian Soto', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Hidráulica y Mantención', sucursal: 'valparaiso', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-08', nombre: 'Felipe Navarro', categoria: 'Personal', cargo: 'Técnico', especialidad: 'Telemetría y Dosificación', sucursal: 'valparaiso', estado: 'Disponible', proximaMantencion: null },
  { id: 'PER-09', nombre: 'Bastián Lagos', categoria: 'Personal', cargo: 'Operador Maquinaria', especialidad: 'Perforación y Grúa', sucursal: 'valparaiso', estado: 'Disponible', proximaMantencion: null },

  { id: 'PER-10', nombre: 'Ignacio Vera', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Obras Industriales', sucursal: 'concepcion', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-11', nombre: 'Pedro Alarcón', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Agotamiento y Bombeo', sucursal: 'concepcion', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-12', nombre: 'Daniel Ruiz', categoria: 'Personal', cargo: 'Técnico', especialidad: 'Ósmosis y Bombas', sucursal: 'concepcion', estado: 'Disponible', proximaMantencion: null },
  { id: 'PER-13', nombre: 'Esteban Muñoz', categoria: 'Personal', cargo: 'Ayudante', especialidad: 'Apoyo Faena', sucursal: 'concepcion', estado: 'Disponible', proximaMantencion: null },

  { id: 'PER-14', nombre: 'Paula Araya', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Riego y Solar', sucursal: 'laserena', estado: 'Disponible', proximaMantencion: null },
  { id: 'PER-15', nombre: 'Héctor Gómez', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Perforación DTH', sucursal: 'laserena', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-16', nombre: 'Claudio Vega', categoria: 'Personal', cargo: 'Operador Maquinaria', especialidad: 'Perforación en Roca', sucursal: 'laserena', estado: 'Disponible', proximaMantencion: null },

  // MAQUINARIA (Perforadoras escasas = cuello de botella)
  { id: 'MAQ-01', nombre: 'Perforadora Rotativa HP-300', categoria: 'Maquinaria', sucursal: 'santiago', estado: 'En uso', proximaMantencion: relDateCL(25) },
  { id: 'MAQ-02', nombre: 'Perforadora DTH HP-220', categoria: 'Maquinaria', sucursal: 'laserena', estado: 'En mantención', proximaMantencion: relDateCL(1), mantencionFechas: { inicio: relDateCL(0), fin: relDateCL(3) } },
  { id: 'MAQ-03', nombre: 'Perforadora HP-180 Sur', categoria: 'Maquinaria', sucursal: 'concepcion', estado: 'En uso', proximaMantencion: relDateCL(18) },
  { id: 'MAQ-04', nombre: 'Perforadora Compacta HP-150', categoria: 'Maquinaria', sucursal: 'valparaiso', estado: 'Disponible', proximaMantencion: relDateCL(32) },
  { id: 'MAQ-05', nombre: 'Camión Grúa Pluma 12T', categoria: 'Maquinaria', sucursal: 'santiago', estado: 'En uso', proximaMantencion: relDateCL(15) },
  { id: 'MAQ-06', nombre: 'Retroexcavadora CAT 420F', categoria: 'Maquinaria', sucursal: 'concepcion', estado: 'Disponible', proximaMantencion: relDateCL(22) },
  { id: 'MAQ-07', nombre: 'Minicargador Bobcat S590', categoria: 'Maquinaria', sucursal: 'valparaiso', estado: 'Disponible', proximaMantencion: relDateCL(28) },
  { id: 'MAQ-08', nombre: 'Compresor Air-Lift 400 CFM', categoria: 'Maquinaria', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: relDateCL(19) },
  { id: 'MAQ-09', nombre: 'Camión Aljibe 10.000 L', categoria: 'Maquinaria', sucursal: 'laserena', estado: 'Disponible', proximaMantencion: relDateCL(12) },

  // VEHÍCULOS (con patente ficticia)
  { id: 'VEH-01', nombre: 'Camioneta 4x4 Hilux (PGRT-42)', categoria: 'Vehículos', patente: 'PGRT-42', sucursal: 'santiago', estado: 'En uso', proximaMantencion: relDateCL(14) },
  { id: 'VEH-02', nombre: 'Camión Apoyo 3/4 (KLWX-88)', categoria: 'Vehículos', patente: 'KLWX-88', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: relDateCL(20) },
  { id: 'VEH-03', nombre: 'Camioneta 4x4 L200 (RTYZ-19)', categoria: 'Vehículos', patente: 'RTYZ-19', sucursal: 'valparaiso', estado: 'En uso', proximaMantencion: relDateCL(11) },
  { id: 'VEH-04', nombre: 'Camioneta 4x4 Ranger (SCDF-55)', categoria: 'Vehículos', patente: 'SCDF-55', sucursal: 'concepcion', estado: 'En uso', proximaMantencion: relDateCL(16) },
  { id: 'VEH-05', nombre: 'Camioneta 4x4 D-Max (TLMN-73)', categoria: 'Vehículos', patente: 'TLMN-73', sucursal: 'laserena', estado: 'Disponible', proximaMantencion: relDateCL(21) },

  // HERRAMIENTAS PUNTUALES
  { id: 'HER-01', nombre: 'Equipo de Aforo y Caudalímetro', categoria: 'Herramientas', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: relDateCL(40) },
  { id: 'HER-02', nombre: 'Bomba de Prueba Sumergible 15 HP', categoria: 'Herramientas', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: relDateCL(30) },
  { id: 'HER-03', nombre: 'Generador Eléctrico 25 kVA', categoria: 'Herramientas', sucursal: 'concepcion', estado: 'En uso', proximaMantencion: relDateCL(17) },
  { id: 'HER-04', nombre: 'Soldadora Inverter Industrial', categoria: 'Herramientas', sucursal: 'valparaiso', estado: 'Disponible', proximaMantencion: null },
  { id: 'HER-05', nombre: 'Geófono / Detector de Napa', categoria: 'Herramientas', sucursal: 'laserena', estado: 'Disponible', proximaMantencion: relDateCL(45) },
  { id: 'HER-06', nombre: 'Cámara de Inspección de Pozos 200m', categoria: 'Herramientas', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: relDateCL(35) },
];

/* =========================================================
   MÓDULO ÓRDENES DE TRABAJO (OPERATIVO + PANEL UNIFICADO)
   ========================================================= */
const OrdenesModule = (() => {
  const state = {
    activeView: 'calendario', // 'calendario' | 'historial' | 'kanban' | 'recursos'
    calMode: 'mes', // 'mes' | 'semana'
    calAnchor: new Date(),
    sortCol: 'fecha',
    sortDir: 'desc',
    drawerOtId: null,
    drawerTab: 'resumen',
    pendingConflictAction: null,
    pendingPausaOtId: null,
    pendingChecklistOtId: null,
  };

  const els = {};

  /* -------------------------------------------------------
     1. Preparación de datos: enriquece OT existentes + agrega
        OT operativas relativas a la fecha actual (~40 en total)
     ------------------------------------------------------- */
  function buildDefaultChecklist(tipo, completada) {
    const base = [
      { id: 'chk-1', texto: 'Verificación de seguridad y charla 5 min en terreno', done: completada },
      { id: 'chk-2', texto: 'Inspección de equipos y medición eléctrica/hidráulica', done: completada },
      { id: 'chk-3', texto: 'Ejecución técnica principal según protocolo', done: completada },
      { id: 'chk-4', texto: 'Pruebas de funcionamiento y orden de faena', done: completada },
    ];
    return base;
  }

  function mapTipoServicioCanon(rawTipo) {
    const t = normalizeText(rawTipo);
    if (t.includes('excav') || t.includes('perfor')) return 'Excavación de pozos';
    if (t.includes('instal') || t.includes('telemetr') || t.includes('montaje')) return 'Instalación de equipos';
    if (t.includes('repar') || t.includes('extrac') || t.includes('cambio')) return 'Reparación';
    if (t.includes('compra') || t.includes('venta') || t.includes('producto')) return 'Venta de productos';
    return 'Mantención';
  }

  function prepareData() {
    const clientes = CLIENTES_MOCK_DATA;

    // 1A. Normalizar y enriquecer OT ya existentes en CLIENTES_MOCK_DATA
    clientes.forEach((cli) => {
      cli.ots.forEach((ot) => {
        ot.estado = normalizeOtEstado(ot.estado);
        ot.tipoServicioCanon = mapTipoServicioCanon(ot.tipo);
        ot.responsable = ot.responsable || ot.supervisor || 'Andrés Rojas';
        ot.prioridad = ot.prioridad || 'Normal';
        ot.origen = ot.origen || (ot.cotizacionId ? (ot.cotizacionId.startsWith('PRY') ? 'Proyecto' : 'Cotización') : 'Directa');
        ot.fechaInicioReal = ot.fechaInicioReal || (ot.estado !== 'Programada' ? ot.fecha : '');
        ot.fechaTerminoReal = ot.fechaTerminoReal || (ot.estado === 'Completada' || ot.estado === 'Cerrada/Facturada' ? ot.fechaTermino : '');
        ot.recursos = ot.recursos || [];
        ot.checklist = ot.checklist || buildDefaultChecklist(ot.tipo, ot.estado === 'Completada' || ot.estado === 'Cerrada/Facturada');
        ot.horas = ot.horas || [{ persona: ot.responsable, horas: 6, fecha: ot.fecha }];
        ot.evidencias = ot.evidencias || [
          { id: 'EV-1', momento: 'Antes', leyenda: 'Estado inicial del punto de intervención', fecha: ot.fecha },
        ];
        ot.incidencias = ot.incidencias || [];
        ot.conformidad = ot.conformidad !== undefined ? ot.conformidad : null;
        ot.tieneConflicto = Boolean(ot.tieneConflicto);
        ot.motivoPausa = ot.motivoPausa || '';
      });
    });

    // Vincular origen en OT que ya estaban referenciadas desde COTIZACIONES_MOCK_DATA
    COTIZACIONES_MOCK_DATA.forEach((doc) => {
      (doc.otIds || []).forEach((otId) => {
        const found = findOtWithClient(otId);
        if (found) {
          found.ot.origen = doc.tipoDoc;
          found.ot.cotizacionId = doc.id;
          if (doc.tipoDoc === 'Proyecto') {
            const st = doc.etapas.find((e) => e.otId === otId);
            if (st) found.ot.etapaNombre = st.nombre;
          }
        }
      });
    });

    // 1B. Agregar ~26 OT operativas con fechas relativas a HOY (para llegar a ~40 OT)
    const nuevasOtsSeed = [
      // 3 OT ATRASADAS (fechaTermino < hoy, no completadas)
      { cli: 'CLI-001', id: 'OT-2026-0420', offIni: -5, offFin: -2, tipo: 'Excavación de pozos', ubi: 'Fundo Santa Rosa - Pozo 2', eq: 'Perforadora Rotativa HP-300', est: 'En ejecución', suc: 'santiago', resp: 'Andrés Rojas', rec: ['PER-01', 'PER-04', 'MAQ-01', 'VEH-01'], monto: 4200000, prio: 'Urgente', ori: 'Proyecto' },
      { cli: 'CLI-003', id: 'OT-2026-0421', offIni: -4, offFin: -1, tipo: 'Reparación', ubi: 'Planta Áridos Coronel', eq: 'Bomba centrífuga KSB 15 HP', est: 'En ejecución', suc: 'concepcion', resp: 'Pedro Alarcón', rec: ['PER-11', 'PER-12', 'VEH-04'], monto: 780000, prio: 'Urgente', ori: 'Directa' },
      { cli: 'CLI-009', id: 'OT-2026-0422', offIni: -3, offFin: -1, tipo: 'Mantención', ubi: 'Sede Comunitaria', eq: 'Bomba sumergible 3 HP', est: 'Programada', suc: 'valparaiso', resp: 'Cristian Soto', rec: ['PER-07', 'VEH-03'], monto: 310000, prio: 'Normal', ori: 'Directa' },

      // 1 OT EN PAUSA CON MOTIVO
      { cli: 'CLI-005', id: 'OT-2026-0423', offIni: -2, offFin: 2, tipo: 'Instalación de equipos', ubi: 'Planta Tratamiento RILES', eq: 'Planta ósmosis inversa 20 m³/h', est: 'En pausa', suc: 'concepcion', resp: 'Ignacio Vera', rec: ['PER-10', 'HER-03'], monto: 1950000, prio: 'Normal', ori: 'Cotización', motivoPausa: 'Espera de válvula motorizada de importación retenida en aduana.' },

      // PAR DE OT CON CHOQUE REAL DE RECURSOS (MAQ-01 solapada del +1 al +3)
      { cli: 'CLI-007', id: 'OT-2026-0424', offIni: 0, offFin: 3, tipo: 'Excavación de pozos', ubi: 'Pozo Principal', eq: 'Perforadora Rotativa HP-300', est: 'En ejecución', suc: 'santiago', resp: 'Andrés Rojas', rec: ['PER-01', 'PER-04', 'MAQ-01', 'MAQ-05'], monto: 5100000, prio: 'Urgente', ori: 'Proyecto', tieneConflicto: true },
      { cli: 'CLI-006', id: 'OT-2026-0425', offIni: 1, offFin: 4, tipo: 'Excavación de pozos', ubi: 'Parcela Chicureo', eq: 'Perforadora Rotativa HP-300', est: 'Programada', suc: 'santiago', resp: 'Rodrigo Pérez', rec: ['PER-02', 'MAQ-01', 'VEH-02'], monto: 3600000, prio: 'Normal', ori: 'Directa', tieneConflicto: true },

      // 1 OT COMPLETADA SIN CONFORMIDAD
      { cli: 'CLI-002', id: 'OT-2026-0426', offIni: -3, offFin: -2, tipo: 'Mantención', ubi: 'Estación de Bombeo Norte', eq: 'Bomba Grundfos SP 15 HP', est: 'Completada', suc: 'valparaiso', resp: 'Cristian Soto', rec: ['PER-07', 'PER-08', 'VEH-03'], monto: 490000, prio: 'Normal', ori: 'Directa', conf: null },

      // 2 OT CERRADAS/FACTURADAS CON CONFORMIDAD REGISTRADA
      { cli: 'CLI-004', id: 'OT-2026-0427', offIni: -8, offFin: -7, tipo: 'Mantención', ubi: 'Sector Cuartel 4', eq: 'Bomba solar Lorentz 7.5 HP', est: 'Cerrada/Facturada', suc: 'laserena', resp: 'Héctor Gómez', rec: ['PER-15', 'VEH-05'], monto: 580000, prio: 'Normal', ori: 'Directa', conf: { nombre: 'Patricio Contreras (Jefe Riego)', fecha: relDateCL(-7), firmaDataUrl: '' } },
      { cli: 'CLI-008', id: 'OT-2026-0428', offIni: -6, offFin: -5, tipo: 'Instalación de equipos', ubi: 'Sala de Bombas Subterráneo', eq: 'Grupo presión constante 3 bombas', est: 'Cerrada/Facturada', suc: 'laserena', resp: 'Paula Araya', rec: ['PER-14', 'PER-15', 'VEH-05'], monto: 1290000, prio: 'Normal', ori: 'Cotización', conf: { nombre: 'Lorena Méndez (Gerenta Ops.)', fecha: relDateCL(-5), firmaDataUrl: '' } },

      // ACTIVIDAD ESTA SEMANA Y PRÓXIMAS 3 SEMANAS EN LAS 4 SUCURSALES
      { cli: 'CLI-001', id: 'OT-2026-0429', offIni: 0, offFin: 1, tipo: 'Mantención', ubi: 'Packing Central', eq: 'Sistema hidroneumático doble 5 HP', est: 'En ejecución', suc: 'santiago', resp: 'Luis Morales', rec: ['PER-03', 'VEH-01', 'HER-01'], monto: 420000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-002', id: 'OT-2026-0430', offIni: 1, offFin: 2, tipo: 'Instalación de equipos', ubi: 'Estanque Elevado Sector Alto', eq: 'Dosificador de cloro Grundfos DDA', est: 'Programada', suc: 'valparaiso', resp: 'Marcelo Díaz', rec: ['PER-06', 'PER-08', 'HER-04'], monto: 650000, prio: 'Normal', ori: 'Cotización' },
      { cli: 'CLI-003', id: 'OT-2026-0431', offIni: 2, offFin: 5, tipo: 'Excavación de pozos', ubi: 'Obra Loteo San Pedro', eq: 'Perforadora HP-180 Sur', est: 'Programada', suc: 'concepcion', resp: 'Ignacio Vera', rec: ['PER-10', 'PER-13', 'MAQ-03', 'MAQ-06'], monto: 4850000, prio: 'Urgente', ori: 'Proyecto' },
      { cli: 'CLI-004', id: 'OT-2026-0432', offIni: 3, offFin: 4, tipo: 'Venta de productos', ubi: 'Sector Cuartel 4', eq: 'Estanque hidroneumático 500L', est: 'Programada', suc: 'laserena', resp: 'Paula Araya', rec: ['PER-14', 'VEH-05'], monto: 1120000, prio: 'Normal', ori: 'Cotización' },
      { cli: 'CLI-010', id: 'OT-2026-0433', offIni: 4, offFin: 6, tipo: 'Instalación de equipos', ubi: 'Condominio Los Aromos', eq: 'Sistema presurización 2x7.5 HP', est: 'Programada', suc: 'valparaiso', resp: 'Marcelo Díaz', rec: ['PER-06', 'PER-09', 'MAQ-07'], monto: 2300000, prio: 'Normal', ori: 'Proyecto' },
      { cli: 'CLI-011', id: 'OT-2026-0434', offIni: 2, offFin: 2, tipo: 'Venta de productos', ubi: 'Casa Parcela Antuco', eq: 'Ablandador de agua 45L', est: 'Programada', suc: 'concepcion', resp: 'Daniel Ruiz', rec: ['PER-12', 'VEH-04'], monto: 195000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-005', id: 'OT-2026-0435', offIni: 6, offFin: 7, tipo: 'Mantención', ubi: 'Planta Tratamiento RILES', eq: 'Planta ósmosis inversa 20 m³/h', est: 'Programada', suc: 'concepcion', resp: 'Pedro Alarcón', rec: ['PER-11', 'PER-12', 'HER-03'], monto: 890000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-006', id: 'OT-2026-0436', offIni: 7, offFin: 7, tipo: 'Reparación', ubi: 'Parcela Chicureo', eq: 'Tablero de control con variador 10 HP', est: 'Programada', suc: 'santiago', resp: 'Rodrigo Pérez', rec: ['PER-02', 'VEH-02'], monto: 540000, prio: 'Normal', ori: 'Cotización' },
      { cli: 'CLI-008', id: 'OT-2026-0437', offIni: 8, offFin: 9, tipo: 'Instalación de equipos', ubi: 'Sala de Bombas Subterráneo', eq: 'Bomba sumergible Pedrollo 7.5 HP', est: 'Programada', suc: 'laserena', resp: 'Héctor Gómez', rec: ['PER-15', 'PER-16', 'HER-05'], monto: 1620000, prio: 'Normal', ori: 'Cotización' },
      { cli: 'CLI-001', id: 'OT-2026-0438', offIni: 9, offFin: 10, tipo: 'Mantención', ubi: 'Fundo Santa Rosa - Pozo 1', eq: 'Bomba sumergible Pedrollo 7.5 HP', est: 'Programada', suc: 'santiago', resp: 'Luis Morales', rec: ['PER-03', 'PER-05', 'MAQ-08', 'HER-06'], monto: 710000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-009', id: 'OT-2026-0439', offIni: 10, offFin: 11, tipo: 'Mantención', ubi: 'Sede Comunitaria', eq: 'Bomba sumergible 3 HP', est: 'Programada', suc: 'valparaiso', resp: 'Cristian Soto', rec: ['PER-07', 'VEH-03'], monto: 380000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-007', id: 'OT-2026-0440', offIni: 12, offFin: 13, tipo: 'Reparación', ubi: 'Pozo Principal', eq: 'Bomba 12.5 HP', est: 'Programada', suc: 'santiago', resp: 'Andrés Rojas', rec: ['PER-01', 'MAQ-05', 'HER-02'], monto: 1180000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-004', id: 'OT-2026-0441', offIni: 14, offFin: 17, tipo: 'Excavación de pozos', ubi: 'Sector Cuartel 4', eq: 'Perforadora DTH HP-220', est: 'Programada', suc: 'laserena', resp: 'Héctor Gómez', rec: ['PER-15', 'PER-16', 'MAQ-02', 'MAQ-09'], monto: 6200000, prio: 'Normal', ori: 'Proyecto' },
      { cli: 'CLI-010', id: 'OT-2026-0442', offIni: 15, offFin: 18, tipo: 'Excavación de pozos', ubi: 'Condominio Los Aromos', eq: 'Perforadora Compacta HP-150', est: 'Programada', suc: 'valparaiso', resp: 'Marcelo Díaz', rec: ['PER-06', 'PER-09', 'MAQ-04'], monto: 4400000, prio: 'Normal', ori: 'Proyecto' },
      { cli: 'CLI-003', id: 'OT-2026-0443', offIni: 18, offFin: 19, tipo: 'Mantención', ubi: 'Planta Áridos Coronel', eq: 'Bomba centrífuga KSB 15 HP', est: 'Programada', suc: 'concepcion', resp: 'Pedro Alarcón', rec: ['PER-11', 'VEH-04'], monto: 640000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-002', id: 'OT-2026-0444', offIni: -10, offFin: -9, tipo: 'Reparación', ubi: 'Estación de Bombeo Norte', eq: 'Sensor de nivel ultrasónico', est: 'Completada', suc: 'valparaiso', resp: 'Felipe Navarro', rec: ['PER-08', 'VEH-03'], monto: 290000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-001', id: 'OT-2026-0445', offIni: -12, offFin: -11, tipo: 'Venta de productos', ubi: 'Packing Central', eq: 'Filtro de anillas 2" 120 mesh', est: 'Cerrada/Facturada', suc: 'santiago', resp: 'Camila Fuentes', rec: ['VEH-02'], monto: 410000, prio: 'Normal', ori: 'Directa', conf: { nombre: 'Juan Carlos Tapia', fecha: relDateCL(-11), firmaDataUrl: '' } },
    ];

    nuevasOtsSeed.forEach((s) => {
      const cli = clientes.find((c) => c.id === s.cli);
      if (!cli || cli.ots.some((o) => o.id === s.id)) return;
      const done = s.est === 'Completada' || s.est === 'Cerrada/Facturada';
      cli.ots.push({
        id: s.id,
        fecha: relDateCL(s.offIni),
        fechaTermino: relDateCL(s.offFin),
        fechaInicioReal: s.est !== 'Programada' ? relDateCL(s.offIni) : '',
        fechaTerminoReal: done ? relDateCL(s.offFin) : '',
        categoria: s.tipo === 'Venta de productos' ? 'productos' : 'servicios',
        tipo: s.tipo,
        tipoServicioCanon: s.tipo,
        ubicacion: s.ubi,
        equipo: s.eq,
        estado: s.est,
        monto: s.monto,
        sucursal: s.suc,
        responsable: s.resp,
        tecnicos: s.resp,
        supervisor: s.resp,
        prioridad: s.prio,
        origen: s.ori,
        cotizacionId: null,
        etapaNombre: null,
        recursos: s.rec,
        tieneConflicto: Boolean(s.tieneConflicto),
        motivoPausa: s.motivoPausa || '',
        descripcion: `Trabajo operativo de ${s.tipo.toLowerCase()} en ${s.ubi} (${s.eq}).`,
        materiales: [
          { nombre: `Insumos y repuestos — ${s.eq}`, cantidad: 1, precioUnitario: Math.round(s.monto * 0.4) },
          { nombre: 'Mano de obra y operación en terreno', cantidad: 1, precioUnitario: Math.round(s.monto * 0.6) },
        ],
        checklist: buildDefaultChecklist(s.tipo, done),
        horas: [{ persona: s.resp, horas: 8, fecha: relDateCL(s.offIni) }],
        evidencias: [
          { id: `EV-${s.id}-1`, momento: 'Antes', leyenda: 'Condición inicial en terreno', fecha: relDateCL(s.offIni) },
          ...(done ? [{ id: `EV-${s.id}-2`, momento: 'Después', leyenda: 'Equipo operando tras pruebas', fecha: relDateCL(s.offFin) }] : []),
        ],
        incidencias: s.est === 'En pausa' ? [{ id: 'INC-1', descripcion: s.motivoPausa, gravedad: 'Alta', fecha: relDateCL(s.offIni + 1), resuelta: false }] : [],
        conformidad: s.conf || null,
        notas: s.motivoPausa ? [{ fecha: relDateCL(0), autor: s.resp, texto: `Pausada: ${s.motivoPausa}` }] : [],
      });
    });
  }

  /* -------------------------------------------------------
     2. Acceso unificado a TODAS las OT (sin duplicar datos)
     ------------------------------------------------------- */
  function getAllOtsFlat() {
    const list = [];
    ClientesModule.getClientes().forEach((cli) => {
      (cli.ots || []).forEach((ot) => {
        list.push({ ot, cliente: cli });
      });
    });
    return list;
  }

  function findOtWithClient(otId) {
    for (const cli of ClientesModule.getClientes()) {
      const ot = (cli.ots || []).find((o) => o.id === otId);
      if (ot) return { ot, cliente: cli };
    }
    return null;
  }

  function getRecursoById(resId) {
    return RECURSOS_CATALOGO.find((r) => r.id === resId);
  }

  /* -------------------------------------------------------
     3. Función reutilizable de validación de conflictos
     ------------------------------------------------------- */
  function rangesOverlap(startA, endA, startB, endB) {
    const a1 = parseChileanDate(startA);
    const a2 = parseChileanDate(endA || startA);
    const b1 = parseChileanDate(startB);
    const b2 = parseChileanDate(endB || startB);
    return a1 <= b2 && b1 <= a2;
  }

  function validateResourceAssignment({ otId, resourceIds, fechaInicio, fechaTermino, sucursal }) {
    const conflicts = [];
    const allOts = getAllOtsFlat();

    (resourceIds || []).forEach((resId) => {
      const res = getRecursoById(resId);
      if (!res) return;

      // 1) Recurso en mantención
      if (res.estado === 'En mantención') {
        if (!res.mantencionFechas || rangesOverlap(fechaInicio, fechaTermino, res.mantencionFechas.inicio, res.mantencionFechas.fin)) {
          conflicts.push(`${res.nombre} (${res.id}) está en mantención (${res.mantencionFechas ? `del ${res.mantencionFechas.inicio} al ${res.mantencionFechas.fin}` : 'bloqueado'}).`);
        }
      }

      // 2) Sucursal distinta
      if (sucursal && res.sucursal !== sucursal) {
        conflicts.push(`${res.nombre} (${res.id}) pertenece a ${SUCURSALES_MAP[res.sucursal]} (distinta a ${SUCURSALES_MAP[sucursal]}).`);
      }

      // 3) Superposición con otra OT activa
      allOts.forEach(({ ot }) => {
        if (ot.id === otId) return;
        const est = normalizeOtEstado(ot.estado);
        if (est === 'Completada' || est === 'Cerrada/Facturada') return;
        if (!(ot.recursos || []).includes(resId)) return;
        if (rangesOverlap(fechaInicio, fechaTermino, ot.fecha, ot.fechaTermino || ot.fecha)) {
          conflicts.push(`${res.nombre} (${res.id}) ya está asignado a ${ot.id} del ${ot.fecha} al ${ot.fechaTermino || ot.fecha}.`);
        }
      });
    });

    return conflicts;
  }

  function showConflictModal(conflicts, onForce) {
    state.pendingConflictAction = onForce;
    els.conflictoList.innerHTML = conflicts.map((c) => `<li>${c}</li>`).join('');
    els.modalConflicto.classList.remove('hidden');
    refreshIcons();
  }

  /* -------------------------------------------------------
     4. Cache DOM y filtros compartidos entre las 4 vistas
     ------------------------------------------------------- */
  function cacheDom() {
    els.viewTabs = document.getElementById('otViewTabs');
    els.btnNuevaOt = document.getElementById('btnNuevaOt');

    els.fEstado = document.getElementById('filterOtEstado');
    els.fServicio = document.getElementById('filterOtServicio');
    els.fResponsable = document.getElementById('filterOtResponsable');
    els.fRecurso = document.getElementById('filterOtRecurso');
    els.fAtrasadas = document.getElementById('filterOtAtrasadas');

    els.vCalendario = document.getElementById('otViewCalendario');
    els.vHistorial = document.getElementById('otViewHistorial');
    els.vKanban = document.getElementById('otViewKanban');

    // Calendario
    els.btnCalPrev = document.getElementById('btnCalPrev');
    els.btnCalToday = document.getElementById('btnCalToday');
    els.btnCalNext = document.getElementById('btnCalNext');
    els.calPeriodLabel = document.getElementById('calPeriodLabel');
    els.calModeTabs = document.getElementById('calModeTabs');
    els.calGrid = document.getElementById('calGridContainer');

    // Historial
    els.histTable = document.getElementById('otHistorialTable');
    els.histBody = document.getElementById('otHistorialBody');
    els.histEmpty = document.getElementById('otHistorialEmpty');

    // Kanban
    els.kanbanBoard = document.getElementById('otKanbanBoard');
    els.kanbanEmpty = document.getElementById('otKanbanEmpty');

    // Panel lateral compartido
    els.drawerOverlay = document.getElementById('otDrawerOverlay');
    els.drawer = document.getElementById('otDrawer');
    els.drawerHeader = document.getElementById('otDrawerHeader');
    els.drawerTabs = document.getElementById('otDrawerTabs');
    els.drawerBody = document.getElementById('otDrawerBody');
    els.btnCloseDrawer = document.getElementById('btnCloseOtDrawer');

    // Modales
    els.modalNuevaOt = document.getElementById('modalNuevaOt');
    els.formNuevaOt = document.getElementById('formNuevaOt');
    els.btnCerrarModalNuevaOt = document.getElementById('btnCerrarModalNuevaOt');
    els.btnCancelarNuevaOt = document.getElementById('btnCancelarNuevaOt');
    els.notClienteSearch = document.getElementById('notClienteSearch');
    els.notClienteSelect = document.getElementById('notClienteSelect');
    els.notUbicacionSelect = document.getElementById('notUbicacionSelect');
    els.notUbicacionNuevaWrap = document.getElementById('notUbicacionNuevaWrap');
    els.notUbicacionNueva = document.getElementById('notUbicacionNueva');
    els.notSucursal = document.getElementById('notSucursal');
    els.notResponsable = document.getElementById('notResponsable');
    els.notRecursosChecklist = document.getElementById('notRecursosChecklist');

    els.modalConflicto = document.getElementById('modalOtConflicto');
    els.conflictoList = document.getElementById('otConflictoList');
    els.btnCerrarConflicto = document.getElementById('btnCerrarModalConflicto');
    els.btnConflictoCancelar = document.getElementById('btnConflictoCancelar');
    els.btnConflictoForzar = document.getElementById('btnConflictoForzar');

    els.modalPausa = document.getElementById('modalOtPausa');
    els.formPausa = document.getElementById('formOtPausa');
    els.inputMotivoPausa = document.getElementById('inputMotivoPausa');
    els.btnCerrarPausa = document.getElementById('btnCerrarModalPausa');
    els.btnCancelarPausa = document.getElementById('btnCancelarPausa');

    els.modalChecklist = document.getElementById('modalOtChecklistWarn');
    els.checklistWarnMsg = document.getElementById('otChecklistWarnMsg');
    els.btnCerrarChecklist = document.getElementById('btnCerrarModalChecklist');
    els.btnChecklistCancelar = document.getElementById('btnChecklistCancelar');
    els.btnChecklistContinuar = document.getElementById('btnChecklistContinuar');
  }

  function populateLocalFilters() {
    const responsables = [...new Set(getAllOtsFlat().map(({ ot }) => ot.responsable))].sort((a, b) => a.localeCompare(b, 'es'));
    const curResp = els.fResponsable.value;
    els.fResponsable.innerHTML =
      '<option value="todos">Todos los responsables</option>' +
      responsables.map((r) => `<option value="${r}">${r}</option>`).join('');
    if (responsables.includes(curResp)) els.fResponsable.value = curResp;

    const curRec = els.fRecurso.value;
    els.fRecurso.innerHTML =
      '<option value="todos">Todos los recursos</option>' +
      RECURSOS_CATALOGO.map((r) => `<option value="${r.id}">${r.nombre} (${r.categoria})</option>`).join('');
    if (curRec) els.fRecurso.value = curRec;
  }

  function getFilteredOts(applyPeriod = true) {
    const gf = GlobalFilters.getState();
    const q = normalizeText(gf.search);

    const fEst = els.fEstado.value;
    const fSrv = els.fServicio.value;
    const fResp = els.fResponsable.value;
    const fRec = els.fRecurso.value;
    const fAtr = els.fAtrasadas.checked;

    return getAllOtsFlat().filter(({ ot, cliente }) => {
      // Filtros globales
      if (gf.branch !== 'todas' && ot.sucursal !== gf.branch) return false;
      if (applyPeriod && !isDateInPeriod(ot.fecha, gf.period)) return false;
      if (q) {
        const mId = normalizeText(ot.id).includes(q);
        const mCli = normalizeText(cliente.nombre).includes(q);
        const mUbi = normalizeText(ot.ubicacion).includes(q);
        if (!mId && !mCli && !mUbi) return false;
      }

      // Filtros propios de OT
      if (fEst !== 'todos' && normalizeOtEstado(ot.estado) !== fEst) return false;
      if (fSrv !== 'todos' && (ot.tipoServicioCanon || mapTipoServicioCanon(ot.tipo)) !== fSrv) return false;
      if (fResp !== 'todos' && ot.responsable !== fResp) return false;
      if (fRec !== 'todos' && !(ot.recursos || []).includes(fRec)) return false;
      if (fAtr && !isOtOverdue(ot)) return false;

      return true;
    });
  }

function renderActiveView() {
    els.vCalendario.classList.toggle('hidden', state.activeView !== 'calendario');
    els.vHistorial.classList.toggle('hidden', state.activeView !== 'historial');
    els.vKanban.classList.toggle('hidden', state.activeView !== 'kanban');

    if (state.activeView === 'calendario') renderCalendario();
    if (state.activeView === 'historial') renderHistorial();
    if (state.activeView === 'kanban') renderKanban();
    refreshIcons();
  }

  /* -------------------------------------------------------
     5A. VISTA CALENDARIO (Mes y Semana + Drag & Drop)
     ------------------------------------------------------- */
  function getMondayOfWeek(d) {
    const copy = new Date(d);
    copy.setHours(0, 0, 0, 0);
    const day = copy.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    copy.setDate(copy.getDate() + diff);
    return copy;
  }

  function renderCalendario() {
    const items = getFilteredOts(true);
    const todayStr = formatDateTodayCL();
    const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    let days = [];

    if (state.calMode === 'mes') {
      const y = state.calAnchor.getFullYear();
      const m = state.calAnchor.getMonth();
      els.calPeriodLabel.textContent = state.calAnchor.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
      const firstDay = new Date(y, m, 1);
      const start = getMondayOfWeek(firstDay);
      for (let i = 0; i < 42; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        days.push({ date: d, otherMonth: d.getMonth() !== m });
      }
    } else {
      const start = getMondayOfWeek(state.calAnchor);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      els.calPeriodLabel.textContent = `Semana ${formatDateObjCL(start)} al ${formatDateObjCL(end)}`;
      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        days.push({ date: d, otherMonth: false });
      }
    }

    const headHtml = weekdays.map((w) => `<div class="cal-weekday-head">${w}</div>`).join('');
    const cellsHtml = days
      .map(({ date, otherMonth }) => {
        const dStr = formatDateObjCL(date);
        const dayOts = items.filter(({ ot }) => rangesOverlap(dStr, dStr, ot.fecha, ot.fechaTermino || ot.fecha));
        const pills = dayOts
          .map(({ ot, cliente }) => {
            const overdue = isOtOverdue(ot);
            const cls = [
              'cal-event-pill',
              getOtEstadoClass(ot.estado),
              overdue ? 'is-overdue' : '',
              ot.tieneConflicto ? 'has-conflict' : '',
            ].join(' ');
            const label = state.calMode === 'semana'
              ? `<strong>${ot.id}</strong><br>${cliente.nombre}<br><span style="opacity:0.8;">${ot.responsable}</span>`
              : `${overdue ? '⚠ ' : ''}<strong>${ot.id}</strong> ${cliente.nombre}`;
            return `<div class="${cls}" draggable="true" data-ot-id="${ot.id}" title="${ot.id} — ${cliente.nombre} (${ot.estado})">${label}</div>`;
          })
          .join('');

        return `
          <div class="cal-day-cell ${otherMonth ? 'other-month' : ''} ${dStr === todayStr ? 'is-today' : ''}" data-cal-date="${dStr}">
            <div class="cal-day-num">${date.getDate()}</div>
            ${pills}
          </div>
        `;
      })
      .join('');

    els.calGrid.innerHTML = `<div class="${state.calMode === 'mes' ? 'cal-grid-month' : 'cal-grid-week'}">${headHtml}${cellsHtml}</div>`;
    bindCalendarioDragEvents();
  }

  function bindCalendarioDragEvents() {
    els.calGrid.querySelectorAll('.cal-event-pill').forEach((el) => {
      el.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', el.dataset.otId);
      });
    });

    els.calGrid.querySelectorAll('.cal-day-cell').forEach((cell) => {
      cell.addEventListener('dragover', (e) => {
        e.preventDefault();
        cell.classList.add('drag-over');
      });
      cell.addEventListener('dragleave', () => cell.classList.remove('drag-over'));
      cell.addEventListener('drop', (e) => {
        e.preventDefault();
        cell.classList.remove('drag-over');
        const otId = e.dataTransfer.getData('text/plain');
        const targetDate = cell.dataset.calDate;
        if (otId && targetDate) rescheduleOt(otId, targetDate);
      });
    });
  }

  function rescheduleOt(otId, newStartStr) {
    const found = findOtWithClient(otId);
    if (!found) return;
    const { ot } = found;
    const oldStart = parseChileanDate(ot.fecha);
    const oldEnd = parseChileanDate(ot.fechaTermino || ot.fecha);
    const durationDays = Math.max(0, Math.round((oldEnd - oldStart) / 86400000));

    const newEndDate = parseChileanDate(newStartStr);
    newEndDate.setDate(newEndDate.getDate() + durationDays);
    const newEndStr = formatDateObjCL(newEndDate);

    const conflicts = validateResourceAssignment({
      otId: ot.id,
      resourceIds: ot.recursos,
      fechaInicio: newStartStr,
      fechaTermino: newEndStr,
      sucursal: ot.sucursal,
    });

    const applyMove = (markConflict) => {
      ot.fecha = newStartStr;
      ot.fechaTermino = newEndStr;
      ot.tieneConflicto = markConflict;
      syncAllModules();
      CotizacionesModule.showToast(`${ot.id} reprogramada del ${newStartStr} al ${newEndStr}.`);
    };

    if (conflicts.length > 0) {
      showConflictModal(conflicts, () => applyMove(true));
    } else {
      applyMove(false);
    }
  }

  /* -------------------------------------------------------
     5B. VISTA HISTORIAL (Tabla ordenable)
     ------------------------------------------------------- */
  function renderHistorial() {
    const items = getFilteredOts(true);

    // Actualizar indicadores visuales de orden
    els.histTable.querySelectorAll('.sortable-th').forEach((th) => {
      th.classList.remove('sort-asc', 'sort-desc');
      if (th.dataset.sort === state.sortCol) {
        th.classList.add(state.sortDir === 'asc' ? 'sort-asc' : 'sort-desc');
      }
    });

    if (items.length === 0) {
      els.histBody.innerHTML = '';
      els.histEmpty.classList.remove('hidden');
      return;
    }

    els.histEmpty.classList.add('hidden');
    const dir = state.sortDir === 'asc' ? 1 : -1;
    items.sort((a, b) => {
      const col = state.sortCol;
      if (col === 'fecha') return (parseChileanDate(a.ot.fecha) - parseChileanDate(b.ot.fecha)) * dir;
      if (col === 'monto') return ((a.ot.monto || 0) - (b.ot.monto || 0)) * dir;
      const valA = col === 'cliente' ? a.cliente.nombre : String(a.ot[col] || '');
      const valB = col === 'cliente' ? b.cliente.nombre : String(b.ot[col] || '');
      return valA.localeCompare(valB, 'es') * dir;
    });

    els.histBody.innerHTML = items
      .map(({ ot, cliente }) => {
        const overdue = isOtOverdue(ot);
        return `
          <tr class="clickable-row" data-ot-id="${ot.id}">
            <td>
              <strong>${ot.id}</strong>
              ${overdue ? '<span class="vigencia-alerta vencida">Atrasada</span>' : ''}
            </td>
            <td>${ot.fecha}</td>
            <td>${cliente.nombre}</td>
            <td>${ot.tipo}</td>
            <td>${ot.ubicacion}</td>
            <td>${SUCURSALES_MAP[ot.sucursal] || ot.sucursal}</td>
            <td>${ot.responsable}</td>
            <td>${getOtEstadoBadge(ot.estado)}</td>
            <td><span class="badge">${ot.origen}</span></td>
            <td class="text-right"><strong>${formatCLP(ot.monto)}</strong></td>
          </tr>
        `;
      })
      .join('');
  }

  /* -------------------------------------------------------
     5C. VISTA KANBAN (5 columnas + reglas de transición)
     ------------------------------------------------------- */
  function renderKanban() {
    const items = getFilteredOts(true);
    if (items.length === 0) {
      els.kanbanBoard.innerHTML = '';
      els.kanbanEmpty.classList.remove('hidden');
      return;
    }

    els.kanbanEmpty.classList.add('hidden');
    els.kanbanBoard.innerHTML = OT_ESTADOS.map((estado) => {
      const colItems = items.filter(({ ot }) => normalizeOtEstado(ot.estado) === estado);
      const cards = colItems
        .map(({ ot, cliente }) => {
          const overdue = isOtOverdue(ot);
          return `
            <div class="kanban-card ${overdue ? 'is-overdue' : ''}" draggable="true" data-ot-id="${ot.id}">
              <div class="kanban-card-top">
                <span class="kanban-card-id">${ot.id}</span>
                ${overdue ? '<span class="badge badge-danger">Atrasada</span>' : `<span class="badge">${ot.origen}</span>`}
              </div>
              <div class="kanban-card-client">${cliente.nombre}</div>
              <div class="text-muted" style="font-size:12px;">${ot.tipo}</div>
              ${ot.tieneConflicto ? '<span class="badge badge-danger">Conflicto recurso</span>' : ''}
              <div class="kanban-card-meta">
                <span>${ot.responsable}</span>
                <span>${ot.fecha}</span>
              </div>
            </div>
          `;
        })
        .join('');

      return `
        <div class="kanban-column" data-ot-estado="${estado}">
          <div class="kanban-col-header">
            <div class="kanban-col-top">
              <span class="kanban-col-title">${estado}</span>
              <span class="kanban-col-count">${colItems.length}</span>
            </div>
          </div>
          <div class="kanban-col-body">${cards}</div>
        </div>
      `;
    }).join('');

    bindOtKanbanDrag();
  }

  function bindOtKanbanDrag() {
    els.kanbanBoard.querySelectorAll('.kanban-card').forEach((card) => {
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', card.dataset.otId);
        card.classList.add('dragging');
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        els.kanbanBoard.querySelectorAll('.kanban-column').forEach((c) => c.classList.remove('drag-over'));
      });
    });

    els.kanbanBoard.querySelectorAll('.kanban-column').forEach((col) => {
      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.classList.add('drag-over');
      });
      col.addEventListener('dragleave', (e) => {
        if (!col.contains(e.relatedTarget)) col.classList.remove('drag-over');
      });
      col.addEventListener('drop', (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        const otId = e.dataTransfer.getData('text/plain');
        const targetEstado = col.dataset.otEstado;
        if (otId && targetEstado) requestOtEstadoChange(otId, targetEstado);
      });
    });
  }

  function requestOtEstadoChange(otId, targetEstado) {
    const found = findOtWithClient(otId);
    if (!found) return;
    const { ot } = found;
    if (normalizeOtEstado(ot.estado) === targetEstado) return;

    // Regla 1: En pausa -> motivo obligatorio
    if (targetEstado === 'En pausa') {
      state.pendingPausaOtId = otId;
      els.inputMotivoPausa.value = '';
      els.modalPausa.classList.remove('hidden');
      refreshIcons();
      return;
    }

    // Regla 2: Completada -> advertir si checklist incompleto
    if (targetEstado === 'Completada') {
      const pendingTasks = (ot.checklist || []).filter((t) => !t.done).length;
      if (pendingTasks > 0) {
        state.pendingChecklistOtId = otId;
        els.checklistWarnMsg.textContent = `La orden ${ot.id} aún tiene ${pendingTasks} tarea(s) pendiente(s) en su checklist de ejecución. ¿Deseas marcarla como Completada de todas formas?`;
        els.modalChecklist.classList.remove('hidden');
        refreshIcons();
        return;
      }
    }

// Regla 3: Cerrada/Facturada -> exige conformidad del cliente
    if (targetEstado === 'Cerrada/Facturada' && !ot.conformidad) {
      CotizacionesModule.showToast(`Para cerrar ${ot.id} primero debes registrar la conformidad del cliente en la pestaña Cierre.`);
      return;
    }

    applyOtEstadoChange(ot, targetEstado);
  }

  function applyOtEstadoChange(ot, newEstado) {
    ot.estado = newEstado;
    if (newEstado === 'En ejecución' && !ot.fechaInicioReal) ot.fechaInicioReal = formatDateTodayCL();
    if ((newEstado === 'Completada' || newEstado === 'Cerrada/Facturada') && !ot.fechaTerminoReal) {
      ot.fechaTerminoReal = formatDateTodayCL();
    }
    CotizacionesModule.syncStageFromOt(ot);
    syncAllModules();
  }

  /* -------------------------------------------------------
     5D. VISTA RECURSOS (Línea de tiempo 7 o 14 días)
     ------------------------------------------------------- */
  function renderRecursosTimeline() {
    const gf = GlobalFilters.getState();
    const ots = getFilteredOts(true);
    const catFilter = els.fRecCat.value;
    const sucFilter = els.fRecSuc.value !== 'todas' ? els.fRecSuc.value : gf.branch;

    const start = getMondayOfWeek(state.recAnchor);
    const days = [];
    for (let i = 0; i < state.recDays; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      days.push(d);
    }
    const todayStr = formatDateTodayCL();
    els.recPeriodLabel.textContent = `${formatDateObjCL(days[0])} al ${formatDateObjCL(days[days.length - 1])}`;

    const resources = RECURSOS_CATALOGO.filter((r) => {
      if (catFilter !== 'todas' && r.categoria !== catFilter) return false;
      if (sucFilter !== 'todas' && r.sucursal !== sucFilter) return false;
      return true;
    });

    const headCols = days
      .map((d) => {
        const dStr = formatDateObjCL(d);
        const wd = d.toLocaleDateString('es-CL', { weekday: 'short' });
        return `<th class="${dStr === todayStr ? 'is-today-col' : ''}">${wd} ${d.getDate()}/${d.getMonth() + 1}</th>`;
      })
      .join('');

    const rowsHtml = resources
      .map((res) => {
        const estBadge =
          res.estado === 'En mantención'
            ? '<span class="badge badge-danger">En mantención</span>'
            : res.estado === 'En uso'
              ? '<span class="badge badge-primary">En uso</span>'
              : '<span class="badge badge-accent">Disponible</span>';
        const mantInfo =
          (res.categoria === 'Maquinaria' || res.categoria === 'Vehículos') && res.proximaMantencion
            ? `<span class="cell-secondary">Próx. mant: ${res.proximaMantencion}</span>`
            : '';

        const dayCells = days
          .map((d) => {
            const dStr = formatDateObjCL(d);
            const inMant = res.mantencionFechas && rangesOverlap(dStr, dStr, res.mantencionFechas.inicio, res.mantencionFechas.fin);
            if (inMant) return '<td class="timeline-cell-blocked">MANT.</td>';

            const dayOts = ots.filter(({ ot }) => (ot.recursos || []).includes(res.id) && rangesOverlap(dStr, dStr, ot.fecha, ot.fechaTermino || ot.fecha));
            const isConflictDay = dayOts.length > 1;
            const bars = dayOts
              .map(({ ot, cliente }) => {
                const conflictCls = isConflictDay || ot.tieneConflicto ? 'is-conflict' : '';
                return `<button type="button" class="timeline-bar cal-event-pill ${getOtEstadoClass(ot.estado)} ${conflictCls}" data-ot-id="${ot.id}" title="${ot.id} — ${cliente.nombre}">${ot.id}</button>`;
              })
              .join('');

            return `<td>${bars}</td>`;
          })
          .join('');

        return `
          <tr>
            <td class="timeline-res-col">
              <span class="cell-primary">${res.nombre}</span>
              <div style="display:flex; gap:6px; align-items:center; margin-top:3px; flex-wrap:wrap;">
                <span class="badge">${res.categoria}</span>
                ${estBadge}
              </div>
              ${mantInfo}
            </td>
            ${dayCells}
          </tr>
        `;
      })
      .join('');

    els.recTimeline.innerHTML = `
      <table class="timeline-table">
        <thead>
          <tr>
            <th class="timeline-res-col">Recurso</th>
            ${headCols}
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  /* -------------------------------------------------------
     6. PANEL LATERAL UNIFICADO DE DETALLE DE OT (9 pestañas)
     ------------------------------------------------------- */
  function openDrawer(otId) {
    const found = findOtWithClient(otId);
    if (!found) return;
    state.drawerOtId = otId;
    state.drawerTab = 'resumen';

    els.drawerOverlay.classList.remove('hidden');
    els.drawer.classList.add('open');
    els.drawer.setAttribute('aria-hidden', 'false');

    setDrawerTab('resumen');
    renderDrawerHeader();
    refreshIcons();
  }

  function closeDrawer() {
    state.drawerOtId = null;
    els.drawer.classList.remove('open');
    els.drawer.setAttribute('aria-hidden', 'true');
    els.drawerOverlay.classList.add('hidden');
  }

  function setDrawerTab(tabKey) {
    state.drawerTab = tabKey;
    els.drawerTabs.querySelectorAll('.drawer-tab-btn').forEach((btn) => {
      const active = btn.dataset.drawerTab === tabKey;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    renderDrawerBody();
  }

  function renderDrawerHeader() {
    const found = findOtWithClient(state.drawerOtId);
    if (!found) return;
    const { ot, cliente } = found;
    const overdue = isOtOverdue(ot);
    const estOpts = OT_ESTADOS.map((e) => `<option value="${e}" ${normalizeOtEstado(ot.estado) === e ? 'selected' : ''}>${e}</option>`).join('');

    els.drawerHeader.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
        <span class="drawer-ot-code">${ot.id}</span>
        <span class="badge badge-primary">${ot.tipo}</span>
        ${overdue ? '<span class="badge badge-danger">Atrasada</span>' : ''}
        ${ot.tieneConflicto ? '<span class="badge badge-danger">Conflicto</span>' : ''}
      </div>
      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        <button type="button" class="link-action" data-drawer-open-cli="${cliente.id}">${cliente.nombre}</button>
        <select id="drawerOtEstadoSelect" class="select-control" style="height:30px; font-size:12px;">${estOpts}</select>
      </div>
    `;

    const sel = document.getElementById('drawerOtEstadoSelect');
    if (sel) {
      sel.addEventListener('change', (e) => {
        const target = e.target.value;
        e.target.value = normalizeOtEstado(ot.estado);
        requestOtEstadoChange(ot.id, target);
      });
    }
  }

// Conectado al módulo Bodega / Inventario
  function registrarConsumoBodega(otId) {
    const found = findOtWithClient(otId);
    if (!found || typeof BodegaModule === 'undefined') return;
    BodegaModule.registrarConsumoOT(found.ot, () => {
      syncAllModules();
    });
  }

function renderDrawerBody() {
    const found = findOtWithClient(state.drawerOtId);
    if (!found) return;
    const { ot, cliente } = found;

    // 1. RESUMEN (Datos generales + Notas técnicas)
    if (state.drawerTab === 'resumen') {
      const origenHtml = ot.cotizacionId
        ? `<button type="button" class="link-action" data-drawer-open-doc="${ot.cotizacionId}">${ot.cotizacionId}${ot.etapaNombre ? ` (${ot.etapaNombre})` : ''}</button>`
        : ot.origen;

      const notasHtml = (ot.notas || []).length
        ? ot.notas
            .map(
              (n) => `
                <div class="nota-item">
                  <div class="nota-item-header"><strong>${n.autor}</strong><span class="nota-date">${n.fecha}</span></div>
                  <p class="nota-text">${n.texto}</p>
                </div>
              `
            )
            .join('')
        : '<p class="text-muted">Sin notas técnicas registradas en esta OT.</p>';

      els.drawerBody.innerHTML = `
        ${ot.estado === 'En pausa' && ot.motivoPausa ? `<div class="cot-reject-banner"><strong>Motivo de pausa:</strong> ${ot.motivoPausa}</div>` : ''}
        <div class="drawer-info-grid">
          <div class="meta-item"><span class="meta-label">Inicio programado</span><span class="meta-value">${ot.fecha}</span></div>
          <div class="meta-item"><span class="meta-label">Término programado</span><span class="meta-value">${ot.fechaTermino || ot.fecha}</span></div>
          <div class="meta-item"><span class="meta-label">Inicio real</span><span class="meta-value">${ot.fechaInicioReal || 'Pendiente'}</span></div>
          <div class="meta-item"><span class="meta-label">Término real</span><span class="meta-value">${ot.fechaTerminoReal || 'Pendiente'}</span></div>
          <div class="meta-item"><span class="meta-label">Sucursal</span><span class="meta-value">${SUCURSALES_MAP[ot.sucursal] || ot.sucursal}</span></div>
          <div class="meta-item"><span class="meta-label">Responsable</span><span class="meta-value">${ot.responsable}</span></div>
          <div class="meta-item"><span class="meta-label">Ubicación</span><span class="meta-value">${ot.ubicacion}</span></div>
          <div class="meta-item"><span class="meta-label">Origen</span><span class="meta-value">${origenHtml}</span></div>
          <div class="meta-item" style="grid-column:span 2;"><span class="meta-label">Equipo</span><span class="meta-value">${ot.equipo}</span></div>
        </div>
        <div>
          <h4 class="drawer-section-title">Descripción</h4>
          <p>${ot.descripcion}</p>
        </div>
        <div class="drawer-total-bar">
          <span>Monto total OT</span>
          <span>${formatCLP(ot.monto)}</span>
        </div>

        <hr class="drawer-divider" />

        <div>
          <h4 class="drawer-section-title">Notas de la orden de trabajo</h4>
          <form id="formAddOtNota" style="display:flex; gap:8px; margin-bottom:12px;">
            <input type="text" id="otNotaTexto" class="input-control" style="flex:1;" placeholder="Agregar nota técnica..." required />
            <button type="submit" class="btn btn-primary">Agregar</button>
          </form>
          <div class="notas-list">${notasHtml}</div>
        </div>
      `;
    }

    // 2. EJECUCIÓN (Checklist + Horas por persona + Incidencias)
    else if (state.drawerTab === 'ejecucion') {
      const done = (ot.checklist || []).filter((t) => t.done).length;
      const total = (ot.checklist || []).length;
      const pct = total ? Math.round((done / total) * 100) : 0;

      const chkHtml = (ot.checklist || [])
        .map(
          (t, idx) => `
            <label class="checklist-item ${t.done ? 'done' : ''}">
              <input type="checkbox" data-chk-idx="${idx}" ${t.done ? 'checked' : ''} />
              <span>${t.texto}</span>
            </label>
          `
        )
        .join('');

      const horasRows = (ot.horas || [])
        .map((h) => `<tr><td>${h.persona}</td><td class="text-right">${h.horas} h</td><td>${h.fecha}</td></tr>`)
        .join('');

      const incListHtml = (ot.incidencias || []).length
        ? ot.incidencias
            .map(
              (inc, idx) => `
                <div class="drawer-card-item">
                  <div class="drawer-card-row">
                    <span class="badge ${inc.gravedad === 'Alta' ? 'badge-danger' : inc.gravedad === 'Media' ? 'badge-warning' : 'badge-primary'}">Gravedad ${inc.gravedad}</span>
                    <label style="font-size:12px; display:flex; align-items:center; gap:5px; cursor:pointer;">
                      <input type="checkbox" data-inc-toggle="${idx}" ${inc.resuelta ? 'checked' : ''} />
                      <span>${inc.resuelta ? 'Resuelta' : 'Abierta'}</span>
                    </label>
                  </div>
                  <p style="font-size:13px;">${inc.descripcion}</p>
                  <span class="text-muted" style="font-size:11px;">Fecha: ${inc.fecha}</span>
                </div>
              `
            )
            .join('')
        : '<p class="text-muted">Sin incidencias registradas.</p>';

      els.drawerBody.innerHTML = `
        <div>
          <h4 class="drawer-section-title">Checklist de ejecución</h4>
          <div class="progress-wrap">
            <div class="progress-header"><span>Avance</span><span>${done}/${total} (${pct}%)</span></div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">${chkHtml}</div>
        </div>

        <hr class="drawer-divider" />

        <div>
          <h4 class="drawer-section-title">Registro de horas por persona</h4>
          <div class="table-responsive mb-3" style="border:1px solid var(--border-color); border-radius:var(--radius-md);">
            <table class="data-table">
              <thead><tr><th>Persona</th><th class="text-right">Horas</th><th>Fecha</th></tr></thead>
              <tbody>${horasRows}</tbody>
            </table>
          </div>
          <form id="formAddHoraOt" style="display:grid; grid-template-columns:1.5fr 80px 120px auto; gap:8px;">
            <input type="text" id="hrPersona" class="input-control" placeholder="Nombre persona" required />
            <input type="number" id="hrCant" class="input-control" min="0.5" step="0.5" value="4" required />
            <input type="text" id="hrFecha" class="input-control" value="${formatDateTodayCL()}" required />
            <button type="submit" class="btn btn-primary">+</button>
          </form>
        </div>

        <hr class="drawer-divider" />

        <div>
          <h4 class="drawer-section-title">Incidencias en terreno</h4>
          <form id="formAddIncidencia" class="drawer-card-item mb-3" style="background:var(--bg-app);">
            <div style="display:grid; grid-template-columns:130px 1fr; gap:8px;">
              <select id="incGravedad" class="select-control">
                <option value="Baja">Baja</option>
                <option value="Media">Media</option>
                <option value="Alta">Alta</option>
              </select>
              <input type="text" id="incDesc" class="input-control" placeholder="Describe la incidencia en terreno..." required />
            </div>
            <div style="text-align:right;"><button type="submit" class="btn btn-primary">Registrar incidencia</button></div>
          </form>
          <div style="display:flex; flex-direction:column; gap:10px;">${incListHtml}</div>
        </div>
      `;
    }

    // 3. RECURSOS Y MATERIALES
    else if (state.drawerTab === 'recursos-materiales') {
      const cats = ['Personal', 'Maquinaria', 'Vehículos', 'Herramientas'];
      const assigned = (ot.recursos || []).map(getRecursoById).filter(Boolean);
      const groupsHtml = cats
        .map((cat) => {
          const list = assigned.filter((r) => r.categoria === cat);
          const itemsHtml = list.length
            ? list
                .map(
                  (r) => `
                    <div class="imputacion-item">
                      <span><strong>${r.nombre}</strong> <span class="text-muted">(${SUCURSALES_MAP[r.sucursal]})</span></span>
                      <button type="button" class="link-action" data-remove-ot-res="${r.id}">Quitar</button>
                    </div>
                  `
                )
                .join('')
            : '<span class="text-muted" style="font-size:12px;">Sin recursos asignados.</span>';
          return `<div><h4 class="drawer-section-title">${cat}</h4><div class="imputaciones-list">${itemsHtml}</div></div>`;
        })
        .join('');

      const availOpts = RECURSOS_CATALOGO.filter((r) => !(ot.recursos || []).includes(r.id))
        .map((r) => `<option value="${r.id}">[${r.categoria}] ${r.nombre} — ${SUCURSALES_MAP[r.sucursal]}</option>`)
        .join('');

      const matRows = (ot.materiales || [])
        .map((m) => {
          const estadoStock = m.consumido
            ? '<span class="badge badge-stock-ok">Consumido</span>'
            : (typeof BodegaModule !== 'undefined'
              ? BodegaModule.getItemStockBadge(m.nombre, ot.sucursal, m.cantidad, ot.id)
              : '<span class="badge">N/A</span>');
          return `<tr><td>${m.nombre}</td><td class="text-right">${m.cantidad}</td><td>${estadoStock}</td><td class="text-right">${formatCLP(m.cantidad * m.precioUnitario)}</td></tr>`;
        })
        .join('');

      els.drawerBody.innerHTML = `
        <div>
          <h4 class="drawer-section-title">Asignar recurso</h4>
          <form id="formAddOtRecurso" style="display:flex; gap:8px; margin-bottom:16px;">
            <select id="selectAddOtRecurso" class="select-control" style="flex:1;">${availOpts}</select>
            <button type="submit" class="btn btn-primary">Asignar</button>
          </form>
          <div style="display:flex; flex-direction:column; gap:14px;">${groupsHtml}</div>
        </div>

        <hr class="drawer-divider" />

        <div>
          <h4 class="drawer-section-title">Materiales y productos consumidos</h4>
          <div class="table-responsive mb-3" style="border:1px solid var(--border-color); border-radius:var(--radius-md);">
            <table class="data-table">
              <thead><tr><th>Material / Producto</th><th class="text-right">Cant.</th><th>Estado stock</th><th class="text-right">Subtotal</th></tr></thead>
              <tbody>${matRows}</tbody>
            </table>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="text-muted" style="font-size:12px;">Descuenta del inventario de ${SUCURSALES_MAP[ot.sucursal] || ot.sucursal} y consume reservas activas.</span>
            <button type="button" class="btn btn-accent" id="btnRegistrarConsumo" ${(ot.materiales || []).every((m) => m.consumido) ? 'disabled' : ''}>Registrar consumo</button>
          </div>
        </div>
      `;
    }

    // 4. CIERRE (Evidencia fotográfica + Conformidad del cliente)
    else if (state.drawerTab === 'cierre') {
      const evCards = (ot.evidencias || [])
        .map(
          (ev) => `
            <div class="evidencia-card">
              <div class="evidencia-placeholder">
                <i data-lucide="image"></i>
                <span>Foto ${ev.momento}</span>
              </div>
              <div class="evidencia-caption">
                <div><span class="badge badge-primary">${ev.momento}</span> <span class="text-muted">${ev.fecha}</span></div>
                <span>${ev.leyenda}</span>
              </div>
            </div>
          `
        )
        .join('');

      const conformidadHtml = ot.conformidad
        ? `
          <div class="drawer-card-item" style="background-color:#E3F6EE; border-color:#137A54;">
            <strong style="color:#137A54;">Conformidad registrada</strong>
            <span><strong>Recibido por:</strong> ${ot.conformidad.nombre}</span>
            <span><strong>Fecha:</strong> ${ot.conformidad.fecha}</span>
            ${ot.conformidad.firmaDataUrl ? `<img src="${ot.conformidad.firmaDataUrl}" alt="Firma cliente" style="max-height:110px; background:#fff; border:1px solid var(--border-color); border-radius:6px; margin-top:6px;" />` : '<span class="text-muted" style="font-size:12px;">(Firma registrada en acta física)</span>'}
          </div>
        `
        : `
          <form id="formOtConformidad" style="display:flex; flex-direction:column; gap:12px;">
            <div class="form-grid-2">
              <div class="filter-group">
                <label class="filter-label" for="confNombre">Nombre receptor cliente *</label>
                <input type="text" id="confNombre" class="input-control" required placeholder="Ej: Juan Pérez (Administrador)" />
              </div>
              <div class="filter-group">
                <label class="filter-label" for="confFecha">Fecha recepción *</label>
                <input type="text" id="confFecha" class="input-control" required value="${formatDateTodayCL()}" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Registrar conformidad</button>
          </form>
        `;

      els.drawerBody.innerHTML = `
        <div>
          <h4 class="drawer-section-title">Evidencia fotográfica</h4>
          <form id="formAddEvidencia" style="display:grid; grid-template-columns:120px 1fr auto; gap:8px; margin-bottom:12px;">
            <select id="evMomento" class="select-control">
              <option value="Antes">Antes</option>
              <option value="Durante">Durante</option>
              <option value="Después">Después</option>
            </select>
            <input type="text" id="evLeyenda" class="input-control" placeholder="Leyenda de la foto..." required />
            <button type="submit" class="btn btn-primary">Agregar foto</button>
          </form>
          <div class="evidencia-grid">${evCards}</div>
        </div>

        <hr class="drawer-divider" />

        <div>
          <h4 class="drawer-section-title">Conformidad del cliente</h4>
          ${conformidadHtml}
        </div>
      `;

      if (!ot.conformidad) initSignatureCanvas();
    }

    // 5. FACTURACIÓN (Facturas y pagos)
    else if (state.drawerTab === 'facturacion') {
      const otFacturas = (cliente.facturas || []).filter((f) => f.otIds.includes(ot.id));
      const otFacturaIds = new Set(otFacturas.map((f) => f.id));
      const otPagos = (cliente.pagos || []).filter((p) => p.imputaciones.some((i) => otFacturaIds.has(i.facturaId)));

      const facturasHtml = otFacturas.length
        ? otFacturas
            .map((f) => {
              const pagado = ClientesModule.getFacturaPaidAmount(cliente, f.id);
              const saldo = Math.max(0, f.monto - pagado);
              return `
                <div class="drawer-card-item">
                  <div class="drawer-card-row">
                    <strong>${f.id}</strong>
                    ${ClientesModule.getEstadoFacturaBadge(f.estado)}
                  </div>
                  <div class="drawer-card-row text-muted" style="font-size:12px;">
                    <span>Fecha: ${f.fecha}</span>
                    <span>Monto: ${formatCLP(f.monto)} · Saldo: ${formatCLP(saldo)}</span>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<p class="text-muted">Esta OT aún no tiene facturas asociadas.</p>';

      const pagosHtml = otPagos.length
        ? otPagos
            .map((p) => {
              const aplicado = p.imputaciones.filter((i) => otFacturaIds.has(i.facturaId)).reduce((s, i) => s + i.monto, 0);
              return `
                <div class="drawer-card-item">
                  <div class="drawer-card-row">
                    <strong>${p.id} · ${p.medio}</strong>
                    <strong>${formatCLP(aplicado)}</strong>
                  </div>
                  <div class="drawer-card-row" style="font-size:12px;">
                    <span class="text-muted">Fecha: ${p.fecha} (Total pago: ${formatCLP(p.monto)})</span>
                    <button type="button" class="link-action" data-drawer-ver-pago="${p.id}" data-drawer-cli="${cliente.id}">Ver pago completo</button>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<p class="text-muted">No hay pagos aplicados a las facturas de esta OT.</p>';

      els.drawerBody.innerHTML = `
        <div><h4 class="drawer-section-title">Facturas asociadas</h4><div style="display:flex; flex-direction:column; gap:10px;">${facturasHtml}</div></div>
        <div><h4 class="drawer-section-title">Pagos aplicados</h4><div style="display:flex; flex-direction:column; gap:10px;">${pagosHtml}</div></div>
      `;
    }

    refreshIcons();
  }

  function initSignatureCanvas() {
    const canvas = document.getElementById('signatureCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#0B3C5D';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    let drawing = false;

    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      return {
        x: (pt.clientX - rect.left) * (canvas.width / rect.width),
        y: (pt.clientY - rect.top) * (canvas.height / rect.height),
      };
    };

    const start = (e) => {
      drawing = true;
      const p = getPos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    };
    const move = (e) => {
      if (!drawing) return;
      e.preventDefault();
      const p = getPos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };
    const stop = () => { drawing = false; };

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', stop);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', stop);

    const btnClear = document.getElementById('btnLimpiarFirma');
    if (btnClear) btnClear.addEventListener('click', () => ctx.clearRect(0, 0, canvas.width, canvas.height));
  }

  /* -------------------------------------------------------
     7. MODAL "+ NUEVA OT" (Directa)
     ------------------------------------------------------- */
  function openModalNuevaOt() {
    els.formNuevaOt.reset();
    els.notClienteSearch.value = '';
    populateNuevaOtClientes('');
    populateNuevaOtUbicaciones();

    const personal = RECURSOS_CATALOGO.filter((r) => r.categoria === 'Personal');
    els.notResponsable.innerHTML = personal.map((p) => `<option value="${p.nombre}">${p.nombre} (${p.cargo})</option>`).join('');

    const todayIso = clToIso(formatDateTodayCL());
    document.getElementById('notFechaInicio').value = todayIso;
    document.getElementById('notFechaTermino').value = todayIso;

    els.notRecursosChecklist.innerHTML = RECURSOS_CATALOGO.map(
      (r) => `
        <label class="recurso-pick-item">
          <input type="checkbox" value="${r.id}" name="notRecursos" />
          <span>[${r.categoria.slice(0, 3)}] ${r.nombre}</span>
        </label>
      `
    ).join('');

    els.modalNuevaOt.classList.remove('hidden');
    refreshIcons();
  }

  function closeModalNuevaOt() {
    els.modalNuevaOt.classList.add('hidden');
  }

  function populateNuevaOtClientes(term) {
    const q = normalizeText(term);
    const qRut = normalizeRut(term);
    const list = ClientesModule.getClientes().filter((c) => !q || normalizeText(c.nombre).includes(q) || (qRut && normalizeRut(c.rut).includes(qRut)));
    els.notClienteSelect.innerHTML = list.map((c) => `<option value="${c.id}">${c.nombre} (${c.rut})</option>`).join('');
  }

  function populateNuevaOtUbicaciones() {
    const cli = ClientesModule.getClienteById(els.notClienteSelect.value);
    const ubis = new Set();
    if (cli) {
      Object.keys(cli.ubicacionesMeta || {}).forEach((u) => ubis.add(u));
      (cli.ots || []).forEach((o) => ubis.add(o.ubicacion));
      els.notSucursal.value = cli.sucursal;
    }
    els.notUbicacionSelect.innerHTML = [...ubis].map((u) => `<option value="${u}">${u}</option>`).join('') + '<option value="__nueva__">+ Nueva ubicación...</option>';
    const isNew = els.notUbicacionSelect.value === '__nueva__';
    els.notUbicacionNuevaWrap.classList.toggle('hidden', !isNew);
    els.notUbicacionNueva.required = isNew;
  }

  function handleSaveNuevaOt(e) {
    e.preventDefault();
    const clienteId = els.notClienteSelect.value;
    const ubicacion = els.notUbicacionSelect.value === '__nueva__' ? els.notUbicacionNueva.value.trim() : els.notUbicacionSelect.value;
    const fechaIni = isoToCL(document.getElementById('notFechaInicio').value);
    const fechaFin = isoToCL(document.getElementById('notFechaTermino').value);
    const sucursal = els.notSucursal.value;
    const tipoServicio = document.getElementById('notTipoServicio').value;
    const responsable = els.notResponsable.value;
    const recursos = [...els.notRecursosChecklist.querySelectorAll('input:checked')].map((i) => i.value);

    const conflicts = validateResourceAssignment({ otId: null, resourceIds: recursos, fechaInicio: fechaIni, fechaTermino: fechaFin, sucursal });

    const createOt = (markConflict) => {
      const otId = ClientesModule.getNextOtId();
      const monto = Number(document.getElementById('notMonto').value) || 0;
      const otObj = {
        id: otId,
        fecha: fechaIni,
        fechaTermino: fechaFin,
        fechaInicioReal: '',
        fechaTerminoReal: '',
        categoria: tipoServicio === 'Venta de productos' ? 'productos' : 'servicios',
        tipo: tipoServicio,
        tipoServicioCanon: tipoServicio,
        ubicacion,
        equipo: document.getElementById('notEquipo').value.trim(),
        estado: 'Programada',
        monto,
        sucursal,
        responsable,
        tecnicos: responsable,
        supervisor: responsable,
        prioridad: document.getElementById('notPrioridad').value,
        origen: 'Directa',
        cotizacionId: null,
        etapaNombre: null,
        recursos,
        tieneConflicto: markConflict,
        motivoPausa: '',
        descripcion: document.getElementById('notDescripcion').value.trim(),
        materiales: [{ nombre: 'Servicio / insumos presupuestados', cantidad: 1, precioUnitario: monto }],
        checklist: buildDefaultChecklist(tipoServicio, false),
        horas: [],
        evidencias: [],
        incidencias: [],
        conformidad: null,
        notas: [],
      };
      ClientesModule.addOtToCliente(clienteId, otObj);
      closeModalNuevaOt();
      syncAllModules();
      CotizacionesModule.showToast(`OT <strong>${otId}</strong> creada y programada.`);
    };

    if (conflicts.length > 0) {
      showConflictModal(conflicts, () => createOt(true));
    } else {
      createOt(false);
    }
  }

  function syncAllModules() {
    populateLocalFilters();
    renderActiveView();
    ClientesModule.refreshView();
    if (state.drawerOtId) {
      renderDrawerHeader();
      renderDrawerBody();
    }
  }

  function openOtFromExternal(otId) {
    if (window.AppNav) window.AppNav.activateSection('ordenes', 'Órdenes de Trabajo');
    openDrawer(otId);
  }

  /* -------------------------------------------------------
     8. Eventos e inicialización
     ------------------------------------------------------- */
  function bindEvents() {
    GlobalFilters.subscribe((gf) => {
      if (gf.activeSection === 'ordenes') renderActiveView();
    });

    // Cambio entre las 4 vistas
    els.viewTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn[data-ot-view]');
      if (!btn) return;
      state.activeView = btn.dataset.otView;
      els.viewTabs.querySelectorAll('.tab-btn').forEach((b) => {
        const active = b.dataset.otView === state.activeView;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderActiveView();
    });

    // Filtros propios compartidos
    [els.fEstado, els.fServicio, els.fResponsable, els.fRecurso, els.fAtrasadas].forEach((el) => {
      el.addEventListener('change', renderActiveView);
    });

    // Calendario navegación y modo
    els.calModeTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cal-mode]');
      if (!btn) return;
      state.calMode = btn.dataset.calMode;
      els.calModeTabs.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.calMode === state.calMode));
      renderCalendario();
    });
    els.btnCalPrev.addEventListener('click', () => {
      if (state.calMode === 'mes') state.calAnchor.setMonth(state.calAnchor.getMonth() - 1);
      else state.calAnchor.setDate(state.calAnchor.getDate() - 7);
      renderCalendario();
    });
    els.btnCalNext.addEventListener('click', () => {
      if (state.calMode === 'mes') state.calAnchor.setMonth(state.calAnchor.getMonth() + 1);
      else state.calAnchor.setDate(state.calAnchor.getDate() + 7);
      renderCalendario();
    });
    els.btnCalToday.addEventListener('click', () => {
      state.calAnchor = new Date();
      renderCalendario();
    });

    // Historial ordenamiento
    els.histTable.querySelector('thead').addEventListener('click', (e) => {
      const th = e.target.closest('.sortable-th');
      if (!th) return;
      const col = th.dataset.sort;
      if (state.sortCol === col) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      else { state.sortCol = col; state.sortDir = 'asc'; }
      renderHistorial();
    });


// Abrir drawer desde cualquiera de las 3 vistas
    [els.calGrid, els.histBody, els.kanbanBoard].forEach((container) => {
      container.addEventListener('click', (e) => {
        const target = e.target.closest('[data-ot-id]');
        if (target) openDrawer(target.dataset.otId);
      });
    });

    // Drawer controles y delegación interna
    els.btnCloseDrawer.addEventListener('click', closeDrawer);
    els.drawerOverlay.addEventListener('click', closeDrawer);
    els.drawerTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-drawer-tab]');
      if (btn) setDrawerTab(btn.dataset.drawerTab);
    });

    els.drawerHeader.addEventListener('click', (e) => {
      const cliBtn = e.target.closest('[data-drawer-open-cli]');
      if (cliBtn) {
        closeDrawer();
        ClientesModule.openClienteFromExternal(cliBtn.dataset.drawerOpenCli);
      }
    });

    els.drawerBody.addEventListener('click', (e) => {
      const found = findOtWithClient(state.drawerOtId);
      if (!found) return;
      const { ot } = found;

      const docBtn = e.target.closest('[data-drawer-open-doc]');
      if (docBtn) { closeDrawer(); CotizacionesModule.openDocFromExternal(docBtn.dataset.drawerOpenDoc); return; }

      const pagoBtn = e.target.closest('[data-drawer-ver-pago]');
      if (pagoBtn) { closeDrawer(); ClientesModule.navigateToFullPaymentFromExternal(pagoBtn.dataset.drawerCli, pagoBtn.dataset.drawerVerPago); return; }

      const remRes = e.target.closest('[data-remove-ot-res]');
      if (remRes) {
        ot.recursos = (ot.recursos || []).filter((id) => id !== remRes.dataset.removeOtRes);
        syncAllModules();
        return;
      }

      if (e.target.id === 'btnRegistrarConsumo') {
        registrarConsumoBodega(ot.id, ot.materiales);
      }
    });

    els.drawerBody.addEventListener('change', (e) => {
      const found = findOtWithClient(state.drawerOtId);
      if (!found) return;
      const { ot } = found;

      if (e.target.dataset.chkIdx !== undefined) {
        ot.checklist[Number(e.target.dataset.chkIdx)].done = e.target.checked;
        renderDrawerBody();
      }
      if (e.target.dataset.incToggle !== undefined) {
        ot.incidencias[Number(e.target.dataset.incToggle)].resuelta = e.target.checked;
        renderDrawerBody();
      }
    });

    els.drawerBody.addEventListener('submit', (e) => {
      e.preventDefault();
      const found = findOtWithClient(state.drawerOtId);
      if (!found) return;
      const { ot } = found;

      if (e.target.id === 'formAddHoraOt') {
        ot.horas.push({
          persona: document.getElementById('hrPersona').value.trim(),
          horas: Number(document.getElementById('hrCant').value) || 0,
          fecha: document.getElementById('hrFecha').value.trim(),
        });
        renderDrawerBody();
      } else if (e.target.id === 'formAddOtRecurso') {
        const resId = document.getElementById('selectAddOtRecurso').value;
        if (!resId) return;
        const conflicts = validateResourceAssignment({
          otId: ot.id,
          resourceIds: [resId],
          fechaInicio: ot.fecha,
          fechaTermino: ot.fechaTermino || ot.fecha,
          sucursal: ot.sucursal,
        });
        const doAdd = (markConflict) => {
          ot.recursos.push(resId);
          if (markConflict) ot.tieneConflicto = true;
          syncAllModules();
        };
        if (conflicts.length > 0) showConflictModal(conflicts, () => doAdd(true));
        else doAdd(false);
      } else if (e.target.id === 'formAddEvidencia') {
        ot.evidencias.unshift({
          id: `EV-${Date.now()}`,
          momento: document.getElementById('evMomento').value,
          leyenda: document.getElementById('evLeyenda').value.trim(),
          fecha: formatDateTodayCL(),
        });
        renderDrawerBody();
      } else if (e.target.id === 'formAddIncidencia') {
        ot.incidencias.unshift({
          id: `INC-${Date.now()}`,
          gravedad: document.getElementById('incGravedad').value,
          descripcion: document.getElementById('incDesc').value.trim(),
          fecha: formatDateTodayCL(),
          resuelta: false,
        });
        renderDrawerBody();
      } else if (e.target.id === 'formOtConformidad') {
        const canvas = document.getElementById('signatureCanvas');
        ot.conformidad = {
          nombre: document.getElementById('confNombre').value.trim(),
          fecha: document.getElementById('confFecha').value.trim(),
          firmaDataUrl: canvas ? canvas.toDataURL() : '',
        };
        CotizacionesModule.showToast(`Conformidad registrada para ${ot.id}.`);
        renderDrawerBody();
      } else if (e.target.id === 'formAddOtNota') {
        ot.notas.unshift({
          fecha: formatDateTodayCL(),
          autor: 'Andrés Rojas',
          texto: document.getElementById('otNotaTexto').value.trim(),
        });
        renderDrawerBody();
      }
    });

    // Modal Nueva OT
    els.btnNuevaOt.addEventListener('click', openModalNuevaOt);
    els.btnCerrarModalNuevaOt.addEventListener('click', closeModalNuevaOt);
    els.btnCancelarNuevaOt.addEventListener('click', closeModalNuevaOt);
    els.notClienteSearch.addEventListener('input', (e) => { populateNuevaOtClientes(e.target.value); populateNuevaOtUbicaciones(); });
    els.notClienteSelect.addEventListener('change', populateNuevaOtUbicaciones);
    els.notUbicacionSelect.addEventListener('change', () => {
      const isNew = els.notUbicacionSelect.value === '__nueva__';
      els.notUbicacionNuevaWrap.classList.toggle('hidden', !isNew);
      els.notUbicacionNueva.required = isNew;
    });
    els.formNuevaOt.addEventListener('submit', handleSaveNuevaOt);

    // Modal Conflicto
    const closeConf = () => { els.modalConflicto.classList.add('hidden'); state.pendingConflictAction = null; };
    els.btnCerrarConflicto.addEventListener('click', closeConf);
    els.btnConflictoCancelar.addEventListener('click', closeConf);
    els.btnConflictoForzar.addEventListener('click', () => {
      const fn = state.pendingConflictAction;
      closeConf();
      if (fn) fn();
    });

    // Modal Pausa
    const closePausa = () => { els.modalPausa.classList.add('hidden'); state.pendingPausaOtId = null; };
    els.btnCerrarPausa.addEventListener('click', closePausa);
    els.btnCancelarPausa.addEventListener('click', closePausa);
    els.formPausa.addEventListener('submit', (e) => {
      e.preventDefault();
      const found = findOtWithClient(state.pendingPausaOtId);
      const motivo = els.inputMotivoPausa.value.trim();
      if (!found || !motivo) return;
      found.ot.motivoPausa = motivo;
      found.ot.notas.unshift({ fecha: formatDateTodayCL(), autor: 'Andrés Rojas', texto: `Pausada: ${motivo}` });
      applyOtEstadoChange(found.ot, 'En pausa');
      closePausa();
    });

    // Modal Checklist incompleto
    const closeChk = () => { els.modalChecklist.classList.add('hidden'); state.pendingChecklistOtId = null; };
    els.btnCerrarChecklist.addEventListener('click', closeChk);
    els.btnChecklistCancelar.addEventListener('click', closeChk);
    els.btnChecklistContinuar.addEventListener('click', () => {
      const found = findOtWithClient(state.pendingChecklistOtId);
      closeChk();
      if (found) applyOtEstadoChange(found.ot, 'Completada');
    });
  }

  function init() {
    cacheDom();
    populateLocalFilters();
    bindEvents();
    renderActiveView();
  }

  return {
    prepareData,
    init,
    openDrawer,
    openOtFromExternal,
    validateResourceAssignment,
  };
})();

/* =========================================================
   CONFIGURACIÓN Y DATOS HISTÓRICOS (24 MESES) — DASHBOARD
   (Bloque separado y comentado para fácil reemplazo por API)
   ========================================================= */
const LINEAS_NEGOCIO_LIST = [
  'Excavación de pozos',
  'Instalación de equipos',
  'Mantención y reparación',
  'Venta de productos',
];

const LINEAS_NEGOCIO_COLORS = {
  'Excavación de pozos': '#0B3C5D',      // Azul profundo corporativo
  'Instalación de equipos': '#1CA7B8',   // Turquesa acento
  'Mantención y reparación': '#4B7B9D',  // Azul acero complementario
  'Venta de productos': '#2E8B7D',       // Verde petróleo sobrio
};

// Meta mensual configurable por sucursal (Total empresa = $85.000.000)
const METAS_MENSUALES_SUCURSAL = {
  santiago: 34000000,
  valparaiso: 19000000,
  concepcion: 45000000,
  laserena: 12000000,
};

// % estimado de costo de mano de obra / recursos sobre ingresos de servicios
const COSTO_MANO_OBRA_SERVICIOS_PCT = {
  'Excavación de pozos': 0.34,
  'Instalación de equipos': 0.28,
  'Mantención y reparación': 0.38,
};

// Relación costo de materiales/productos estimada si no viene informada desde Bodega
const COSTO_MATERIALES_FALLBACK_PCT = {
  'Excavación de pozos': 0.16,
  'Instalación de equipos': 0.24,
  'Mantención y reparación': 0.14,
  'Venta de productos': 0.71, // Margen menor en venta de productos (~29%)
};

/* ---------------------------------------------------------
   NOTA DE INTEGRACIÓN FUTURA (MÓDULO VENTAS DE PRODUCTOS):
   Cuando se implemente el módulo Ventas de Productos, reemplaza
   VENTAS_PRODUCTOS_HISTORICO por el arreglo real de ventas del
   módulo manteniendo esta misma estructura de objeto:
   { id, fecha, sucursal, clienteId, clienteNombre, items: [{ productoId, nombre, cantidad, precioUnitario, costoUnitario }], monto, costoTotal, historico }
   --------------------------------------------------------- */
const { VENTAS_PRODUCTOS_HISTORICO, FACTURACION_SERVICIOS_HISTORICO } = (() => {
  const ventas = [];
  const facturasSrv = [];

  const sucursales = ['santiago', 'valparaiso', 'concepcion', 'laserena'];

  // Devuelve los clientes activos de cada sucursal según el mes:
  // - CLI-009 y CLI-011 solo facturan en el mes actual (m === 0) para aparecer como "Clientes nuevos".
  // - CLI-012 está inactivo y no recibe facturas históricas recientes.
  function getClientesSucursalEnMes(suc, m) {
    if (suc === 'santiago') return ['CLI-001', 'CLI-006', 'CLI-007'];
    if (suc === 'valparaiso') return m === 0 ? ['CLI-002', 'CLI-009', 'CLI-010'] : ['CLI-002', 'CLI-010'];
    if (suc === 'concepcion') return m === 0 ? ['CLI-003', 'CLI-005', 'CLI-011'] : ['CLI-003', 'CLI-005'];
    return ['CLI-004', 'CLI-008'];
  }

  const prodRef = typeof PRODUCTOS_CATALOGO !== 'undefined' && PRODUCTOS_CATALOGO.length
    ? PRODUCTOS_CATALOGO
    : [
        { id: 'PROD-01', nombre: 'Bomba sumergible Pedrollo 7.5 HP', precio: 1180000 },
        { id: 'PROD-04', nombre: 'Estanque hidroneumático 300L', precio: 390000 },
        { id: 'PROD-08', nombre: 'Filtro de anillas 2" 120 mesh', precio: 95000 },
      ];

  const now = new Date();
  let vSeq = 1;
  let fSeq = 1;

  // Genera 24 meses (m = 23 hace 23 meses ... m = 0 mes actual)
  for (let m = 23; m >= 0; m--) {
    const refDate = new Date(now.getFullYear(), now.getMonth() - m, 12);
    const monthIdx = refDate.getMonth(); // 0=Ene ... 11=Dic
    const dd1 = '08';
    const dd2 = '18';
    const mm = String(monthIdx + 1).padStart(2, '0');
    const yyyy = refDate.getFullYear();

    // Estacionalidad Chile: primavera-verano (Oct-Mar) sube demanda de agua y bombas
    const isPrimaveraVerano = monthIdx >= 9 || monthIdx <= 2;
    const seasonProd = isPrimaveraVerano ? 1.28 : 0.86;
    const seasonExc = isPrimaveraVerano ? 1.15 : 0.92;

    // Progreso temporal 0 -> 1 en 24 meses para curvas de crecimiento realistas
    const t = (23 - m) / 23;

    sucursales.forEach((suc, sIdx) => {
      const cliIds = getClientesSucursalEnMes(suc, m);
      const baseScale = suc === 'santiago' ? 1.45 : suc === 'concepcion' ? 1.05 : suc === 'valparaiso' ? 0.95 : 0.72;

      // 1) EXCAVACIÓN DE POZOS: fuerte crecimiento en Santiago y Concepción, caída en La Serena
      let excFactor = 1;
      if (suc === 'santiago') excFactor = 0.72 + 0.68 * t;
      else if (suc === 'concepcion') excFactor = 0.70 + 0.62 * t;
      else if (suc === 'valparaiso') excFactor = 0.95 + 0.14 * t;
      else excFactor = 1.22 - 0.42 * t;

      const montoExc = Math.round((9800000 * baseScale * excFactor * seasonExc) / 10000) * 10000;
      facturasSrv.push({
        id: `FH-EXC-${String(fSeq++).padStart(4, '0')}`,
        fecha: `${dd1}-${mm}-${yyyy}`,
        sucursal: suc,
        clienteId: cliIds[m % cliIds.length],
        linea: 'Excavación de pozos',
        monto: montoExc,
        costoMateriales: Math.round(montoExc * 0.16),
        historico: true,
      });

      // 2) INSTALACIÓN DE EQUIPOS: crecimiento moderado (~14% anual)
      const instFactor = 0.86 + 0.28 * t;
      const montoInst = Math.round((5200000 * baseScale * instFactor * (isPrimaveraVerano ? 1.08 : 0.96)) / 10000) * 10000;
      facturasSrv.push({
        id: `FH-INS-${String(fSeq++).padStart(4, '0')}`,
        fecha: `${dd2}-${mm}-${yyyy}`,
        sucursal: suc,
        clienteId: cliIds[(m + 1) % cliIds.length],
        linea: 'Instalación de equipos',
        monto: montoInst,
        costoMateriales: Math.round(montoInst * 0.24),
        historico: true,
      });

      // 3) MANTENCIÓN Y REPARACIÓN: estable / estancada
      const mantWave = 1 + (m % 2 === 0 ? 0.01 : -0.01);
      const montoMant = Math.round((4100000 * baseScale * mantWave) / 10000) * 10000;
      facturasSrv.push({
        id: `FH-MNT-${String(fSeq++).padStart(4, '0')}`,
        fecha: `${dd1}-${mm}-${yyyy}`,
        sucursal: suc,
        clienteId: cliIds[(m + 2) % cliIds.length],
        linea: 'Mantención y reparación',
        monto: montoMant,
        costoMateriales: Math.round(montoMant * 0.14),
        historico: true,
      });

      // 4) VENTA DE PRODUCTOS (2 registros por mes/sucursal: 1 cliente existente + 1 mostrador)
      const prodGrowth = 0.62 + 0.72 * t;
      const montoProdTotal = Math.round((4600000 * baseScale * prodGrowth * seasonProd) / 10000) * 10000;
      const pA = prodRef[(m + sIdx) % prodRef.length];
      const pB = prodRef[(m + sIdx + 1) % prodRef.length];
      const m1 = Math.round(montoProdTotal * 0.62);
      const m2 = montoProdTotal - m1;

      ventas.push({
        id: `VTA-H-${String(vSeq++).padStart(4, '0')}`,
        fecha: `${dd1}-${mm}-${yyyy}`,
        sucursal: suc,
        clienteId: cliIds[0],
        clienteNombre: null,
        items: [{ productoId: pA.id, nombre: pA.nombre, cantidad: Math.max(1, Math.round(m1 / pA.precio)), precioUnitario: pA.precio, costoUnitario: Math.round(pA.precio * 0.71) }],
        monto: m1,
        costoTotal: Math.round(m1 * 0.71),
        historico: true,
      });

      ventas.push({
        id: `VTA-H-${String(vSeq++).padStart(4, '0')}`,
        fecha: `${dd2}-${mm}-${yyyy}`,
        sucursal: suc,
        clienteId: 'MOSTRADOR',
        clienteNombre: 'Cliente mostrador',
        items: [{ productoId: pB.id, nombre: pB.nombre, cantidad: Math.max(1, Math.round(m2 / pB.precio)), precioUnitario: pB.precio, costoUnitario: Math.round(pB.precio * 0.72) }],
        monto: m2,
        costoTotal: Math.round(m2 * 0.72),
        historico: true,
      });
    });
  }

  return { VENTAS_PRODUCTOS_HISTORICO: ventas, FACTURACION_SERVICIOS_HISTORICO: facturasSrv };
})();

/* =========================================================
   MÓDULO DASHBOARD — AGREGACIÓN PURA Y RENDERIZADO
   ========================================================= */
const DashboardModule = (() => {
  const state = {
    linea: 'todas',
    seriesMode: 'mensual', // 'mensual' | 'acumulado'
    compareYoY: true,
  };

  let chartEvolucion = null;
  let chartMezcla = null;
  let renderTimer = null;
  let lastBranch = null;
  let lastPeriod = null;
  const els = {};

  /* -------------------------------------------------------
     A) HELPERS DE FECHAS, RANGOS E INTEGRACIÓN SEGURA BODEGA
     ------------------------------------------------------- */
  function mapOtToLineaNegocio(ot) {
    if (!ot) return 'Mantención y reparación';
    const t = normalizeText(ot.tipoServicioCanon || ot.tipo || '');
    if (ot.categoria === 'productos' || t.includes('producto') || t.includes('venta')) return 'Venta de productos';
    if (t.includes('excav') || t.includes('perfor')) return 'Excavación de pozos';
    if (t.includes('instal') || t.includes('telemetr') || t.includes('montaje')) return 'Instalación de equipos';
    return 'Mantención y reparación';
  }

  function getPeriodRanges(period) {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();

    const makeRange = (startY, startM, endY, endM) => ({
      start: new Date(startY, startM, 1, 0, 0, 0),
      end: new Date(endY, endM + 1, 0, 23, 59, 59),
    });

    if (period === 'mes-anterior') {
      return {
        label: 'Mes anterior',
        monthsCount: 1,
        current: makeRange(y, m - 1, y, m - 1),
        prev: makeRange(y, m - 2, y, m - 2),
        yoy: makeRange(y - 1, m - 1, y - 1, m - 1),
      };
    }
    if (period === 'trimestre') {
      return {
        label: 'Último trimestre',
        monthsCount: 3,
        current: makeRange(y, m - 2, y, m),
        prev: makeRange(y, m - 5, y, m - 3),
        yoy: makeRange(y - 1, m - 2, y - 1, m),
      };
    }
    if (period === 'anio') {
      // Comparación justa año a la fecha (enero hasta el mes actual vs mismo tramo año anterior)
      return {
        label: `Año ${y} (acumulado)`,
        monthsCount: m + 1,
        current: makeRange(y, 0, y, m),
        prev: makeRange(y - 1, 0, y - 1, m),
        yoy: makeRange(y - 1, 0, y - 1, m),
      };
    }
    // Por defecto: mes-actual
    return {
      label: 'Este mes',
      monthsCount: 1,
      current: makeRange(y, m, y, m),
      prev: makeRange(y, m - 1, y, m - 1),
      yoy: makeRange(y - 1, m, y - 1, m),
    };
  }

  function inRange(dateStr, range) {
    if (!dateStr || !range) return false;
    const d = parseChileanDate(dateStr);
    return d >= range.start && d <= range.end;
  }

  // Invoca funciones preparadas de Bodega de forma segura (global o en BodegaModule)
  function callBodegaFn(fnName, arg, fallback) {
    if (typeof window[fnName] === 'function') return window[fnName](arg);
    if (typeof BodegaModule !== 'undefined' && typeof BodegaModule[fnName] === 'function') {
      return BodegaModule[fnName](arg);
    }
    return fallback;
  }

  // Unifica registros de ingresos reales (facturas de Clientes prorrateadas por OT) + historial 24m
  function getAllRevenueEntries() {
    const entries = [];

    // 1. Facturas reales de CLIENTES_MOCK_DATA (prorrateadas por OT asociadas)
    ClientesModule.getClientes().forEach((cli) => {
      (cli.facturas || []).forEach((fac) => {
        const linkedOts = (fac.otIds || [])
          .map((id) => (cli.ots || []).find((o) => o.id === id))
          .filter(Boolean);

        if (linkedOts.length === 0) {
          const linea = 'Mantención y reparación';
          const costo = Math.round(fac.monto * (COSTO_MANO_OBRA_SERVICIOS_PCT[linea] + COSTO_MATERIALES_FALLBACK_PCT[linea]));
          entries.push({ fecha: fac.fecha, sucursal: cli.sucursal, clienteId: cli.id, linea, monto: fac.monto, costo, historico: false });
          return;
        }

        const totalOtSum = linkedOts.reduce((s, o) => s + (o.monto || 0), 0) || 1;
        linkedOts.forEach((ot) => {
          const weight = (ot.monto || 0) / totalOtSum;
          const montoProrrateado = Math.round(fac.monto * weight);
          const linea = mapOtToLineaNegocio(ot);
          const matCosto = (ot.materiales || []).reduce((s, m) => s + (m.cantidad * m.precioUnitario * 0.55), 0);
          const costo = linea === 'Venta de productos'
            ? Math.round(montoProrrateado * COSTO_MATERIALES_FALLBACK_PCT[linea])
            : Math.round(Math.min(montoProrrateado * 0.3, matCosto * weight) + montoProrrateado * (COSTO_MANO_OBRA_SERVICIOS_PCT[linea] || 0.34));

          entries.push({
            fecha: fac.fecha,
            sucursal: ot.sucursal || cli.sucursal,
            clienteId: cli.id,
            linea,
            monto: montoProrrateado,
            costo,
            historico: false,
          });
        });
      });
    });

    // 2. Historial de facturación de servicios (24 meses)
    FACTURACION_SERVICIOS_HISTORICO.forEach((f) => {
      const moPct = COSTO_MANO_OBRA_SERVICIOS_PCT[f.linea] || 0.34;
      const costo = Math.round((f.costoMateriales || 0) + f.monto * moPct);
      entries.push({
        fecha: f.fecha,
        sucursal: f.sucursal,
        clienteId: f.clienteId,
        linea: f.linea,
        monto: f.monto,
        costo,
        historico: true,
      });
    });

    // 3. Historial de ventas de productos (24 meses — reemplazable por módulo Ventas)
    VENTAS_PRODUCTOS_HISTORICO.forEach((v) => {
      entries.push({
        fecha: v.fecha,
        sucursal: v.sucursal,
        clienteId: v.clienteId,
        linea: 'Venta de productos',
        monto: v.monto,
        costo: v.costoTotal,
        historico: true,
      });
    });

    return entries;
  }

  /* -------------------------------------------------------
     B) FUNCIONES PURAS DE AGREGACIÓN (reutilizables)
     ------------------------------------------------------- */
  function aggregateRange(entries, range, sucursal, linea) {
    let total = 0;
    let servicios = 0;
    let productos = 0;
    let costoTotal = 0;

    entries.forEach((e) => {
      if (sucursal !== 'todas' && e.sucursal !== sucursal) return;
      if (linea !== 'todas' && e.linea !== linea) return;
      if (!inRange(e.fecha, range)) return;

      total += e.monto;
      costoTotal += e.costo;
      if (e.linea === 'Venta de productos') productos += e.monto;
      else servicios += e.monto;
    });

    const utilidad = Math.max(0, total - costoTotal);
    const margenPct = total > 0 ? Math.round((utilidad / total) * 1000) / 10 : 0;
    return { total, servicios, productos, costoTotal, utilidad, margenPct };
  }

  function getIngresos(sucursal, periodo, linea) {
    const entries = getAllRevenueEntries();
    const ranges = getPeriodRanges(periodo);

    const actual = aggregateRange(entries, ranges.current, sucursal, linea);
    const anterior = aggregateRange(entries, ranges.prev, sucursal, linea);
    const anioAnt = aggregateRange(entries, ranges.yoy, sucursal, linea);

    // Sparklines de los últimos 6 meses terminando en el periodo seleccionado
    const endAnchor = ranges.current.end;
    const spark = { total: [], servicios: [], productos: [], utilidad: [] };
    for (let i = 5; i >= 0; i--) {
      const mRange = {
        start: new Date(endAnchor.getFullYear(), endAnchor.getMonth() - i, 1, 0, 0, 0),
        end: new Date(endAnchor.getFullYear(), endAnchor.getMonth() - i + 1, 0, 23, 59, 59),
      };
      const agg = aggregateRange(entries, mRange, sucursal, linea);
      spark.total.push(agg.total);
      spark.servicios.push(agg.servicios);
      spark.productos.push(agg.productos);
      spark.utilidad.push(agg.utilidad);
    }

    // Meta global y desglose por sucursal (escalado según el periodo)
    const metaBase = sucursal === 'todas'
      ? Object.values(METAS_MENSUALES_SUCURSAL).reduce((a, b) => a + b, 0)
      : (METAS_MENSUALES_SUCURSAL[sucursal] || 0);
    const metaPeriodo = metaBase * ranges.monthsCount;

    const totalGlobalIng = aggregateRange(entries, ranges.current, 'todas', linea).total;
    const metaGlobalVal = Object.values(METAS_MENSUALES_SUCURSAL).reduce((a, b) => a + b, 0) * ranges.monthsCount;
    const metaGlobal = {
      ingresos: totalGlobalIng,
      meta: metaGlobalVal,
      pct: metaGlobalVal > 0 ? Math.round((totalGlobalIng / metaGlobalVal) * 100) : 0,
    };

    const metaSucursales = Object.keys(METAS_MENSUALES_SUCURSAL)
      .map((suc) => {
        const ingSuc = aggregateRange(entries, ranges.current, suc, linea).total;
        const metaSuc = METAS_MENSUALES_SUCURSAL[suc] * ranges.monthsCount;
        return {
          sucursal: suc,
          nombre: (SUCURSALES_MAP[suc] || suc).replace('Sucursal ', '').replace('Casa Matriz — ', ''),
          ingresos: ingSuc,
          meta: metaSuc,
          pct: metaSuc > 0 ? Math.round((ingSuc / metaSuc) * 100) : 0,
        };
      })
      .sort((a, b) => b.pct - a.pct);

    return {
      actual,
      anterior,
      anioAnt,
      spark,
      metaPeriodo,
      metaGlobal,
      metaSucursales,
      sucursalActiva: sucursal,
      ranges,
      lineaFiltrada: linea !== 'todas',
    };
  }

  function getSerieMensual(sucursal, periodo, linea) {
    const entries = getAllRevenueEntries();
    const ranges = getPeriodRanges(periodo);
    const endAnchor = ranges.current.end;
    const labels = [];
    const byLine = {};
    LINEAS_NEGOCIO_LIST.forEach((l) => { byLine[l] = []; });
    const prevYearTotals = [];

    for (let i = 11; i >= 0; i--) {
      const d = new Date(endAnchor.getFullYear(), endAnchor.getMonth() - i, 1);
      const label = d.toLocaleDateString('es-CL', { month: 'short', year: '2-digit' });
      labels.push(label.charAt(0).toUpperCase() + label.slice(1));

      const curRange = {
        start: new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0),
        end: new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59),
      };
      const yoyRange = {
        start: new Date(d.getFullYear() - 1, d.getMonth(), 1, 0, 0, 0),
        end: new Date(d.getFullYear() - 1, d.getMonth() + 1, 0, 23, 59, 59),
      };

      LINEAS_NEGOCIO_LIST.forEach((l) => {
        if (linea !== 'todas' && linea !== l) {
          byLine[l].push(0);
        } else {
          byLine[l].push(aggregateRange(entries, curRange, sucursal, l).total);
        }
      });

      prevYearTotals.push(aggregateRange(entries, yoyRange, sucursal, linea).total);
    }

    return { labels, byLine, prevYearTotals };
  }

  function getMezclaIngresos(sucursal, periodo, linea) {
    const entries = getAllRevenueEntries();
    const ranges = getPeriodRanges(periodo);

    const items = LINEAS_NEGOCIO_LIST.map((l) => {
      const cur = aggregateRange(entries, ranges.current, sucursal, l).total;
      const prev = aggregateRange(entries, ranges.prev, sucursal, l).total;
      const variacion = formatVariacion(cur, prev);
      let estadoCrec = 'Estancada';
      if (variacion.pct !== null) {
        if (variacion.pct > 3) estadoCrec = 'En crecimiento';
        else if (variacion.pct < -3) estadoCrec = 'En caída';
      }
      return {
        linea: l,
        monto: cur,
        prev,
        variacion,
        estadoCrec,
        color: LINEAS_NEGOCIO_COLORS[l],
        selected: linea !== 'todas' && linea === l,
        dimmed: linea !== 'todas' && linea !== l,
      };
    });

    const total = items.reduce((s, it) => s + it.monto, 0);
    items.forEach((it) => {
      it.pct = total > 0 ? Math.round((it.monto / total) * 1000) / 10 : 0;
    });

    return {
      total,
      items,
      sortedByGrowth: [...items].sort((a, b) => (b.variacion.pct ?? -999) - (a.variacion.pct ?? -999)),
    };
  }

  function getRankingSucursales(periodo, linea) {
    const entries = getAllRevenueEntries();
    const ranges = getPeriodRanges(periodo);
    const sucursales = Object.keys(METAS_MENSUALES_SUCURSAL);

    const rows = sucursales.map((suc) => {
      const cur = aggregateRange(entries, ranges.current, suc, linea).total;
      const prev = aggregateRange(entries, ranges.prev, suc, linea).total;
      const variacion = formatVariacion(cur, prev);
      const meta = METAS_MENSUALES_SUCURSAL[suc] * ranges.monthsCount;
      const cumplimiento = meta > 0 ? Math.round((cur / meta) * 100) : 0;

      // Línea líder en esa sucursal
      let lider = LINEAS_NEGOCIO_LIST[0];
      let liderVal = -1;
      LINEAS_NEGOCIO_LIST.forEach((l) => {
        const val = aggregateRange(entries, ranges.current, suc, l).total;
        if (val > liderVal) { liderVal = val; lider = l; }
      });

      return { sucursal: suc, nombre: SUCURSALES_MAP[suc], ingresos: cur, variacion, cumplimiento, lineaLider: lider };
    });

    rows.sort((a, b) => b.ingresos - a.ingresos);
    const maxIng = rows[0]?.ingresos || 1;
    rows.forEach((r) => { r.proporcion = Math.round((r.ingresos / maxIng) * 100); });
    return rows;
  }

  function getClientesNuevosVsRecurrentes(sucursal, periodo, linea) {
    const entries = getAllRevenueEntries().filter(
      (e) => e.clienteId && e.clienteId !== 'MOSTRADOR' && (sucursal === 'todas' || e.sucursal === sucursal) && (linea === 'todas' || e.linea === linea)
    );
    const ranges = getPeriodRanges(periodo);

    const analyzeWindow = (range) => {
      const inWin = entries.filter((e) => inRange(e.fecha, range));
      const beforeWin = new Set(entries.filter((e) => parseChileanDate(e.fecha) < range.start).map((e) => e.clienteId));
      const activeClients = new Map();

      inWin.forEach((e) => {
        if (!activeClients.has(e.clienteId)) {
          activeClients.set(e.clienteId, { monto: 0, hasSrv: false, hasProd: false, byLine: {} });
        }
        const rec = activeClients.get(e.clienteId);
        rec.monto += e.monto;
        if (e.linea === 'Venta de productos') rec.hasProd = true;
        else rec.hasSrv = true;
        rec.byLine[e.linea] = (rec.byLine[e.linea] || 0) + e.monto;
      });

      let nuevos = 0;
      let recurrentes = 0;
      let crossSell = 0;
      activeClients.forEach((val, cid) => {
        if (beforeWin.has(cid)) recurrentes++;
        else nuevos++;
        if (val.hasSrv && val.hasProd) crossSell++;
      });

      const totalActivos = activeClients.size;
      const crossPct = totalActivos > 0 ? Math.round((crossSell / totalActivos) * 100) : 0;

      const top5 = [...activeClients.entries()]
        .map(([cid, val]) => {
          const cli = ClientesModule.getClienteById(cid);
          const mainLine = Object.entries(val.byLine).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
          return { clienteId: cid, nombre: cli ? cli.nombre : cid, monto: val.monto, lineaPrincipal: mainLine };
        })
        .sort((a, b) => b.monto - a.monto)
        .slice(0, 5);

      return { nuevos, recurrentes, totalActivos, crossSell, crossPct, top5 };
    };

    const cur = analyzeWindow(ranges.current);
    const prev = analyzeWindow(ranges.prev);
    return {
      ...cur,
      crossVariacion: formatVariacion(cur.crossPct, prev.crossPct),
    };
  }

  function getEmbudoComercial(sucursal, periodo, linea) {
    const ranges = getPeriodRanges(periodo);
    const mapDocLine = (doc) => {
      const t = normalizeText(doc.tipoServicio || '');
      if (t.includes('excav')) return 'Excavación de pozos';
      if (t.includes('instal')) return 'Instalación de equipos';
      if (t.includes('producto') || t.includes('venta')) return 'Venta de productos';
      return 'Mantención y reparación';
    };

    const calcItemsTotal = (doc) => {
      const all = doc.tipoDoc === 'Proyecto' ? doc.etapas.flatMap((e) => e.items || []) : (doc.items || []);
      const neto = all.reduce((s, it) => s + it.cantidad * it.precioUnitario * (1 - (it.descuento || 0) / 100), 0);
      return Math.round(neto * 1.19);
    };

    const evalWindow = (range) => {
      const list = COTIZACIONES_MOCK_DATA.filter((d) => {
        if (sucursal !== 'todas' && d.sucursal !== sucursal) return false;
        if (linea !== 'todas' && mapDocLine(d) !== linea) return false;
        return inRange(d.fechaEmision, range);
      });

      const emitidas = list.filter((d) => d.estado !== 'Borrador');
      const enNegociacion = list.filter((d) => d.estado === 'En negociación' || d.estado === 'Aprobada');
      const aprobadas = list.filter((d) => d.estado === 'Aprobada');
      const pendientes = list.filter((d) => d.estado === 'Enviada' || d.estado === 'En negociación');

      const montoCotizado = emitidas.reduce((s, d) => s + calcItemsTotal(d), 0);
      const montoNegociacion = enNegociacion.reduce((s, d) => s + calcItemsTotal(d), 0);
      const montoAprobado = aprobadas.reduce((s, d) => s + calcItemsTotal(d), 0);
      const montoPendiente = pendientes.reduce((s, d) => s + calcItemsTotal(d), 0);
      const conversionPct = emitidas.length > 0 ? Math.round((aprobadas.length / emitidas.length) * 100) : 0;
      const pasoNegociacionPct = emitidas.length > 0 ? Math.round((enNegociacion.length / emitidas.length) * 100) : 0;
      const pasoAprobacionPct = enNegociacion.length > 0 ? Math.round((aprobadas.length / enNegociacion.length) * 100) : 0;

      let diasSum = 0;
      let diasCount = 0;
      aprobadas.forEach((d) => {
        const hAp = (d.historialEstados || []).find((h) => h.estado === 'Aprobada');
        if (hAp) {
          const diff = Math.max(1, Math.round((parseChileanDate(hAp.fecha) - parseChileanDate(d.fechaEmision)) / 86400000));
          diasSum += diff;
          diasCount++;
        }
      });

        return {
        countEmitidas: emitidas.length,
        countNegociacion: enNegociacion.length,
        countAprobadas: aprobadas.length,
        montoCotizado,
        montoNegociacion,
        montoAprobado,
        montoPendiente,
        conversionPct,
        pasoNegociacionPct,
        pasoAprobacionPct,
        diasPromedioCierre: diasCount > 0 ? Math.round(diasSum / diasCount) : 0,
      };
    };

    const cur = evalWindow(ranges.current);
    const prev = evalWindow(ranges.prev);
    return {
      ...cur,
      conversionVar: formatVariacion(cur.conversionPct, prev.conversionPct),
    };
  }

  function getAlertasOperativas(sucursal, periodo) {
    const ranges = getPeriodRanges(periodo);
    const allOts = [];
    ClientesModule.getClientes().forEach((c) => {
      (c.ots || []).forEach((ot) => {
        if (sucursal === 'todas' || ot.sucursal === sucursal) allOts.push({ ot, cliente: c });
      });
    });

    const otAtrasadas = allOts.filter(({ ot }) => isOtOverdue(ot)).length;
    const otEnPausa = allOts.filter(({ ot }) => normalizeOtEstado(ot.estado) === 'En pausa').length;

    // Cumplimiento de plazos en el periodo
    const otsPeriodoCompletadas = allOts.filter(({ ot }) => {
      const est = normalizeOtEstado(ot.estado);
      return (est === 'Completada' || est === 'Cerrada/Facturada') && inRange(ot.fecha, ranges.current);
    });
    const aTiempo = otsPeriodoCompletadas.filter(({ ot }) => {
      const prog = parseChileanDate(ot.fechaTermino || ot.fecha);
      const real = parseChileanDate(ot.fechaTerminoReal || ot.fechaTermino || ot.fecha);
      return real <= prog;
    }).length;
    const cumplimientoPlazosPct = otsPeriodoCompletadas.length > 0
      ? Math.round((aTiempo / otsPeriodoCompletadas.length) * 100)
      : 100;

    // Funciones de Bodega / Inventario
    const quiebreRaw = callBodegaFn('getProductosEnQuiebre', sucursal, []);
    const bajoMinRaw = callBodegaFn('getProductosBajoMinimo', sucursal, []);
    const comprasPendRaw = callBodegaFn('getComprasPendientes', sucursal, []);
    const rotacionRaw = callBodegaFn('getRotacionInventario', periodo, '4,2x');

    const countFrom = (val) => (Array.isArray(val) ? val.length : Number(val) || 0);
    const productosQuiebre = countFrom(quiebreRaw);
    const productosBajoMin = countFrom(bajoMinRaw);
    const comprasPendientes = countFrom(comprasPendRaw);
    const rotacionLabel = typeof rotacionRaw === 'object' && rotacionRaw !== null
      ? (rotacionRaw.rotacion || rotacionRaw.label || '4,2x')
      : String(rotacionRaw);

    // Cotizaciones por vencer en < 7 días (respetando prórrogas de vigencia)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const cotPorVencer = COTIZACIONES_MOCK_DATA.filter((d) => {
      if (sucursal !== 'todas' && d.sucursal !== sucursal) return false;
      if (d.estado === 'Aprobada' || d.estado === 'Rechazada' || d.estado === 'Vencida') return false;
      let vencDate;
      if (d.fechaVencimientoCustom) {
        vencDate = parseChileanDate(d.fechaVencimientoCustom);
      } else {
        vencDate = parseChileanDate(d.fechaEmision);
        vencDate.setDate(vencDate.getDate() + (d.vigenciaDias || 15));
      }
      const diff = Math.ceil((vencDate - today) / 86400000);
      return diff >= 0 && diff < 7;
    }).length;

    // Facturas vencidas (monto y cantidad)
    let facVencidasCount = 0;
    let facVencidasMonto = 0;
    ClientesModule.getClientes().forEach((c) => {
      if (sucursal !== 'todas' && c.sucursal !== sucursal) return;
      (c.facturas || []).forEach((f) => {
        if (f.estado === 'Vencida') {
          facVencidasCount++;
          const pagado = ClientesModule.getFacturaPaidAmount(c, f.id);
          facVencidasMonto += Math.max(0, f.monto - pagado);
        }
      });
    });

    return {
      otAtrasadas,
      otEnPausa,
      productosQuiebre,
      productosBajoMin,
      comprasPendientes,
      cotPorVencer,
      facVencidasCount,
      facVencidasMonto,
      cumplimientoPlazosPct,
      rotacionLabel,
    };
  }

  /* -------------------------------------------------------
     C) FUNCIONES DE RENDERIZADO (KPIs, Gráficos y Paneles)
     ------------------------------------------------------- */
  function buildSparklineSvg(values, color) {
    if (!values || values.length < 2) return '';
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const span = max - min || 1;
    const w = 82;
    const h = 30;
    const pts = values
      .map((v, i) => {
        const x = (i / (values.length - 1)) * (w - 4) + 2;
        const y = h - 3 - ((v - min) / span) * (h - 6);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return `<svg class="sparkline-svg" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts}" /></svg>`;
  }

  function renderKpis(ing) {
    if (!els.kpiGrid || !els.metaCard) return;

    const cards = [
      {
        label: 'Ingresos totales',
        tip: 'Suma de servicios facturados (fecha de emisión) más ventas de productos en el periodo.',
        value: formatCLP(ing.actual.total),
        sub: '',
        vPrev: formatVariacion(ing.actual.total, ing.anterior.total),
        vYoY: formatVariacion(ing.actual.total, ing.anioAnt.total),
        spark: buildSparklineSvg(ing.spark.total, '#0B3C5D'),
      },
      {
        label: 'Ingresos por servicios',
        tip: 'Excavación de pozos, instalación de equipos y mantención/reparación según facturas emitidas.',
        value: formatCLP(ing.actual.servicios),
        sub: '',
        vPrev: formatVariacion(ing.actual.servicios, ing.anterior.servicios),
        vYoY: formatVariacion(ing.actual.servicios, ing.anioAnt.servicios),
        spark: buildSparklineSvg(ing.spark.servicios, '#1CA7B8'),
      },
      {
        label: 'Venta de productos',
        tip: 'Ingresos por venta de bombas, estanques, filtros e insumos en mesón y proyectos.',
        value: formatCLP(ing.actual.productos),
        sub: '',
        vPrev: formatVariacion(ing.actual.productos, ing.anterior.productos),
        vYoY: formatVariacion(ing.actual.productos, ing.anioAnt.productos),
        spark: buildSparklineSvg(ing.spark.productos, '#2E8B7D'),
      },
      {
        label: 'Utilidad bruta estimada',
        tip: 'Estimado: ingresos menos costo de materiales/productos de bodega y porcentaje estimado de mano de obra/recursos.',
        value: formatCLP(ing.actual.utilidad),
        sub: `Margen ${ing.actual.margenPct}%`,
        vPrev: formatVariacion(ing.actual.utilidad, ing.anterior.utilidad),
        vYoY: formatVariacion(ing.actual.utilidad, ing.anioAnt.utilidad),
        spark: buildSparklineSvg(ing.spark.utilidad, '#4B7B9D'),
      },
    ];

    els.kpiGrid.innerHTML = cards
      .map(
        (c) => `
          <div class="card dash-kpi-card">
            <div class="dash-kpi-top">
              <span class="dash-kpi-label">${c.label}</span>
              <span class="info-tip" tabindex="0" data-tip="${c.tip}"><i data-lucide="info"></i></span>
            </div>
            <div class="dash-kpi-value-row">
              <span class="dash-kpi-value">${c.value}</span>
              ${c.sub ? `<span class="dash-kpi-submetric">${c.sub}</span>` : ''}
            </div>
            <div class="dash-kpi-bottom">
              <div class="dash-kpi-deltas">
                <span class="delta-chip ${c.vPrev.cls}">${c.vPrev.arrow} ${c.vPrev.label} <span class="text-muted" style="font-weight:400;">vs. per. ant.</span></span>
                <span class="delta-chip ${c.vYoY.cls}">${c.vYoY.arrow} ${c.vYoY.label} <span class="text-muted" style="font-weight:400;">vs. año ant.</span></span>
              </div>
              ${c.spark}
            </div>
          </div>
        `
      )
      .join('');

    // Franja de cumplimiento de meta por sucursal (con bloque global diferenciado)
    const fmtCompact = (val) => {
      const n = Number(val) || 0;
      if (Math.abs(n) >= 1000000) return `$${(n / 1000000).toFixed(1).replace('.', ',')}M`;
      if (Math.abs(n) >= 1000) return `$${Math.round(n / 1000)}K`;
      return formatCLP(n);
    };

const renderMetaCol = ({ id, titulo, ingresos, meta, pct, isGlobal }) => {
      const barWidth = Math.min(100, Math.max(0, pct));
      const isReached = pct >= 100;
      const isSelected = isGlobal ? ing.sucursalActiva === 'todas' : ing.sucursalActiva === id;
      const isDimmed = !isGlobal && ing.sucursalActiva !== 'todas' && !isSelected;

      const badgeCls = isReached ? 'meta-pct-ok' : 'meta-pct-progress';
      const tooltipTxt = `${titulo}: ${formatCLP(ingresos)} de ${formatCLP(meta)} (${pct}%)`;

      return `
        <button
          type="button"
          class="dash-meta-col ${isGlobal ? 'is-global' : ''} ${isSelected && !isGlobal ? 'is-active-branch' : ''} ${isDimmed ? 'is-dimmed' : ''}"
          data-meta-sucursal="${id}"
          title="${tooltipTxt}"
        >
          <div class="dash-meta-col-top">
            <span class="dash-meta-col-name">${titulo}</span>
            <span class="meta-pct-badge ${badgeCls}">${pct}%</span>
          </div>
          <div class="dash-meta-col-nums">
            <strong class="dash-meta-val">${fmtCompact(ingresos)}</strong>
            <span class="dash-meta-target">/ ${fmtCompact(meta)}</span>
          </div>
          <div class="dash-meta-track">
            <div class="dash-meta-fill ${!isReached ? 'is-warn' : ''}" style="width:${barWidth}%;"></div>
          </div>
        </button>
      `;
    };

    const isProporcional = ing.ranges.monthsCount !== 1 || GlobalFilters.getState().period !== 'mes-actual';
    const metaTitle = isProporcional
      ? `Cumplimiento de meta por sucursal (${ing.ranges.label})`
      : 'Cumplimiento de meta por sucursal';

    const globalHtml = renderMetaCol({
      id: 'todas',
      titulo: 'Total empresa',
      ingresos: ing.metaGlobal.ingresos,
      meta: ing.metaGlobal.meta,
      pct: ing.metaGlobal.pct,
      isGlobal: true,
    });

    const sucursalesHtml = ing.metaSucursales
      .map((s) =>
        renderMetaCol({
          id: s.sucursal,
          titulo: s.nombre,
          ingresos: s.ingresos,
          meta: s.meta,
          pct: s.pct,
          isGlobal: false,
        })
      )
      .join('');

    els.metaCard.innerHTML = `
      <div class="dash-meta-header">
        <div class="dash-title-wrap">
          <h3 class="card-subtitle-title">${metaTitle}</h3>
          <span class="info-tip" tabindex="0" data-tip="Comparación de ingresos vs. meta por sucursal. Haz clic en una sucursal para filtrar el dashboard o en Total empresa para ver todas."><i data-lucide="info"></i></span>
        </div>
      </div>
      <div class="dash-meta-grid">
        ${globalHtml}
        ${sucursalesHtml}
      </div>
    `;
  }

  function renderCharts(serie, mezcla) {
    if (typeof window.Chart === 'undefined') return;

    if (chartEvolucion) { chartEvolucion.destroy(); chartEvolucion = null; }
    if (chartMezcla) { chartMezcla.destroy(); chartMezcla = null; }

    const toSeries = (arr) => {
      if (state.seriesMode !== 'acumulado') return arr;
      let acc = 0;
      return arr.map((v) => { acc += v; return acc; });
    };

const lineasVisibles = state.linea === 'todas'
      ? LINEAS_NEGOCIO_LIST
      : LINEAS_NEGOCIO_LIST.filter((l) => l === state.linea);

    const datasets = lineasVisibles.map((linea) => ({
      type: 'line',
      label: linea,
      data: toSeries(serie.byLine[linea]),
      borderColor: LINEAS_NEGOCIO_COLORS[linea],
      backgroundColor: LINEAS_NEGOCIO_COLORS[linea],
      borderWidth: 2,
      pointRadius: 3,
      pointHoverRadius: 5,
      tension: 0.25,
      fill: false,
    }));

    // Suma total de todas las líneas (se muestra cuando no hay filtro de línea única)
    if (state.linea === 'todas') {
      const totalActual = serie.labels.map((_, idx) =>
        LINEAS_NEGOCIO_LIST.reduce((sum, linea) => sum + (serie.byLine[linea][idx] || 0), 0)
      );
      datasets.push({
        type: 'line',
        label: 'Total ingresos',
        data: toSeries(totalActual),
        borderColor: '#142433',
        backgroundColor: '#142433',
        borderWidth: 3,
        pointRadius: 3.5,
        pointHoverRadius: 6,
        tension: 0.25,
        fill: false,
        order: 0,
      });
    }

    if (state.compareYoY) {
      datasets.push({
        type: 'line',
        label: 'Total año anterior',
        data: toSeries(serie.prevYearTotals),
        borderColor: '#8494A5',
        backgroundColor: '#8494A5',
        borderDash: [5, 4],
        borderWidth: 2,
        pointRadius: 2.5,
        tension: 0.25,
        fill: false,
        order: 0,
      });
    }

const ctxEv = document.getElementById('dashChartEvolucion')?.getContext('2d');
    if (ctxEv) {
      chartEvolucion = new Chart(ctxEv, {
        type: 'line',
        data: { labels: serie.labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          onClick: (_evt, elements) => {
            if (!elements.length) return;
            const ds = datasets[elements[0].datasetIndex];
            if (ds && LINEAS_NEGOCIO_LIST.includes(ds.label)) {
              setLineaFilter(ds.label);
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => `${ctx.dataset.label}: ${formatCLP(ctx.parsed.y)}`,
              },
            },
          },
          scales: {
            x: { grid: { display: false } },
            y: {
              beginAtZero: true,
              ticks: {
                callback: (v) => {
                  if (v === 0) return '$0';
                  if (Math.abs(v) < 1000000) return '$' + Math.round(v / 1000) + 'K';
                  const m = v / 1000000;
                  return '$' + (Number.isInteger(m) ? m : m.toFixed(1)) + 'M';
                },
              },
            },
          },
        },
      });

      const legendEl = document.getElementById('dashEvolucionLegend');
      if (legendEl) {
        legendEl.classList.toggle('is-single-row', datasets.length <= 3);
        legendEl.innerHTML = datasets
          .map(
            (ds, idx) => `
              <button type="button" class="dash-legend-item" data-ds-idx="${idx}">
                <span class="dash-legend-swatch ${ds.borderDash ? 'is-dashed' : ''}" style="background-color:${ds.borderColor};"></span>
                <span>${ds.label}</span>
              </button>
            `
          )
          .join('');

        legendEl.onclick = (e) => {
          const btn = e.target.closest('[data-ds-idx]');
          if (!btn || !chartEvolucion) return;
          const idx = Number(btn.dataset.dsIdx);
          const visible = chartEvolucion.isDatasetVisible(idx);
          chartEvolucion.setDatasetVisibility(idx, !visible);
          btn.classList.toggle('is-hidden', visible);
          chartEvolucion.update();
        };
      }
    }

    const ctxMz = document.getElementById('dashChartMezcla')?.getContext('2d');
    if (ctxMz) {
      chartMezcla = new Chart(ctxMz, {
        type: 'doughnut',
        data: {
          labels: mezcla.items.map((i) => i.linea),
          datasets: [{
            data: mezcla.items.map((i) => i.monto),
            backgroundColor: mezcla.items.map((i) => (i.dimmed ? `${i.color}40` : i.color)),
            borderWidth: 2,
            borderColor: '#FFFFFF',
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          onClick: (_evt, elements) => {
            if (!elements.length) return;
            const clicked = mezcla.items[elements[0].index];
            if (clicked) setLineaFilter(clicked.linea);
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (ctx) => {
                  const it = mezcla.items[ctx.dataIndex];
                  return `${it.linea}: ${formatCLP(it.monto)} (${it.pct}%)`;
                },
              },
            },
          },
        },
      });
    }

    if (els.mezclaList) {
      els.mezclaList.innerHTML = mezcla.sortedByGrowth
        .map((it) => {
          const tagCls = it.estadoCrec === 'En crecimiento' ? 'tag-crecimiento' : it.estadoCrec === 'En caída' ? 'tag-caida' : 'tag-estancada';
          const rowStyle = it.selected
            ? 'outline:1.5px solid var(--color-primary); background:var(--bg-app);'
            : it.dimmed
              ? 'opacity:0.55;'
              : '';
          return `
            <div class="dash-mezcla-row" data-dash-linea="${it.linea}" style="${rowStyle}" title="Filtrar por ${it.linea}">
              <div class="dash-mezcla-left">
                <span class="dash-color-dot" style="background:${it.color};"></span>
                <span class="dash-mezcla-name">${it.linea} (${it.pct}%)</span>
              </div>
              <div class="dash-mezcla-right">
                <strong>${formatCLP(it.monto)}</strong>
                <span class="delta-chip ${it.variacion.cls}">${it.variacion.arrow} ${it.variacion.label}</span>
                <span class="${tagCls}">${it.estadoCrec}</span>
              </div>
            </div>
          `;
        })
        .join('');
    }
  }

  function renderPanelRanking(rows) {
    if (!els.panelRanking) return;
    els.panelRanking.innerHTML = `
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>Sucursal</th>
              <th class="text-right">Ingresos</th>
              <th class="text-right">Crec.</th>
              <th class="text-right">Meta</th>
              <th>Línea líder</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
                  <tr class="clickable-row" data-dash-sucursal="${r.sucursal}">
                    <td>
                      <strong>${r.nombre.replace('Sucursal ', '').replace('Casa Matriz — ', '')}</strong>
                      <div class="rank-bar-track"><div class="rank-bar-fill" style="width:${r.proporcion}%;"></div></div>
                    </td>
                    <td class="text-right"><strong>${formatCLP(r.ingresos)}</strong></td>
                    <td class="text-right"><span class="delta-chip ${r.variacion.cls}">${r.variacion.arrow} ${r.variacion.label}</span></td>
                    <td class="text-right">${r.cumplimiento}%</td>
                    <td><span class="badge badge-primary">${r.lineaLider}</span></td>
                  </tr>
                `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderPanelClientes(data) {
    if (!els.panelClientes) return;

    const topHtml = data.top5.length
      ? data.top5
          .map(
            (c) => `
              <div class="top-client-row" data-dash-cliente="${c.clienteId}">
                <div>
                  <span class="cell-primary">${c.nombre}</span>
                  <span class="cell-secondary">${c.lineaPrincipal}</span>
                </div>
                <strong>${formatCLP(c.monto)}</strong>
              </div>
            `
          )
          .join('')
      : '<p class="text-muted">Sin clientes facturados en este periodo.</p>';

    els.panelClientes.innerHTML = `
      <div>
        <span class="meta-label" style="display:block; margin-bottom:8px;">Top 5 clientes del periodo</span>
        <div class="top-clients-list">${topHtml}</div>
      </div>
    `;
  }

function renderPanelEmbudo(emb) {
    const docTxt = (n) => `${n} ${n === 1 ? 'doc' : 'docs'}`;

    els.panelEmbudo.innerHTML = `
      <div class="funnel-split-layout">
        <!-- Columna izquierda: Embudo simétrico + pendiente -->
        <div class="funnel-flow-col">
          <span class="funnel-flow-label">Flujo de conversión</span>

          <div class="funnel-pyramid">
            <div class="funnel-stage-box stage-1">
              <span class="funnel-stage-title">Emitidas · ${docTxt(emb.countEmitidas)}</span>
              <span class="funnel-stage-amount">${formatCLP(emb.montoCotizado)}</span>
            </div>

            <div class="funnel-connector">
              <span class="funnel-step-pill">↓ ${emb.pasoNegociacionPct}% avanza a negociación</span>
            </div>

            <div class="funnel-stage-box stage-2">
              <span class="funnel-stage-title">En negociación · ${docTxt(emb.countNegociacion)}</span>
              <span class="funnel-stage-amount">${formatCLP(emb.montoNegociacion)}</span>
            </div>

            <div class="funnel-connector">
              <span class="funnel-step-pill">↓ ${emb.pasoAprobacionPct}% aprueba</span>
            </div>

            <div class="funnel-stage-box stage-3">
              <span class="funnel-stage-title">Aprobadas · ${docTxt(emb.countAprobadas)}</span>
              <span class="funnel-stage-amount">${formatCLP(emb.montoAprobado)}</span>
            </div>
          </div>

          <div class="funnel-pending-bar">
            <i data-lucide="clock"></i>
            <span>Pendiente de respuesta:</span>
            <strong>${formatCLP(emb.montoPendiente)}</strong>
          </div>
        </div>

        <!-- Columna derecha: 4 KPIs en una sola columna -->
        <div class="funnel-kpis-col">
          <div class="funnel-kpi-item">
            <span class="meta-label">Cotizado</span>
            <span class="funnel-kpi-value">${formatCLP(emb.montoCotizado)}</span>
          </div>

          <div class="funnel-kpi-item">
            <span class="meta-label">Aprobado</span>
            <span class="funnel-kpi-value is-approved">${formatCLP(emb.montoAprobado)}</span>
          </div>

          <div class="funnel-kpi-item">
            <span class="meta-label">Conversión</span>
            <span class="funnel-kpi-value">
              ${emb.conversionPct}%
              <span class="delta-chip ${emb.conversionVar.cls}" style="font-size:11px; margin-left:4px;">${emb.conversionVar.arrow} ${emb.conversionVar.label}</span>
            </span>
          </div>

          <div class="funnel-kpi-item">
            <span class="meta-label">Cierre prom.</span>
            <span class="funnel-kpi-value">${emb.diasPromedioCierre} días</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderPanelAlertas(al) {
    if (!els.panelAlertas) return;
    const items = [
      { action: 'ot-atrasadas', icon: 'alert-triangle', label: 'OT atrasadas', count: `${al.otAtrasadas}`, sev: al.otAtrasadas > 0 ? 'danger' : 'ok' },
      { action: 'ot-pausa', icon: 'pause-circle', label: 'OT en pausa', count: `${al.otEnPausa}`, sev: al.otEnPausa > 0 ? 'warning' : 'ok' },
      { action: 'bodega-stock', icon: 'package-x', label: 'Productos en quiebre / bajo mínimo', count: `${al.productosQuiebre} / ${al.productosBajoMin}`, sev: (al.productosQuiebre + al.productosBajoMin) > 0 ? 'danger' : 'ok' },
      { action: 'bodega-oc', icon: 'truck', label: 'Órdenes de compra pendientes', count: `${al.comprasPendientes}`, sev: al.comprasPendientes > 0 ? 'warning' : 'ok' },
      { action: 'cot-vencer', icon: 'clock', label: 'Cotizaciones por vencer (7 días)', count: `${al.cotPorVencer}`, sev: al.cotPorVencer > 0 ? 'warning' : 'ok' },
      { action: 'fac-vencidas', icon: 'file-warning', label: `Facturas vencidas (${al.facVencidasCount})`, count: formatCLP(al.facVencidasMonto), sev: al.facVencidasCount > 0 ? 'danger' : 'ok' },
    ];

    els.panelAlertas.innerHTML = `
      <div class="alerts-list">
        ${items
          .map(
            (it) => `
              <button type="button" class="alert-row" data-dash-alert="${it.action}">
                <span class="alert-row-left">
                  <span class="alert-icon-badge alert-sev-${it.sev}"><i data-lucide="${it.icon}"></i></span>
                  <span>${it.label}</span>
                </span>
                <span class="badge ${it.sev === 'danger' ? 'badge-danger' : it.sev === 'warning' ? 'badge-warning' : ''}">${it.count}</span>
              </button>
            `
          )
          .join('')}
      </div>

      <div class="ops-health-strip">
        <div class="dash-mini-box">
          <span class="meta-label">OT completadas a tiempo</span>
          <strong style="font-size:16px; color:var(--color-primary);">${al.cumplimientoPlazosPct}%</strong>
        </div>
        <div class="dash-mini-box">
          <span class="meta-label">Rotación de inventario</span>
          <strong style="font-size:16px; color:var(--color-accent-hover);">${al.rotacionLabel}</strong>
        </div>
      </div>
    `;
  }

  /* -------------------------------------------------------
     D) ORQUESTADOR renderDashboard() Y EVENTOS
     ------------------------------------------------------- */
  function setLineaFilter(linea) {
    state.linea = linea;
    if (els.filterLinea) els.filterLinea.value = linea;
    if (els.btnClearLinea) els.btnClearLinea.classList.toggle('hidden', linea === 'todas');
    renderDashboard();
  }

  function renderDashboard() {
    if (!els.body) return;
    const gf = GlobalFilters.getState();
    const sucursal = gf.branch;
    const periodo = gf.period;
    const linea = state.linea;

    lastBranch = sucursal;
    lastPeriod = periodo;

    const ranges = getPeriodRanges(periodo);
    const sucLabel = sucursal === 'todas' ? 'Todas las sucursales' : (SUCURSALES_MAP[sucursal] || sucursal);
    if (els.subtitle) {
      els.subtitle.textContent = `Mostrando: ${ranges.label} · ${sucLabel}${linea !== 'todas' ? ` · Línea: ${linea}` : ''}`;
    }
    if (els.btnClearLinea) {
      els.btnClearLinea.classList.toggle('hidden', linea === 'todas');
    }

    clearTimeout(renderTimer);
    els.body.classList.add('is-loading');

    renderTimer = setTimeout(() => {
      if (GlobalFilters.getState().activeSection !== 'dashboard') {
        els.body.classList.remove('is-loading');
        return;
      }

      const ing = getIngresos(sucursal, periodo, linea);
      const isEmpty = ing.actual.total === 0 && ing.anterior.total === 0;

      if (els.emptyState) els.emptyState.classList.toggle('hidden', !isEmpty);
      els.body.classList.toggle('hidden', isEmpty);

      if (!isEmpty) {
        const serie = getSerieMensual(sucursal, periodo, linea);
        const mezcla = getMezclaIngresos(sucursal, periodo, linea);
        const ranking = getRankingSucursales(periodo, linea);
        const clientesData = getClientesNuevosVsRecurrentes(sucursal, periodo, linea);
        const embudo = getEmbudoComercial(sucursal, periodo, linea);
        const alertas = getAlertasOperativas(sucursal, periodo);

        renderKpis(ing);
        renderCharts(serie, mezcla);
        renderPanelRanking(ranking);
        renderPanelClientes(clientesData);
        renderPanelEmbudo(embudo);
        renderPanelAlertas(alertas);
      }

      els.body.classList.remove('is-loading');
      refreshIcons();
    }, 110);
  }

  function cacheDom() {
    els.subtitle = document.getElementById('dashContextSubtitle');
    els.filterLinea = document.getElementById('dashFilterLinea');
    els.btnClearLinea = document.getElementById('btnDashClearLinea');
    els.btnExport = document.getElementById('btnDashExport');
    els.emptyState = document.getElementById('dashEmptyState');
    els.body = document.getElementById('dashBody');
    els.kpiGrid = document.getElementById('dashKpiGrid');
    els.metaCard = document.getElementById('dashMetaCard');
    els.seriesModeTabs = document.getElementById('dashSeriesModeTabs');
    els.compareYoY = document.getElementById('dashCompareYoY');
    els.mezclaList = document.getElementById('dashMezclaList');
    els.panelRanking = document.getElementById('dashPanelRanking');
    els.panelClientes = document.getElementById('dashPanelClientes');
    els.panelEmbudo = document.getElementById('dashPanelEmbudo');
    els.panelAlertas = document.getElementById('dashPanelAlertas');
    els.btnVerCot = document.getElementById('btnDashVerCotizaciones');
  }

  function bindEvents() {
    // Suscribirse a filtros globales (ignora el buscador para no re-renderizar en cada tecla)
    GlobalFilters.subscribe((gf) => {
      if (gf.activeSection !== 'dashboard') return;
      if (gf.branch === lastBranch && gf.period === lastPeriod && chartEvolucion) return;
      renderDashboard();
    });

    if (els.filterLinea) {
      els.filterLinea.addEventListener('change', (e) => setLineaFilter(e.target.value));
    }
    if (els.btnClearLinea) {
      els.btnClearLinea.addEventListener('click', () => setLineaFilter('todas'));
    }

    if (els.btnExport) {
      els.btnExport.addEventListener('click', () => {
        CotizacionesModule.showToast('Función disponible próximamente.');
      });
    }

    if (els.seriesModeTabs) {
      els.seriesModeTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-series-mode]');
        if (!btn) return;
        state.seriesMode = btn.dataset.seriesMode;
        els.seriesModeTabs.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.seriesMode === state.seriesMode));
        renderDashboard();
      });
    }

    if (els.compareYoY) {
      els.compareYoY.addEventListener('change', (e) => {
        state.compareYoY = e.target.checked;
        renderDashboard();
      });
    }

    if (els.mezclaList) {
      els.mezclaList.addEventListener('click', (e) => {
        const row = e.target.closest('[data-dash-linea]');
        if (row) setLineaFilter(row.dataset.dashLinea);
      });
    }

    if (els.panelRanking) {
      els.panelRanking.addEventListener('click', (e) => {
        const row = e.target.closest('[data-dash-sucursal]');
        if (!row) return;
        const branchSel = document.getElementById('branchSelect');
        if (branchSel) {
          branchSel.value = row.dataset.dashSucursal;
          branchSel.dispatchEvent(new Event('change'));
        }
      });
    }

    if (els.panelClientes) {
      els.panelClientes.addEventListener('click', (e) => {
        const row = e.target.closest('[data-dash-cliente]');
        if (row) ClientesModule.openClienteFromExternal(row.dataset.dashCliente);
      });
    }

    if (els.btnVerCot) {
      els.btnVerCot.addEventListener('click', () => {
        window.AppNav.activateSection('cotizaciones', 'Cotizaciones / Proyectos');
      });
    }

    if (els.panelAlertas) {
      els.panelAlertas.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-dash-alert]');
        if (!btn) return;
        const act = btn.dataset.dashAlert;

        if (act === 'ot-atrasadas' || act === 'ot-pausa') {
          window.AppNav.activateSection('ordenes', 'Órdenes de Trabajo');
          const chk = document.getElementById('filterOtAtrasadas');
          const est = document.getElementById('filterOtEstado');
          const srv = document.getElementById('filterOtServicio');
          const resp = document.getElementById('filterOtResponsable');
          const rec = document.getElementById('filterOtRecurso');
          if (srv) srv.value = 'todos';
          if (resp) resp.value = 'todos';
          if (rec) rec.value = 'todos';
          if (act === 'ot-atrasadas') {
            if (est) est.value = 'todos';
            if (chk) { chk.checked = true; chk.dispatchEvent(new Event('change')); }
          } else {
            if (chk) chk.checked = false;
            if (est) { est.value = 'En pausa'; est.dispatchEvent(new Event('change')); }
          }
        } else if (act === 'bodega-stock' || act === 'bodega-oc') {
          window.AppNav.activateSection('bodega', 'Bodega / Inventario');
        } else if (act === 'cot-vencer') {
          window.AppNav.activateSection('cotizaciones', 'Cotizaciones / Proyectos');
        } else if (act === 'fac-vencidas') {
          window.AppNav.activateSection('clientes', 'Clientes');
          const fTipo = document.getElementById('filterClienteTipo');
          const fComuna = document.getElementById('filterClienteComuna');
          const fLinea = document.getElementById('filterClienteLinea');
          const estCli = document.getElementById('filterClienteEstado');
          if (fTipo) fTipo.value = 'todos';
          if (fComuna) fComuna.value = 'todas';
          if (fLinea) fLinea.value = 'todas';
          if (estCli) { estCli.value = 'Con deuda'; estCli.dispatchEvent(new Event('change')); }
        }
      });
    }
  }

  function init() {
    cacheDom();
    bindEvents();
    renderDashboard();
  }

  return { init, renderDashboard };
})();

/* =========================================================
   DATOS FICTICIOS — MÓDULO BODEGA / INVENTARIO
   (Bloque separado y comentado para fácil reemplazo por API)
   ========================================================= */
const BODEGA_PROVEEDORES = [
  { id: 'PRV-01', nombre: 'HidroBombas Chile S.A.', rut: '96.812.400-5', contacto: '+56 2 2480 3100 · ventas@hidrobombas.cl', categorias: ['Bombas', 'Cables sumergibles'], plazo: '3 días hábiles', condicionPago: '30 días factura' },
  { id: 'PRV-02', nombre: 'Acero y Entubados del Pacífico Ltda.', rut: '76.540.112-8', contacto: '+56 2 2731 9900 · comercial@aceropacifico.cl', categorias: ['Tuberías de ademe/entubado', 'Cañerías y fittings'], plazo: '5 días hábiles', condicionPago: '45 días factura' },
  { id: 'PRV-03', nombre: 'TecnoFluidos Industriales SpA', rut: '77.109.884-2', contacto: '+56 32 268 4410 · pedidos@tecnofluidos.cl', categorias: ['Estanques y acumuladores', 'Válvulas'], plazo: '2 días hábiles', condicionPago: '30 días factura' },
  { id: 'PRV-04', nombre: 'ElectroControl Sur S.A.', rut: '76.392.710-K', contacto: '+56 41 291 5520 · ventas@electrocontrolsur.cl', categorias: ['Tableros y eléctrico', 'Cables sumergibles'], plazo: '4 días hábiles', condicionPago: '30 días factura' },
  { id: 'PRV-05', nombre: 'AquaPure Filtración Ltda.', rut: '76.884.205-1', contacto: '+56 2 2655 1290 · contacto@aquapure.cl', categorias: ['Filtros y tratamiento'], plazo: '2 días hábiles', condicionPago: 'Contado / 15 días' },
  { id: 'PRV-06', nombre: 'PerfoMin Insumos de Perforación S.A.', rut: '96.955.310-4', contacto: '+56 51 233 7780 · despacho@perfomin.cl', categorias: ['Consumibles de perforación', 'Tuberías de ademe/entubado'], plazo: '4 días hábiles', condicionPago: '30 días factura' },
  { id: 'PRV-07', nombre: 'Polímeros y HDPE Maipo SpA', rut: '77.415.900-6', contacto: '+56 2 2850 6100 · ventas@hdpemaipo.cl', categorias: ['Cañerías y fittings', 'Válvulas'], plazo: '2 días hábiles', condicionPago: '30 días factura' },
  { id: 'PRV-08', nombre: 'Importadora Hidráulica Andina Ltda.', rut: '76.220.490-3', contacto: '+56 2 2512 8840 · importaciones@hidraulicaandina.cl', categorias: ['Bombas', 'Filtros y tratamiento', 'Estanques y acumuladores'], plazo: '7 días hábiles', condicionPago: '60 días factura' },
];

const BODEGA_PRODUCTOS_SEED = [
  // 1-10: Reutilizan mismos IDs que PRODUCTOS_CATALOGO de Cotizaciones
  ['PROD-01', 'Bomba sumergible Pedrollo 7.5 HP', 'Bombas', 'un', 810000, 1180000, 'PRV-01', 3, [5, 2, 3, 2]],
  ['PROD-02', 'Bomba sumergible Franklin 10 HP', 'Bombas', 'un', 995000, 1450000, 'PRV-01', 3, [4, 2, 1, 1]],
  ['PROD-03', 'Bomba sumergible Grundfos SP 15 HP', 'Bombas', 'un', 1520000, 2150000, 'PRV-08', 2, [3, 1, 2, 0]], // Sin stock en La Serena
  ['PROD-04', 'Estanque hidroneumático 300L', 'Estanques y acumuladores', 'un', 255000, 390000, 'PRV-03', 4, [6, 3, 5, 2]],
  ['PROD-05', 'Estanque hidroneumático 500L', 'Estanques y acumuladores', 'un', 370000, 560000, 'PRV-03', 3, [2, 1, 2, 1]], // Bajo + faltante
  ['PROD-06', 'Tubería HDPE PN10 90mm (tramo 6m)', 'Cañerías y fittings', 'un', 22500, 35000, 'PRV-07', 20, [48, 26, 30, 18]],
  ['PROD-07', 'Cañería acero galvanizado 3" (6m)', 'Cañerías y fittings', 'un', 41000, 62000, 'PRV-02', 15, [28, 12, 18, 10]],
  ['PROD-08', 'Filtro de anillas 2" 120 mesh', 'Filtros y tratamiento', 'un', 61000, 95000, 'PRV-05', 6, [12, 8, 7, 3]],
  ['PROD-09', 'Tablero de control con variador 10 HP', 'Tableros y eléctrico', 'un', 465000, 680000, 'PRV-04', 3, [2, 2, 1, 1]],
  ['PROD-10', 'Sonda de nivel sumergible 4-20mA', 'Tableros y eléctrico', 'un', 275000, 420000, 'PRV-04', 4, [1, 2, 1, 0]], // Crítico

  // 11-45: Catálogo ampliado (45 productos totales)
  ['PROD-11', 'Bomba sumergible Pedrollo 3 HP', 'Bombas', 'un', 390000, 580000, 'PRV-01', 4, [7, 5, 4, 4]],
  ['PROD-12', 'Bomba sumergible 5 HP drenaje obra', 'Bombas', 'un', 395000, 590000, 'PRV-08', 3, [5, 3, 4, 2]],
  ['PROD-13', 'Bomba centrífuga KSB 15 HP', 'Bombas', 'un', 1290000, 1890000, 'PRV-01', 2, [0, 0, 0, 0]], // SIN STOCK global #1
  ['PROD-14', 'Bomba solar Lorentz 7.5 HP + MPPT', 'Bombas', 'un', 1650000, 2390000, 'PRV-08', 2, [6, 0, 0, 0]], // Concentrado solo en Santiago (para probar traspaso)
  ['PROD-15', 'Dosificador de cloro Grundfos DDA', 'Filtros y tratamiento', 'un', 480000, 720000, 'PRV-05', 2, [3, 2, 2, 1]],
  ['PROD-16', 'Estanque hidroneumático 100L horizontal', 'Estanques y acumuladores', 'un', 115000, 178000, 'PRV-03', 5, [9, 6, 7, 5]],
  ['PROD-17', 'Membrana EPDM repuesto estanque 300L', 'Estanques y acumuladores', 'un', 48000, 79000, 'PRV-03', 6, [10, 4, 6, 3]],
  ['PROD-18', 'Estanque acumulación polietileno 5.000L', 'Estanques y acumuladores', 'un', 490000, 720000, 'PRV-03', 2, [3, 2, 2, 2]],
  ['PROD-19', 'Tubería HDPE PN16 63mm (rollo 100m)', 'Cañerías y fittings', 'un', 165000, 245000, 'PRV-07', 4, [8, 5, 6, 4]],
  ['PROD-20', 'Copla compresión HDPE 90mm', 'Cañerías y fittings', 'un', 12500, 21000, 'PRV-07', 25, [45, 30, 28, 22]],
  ['PROD-21', 'Flange acero carbono 4" PN16', 'Cañerías y fittings', 'un', 18500, 29500, 'PRV-02', 20, [32, 18, 24, 15]],
  ['PROD-22', 'Codo 90° PVC presión 63mm', 'Cañerías y fittings', 'un', 3200, 5900, 'PRV-07', 40, [85, 60, 55, 45]],
  ['PROD-23', 'Acople rápido Bauer 4" juego', 'Cañerías y fittings', 'un', 34000, 55000, 'PRV-02', 8, [12, 8, 10, 6]],
  ['PROD-24', 'Variador de frecuencia 7.5 HP trifásico', 'Tableros y eléctrico', 'un', 360000, 540000, 'PRV-04', 3, [1, 1, 1, 0]], // CRÍTICO global
  ['PROD-25', 'Contactor trifásico 25A 220V', 'Tableros y eléctrico', 'un', 28000, 48000, 'PRV-04', 10, [18, 12, 14, 9]],
  ['PROD-26', 'Relé protector de voltaje y fase', 'Tableros y eléctrico', 'un', 68000, 110000, 'PRV-04', 6, [10, 7, 6, 5]],
  ['PROD-27', 'Presostato industrial 2-10 bar', 'Tableros y eléctrico', 'un', 26000, 45000, 'PRV-04', 10, [15, 9, 11, 8]],
  ['PROD-28', 'Módulo telemetría GSM/4G industrial', 'Tableros y eléctrico', 'un', 210000, 320000, 'PRV-04', 4, [2, 1, 1, 0]], // CRÍTICO
  ['PROD-29', 'Membrana ósmosis inversa 8040', 'Filtros y tratamiento', 'un', 250000, 380000, 'PRV-05', 4, [6, 3, 5, 2]],
  ['PROD-30', 'Cartucho polipropileno sedimentos 20"', 'Filtros y tratamiento', 'un', 5800, 11000, 'PRV-05', 30, [65, 40, 48, 35]],
  ['PROD-31', 'Sal en pellets ablandador (saco 25 kg)', 'Filtros y tratamiento', 'saco', 8900, 15000, 'PRV-05', 25, [40, 30, 35, 22]],
  ['PROD-32', 'Fotómetro portátil cloro libre', 'Filtros y tratamiento', 'un', 108000, 165000, 'PRV-05', 3, [2, 1, 1, 1]], // BAJO
  ['PROD-33', 'Tubería ademe acero 8" ranurada (6m)', 'Tuberías de ademe/entubado', 'un', 185000, 275000, 'PRV-02', 12, [18, 10, 14, 8]],
  ['PROD-34', 'Tubería ademe acero 6" ciega (6m)', 'Tuberías de ademe/entubado', 'un', 132000, 198000, 'PRV-02', 12, [22, 14, 16, 12]],
  ['PROD-35', 'Tubería entubado PVC-U pozo 160mm (6m)', 'Tuberías de ademe/entubado', 'un', 68000, 105000, 'PRV-07', 15, [28, 18, 20, 16]],
  ['PROD-36', 'Válvula de retención bronce 2"', 'Válvulas', 'un', 39000, 65000, 'PRV-03', 10, [16, 11, 12, 8]],
  ['PROD-37', 'Válvula ventosa trifuncional 2"', 'Válvulas', 'un', 88000, 140000, 'PRV-03', 5, [3, 2, 2, 1]], // BAJO
  ['PROD-38', 'Válvula compuerta hierro dúctil 4"', 'Válvulas', 'un', 112000, 175000, 'PRV-03', 4, [6, 5, 5, 4]],
  ['PROD-39', 'Válvula mariposa wafer 3" con palanca', 'Válvulas', 'un', 44000, 72000, 'PRV-07', 8, [14, 9, 10, 8]],
  ['PROD-40', 'Cable sumergible plano 4x6 mm²', 'Cables sumergibles', 'm', 6200, 9800, 'PRV-04', 150, [260, 180, 190, 140]],
  ['PROD-41', 'Cable sumergible plano 4x10 mm²', 'Cables sumergibles', 'm', 9800, 15200, 'PRV-04', 100, [80, 50, 60, 40]], // BAJO
  ['PROD-42', 'Kit empalme termocontraíble sumergible', 'Cables sumergibles', 'un', 14500, 24000, 'PRV-01', 12, [25, 16, 18, 14]],
  ['PROD-43', 'Tricono perforación 8-1/2" inserto tungsteno', 'Consumibles de perforación', 'un', 720000, 1050000, 'PRV-06', 2, [0, 0, 0, 0]], // SIN STOCK global #2
  ['PROD-44', 'Lodo bentonítico perforación (saco 25 kg)', 'Consumibles de perforación', 'saco', 11500, 18500, 'PRV-06', 40, [68, 42, 55, 35]],
  ['PROD-45', 'Grava silícea seleccionada 3-5mm (saco 25 kg)', 'Consumibles de perforación', 'saco', 4800, 8200, 'PRV-06', 60, [110, 70, 90, 65]],
];

const {
  BODEGA_PRODUCTOS,
  BODEGA_OCS,
  BODEGA_MOVIMIENTOS,
  BODEGA_RESERVAS,
  BODEGA_TRASPASOS,
} = (() => {
  const sucs = ['santiago', 'valparaiso', 'concepcion', 'laserena'];

  // 1. Productos + stock por bodega + historial de costos (3 registros por producto)
  const productos = BODEGA_PRODUCTOS_SEED.map(([id, nombre, categoria, unidad, costo, precio, proveedorId, minimo, stocks]) => ({
    id,
    sku: id,
    nombre,
    categoria,
    unidad,
    costo,
    precio,
    proveedorId,
    stockMinimo: minimo,
    stockPorBodega: {
      santiago: { fisico: stocks[0], reservado: 0 },
      valparaiso: { fisico: stocks[1], reservado: 0 },
      concepcion: { fisico: stocks[2], reservado: 0 },
      laserena: { fisico: stocks[3], reservado: 0 },
    },
    historialCostos: [
      { fecha: relDateCL(-150), proveedorId, costo: Math.round(costo * 0.92) },
      { fecha: relDateCL(-75), proveedorId, costo: Math.round(costo * 0.96) },
      { fecha: relDateCL(-15), proveedorId, costo },
    ],
  }));

  // 2. 6 Reservas activas ligadas a Cotizaciones aprobadas y OT programadas existentes (incluye 1 Faltante)
  const reservas = [
    { id: 'RES-001', productoId: 'PROD-05', bodega: 'laserena', cantidad: 2, documentoId: 'COT-0003', documentoTipo: 'Cotización', fecha: relDateCL(-3), estado: 'Faltante', faltanteCantidad: 1 },
    { id: 'RES-002', productoId: 'PROD-08', bodega: 'laserena', cantidad: 4, documentoId: 'COT-0003', documentoTipo: 'Cotización', fecha: relDateCL(-3), estado: 'Activa', faltanteCantidad: 0 },
    { id: 'RES-003', productoId: 'PROD-09', bodega: 'santiago', cantidad: 1, documentoId: 'PRY-0001', documentoTipo: 'Proyecto', fecha: relDateCL(-5), estado: 'Activa', faltanteCantidad: 0 },
    { id: 'RES-004', productoId: 'PROD-10', bodega: 'santiago', cantidad: 1, documentoId: 'PRY-0001', documentoTipo: 'Proyecto', fecha: relDateCL(-5), estado: 'Activa', faltanteCantidad: 0 },
    { id: 'RES-005', productoId: 'PROD-12', bodega: 'concepcion', cantidad: 2, documentoId: 'OT-2026-0415', documentoTipo: 'OT', fecha: relDateCL(-1), estado: 'Activa', faltanteCantidad: 0 },
    { id: 'RES-006', productoId: 'PROD-04', bodega: 'santiago', cantidad: 1, documentoId: 'OT-2026-0429', documentoTipo: 'OT', fecha: relDateCL(0), estado: 'Activa', faltanteCantidad: 0 },
  ];

  // Aplicar reservas activas al campo reservado
  reservas.forEach((r) => {
    const p = productos.find((x) => x.id === r.productoId);
    if (p && (r.estado === 'Activa' || r.estado === 'Faltante')) {
      p.stockPorBodega[r.bodega].reservado += r.cantidad;
    }
  });

  // 3. 10 Órdenes de compra (1 Borrador, 2 Enviada, 1 Recibida parcial, 6 Recibida)
  const ocs = [
    { id: 'OC-0001', proveedorId: 'PRV-01', bodega: 'santiago', fecha: relDateCL(-140), estado: 'Recibida', items: [{ productoId: 'PROD-01', cantidad: 4, recibida: 4, costoUnitario: 810000 }, { productoId: 'PROD-02', cantidad: 3, recibida: 3, costoUnitario: 995000 }] },
    { id: 'OC-0002', proveedorId: 'PRV-02', bodega: 'concepcion', fecha: relDateCL(-115), estado: 'Recibida', items: [{ productoId: 'PROD-33', cantidad: 12, recibida: 12, costoUnitario: 185000 }] },
    { id: 'OC-0003', proveedorId: 'PRV-07', bodega: 'santiago', fecha: relDateCL(-90), estado: 'Recibida', items: [{ productoId: 'PROD-06', cantidad: 40, recibida: 40, costoUnitario: 22500 }, { productoId: 'PROD-20', cantidad: 50, recibida: 50, costoUnitario: 12500 }] },
    { id: 'OC-0004', proveedorId: 'PRV-05', bodega: 'valparaiso', fecha: relDateCL(-65), estado: 'Recibida', items: [{ productoId: 'PROD-08', cantidad: 10, recibida: 10, costoUnitario: 61000 }, { productoId: 'PROD-30', cantidad: 40, recibida: 40, costoUnitario: 5800 }] },
    { id: 'OC-0005', proveedorId: 'PRV-06', bodega: 'laserena', fecha: relDateCL(-45), estado: 'Recibida', items: [{ productoId: 'PROD-44', cantidad: 50, recibida: 50, costoUnitario: 11500 }, { productoId: 'PROD-45', cantidad: 60, recibida: 60, costoUnitario: 4800 }] },
    { id: 'OC-0006', proveedorId: 'PRV-03', bodega: 'santiago', fecha: relDateCL(-25), estado: 'Recibida', items: [{ productoId: 'PROD-04', cantidad: 6, recibida: 6, costoUnitario: 255000 }, { productoId: 'PROD-36', cantidad: 15, recibida: 15, costoUnitario: 39000 }] },
    { id: 'OC-0007', proveedorId: 'PRV-04', bodega: 'santiago', fecha: relDateCL(-12), estado: 'Recibida parcial', items: [{ productoId: 'PROD-09', cantidad: 4, recibida: 2, costoUnitario: 465000 }, { productoId: 'PROD-10', cantidad: 6, recibida: 2, costoUnitario: 275000 }] },
    { id: 'OC-0008', proveedorId: 'PRV-01', bodega: 'concepcion', fecha: relDateCL(-6), estado: 'Enviada', items: [{ productoId: 'PROD-13', cantidad: 2, recibida: 0, costoUnitario: 1290000 }, { productoId: 'PROD-02', cantidad: 3, recibida: 0, costoUnitario: 995000 }] },
    { id: 'OC-0009', proveedorId: 'PRV-03', bodega: 'laserena', fecha: relDateCL(-3), estado: 'Enviada', items: [{ productoId: 'PROD-05', cantidad: 4, recibida: 0, costoUnitario: 370000 }] },
    { id: 'OC-0010', proveedorId: 'PRV-06', bodega: 'santiago', fecha: relDateCL(-1), estado: 'Borrador', items: [{ productoId: 'PROD-43', cantidad: 4, recibida: 0, costoUnitario: 720000 }] },
  ];

  // 4. 2 Traspasos: 1 En tránsito y 1 Recibido
  const traspasos = [
    { id: 'TRA-0001', fecha: relDateCL(-14), origen: 'santiago', destino: 'valparaiso', motivo: 'Apoyo mantención APR Quillota', estado: 'Recibido', usuario: 'Andrés Rojas', items: [{ productoId: 'PROD-08', cantidad: 4 }] },
    { id: 'TRA-0002', fecha: relDateCL(-1), origen: 'santiago', destino: 'laserena', motivo: 'Despacho bomba solar para Viña Elqui', estado: 'En tránsito', usuario: 'Andrés Rojas', items: [{ productoId: 'PROD-14', cantidad: 2 }] },
  ];

  // 5. ~80 Movimientos de los últimos 3 meses (coherentes con OT, OC, ventas y traspasos)
  const movimientos = [];
  let movSeq = 1;
  const otRefs = ['OT-2026-0412', 'OT-2026-0398', 'OT-2026-0365', 'OT-2026-0340', 'OT-2026-0410', 'OT-2026-0389', 'OT-2026-0351', 'OT-2026-0415', 'OT-2026-0377', 'OT-2026-0404', 'OT-2026-0392', 'OT-2026-0381'];
  const usuarios = ['Andrés Rojas', 'Camila Fuentes', 'Marcelo Díaz', 'Ignacio Vera', 'Paula Araya'];

  // Movimientos vinculados a traspasos y recepciones recientes
  movimientos.push(
    { id: `MOV-${String(movSeq++).padStart(4, '0')}`, fecha: relDateCL(-1), tipo: 'Traspaso salida', productoId: 'PROD-14', bodega: 'santiago', cantidad: -2, saldo: 6, documentoId: 'TRA-0002', documentoTipo: 'Traspaso', usuario: 'Andrés Rojas', motivo: 'Despacho en tránsito a La Serena' },
    { id: `MOV-${String(movSeq++).padStart(4, '0')}`, fecha: relDateCL(-14), tipo: 'Traspaso salida', productoId: 'PROD-08', bodega: 'santiago', cantidad: -4, saldo: 12, documentoId: 'TRA-0001', documentoTipo: 'Traspaso', usuario: 'Andrés Rojas', motivo: 'Traspaso a Valparaíso' },
    { id: `MOV-${String(movSeq++).padStart(4, '0')}`, fecha: relDateCL(-12), tipo: 'Traspaso entrada', productoId: 'PROD-08', bodega: 'valparaiso', cantidad: 4, saldo: 8, documentoId: 'TRA-0001', documentoTipo: 'Traspaso', usuario: 'Marcelo Díaz', motivo: 'Recepción desde Santiago' },
    { id: `MOV-${String(movSeq++).padStart(4, '0')}`, fecha: relDateCL(-10), tipo: 'Entrada por compra', productoId: 'PROD-09', bodega: 'santiago', cantidad: 2, saldo: 2, documentoId: 'OC-0007', documentoTipo: 'OC', usuario: 'Andrés Rojas', motivo: 'Recepción parcial OC-0007' },
    { id: `MOV-${String(movSeq++).padStart(4, '0')}`, fecha: relDateCL(-10), tipo: 'Entrada por compra', productoId: 'PROD-10', bodega: 'santiago', cantidad: 2, saldo: 1, documentoId: 'OC-0007', documentoTipo: 'OC', usuario: 'Andrés Rojas', motivo: 'Recepción parcial OC-0007' }
  );

  // Generar 75 movimientos adicionales en los últimos 85 días (total 80)
  for (let i = 0; i < 75; i++) {
    const p = productos[i % productos.length];
    const bod = sucs[i % 4];
    const offset = -Math.floor((i * 85) / 75);
    const mod = i % 6;
    let tipo = 'Salida por OT';
    let cant = -((i % 3) + 1);
    let docId = otRefs[i % otRefs.length];
    let docTipo = 'OT';

    if (mod === 0) { tipo = 'Entrada por compra'; cant = (i % 5) + 4; docId = ocs[i % 6].id; docTipo = 'OC'; }
    else if (mod === 2) { tipo = 'Salida por venta'; cant = -((i % 2) + 1); docId = `VTA-${String(300 + i).padStart(4, '0')}`; docTipo = 'Venta'; }
    else if (mod === 4) { tipo = 'Ajuste'; cant = i % 2 === 0 ? -1 : 2; docId = `AJ-${String(10 + i).padStart(3, '0')}`; docTipo = 'Ajuste'; }
    else if (mod === 5) { tipo = 'Devolución'; cant = 1; docId = otRefs[(i + 2) % otRefs.length]; docTipo = 'OT'; }

    movimientos.push({
      id: `MOV-${String(movSeq++).padStart(4, '0')}`,
      fecha: relDateCL(offset),
      tipo,
      productoId: p.id,
      bodega: bod,
      cantidad: cant,
      saldo: Math.max(0, p.stockPorBodega[bod].fisico),
      documentoId: docId,
      documentoTipo: docTipo,
      usuario: usuarios[i % usuarios.length],
      motivo: tipo === 'Ajuste' ? 'Error de conteo' : '',
    });
  }

  return {
    BODEGA_PRODUCTOS: productos,
    BODEGA_OCS: ocs,
    BODEGA_MOVIMIENTOS: movimientos,
    BODEGA_RESERVAS: reservas,
    BODEGA_TRASPASOS: traspasos,
  };
})();

/* =========================================================
   MÓDULO BODEGA / INVENTARIO
   ========================================================= */
const BodegaModule = (() => {
  const productos = BODEGA_PRODUCTOS;
  const proveedores = BODEGA_PROVEEDORES;
  const ocs = BODEGA_OCS;
  const movimientos = BODEGA_MOVIMIENTOS;
  const reservas = BODEGA_RESERVAS;
  const traspasos = BODEGA_TRASPASOS;
  const BODEGAS_LIST = ['santiago', 'valparaiso', 'concepcion', 'laserena'];

  const state = {
    activeView: 'stock', // 'stock' | 'movimientos' | 'compras' | 'reposicion'
    comprasSubTab: 'oc', // 'oc' | 'proveedores'
    activeScreen: 'main', // 'main' | 'producto' | 'proveedor'
    selectedProductoId: null,
    productoTab: 'kardex', // 'kardex' | 'reservas' | 'proveedores' | 'uso'
    selectedProveedorId: null,
    expandedStockIds: new Set(),
    pendingForceConsumoFn: null,
  };

  const els = {};

  /* -------------------------------------------------------
     1. FUNCIÓN CENTRAL DE OPERACIONES DE STOCK
     (Toda entrada/salida/traspaso/ajuste/consumo/venta pasa aquí)
     ------------------------------------------------------- */
  function applyStockOperation({
    tipo,
    productoId,
    bodega,
    cantidad,
    documentoId = '',
    documentoTipo = '',
    usuario = 'Andrés Rojas',
    motivo = '',
    consumirReservaDocId = null,
  }) {
    const prod = productos.find((p) => p.id === productoId);
    if (!prod || !prod.stockPorBodega[bodega]) return null;

    const slot = prod.stockPorBodega[bodega];
    const delta = Number(cantidad) || 0;
    slot.fisico += delta;

    // Si consume reserva activa asociada al documento, baja reservado sin duplicar descuento
    if (consumirReservaDocId && delta < 0) {
      const res = reservas.find(
        (r) =>
          r.productoId === productoId &&
          r.bodega === bodega &&
          r.documentoId === consumirReservaDocId &&
          (r.estado === 'Activa' || r.estado === 'Faltante')
      );
      if (res) {
        slot.reservado = Math.max(0, slot.reservado - res.cantidad);
        res.estado = 'Consumida';
        res.faltanteCantidad = 0;
      }
    }

    const mov = {
      id: `MOV-${String(movimientos.length + 1).padStart(4, '0')}`,
      fecha: formatDateTodayCL(),
      tipo,
      productoId,
      bodega,
      cantidad: delta,
      saldo: slot.fisico,
      documentoId,
      documentoTipo,
      usuario,
      motivo,
    };
    movimientos.unshift(mov);
    return mov;
  }

  // Sincroniza PRODUCTOS_CATALOGO para que Cotizaciones vea los 45 productos
  function syncCotizacionesCatalog() {
    if (typeof PRODUCTOS_CATALOGO === 'undefined') return;
    PRODUCTOS_CATALOGO.length = 0;
    productos.forEach((p) => {
      PRODUCTOS_CATALOGO.push({ id: p.id, nombre: p.nombre, precio: p.precio });
    });
  }

  /* -------------------------------------------------------
     2. HELPERS DE STOCK, ESTADOS Y RESERVAS
     ------------------------------------------------------- */
  function getProductoById(id) {
    return productos.find((p) => p.id === id);
  }

  function findProductoByNameOrId(desc) {
    if (!desc) return null;
    const direct = productos.find((p) => p.id === desc || p.sku === desc);
    if (direct) return direct;
    const norm = normalizeText(desc);
    return productos.find((p) => normalizeText(p.nombre) === norm || norm.includes(normalizeText(p.nombre)));
  }

  function getProveedorById(id) {
    return proveedores.find((pr) => pr.id === id);
  }

  function getStockMetrics(prod, sucursal) {
    if (sucursal === 'todas') {
      let fisico = 0;
      let reservado = 0;
      BODEGAS_LIST.forEach((b) => {
        fisico += prod.stockPorBodega[b].fisico;
        reservado += prod.stockPorBodega[b].reservado;
      });
      const minimo = prod.stockMinimo * BODEGAS_LIST.length;
      const disponible = fisico - reservado;
      return { fisico, reservado, disponible, minimo };
    }
    const slot = prod.stockPorBodega[sucursal] || { fisico: 0, reservado: 0 };
    return {
      fisico: slot.fisico,
      reservado: slot.reservado,
      disponible: slot.fisico - slot.reservado,
      minimo: prod.stockMinimo,
    };
  }

  function getStockEstado(disponible, minimo) {
    if (disponible <= 0) return 'Sin stock';
    if (disponible < minimo * 0.5) return 'Crítico';
    if (disponible < minimo) return 'Bajo';
    return 'OK';
  }

  function getStockEstadoBadge(estado, isNegative = false) {
    if (isNegative) return '<span class="badge badge-stock-cero">Negativo</span>';
    const map = {
      OK: 'badge-stock-ok',
      Bajo: 'badge-stock-bajo',
      Crítico: 'badge-stock-critico',
      'Sin stock': 'badge-stock-cero',
    };
    return `<span class="badge ${map[estado] || ''}">${estado}</span>`;
  }

  function getEnCaminoQty(productoId, bodega) {
    return ocs
      .filter((oc) => (oc.estado === 'Enviada' || oc.estado === 'Recibida parcial') && (bodega === 'todas' || oc.bodega === bodega))
      .reduce((sum, oc) => {
        const line = oc.items.find((i) => i.productoId === productoId);
        return sum + (line ? Math.max(0, line.cantidad - (line.recibida || 0)) : 0);
      }, 0);
  }

  function getEnTransitoQty(productoId, bodega) {
    return traspasos
      .filter((t) => t.estado === 'En tránsito' && (bodega === 'todas' || t.destino === bodega))
      .reduce((sum, t) => {
        const line = t.items.find((i) => i.productoId === productoId);
        return sum + (line ? line.cantidad : 0);
      }, 0);
  }

  function getFaltanteReservasQty(productoId, bodega) {
    return reservas
      .filter((r) => r.productoId === productoId && r.estado === 'Faltante' && (bodega === 'todas' || r.bodega === bodega))
      .reduce((sum, r) => sum + (r.faltanteCantidad || r.cantidad), 0);
  }

  function calcOcTotalConIva(oc) {
    const neto = (oc.items || []).reduce((s, it) => s + it.cantidad * it.costoUnitario, 0);
    return Math.round(neto * 1.19);
  }

  /* -------------------------------------------------------
     3. LÓGICA DE RESERVAS Y CONEXIÓN CON COTIZACIONES / OT / VENTAS
     ------------------------------------------------------- */
  function createReserva({ productoId, bodega, cantidad, documentoId, documentoTipo }) {
    const prod = getProductoById(productoId);
    if (!prod || !prod.stockPorBodega[bodega]) return null;

    // Evitar duplicar reserva activa para mismo doc y producto
    const existing = reservas.find(
      (r) => r.productoId === productoId && r.bodega === bodega && r.documentoId === documentoId && (r.estado === 'Activa' || r.estado === 'Faltante')
    );
    if (existing) return existing;

    const slot = prod.stockPorBodega[bodega];
    const dispAntes = slot.fisico - slot.reservado;
    const faltante = Math.max(0, cantidad - Math.max(0, dispAntes));
    slot.reservado += cantidad;

    const res = {
      id: `RES-${String(reservas.length + 1).padStart(3, '0')}`,
      productoId,
      bodega,
      cantidad,
      documentoId,
      documentoTipo,
      fecha: formatDateTodayCL(),
      estado: faltante > 0 ? 'Faltante' : 'Activa',
      faltanteCantidad: faltante,
    };
    reservas.unshift(res);
    return res;
  }

  function reservarPorCotizacion(doc) {
    const items = doc.tipoDoc === 'Proyecto' ? doc.etapas.flatMap((e) => e.items || []) : (doc.items || []);
    let faltantes = 0;
    items.forEach((it) => {
      if (it.tipo !== 'Producto') return;
      const prod = findProductoByNameOrId(it.descripcion);
      if (!prod) return;
      const res = createReserva({
        productoId: prod.id,
        bodega: doc.sucursal,
        cantidad: Number(it.cantidad) || 1,
        documentoId: doc.id,
        documentoTipo: doc.tipoDoc,
      });
      if (res && res.estado === 'Faltante') faltantes++;
    });
    if (faltantes > 0) {
      CotizacionesModule.showToast(`Reservas creadas para ${doc.id} con ${faltantes} producto(s) marcados como Faltante en Bodega.`);
    }
    refreshIfVisible();
  }

  function liberarReservasPorDocumento(docId) {
    reservas.forEach((r) => {
      if (r.documentoId === docId && (r.estado === 'Activa' || r.estado === 'Faltante')) {
        const prod = getProductoById(r.productoId);
        if (prod && prod.stockPorBodega[r.bodega]) {
          prod.stockPorBodega[r.bodega].reservado = Math.max(0, prod.stockPorBodega[r.bodega].reservado - r.cantidad);
        }
        r.estado = 'Liberada';
        r.faltanteCantidad = 0;
      }
    });
    refreshIfVisible();
  }

  function liberarReservaManual(resId) {
    const r = reservas.find((x) => x.id === resId);
    if (!r || (r.estado !== 'Activa' && r.estado !== 'Faltante')) return;
    const prod = getProductoById(r.productoId);
    if (prod && prod.stockPorBodega[r.bodega]) {
      prod.stockPorBodega[r.bodega].reservado = Math.max(0, prod.stockPorBodega[r.bodega].reservado - r.cantidad);
    }
    r.estado = 'Liberada';
    r.faltanteCantidad = 0;
    CotizacionesModule.showToast(`Reserva ${r.id} liberada.`);
    refreshCurrentScreen();
  }

  // Indicador de stock usado en Detalle de Cotización y Pestaña Materiales de OT
  function getItemStockBadge(descripcion, sucursal, cantidad, docId = '') {
    const prod = findProductoByNameOrId(descripcion);
    if (!prod) return '<span class="badge">Servicio / Externo</span>';

    const res = reservas.find(
      (r) => r.productoId === prod.id && r.bodega === sucursal && r.documentoId === docId && (r.estado === 'Activa' || r.estado === 'Faltante')
    );
    if (res) {
      return res.estado === 'Faltante'
        ? '<span class="badge badge-danger">Faltante</span>'
        : '<span class="badge badge-primary">Reservado</span>';
    }
    const m = getStockMetrics(prod, sucursal);
    if (m.disponible >= cantidad) return '<span class="badge badge-stock-ok">Disponible</span>';
    return '<span class="badge badge-danger">Faltante</span>';
  }

  // Consumo real desde pestaña Materiales del panel de OT
  function registrarConsumoOT(ot, onDone) {
    const pendientes = (ot.materiales || []).filter((m) => !m.consumido);
    if (pendientes.length === 0) {
      CotizacionesModule.showToast(`Los materiales de ${ot.id} ya fueron consumidos.`);
      return;
    }

    const faltantes = [];
    const lineasCatalogo = [];

    pendientes.forEach((m) => {
      const prod = findProductoByNameOrId(m.nombre);
      if (!prod) {
        lineasCatalogo.push({ mat: m, prod: null });
        return;
      }
      const resActiva = reservas.find(
        (r) => r.productoId === prod.id && r.bodega === ot.sucursal && (r.documentoId === ot.id || r.documentoId === ot.cotizacionId) && (r.estado === 'Activa' || r.estado === 'Faltante')
      );
      const metrics = getStockMetrics(prod, ot.sucursal);
      const disponibleEfectivo = metrics.disponible + (resActiva ? resActiva.cantidad : 0);
      if (disponibleEfectivo < m.cantidad) {
        faltantes.push(`${prod.nombre}: requiere ${m.cantidad}, disponible ${disponibleEfectivo}.`);
      }
      lineasCatalogo.push({ mat: m, prod, resDocId: resActiva ? resActiva.documentoId : null });
    });

    const ejecutarConsumo = () => {
      let movCount = 0;
      lineasCatalogo.forEach(({ mat, prod, resDocId }) => {
        if (prod) {
          applyStockOperation({
            tipo: 'Salida por OT',
            productoId: prod.id,
            bodega: ot.sucursal,
            cantidad: -Number(mat.cantidad || 1),
            documentoId: ot.id,
            documentoTipo: 'OT',
            usuario: 'Andrés Rojas',
            motivo: `Consumo en ${ot.id}`,
            consumirReservaDocId: resDocId || ot.id,
          });
          movCount++;
        }
        mat.consumido = true;
      });
      CotizacionesModule.showToast(`Consumo registrado en ${ot.id} (${movCount} salida(s) de bodega).`);
      refreshIfVisible();
      if (onDone) onDone();
    };

    if (faltantes.length > 0) {
      state.pendingForceConsumoFn = ejecutarConsumo;
      els.stockInsuficienteList.innerHTML = faltantes.map((f) => `<li>${f}</li>`).join('');
      els.modalStockInsuficiente.classList.remove('hidden');
      refreshIcons();
    } else {
      ejecutarConsumo();
    }
  }

  // Función preparada para el futuro módulo Ventas de Productos
  function registrarSalidaPorVenta({ productoId, bodega, cantidad, ventaId, usuario = 'Andrés Rojas' }) {
    const prod = getProductoById(productoId);
    if (!prod) return { ok: false, error: 'Producto no encontrado' };
    const m = getStockMetrics(prod, bodega);
    if (m.disponible < cantidad) {
      return { ok: false, error: 'Stock disponible insuficiente', disponible: m.disponible };
    }
    const mov = applyStockOperation({
      tipo: 'Salida por venta',
      productoId,
      bodega,
      cantidad: -Math.abs(Number(cantidad) || 1),
      documentoId: ventaId,
      documentoTipo: 'Venta',
      usuario,
    });
    refreshIfVisible();
    return { ok: true, movimiento: mov };
  }

  /* -------------------------------------------------------
     4. FUNCIONES PREPARADAS PARA EL DASHBOARD
     ------------------------------------------------------- */
  function getProductosEnQuiebre(sucursal = 'todas') {
    return productos.filter((p) => getStockMetrics(p, sucursal).disponible <= 0);
  }

  function getProductosBajoMinimo(sucursal = 'todas') {
    return productos.filter((p) => {
      const m = getStockMetrics(p, sucursal);
      return m.disponible > 0 && m.disponible < m.minimo;
    });
  }

  function getValorInventario(sucursal = 'todas') {
    return productos.reduce((sum, p) => {
      const m = getStockMetrics(p, sucursal);
      return sum + Math.max(0, m.fisico) * p.costo;
    }, 0);
  }

  function getRotacionInventario(periodo = 'mes-actual') {
    const costoSalidas = movimientos
      .filter((m) => m.cantidad < 0 && isDateInPeriod(m.fecha, periodo))
      .reduce((sum, m) => {
        const p = getProductoById(m.productoId);
        return sum + Math.abs(m.cantidad) * (p ? p.costo : 0);
      }, 0);
    const valorInv = getValorInventario('todas') || 1;
    const mult = periodo === 'anio' ? 1 : periodo === 'trimestre' ? 4 : 12;
    const rot = Math.max(0.8, Math.round(((costoSalidas * mult) / valorInv) * 10) / 10);
    return `${String(rot).replace('.', ',')}x`;
  }

  function getComprasPendientes(sucursal = 'todas') {
    return ocs.filter((oc) => (oc.estado === 'Enviada' || oc.estado === 'Recibida parcial') && (sucursal === 'todas' || oc.bodega === sucursal));
  }

  /* -------------------------------------------------------
     5. DOM, FILTROS Y RENDER DE LAS 4 VISTAS
     ------------------------------------------------------- */
  function cacheDom() {
    els.mainView = document.getElementById('bodegaMainView');
    els.prodDetailView = document.getElementById('bodegaProductoDetailView');
    els.prodDetailContent = document.getElementById('bodProductoDetailContent');
    els.provDetailView = document.getElementById('bodegaProveedorDetailView');
    els.provDetailContent = document.getElementById('bodProveedorDetailContent');

    els.viewTabs = document.getElementById('bodViewTabs');
    els.contextActions = document.getElementById('bodContextActions');

    els.vStock = document.getElementById('bodViewStock');
    els.vMovs = document.getElementById('bodViewMovimientos');
    els.vCompras = document.getElementById('bodViewCompras');
    els.vRepo = document.getElementById('bodViewReposicion');

    els.fCat = document.getElementById('filterBodCategoria');
    els.fEst = document.getElementById('filterBodEstado');
    els.fProv = document.getElementById('filterBodProveedor');
    els.stockBody = document.getElementById('bodStockBody');
    els.stockEmpty = document.getElementById('bodStockEmpty');

    els.transitoBox = document.getElementById('bodTransitoBox');
    els.fMovTipo = document.getElementById('filterMovTipo');
    els.fMovProd = document.getElementById('filterMovProducto');
    els.movsBody = document.getElementById('bodMovimientosBody');
    els.movsEmpty = document.getElementById('bodMovimientosEmpty');

    els.comprasSubTabs = document.getElementById('bodComprasSubTabs');
    els.subTabOc = document.getElementById('bodSubTabOc');
    els.subTabProv = document.getElementById('bodSubTabProveedores');
    els.ocBody = document.getElementById('bodOcBody');
    els.ocEmpty = document.getElementById('bodOcEmpty');
    els.provBody = document.getElementById('bodProveedoresBody');
    els.provEmpty = document.getElementById('bodProveedoresEmpty');

    els.chkRepoAll = document.getElementById('chkRepoAll');
    els.repoBody = document.getElementById('bodReposicionBody');
    els.repoEmpty = document.getElementById('bodReposicionEmpty');

    els.btnVolverBodega = document.getElementById('btnVolverBodega');
    els.btnVolverProv = document.getElementById('btnVolverProveedores');

    // Modales
    els.modalNuevoProd = document.getElementById('modalNuevoProducto');
    els.formNuevoProd = document.getElementById('formNuevoProducto');
    els.modalAjuste = document.getElementById('modalAjusteStock');
    els.formAjuste = document.getElementById('formAjusteStock');
    els.modalTraspaso = document.getElementById('modalNuevoTraspaso');
    els.formTraspaso = document.getElementById('formNuevoTraspaso');
    els.traspasoLinesWrap = document.getElementById('traspasoLinesWrap');
    els.modalNuevaOc = document.getElementById('modalNuevaOc');
    els.formNuevaOc = document.getElementById('formNuevaOc');
    els.ocLinesWrap = document.getElementById('ocLinesWrap');
    els.ocTotalsBox = document.getElementById('ocTotalsBox');
    els.modalDetalleOc = document.getElementById('modalDetalleOc');
    els.modalDetalleOcTitle = document.getElementById('modalDetalleOcTitle');
    els.modalDetalleOcBody = document.getElementById('modalDetalleOcBody');
    els.modalNuevoProv = document.getElementById('modalNuevoProveedor');
    els.formNuevoProv = document.getElementById('formNuevoProveedor');
    els.modalStockInsuficiente = document.getElementById('modalStockInsuficiente');
    els.stockInsuficienteList = document.getElementById('stockInsuficienteList');
    els.btnForzarConsumo = document.getElementById('btnForzarConsumoStock');
  }

  function populateFilterOptions() {
    const cats = [...new Set(productos.map((p) => p.categoria))].sort((a, b) => a.localeCompare(b, 'es'));
    els.fCat.innerHTML = '<option value="todas">Todas las categorías</option>' + cats.map((c) => `<option value="${c}">${c}</option>`).join('');
    els.fProv.innerHTML = '<option value="todos">Todos los proveedores</option>' + proveedores.map((pr) => `<option value="${pr.id}">${pr.nombre}</option>`).join('');
    els.fMovProd.innerHTML = '<option value="todos">Todos los productos</option>' + productos.map((p) => `<option value="${p.id}">${p.sku} — ${p.nombre}</option>`).join('');
  }

  function renderContextActions() {
    if (state.activeView === 'stock') {
      els.contextActions.innerHTML = `
        <button class="btn btn-secondary" data-bod-action="ajuste"><i data-lucide="sliders-horizontal"></i><span>Ajuste de inventario</span></button>
        <button class="btn btn-secondary" data-bod-action="traspaso"><i data-lucide="arrow-left-right"></i><span>Nuevo traspaso</span></button>
        <button class="btn btn-primary" data-bod-action="nuevo-producto"><i data-lucide="plus"></i><span>Nuevo producto</span></button>
      `;
    } else if (state.activeView === 'movimientos') {
      els.contextActions.innerHTML = `
        <button class="btn btn-primary" data-bod-action="ajuste"><i data-lucide="sliders-horizontal"></i><span>Registrar ajuste</span></button>
      `;
    } else if (state.activeView === 'compras') {
      els.contextActions.innerHTML = state.comprasSubTab === 'oc'
        ? '<button class="btn btn-primary" data-bod-action="nueva-oc"><i data-lucide="plus"></i><span>Nueva orden de compra</span></button>'
        : '<button class="btn btn-primary" data-bod-action="nuevo-proveedor"><i data-lucide="plus"></i><span>Nuevo proveedor</span></button>';
    } else if (state.activeView === 'reposicion') {
      els.contextActions.innerHTML = `
        <button class="btn btn-primary" data-bod-action="generar-oc-repo"><i data-lucide="shopping-bag"></i><span>Generar orden de compra</span></button>
      `;
    }
    refreshIcons();
  }

  function renderMainView() {
    els.vStock.classList.toggle('hidden', state.activeView !== 'stock');
    els.vMovs.classList.toggle('hidden', state.activeView !== 'movimientos');
    els.vCompras.classList.toggle('hidden', state.activeView !== 'compras');
    els.vRepo.classList.toggle('hidden', state.activeView !== 'reposicion');

    renderContextActions();
    if (state.activeView === 'stock') renderStockView();
    if (state.activeView === 'movimientos') renderMovimientosView();
    if (state.activeView === 'compras') renderComprasView();
    if (state.activeView === 'reposicion') renderReposicionView();
    refreshIcons();
  }

  // A) STOCK
  function renderStockView() {
    const gf = GlobalFilters.getState();
    const q = normalizeText(gf.search);
    const fCat = els.fCat.value;
    const fEst = els.fEst.value;
    const fProv = els.fProv.value;
    const isTodas = gf.branch === 'todas';

    const list = productos.filter((p) => {
      const prov = getProveedorById(p.proveedorId);
      const m = getStockMetrics(p, gf.branch);
      const est = getStockEstado(m.disponible, m.minimo);

      if (q) {
        const ok = normalizeText(p.sku).includes(q) || normalizeText(p.nombre).includes(q) || (prov && normalizeText(prov.nombre).includes(q));
        if (!ok) return false;
      }
      if (fCat !== 'todas' && p.categoria !== fCat) return false;
      if (fEst !== 'todos' && est !== fEst) return false;
      if (fProv !== 'todos' && p.proveedorId !== fProv) return false;
      return true;
    });

    if (list.length === 0) {
      els.stockBody.innerHTML = '';
      els.stockEmpty.classList.remove('hidden');
      return;
    }

    els.stockEmpty.classList.add('hidden');
    els.stockBody.innerHTML = list
      .map((p) => {
        const m = getStockMetrics(p, gf.branch);
        const est = getStockEstado(m.disponible, m.minimo);
        const isNeg = m.fisico < 0 || m.disponible < 0;
        const expanded = isTodas && state.expandedStockIds.has(p.id);
        const faltante = getFaltanteReservasQty(p.id, gf.branch);
        const transito = getEnTransitoQty(p.id, gf.branch);

        const expandCell = isTodas
          ? `<button type="button" class="pago-expand-btn" data-expand-prod="${p.id}" aria-label="Ver desglose por bodega"><i data-lucide="${expanded ? 'chevron-down' : 'chevron-right'}"></i></button>`
          : '';

        const subRow = expanded
          ? `
            <tr class="bod-branch-subrow">
              <td colspan="12">
                <table class="bod-subtable">
                  <thead><tr><th>Bodega</th><th class="text-right">Físico</th><th class="text-right">Reservado</th><th class="text-right">Disponible</th><th class="text-right">Mínimo</th><th>Estado</th></tr></thead>
                  <tbody>
                    ${BODEGAS_LIST.map((b) => {
                      const bm = getStockMetrics(p, b);
                      const be = getStockEstado(bm.disponible, bm.minimo);
                      return `<tr><td>${SUCURSALES_MAP[b]}</td><td class="text-right">${bm.fisico}</td><td class="text-right">${bm.reservado}</td><td class="text-right ${bm.disponible < 0 ? 'stock-negative' : ''}">${bm.disponible}</td><td class="text-right">${bm.minimo}</td><td>${getStockEstadoBadge(be, bm.disponible < 0)}</td></tr>`;
                    }).join('')}
                  </tbody>
                </table>
              </td>
            </tr>
          `
          : '';

        return `
          <tr class="clickable-row" data-open-prod="${p.id}">
            <td>${expandCell}</td>
            <td><strong>${p.sku}</strong></td>
            <td>
              <span class="cell-primary">${p.nombre}</span>
              ${faltante > 0 ? `<span class="badge badge-danger">Reserva faltante: ${faltante}</span>` : ''}
              ${transito > 0 ? `<span class="badge badge-warning">En tránsito: ${transito}</span>` : ''}
            </td>
            <td>${p.categoria}</td>
            <td>${isTodas ? 'Todas (4)' : SUCURSALES_MAP[gf.branch]}</td>
            <td class="text-right ${m.fisico < 0 ? 'stock-negative' : ''}">${m.fisico} ${p.unidad}</td>
            <td class="text-right">${m.reservado}</td>
            <td class="text-right ${isNeg ? 'stock-negative' : ''}"><strong>${m.disponible}</strong></td>
            <td class="text-right">${m.minimo}</td>
            <td class="text-right">${formatCLP(p.costo)}</td>
            <td class="text-right">${formatCLP(p.precio)}</td>
            <td>${getStockEstadoBadge(est, isNeg)}</td>
          </tr>
          ${subRow}
        `;
      })
      .join('');
  }

  // B) MOVIMIENTOS (KARDEX GENERAL + TRASPASOS EN TRÁNSITO)
  function renderMovimientosView() {
    const gf = GlobalFilters.getState();
    const q = normalizeText(gf.search);
    const fTipo = els.fMovTipo.value;
    const fProd = els.fMovProd.value;

    // Traspasos en tránsito
    const enTransito = traspasos.filter((t) => t.estado === 'En tránsito' && (gf.branch === 'todas' || t.origen === gf.branch || t.destino === gf.branch));
    if (enTransito.length > 0) {
      els.transitoBox.classList.remove('hidden');
      els.transitoBox.innerHTML = `
        <h3 class="card-subtitle-title mb-3">Traspasos en tránsito (${enTransito.length})</h3>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${enTransito
            .map((t) => {
              const detalle = t.items.map((i) => `${i.cantidad}× ${getProductoById(i.productoId)?.nombre || i.productoId}`).join(', ');
              return `
                <div class="transito-item">
                  <div>
                    <strong>${t.id}</strong> · ${SUCURSALES_MAP[t.origen]} → <strong>${SUCURSALES_MAP[t.destino]}</strong>
                    <span class="cell-secondary">${t.fecha} · ${detalle} · ${t.motivo}</span>
                  </div>
                  <button type="button" class="btn btn-accent" data-recibir-traspaso="${t.id}">Registrar recepción</button>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    } else {
      els.transitoBox.classList.add('hidden');
    }

    const list = movimientos
      .filter((m) => {
        const prod = getProductoById(m.productoId);
        const prov = prod ? getProveedorById(prod.proveedorId) : null;
        if (gf.branch !== 'todas' && m.bodega !== gf.branch) return false;
        if (!isDateInPeriod(m.fecha, gf.period)) return false;
        if (q) {
          const ok = (prod && (normalizeText(prod.sku).includes(q) || normalizeText(prod.nombre).includes(q))) || (prov && normalizeText(prov.nombre).includes(q)) || normalizeText(m.documentoId).includes(q);
          if (!ok) return false;
        }
        if (fTipo !== 'todos') {
          if (fTipo === 'Traspaso') {
            if (!m.tipo.startsWith('Traspaso')) return false;
          } else if (m.tipo !== fTipo) return false;
        }
        if (fProd !== 'todos' && m.productoId !== fProd) return false;
        return true;
      })
      .sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));

    if (list.length === 0) {
      els.movsBody.innerHTML = '';
      els.movsEmpty.classList.remove('hidden');
      return;
    }

    els.movsEmpty.classList.add('hidden');
    els.movsBody.innerHTML = list
      .map((m) => {
        const prod = getProductoById(m.productoId);
        let docHtml = m.documentoId || '—';
        if (m.documentoTipo === 'OT' && m.documentoId) {
          docHtml = `<button type="button" class="link-action" data-bod-open-ot="${m.documentoId}">${m.documentoId}</button>`;
        } else if (m.documentoTipo === 'OC' && m.documentoId) {
          docHtml = `<button type="button" class="link-action" data-bod-open-oc="${m.documentoId}">${m.documentoId}</button>`;
        }
        return `
          <tr>
            <td>${m.fecha}</td>
            <td><span class="badge ${m.cantidad >= 0 ? 'badge-accent' : 'badge-primary'}">${m.tipo}</span></td>
            <td>${prod ? `<strong>${prod.sku}</strong> · ${prod.nombre}` : m.productoId}</td>
            <td>${SUCURSALES_MAP[m.bodega] || m.bodega}</td>
            <td class="text-right ${m.cantidad >= 0 ? 'qty-plus' : 'qty-minus'}">${m.cantidad > 0 ? '+' : ''}${m.cantidad}</td>
            <td class="text-right"><strong>${m.saldo}</strong></td>
            <td>${docHtml}</td>
            <td>${m.usuario}</td>
          </tr>
        `;
      })
      .join('');
  }

  // C) COMPRAS Y PROVEEDORES
  function renderComprasView() {
    els.subTabOc.classList.toggle('hidden', state.comprasSubTab !== 'oc');
    els.subTabProv.classList.toggle('hidden', state.comprasSubTab !== 'proveedores');

    const gf = GlobalFilters.getState();
    const q = normalizeText(gf.search);

    if (state.comprasSubTab === 'oc') {
      const list = ocs
        .filter((oc) => {
          const prov = getProveedorById(oc.proveedorId);
          if (gf.branch !== 'todas' && oc.bodega !== gf.branch) return false;
          if (!isDateInPeriod(oc.fecha, gf.period)) return false;
          if (q) {
            const ok = normalizeText(oc.id).includes(q) || (prov && normalizeText(prov.nombre).includes(q));
            if (!ok) return false;
          }
          return true;
        })
        .sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));

      if (list.length === 0) {
        els.ocBody.innerHTML = '';
        els.ocEmpty.classList.remove('hidden');
      } else {
        els.ocEmpty.classList.add('hidden');
        els.ocBody.innerHTML = list
          .map((oc) => {
            const prov = getProveedorById(oc.proveedorId);
            const badgeCls = oc.estado === 'Recibida' ? 'badge-stock-ok' : oc.estado === 'Recibida parcial' ? 'badge-warning' : oc.estado === 'Enviada' ? 'badge-primary' : 'badge-borrador';
            return `
              <tr class="clickable-row" data-bod-open-oc="${oc.id}">
                <td><strong>${oc.id}</strong></td>
                <td>${prov ? prov.nombre : oc.proveedorId}</td>
                <td>${SUCURSALES_MAP[oc.bodega]}</td>
                <td>${oc.fecha}</td>
                <td class="text-right"><strong>${formatCLP(calcOcTotalConIva(oc))}</strong></td>
                <td><span class="badge ${badgeCls}">${oc.estado}</span></td>
              </tr>
            `;
          })
          .join('');
      }
    } else {
      const list = proveedores.filter((pr) => !q || normalizeText(pr.nombre).includes(q) || normalizeRut(pr.rut).includes(normalizeRut(gf.search)));
      if (list.length === 0) {
        els.provBody.innerHTML = '';
        els.provEmpty.classList.remove('hidden');
      } else {
        els.provEmpty.classList.add('hidden');
        els.provBody.innerHTML = list
          .map(
            (pr) => `
              <tr class="clickable-row" data-open-prov="${pr.id}">
                <td><strong>${pr.nombre}</strong></td>
                <td>${pr.rut}</td>
                <td>${pr.contacto}</td>
                <td>${pr.categorias.join(', ')}</td>
                <td>${pr.plazo}</td>
                <td>${pr.condicionPago}</td>
              </tr>
            `
          )
          .join('');
      }
    }
  }

  // D) REPOSICIÓN
  function getReposicionItems() {
    const gf = GlobalFilters.getState();
    const targetBodegas = gf.branch === 'todas' ? BODEGAS_LIST : [gf.branch];
    const rows = [];

    productos.forEach((p) => {
      targetBodegas.forEach((b) => {
        const m = getStockMetrics(p, b);
        const faltante = getFaltanteReservasQty(p.id, b);
        if (m.disponible < m.minimo || faltante > 0) {
          const enCamino = getEnCaminoQty(p.id, b);
          const objetivo = m.minimo * 2;
          const sugerida = Math.max(1, objetivo - Math.max(0, m.disponible) - enCamino + faltante);
          rows.push({
            key: `${p.id}__${b}`,
            producto: p,
            bodega: b,
            disponible: m.disponible,
            minimo: m.minimo,
            enCamino,
            faltante,
            sugerida,
            proveedor: getProveedorById(p.proveedorId),
            costoEstimado: sugerida * p.costo,
          });
        }
      });
    });
    return rows;
  }

  function renderReposicionView() {
    const rows = getReposicionItems();
    els.chkRepoAll.checked = false;

    if (rows.length === 0) {
      els.repoBody.innerHTML = '';
      els.repoEmpty.classList.remove('hidden');
      return;
    }

    els.repoEmpty.classList.add('hidden');
    els.repoBody.innerHTML = rows
      .map(
        (r) => `
          <tr>
            <td><input type="checkbox" class="chk-repo-item" value="${r.key}" data-qty="${r.sugerida}" /></td>
            <td>
              <span class="cell-primary">${r.producto.sku} · ${r.producto.nombre}</span>
              <span class="cell-secondary">${r.producto.categoria}</span>
            </td>
            <td>${SUCURSALES_MAP[r.bodega]}</td>
            <td class="text-right ${r.disponible <= 0 ? 'stock-negative' : ''}"><strong>${r.disponible}</strong></td>
            <td class="text-right">${r.minimo}</td>
            <td>
              ${r.enCamino > 0 ? `<span class="badge badge-primary">En camino: ${r.enCamino}</span>` : ''}
              ${r.faltante > 0 ? `<span class="badge badge-danger">Faltante reserva: ${r.faltante}</span>` : ''}
              ${r.enCamino === 0 && r.faltante === 0 ? '<span class="text-muted">—</span>' : ''}
            </td>
            <td class="text-right"><strong>${r.sugerida} ${r.producto.unidad}</strong></td>
            <td>${r.proveedor ? r.proveedor.nombre : '—'}</td>
            <td class="text-right"><strong>${formatCLP(r.costoEstimado)}</strong></td>
          </tr>
        `
      )
      .join('');
  }

  /* -------------------------------------------------------
     6. FICHA DE PRODUCTO Y FICHA DE PROVEEDOR
     ------------------------------------------------------- */
  function openProductoDetail(prodId) {
    state.selectedProductoId = prodId;
    state.productoTab = 'kardex';
    state.activeScreen = 'producto';
    els.mainView.classList.add('hidden');
    els.provDetailView.classList.add('hidden');
    els.prodDetailView.classList.remove('hidden');
    renderProductoDetail();
  }

  function buildCostChartSvg(hist) {
    if (!hist || hist.length < 2) return '<p class="text-muted">Sin suficientes registros para graficar.</p>';
    const vals = hist.map((h) => h.costo);
    const min = Math.min(...vals) * 0.95;
    const max = Math.max(...vals) * 1.05;
    const span = max - min || 1;
    const w = 520;
    const h = 130;
    const pts = hist.map((item, i) => {
      const x = 35 + (i / (hist.length - 1)) * (w - 70);
      const y = h - 28 - ((item.costo - min) / span) * (h - 50);
      return { x, y, item };
    });
    const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const circles = pts
      .map(
        (p) => `
          <circle cx="${p.x}" cy="${p.y}" r="4" fill="#1CA7B8" />
          <text x="${p.x}" y="${p.y - 9}" text-anchor="middle" font-size="10" fill="#0B3C5D" font-weight="600">${formatCLP(p.item.costo)}</text>
          <text x="${p.x}" y="${h - 8}" text-anchor="middle" font-size="10" fill="#5A6B7C">${p.item.fecha}</text>
        `
      )
      .join('');
    return `<svg class="cost-chart-svg" viewBox="0 0 ${w} ${h}"><polyline fill="none" stroke="#0B3C5D" stroke-width="2.2" points="${poly}" />${circles}</svg>`;
  }

  function renderProductoDetail() {
    const p = getProductoById(state.selectedProductoId);
    if (!p) return;
    const prov = getProveedorById(p.proveedorId);
    const margenMonto = p.precio - p.costo;
    const margenPct = p.precio > 0 ? Math.round((margenMonto / p.precio) * 1000) / 10 : 0;
    const faltanteTotal = getFaltanteReservasQty(p.id, 'todas');

    const bodegaRows = BODEGAS_LIST.map((b) => {
      const m = getStockMetrics(p, b);
      const est = getStockEstado(m.disponible, m.minimo);
      const tr = getEnTransitoQty(p.id, b);
      return `
        <tr>
          <td><strong>${SUCURSALES_MAP[b]}</strong></td>
          <td class="text-right ${m.fisico < 0 ? 'stock-negative' : ''}">${m.fisico}</td>
          <td class="text-right">${m.reservado}</td>
          <td class="text-right ${m.disponible < 0 ? 'stock-negative' : ''}"><strong>${m.disponible}</strong></td>
          <td class="text-right">${m.minimo}</td>
          <td class="text-right">${tr > 0 ? `<span class="badge badge-warning">${tr}</span>` : '0'}</td>
          <td>${getStockEstadoBadge(est, m.disponible < 0)}</td>
          <td class="text-right"><button type="button" class="btn btn-secondary" data-traspasar-prod="${p.id}" data-traspasar-origen="${b}">Traspasar</button></td>
        </tr>
      `;
    }).join('');

    let tabBodyHtml = '';
    if (state.productoTab === 'kardex') {
      const movs = movimientos.filter((m) => m.productoId === p.id).sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));
      tabBodyHtml = `
        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Bodega</th><th class="text-right">Cant.</th><th class="text-right">Saldo</th><th>Origen</th><th>Usuario</th></tr></thead>
            <tbody>
              ${movs.length ? movs.map((m) => `<tr><td>${m.fecha}</td><td>${m.tipo}</td><td>${SUCURSALES_MAP[m.bodega]}</td><td class="text-right ${m.cantidad >= 0 ? 'qty-plus' : 'qty-minus'}">${m.cantidad > 0 ? '+' : ''}${m.cantidad}</td><td class="text-right">${m.saldo}</td><td>${m.documentoId || '—'}</td><td>${m.usuario}</td></tr>`).join('') : '<tr><td colspan="7" class="text-muted">Sin movimientos registrados.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    } else if (state.productoTab === 'reservas') {
      const resList = reservas.filter((r) => r.productoId === p.id);
      tabBodyHtml = `
        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>ID</th><th>Fecha</th><th>Bodega</th><th class="text-right">Cant.</th><th>Documento origen</th><th>Estado</th><th class="text-right">Acción</th></tr></thead>
            <tbody>
              ${
                resList.length
                  ? resList
                      .map((r) => {
                        const docLink =
                          r.documentoTipo === 'OT'
                            ? `<button type="button" class="link-action" data-bod-open-ot="${r.documentoId}">${r.documentoId}</button>`
                            : `<button type="button" class="link-action" data-bod-open-cot="${r.documentoId}">${r.documentoId}</button>`;
                        const stBadge =
                          r.estado === 'Faltante'
                            ? `<span class="badge badge-danger">Faltante (${r.faltanteCantidad})</span>`
                            : r.estado === 'Activa'
                              ? '<span class="badge badge-primary">Activa</span>'
                              : r.estado === 'Consumida'
                                ? '<span class="badge badge-stock-ok">Consumida</span>'
                                : '<span class="badge">Liberada</span>';
                        const actionBtn =
                          r.estado === 'Activa' || r.estado === 'Faltante'
                            ? `<button type="button" class="link-action" data-liberar-res="${r.id}">Liberar</button>`
                            : '—';
                        return `<tr><td><strong>${r.id}</strong></td><td>${r.fecha}</td><td>${SUCURSALES_MAP[r.bodega]}</td><td class="text-right">${r.cantidad}</td><td>${docLink}</td><td>${stBadge}</td><td class="text-right">${actionBtn}</td></tr>`;
                      })
                      .join('')
                  : '<tr><td colspan="7" class="text-muted">No hay reservas para este producto.</td></tr>'
              }
            </tbody>
          </table>
        </div>
      `;
    } else if (state.productoTab === 'proveedores') {
      tabBodyHtml = `
        <div class="cost-chart-box mb-4">
          <h4 class="drawer-section-title">Evolución del costo</h4>
          ${buildCostChartSvg(p.historialCostos)}
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>Fecha</th><th>Proveedor</th><th class="text-right">Costo neto</th></tr></thead>
            <tbody>
              ${[...p.historialCostos].reverse().map((h) => `<tr><td>${h.fecha}</td><td>${getProveedorById(h.proveedorId)?.nombre || h.proveedorId}</td><td class="text-right"><strong>${formatCLP(h.costo)}</strong></td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (state.productoTab === 'uso') {
      const usos = movimientos.filter((m) => m.productoId === p.id && (m.tipo === 'Salida por OT' || m.tipo === 'Salida por venta'));
      tabBodyHtml = `
        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Bodega</th><th class="text-right">Cant.</th><th>Documento</th></tr></thead>
            <tbody>
              ${
                usos.length
                  ? usos
                      .map((u) => {
                        const link = u.documentoTipo === 'OT'
                          ? `<button type="button" class="link-action" data-bod-open-ot="${u.documentoId}">${u.documentoId}</button>`
                          : u.documentoId;
                        return `<tr><td>${u.fecha}</td><td>${u.tipo}</td><td>${SUCURSALES_MAP[u.bodega]}</td><td class="text-right">${Math.abs(u.cantidad)}</td><td>${link}</td></tr>`;
                      })
                      .join('')
                  : '<tr><td colspan="5" class="text-muted">Sin registros de uso en OT ni ventas.</td></tr>'
              }
            </tbody>
          </table>
        </div>
      `;
    }

    els.prodDetailContent.innerHTML = `
      <div class="cot-detail-stack">
        ${faltanteTotal > 0 ? `<div class="cot-reject-banner"><strong>Alerta de reserva faltante:</strong> Existen ${faltanteTotal} unidad(es) comprometidas sin stock disponible suficiente.</div>` : ''}

        <div class="card">
          <div class="cliente-summary-header">
            <h2 class="cliente-summary-name">${p.nombre}</h2>
            <span class="badge badge-primary">${p.sku}</span>
            <span class="badge badge-accent">${p.categoria}</span>
          </div>
          <div class="cliente-meta-grid">
            <div class="meta-item"><span class="meta-label">Unidad de medida</span><span class="meta-value">${p.unidad}</span></div>
            <div class="meta-item"><span class="meta-label">Costo neto</span><span class="meta-value">${formatCLP(p.costo)}</span></div>
            <div class="meta-item"><span class="meta-label">Precio de venta</span><span class="meta-value"><strong>${formatCLP(p.precio)}</strong></span></div>
            <div class="meta-item"><span class="meta-label">Margen</span><span class="meta-value">${formatCLP(margenMonto)} (${margenPct}%)</span></div>
            <div class="meta-item"><span class="meta-label">Proveedor principal</span><span class="meta-value">${prov ? prov.nombre : '—'}</span></div>
            <div class="meta-item">
              <span class="meta-label">Stock mínimo por bodega (editable)</span>
              <form id="formEditStockMin" style="display:flex; gap:6px; align-items:center; margin-top:2px;">
                <input type="number" id="inputEditStockMin" class="input-control" style="width:85px; height:30px;" min="1" value="${p.stockMinimo}" />
                <button type="submit" class="btn btn-secondary" style="padding:5px 10px;">Guardar</button>
              </form>
            </div>
          </div>
        </div>

        <div class="card table-card">
          <div class="card-header-inline"><h3 class="card-subtitle-title">Stock por bodega</h3></div>
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>Bodega</th><th class="text-right">Físico</th><th class="text-right">Reservado</th><th class="text-right">Disponible</th><th class="text-right">Mínimo</th><th class="text-right">En tránsito</th><th>Estado</th><th></th></tr></thead>
              <tbody>${bodegaRows}</tbody>
            </table>
          </div>
        </div>

        <div class="view-tabs" id="bodProdTabs">
          <button class="tab-btn ${state.productoTab === 'kardex' ? 'active' : ''}" data-prod-tab="kardex">Kardex del producto</button>
          <button class="tab-btn ${state.productoTab === 'reservas' ? 'active' : ''}" data-prod-tab="reservas">Reservas</button>
          <button class="tab-btn ${state.productoTab === 'proveedores' ? 'active' : ''}" data-prod-tab="proveedores">Proveedores y precios</button>
          <button class="tab-btn ${state.productoTab === 'uso' ? 'active' : ''}" data-prod-tab="uso">Uso</button>
        </div>

        <div class="card">${tabBodyHtml}</div>
      </div>
    `;
    refreshIcons();
  }

  function openProveedorDetail(provId) {
    state.selectedProveedorId = provId;
    state.activeScreen = 'proveedor';
    els.mainView.classList.add('hidden');
    els.prodDetailView.classList.add('hidden');
    els.provDetailView.classList.remove('hidden');

    const pr = getProveedorById(provId);
    if (!pr) return;
    const prods = productos.filter((p) => p.proveedorId === provId);
    const provOcs = ocs.filter((o) => o.proveedorId === provId);

    els.provDetailContent.innerHTML = `
      <div class="cot-detail-stack">
        <div class="card">
          <h2 class="cliente-summary-name mb-3">${pr.nombre}</h2>
          <div class="cliente-meta-grid">
            <div class="meta-item"><span class="meta-label">RUT</span><span class="meta-value">${pr.rut}</span></div>
            <div class="meta-item"><span class="meta-label">Contacto</span><span class="meta-value">${pr.contacto}</span></div>
            <div class="meta-item"><span class="meta-label">Categorías</span><span class="meta-value">${pr.categorias.join(', ')}</span></div>
            <div class="meta-item"><span class="meta-label">Plazo entrega</span><span class="meta-value">${pr.plazo}</span></div>
            <div class="meta-item"><span class="meta-label">Condición de pago</span><span class="meta-value">${pr.condicionPago}</span></div>
          </div>
        </div>
        <div class="card table-card">
          <div class="card-header-inline"><h3 class="card-subtitle-title">Productos suministrados (${prods.length})</h3></div>
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>SKU</th><th>Producto</th><th>Categoría</th><th class="text-right">Último costo</th></tr></thead>
              <tbody>${prods.map((p) => `<tr class="clickable-row" data-open-prod="${p.id}"><td><strong>${p.sku}</strong></td><td>${p.nombre}</td><td>${p.categoria}</td><td class="text-right"><strong>${formatCLP(p.costo)}</strong></td></tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
        <div class="card table-card">
          <div class="card-header-inline"><h3 class="card-subtitle-title">Historial de órdenes de compra</h3></div>
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>N° OC</th><th>Fecha</th><th>Bodega</th><th class="text-right">Monto (c/IVA)</th><th>Estado</th></tr></thead>
              <tbody>${provOcs.length ? provOcs.map((o) => `<tr class="clickable-row" data-bod-open-oc="${o.id}"><td><strong>${o.id}</strong></td><td>${o.fecha}</td><td>${SUCURSALES_MAP[o.bodega]}</td><td class="text-right">${formatCLP(calcOcTotalConIva(o))}</td><td><span class="badge">${o.estado}</span></td></tr>`).join('') : '<tr><td colspan="5" class="text-muted">Sin órdenes de compra.</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    refreshIcons();
  }

  function backToMain() {
    state.activeScreen = 'main';
    state.selectedProductoId = null;
    state.selectedProveedorId = null;
    els.prodDetailView.classList.add('hidden');
    els.provDetailView.classList.add('hidden');
    els.mainView.classList.remove('hidden');
    renderMainView();
  }

  function refreshCurrentScreen() {
    if (state.activeScreen === 'producto') renderProductoDetail();
    else if (state.activeScreen === 'proveedor') openProveedorDetail(state.selectedProveedorId);
    else renderMainView();
  }

  function refreshIfVisible() {
    if (GlobalFilters.getState().activeSection === 'bodega') refreshCurrentScreen();
  }

  /* -------------------------------------------------------
     7. MODALES: PRODUCTO, AJUSTE, TRASPASO, OC Y RECEPCIÓN
     ------------------------------------------------------- */
  function openModalNuevoProducto() {
    els.formNuevoProd.reset();
    document.getElementById('npSku').value = `PROD-${String(productos.length + 1).padStart(2, '0')}`;
    document.getElementById('npProveedor').innerHTML = proveedores.map((pr) => `<option value="${pr.id}">${pr.nombre}</option>`).join('');
    els.modalNuevoProd.classList.remove('hidden');
    refreshIcons();
  }

  function openModalAjuste() {
    els.formAjuste.reset();
    document.getElementById('ajProducto').innerHTML = productos.map((p) => `<option value="${p.id}">${p.sku} — ${p.nombre}</option>`).join('');
    const br = GlobalFilters.getState().branch;
    if (br !== 'todas') document.getElementById('ajBodega').value = br;
    els.modalAjuste.classList.remove('hidden');
    refreshIcons();
  }

  function addTraspasoLine(preProdId = '') {
    const origen = document.getElementById('trOrigen').value;
    const opts = productos.map((p) => `<option value="${p.id}" ${p.id === preProdId ? 'selected' : ''}>${p.sku} — ${p.nombre}</option>`).join('');
    const row = document.createElement('div');
    row.className = 'bod-traspaso-row';
    row.innerHTML = `
      <select class="select-control tr-prod">${opts}</select>
      <span class="text-muted tr-disp" style="font-size:12px;">Disp: 0</span>
      <input type="number" class="input-control tr-qty" min="1" value="1" required />
      <button type="button" class="btn-icon tr-del"><i data-lucide="trash-2"></i></button>
    `;
    els.traspasoLinesWrap.appendChild(row);
    updateTraspasoRowDisp(row, origen);
    refreshIcons();
  }

  function updateTraspasoRowDisp(row, origen) {
    const pid = row.querySelector('.tr-prod').value;
    const prod = getProductoById(pid);
    const disp = prod ? getStockMetrics(prod, origen).disponible : 0;
    row.querySelector('.tr-disp').textContent = `Disp: ${disp}`;
    row.querySelector('.tr-qty').max = Math.max(0, disp);
  }

  function openModalTraspaso(preProdId = '', preOrigen = '') {
    els.formTraspaso.reset();
    const origenSel = document.getElementById('trOrigen');
    const destSel = document.getElementById('trDestino');
    if (preOrigen) origenSel.value = preOrigen;
    if (origenSel.value === destSel.value) destSel.value = BODEGAS_LIST.find((b) => b !== origenSel.value);
    els.traspasoLinesWrap.innerHTML = '';
    addTraspasoLine(preProdId);
    els.modalTraspaso.classList.remove('hidden');
  }

  function addOcLine(preProdId = '', preQty = 1) {
    const opts = productos.map((p) => `<option value="${p.id}" ${p.id === preProdId ? 'selected' : ''}>${p.sku} — ${p.nombre}</option>`).join('');
    const firstProd = getProductoById(preProdId || productos[0].id);
    const row = document.createElement('div');
    row.className = 'bod-line-row';
    row.innerHTML = `
      <select class="select-control oc-prod">${opts}</select>
      <input type="number" class="input-control oc-qty" min="1" value="${preQty}" required />
      <input type="number" class="input-control oc-cost" min="0" step="100" value="${firstProd ? firstProd.costo : 0}" required />
      <strong class="text-right oc-sub">${formatCLP((firstProd ? firstProd.costo : 0) * preQty)}</strong>
      <button type="button" class="btn-icon oc-del"><i data-lucide="trash-2"></i></button>
    `;
    els.ocLinesWrap.appendChild(row);
    recalcOcModalTotals();
    refreshIcons();
  }

  function recalcOcModalTotals() {
    let neto = 0;
    els.ocLinesWrap.querySelectorAll('.bod-line-row').forEach((r) => {
      const q = Number(r.querySelector('.oc-qty').value) || 0;
      const c = Number(r.querySelector('.oc-cost').value) || 0;
      const sub = q * c;
      r.querySelector('.oc-sub').textContent = formatCLP(sub);
      neto += sub;
    });
    const iva = Math.round(neto * 0.19);
    els.ocTotalsBox.innerHTML = `
      <div class="cot-total-line"><span>Neto</span><span>${formatCLP(neto)}</span></div>
      <div class="cot-total-line"><span>IVA (19%)</span><span>${formatCLP(iva)}</span></div>
      <div class="cot-total-line grand-total"><span>Total</span><span>${formatCLP(neto + iva)}</span></div>
    `;
  }

  function openModalNuevaOc() {
    els.formNuevaOc.reset();
    document.getElementById('ocProveedor').innerHTML = proveedores.map((pr) => `<option value="${pr.id}">${pr.nombre}</option>`).join('');
    els.ocLinesWrap.innerHTML = '';
    addOcLine();
    els.modalNuevaOc.classList.remove('hidden');
  }

  function openModalDetalleOc(ocId) {
    const oc = ocs.find((o) => o.id === ocId);
    if (!oc) return;
    const prov = getProveedorById(oc.proveedorId);
    const canReceive = oc.estado === 'Enviada' || oc.estado === 'Recibida parcial';

    els.modalDetalleOcTitle.textContent = `${oc.id} — ${oc.estado}`;
    els.modalDetalleOcBody.innerHTML = `
      <div class="drawer-info-grid mb-4">
        <div class="meta-item"><span class="meta-label">Proveedor</span><span class="meta-value">${prov ? prov.nombre : oc.proveedorId}</span></div>
        <div class="meta-item"><span class="meta-label">Bodega destino</span><span class="meta-value">${SUCURSALES_MAP[oc.bodega]}</span></div>
        <div class="meta-item"><span class="meta-label">Fecha emisión</span><span class="meta-value">${oc.fecha}</span></div>
        <div class="meta-item"><span class="meta-label">Total (c/IVA)</span><span class="meta-value"><strong>${formatCLP(calcOcTotalConIva(oc))}</strong></span></div>
      </div>

      <form id="formRecepcionOc" data-oc-id="${oc.id}">
        <div class="table-responsive mb-4" style="border:1px solid var(--border-color); border-radius:var(--radius-md);">
          <table class="data-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th class="text-right">Pedido</th>
                <th class="text-right">Recibido</th>
                <th class="text-right">Pendiente</th>
                ${canReceive ? '<th class="text-right">Recibir ahora</th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${oc.items
                .map((it, idx) => {
                  const p = getProductoById(it.productoId);
                  const pend = Math.max(0, it.cantidad - (it.recibida || 0));
                  return `
                    <tr>
                      <td>${p ? `${p.sku} · ${p.nombre}` : it.productoId}</td>
                      <td class="text-right">${it.cantidad}</td>
                      <td class="text-right">${it.recibida || 0}</td>
                      <td class="text-right"><strong>${pend}</strong></td>
                      ${canReceive ? `<td class="text-right"><input type="number" class="input-control rec-now-input" data-idx="${idx}" min="0" max="${pend}" value="${pend}" style="width:85px; height:30px;" /></td>` : ''}
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>

        <div class="modal-footer" style="margin-top:0;">
          ${oc.estado === 'Borrador' ? `<button type="button" class="btn btn-accent" data-enviar-oc="${oc.id}">Marcar como Enviada</button>` : ''}
          ${canReceive ? '<button type="submit" class="btn btn-primary">Registrar recepción</button>' : ''}
          <button type="button" class="btn btn-secondary" data-close-modal="modalDetalleOc">Cerrar</button>
        </div>
      </form>
    `;
    els.modalDetalleOc.classList.remove('hidden');
    refreshIcons();
  }

  function generarOcsDesdeReposicion() {
    const selected = [...document.querySelectorAll('.chk-repo-item:checked')];
    if (selected.length === 0) {
      CotizacionesModule.showToast('Selecciona al menos un producto para generar orden de compra.');
      return;
    }

    const grouped = new Map(); // key = proveedorId__bodega
    selected.forEach((chk) => {
      const [prodId, bodega] = chk.value.split('__');
      const qty = Number(chk.dataset.qty) || 1;
      const prod = getProductoById(prodId);
      if (!prod) return;
      const gKey = `${prod.proveedorId}__${bodega}`;
      if (!grouped.has(gKey)) grouped.set(gKey, { proveedorId: prod.proveedorId, bodega, items: [] });
      grouped.get(gKey).items.push({ productoId: prod.id, cantidad: qty, recibida: 0, costoUnitario: prod.costo });
    });

    const createdIds = [];
    grouped.forEach((g) => {
      const ocId = `OC-${String(ocs.length + 1).padStart(4, '0')}`;
      ocs.unshift({ id: ocId, proveedorId: g.proveedorId, bodega: g.bodega, fecha: formatDateTodayCL(), estado: 'Borrador', items: g.items });
      createdIds.push(ocId);
    });

    CotizacionesModule.showToast(`Se generaron ${createdIds.length} OC en Borrador: <strong>${createdIds.join(', ')}</strong>.`);
    state.activeView = 'compras';
    state.comprasSubTab = 'oc';
    els.viewTabs.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.bodView === 'compras'));
    renderMainView();
  }

  /* -------------------------------------------------------
     8. EVENTOS E INICIALIZACIÓN
     ------------------------------------------------------- */
  function bindEvents() {
    GlobalFilters.subscribe((gf) => {
      if (gf.activeSection === 'bodega' && state.activeScreen === 'main') renderMainView();
    });

    // Cierre genérico de modales de Bodega
    document.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        document.getElementById(closeBtn.dataset.closeModal)?.classList.add('hidden');
      }
    });

    // Cambio de vista principal
    els.viewTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bod-view]');
      if (!btn) return;
      state.activeView = btn.dataset.bodView;
      els.viewTabs.querySelectorAll('.tab-btn').forEach((b) => {
        const act = b.dataset.bodView === state.activeView;
        b.classList.toggle('active', act);
        b.setAttribute('aria-selected', String(act));
      });
      renderMainView();
    });

    // Acciones contextuales
    els.contextActions.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bod-action]');
      if (!btn) return;
      const act = btn.dataset.bodAction;
      if (act === 'nuevo-producto') openModalNuevoProducto();
      else if (act === 'ajuste') openModalAjuste();
      else if (act === 'traspaso') openModalTraspaso();
      else if (act === 'nueva-oc') openModalNuevaOc();
      else if (act === 'nuevo-proveedor') { els.formNuevoProv.reset(); els.modalNuevoProv.classList.remove('hidden'); refreshIcons(); }
      else if (act === 'generar-oc-repo') generarOcsDesdeReposicion();
    });

    // Filtros propios
    [els.fCat, els.fEst, els.fProv].forEach((el) => el.addEventListener('change', renderStockView));
    [els.fMovTipo, els.fMovProd].forEach((el) => el.addEventListener('change', renderMovimientosView));

    // Stock: expandir bodegas o abrir ficha de producto
    els.stockBody.addEventListener('click', (e) => {
      const expBtn = e.target.closest('[data-expand-prod]');
      if (expBtn) {
        const pid = expBtn.dataset.expandProd;
        if (state.expandedStockIds.has(pid)) state.expandedStockIds.delete(pid);
        else state.expandedStockIds.add(pid);
        renderStockView();
        refreshIcons();
        return;
      }
      const row = e.target.closest('[data-open-prod]');
      if (row) openProductoDetail(row.dataset.openProd);
    });

    // Compras sub-tabs
    els.comprasSubTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-compras-tab]');
      if (!btn) return;
      state.comprasSubTab = btn.dataset.comprasTab;
      els.comprasSubTabs.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.comprasTab === state.comprasSubTab));
      renderContextActions();
      renderComprasView();
    });

    // Reposición: seleccionar todos
    els.chkRepoAll.addEventListener('change', (e) => {
      document.querySelectorAll('.chk-repo-item').forEach((c) => { c.checked = e.target.checked; });
    });

    // Volver desde fichas
    els.btnVolverBodega.addEventListener('click', backToMain);
    els.btnVolverProv.addEventListener('click', backToMain);

    // Delegación en toda la sección Bodega (enlaces a OT, OC, Cotización, Proveedor, Traspaso, Liberar reserva)
    document.getElementById('section-bodega').addEventListener('click', (e) => {
      const recTr = e.target.closest('[data-recibir-traspaso]');
      if (recTr) {
        const tr = traspasos.find((t) => t.id === recTr.dataset.recibirTraspaso);
        if (tr && tr.estado === 'En tránsito') {
          tr.items.forEach((it) => {
            applyStockOperation({ tipo: 'Traspaso entrada', productoId: it.productoId, bodega: tr.destino, cantidad: it.cantidad, documentoId: tr.id, documentoTipo: 'Traspaso', motivo: tr.motivo });
          });
          tr.estado = 'Recibido';
          CotizacionesModule.showToast(`Recepción de traspaso <strong>${tr.id}</strong> registrada en ${SUCURSALES_MAP[tr.destino]}.`);
          renderMovimientosView();
        }
        return;
      }

      const openOt = e.target.closest('[data-bod-open-ot]');
      if (openOt) { OrdenesModule.openOtFromExternal(openOt.dataset.bodOpenOt); return; }

      const openCot = e.target.closest('[data-bod-open-cot]');
      if (openCot) { CotizacionesModule.openDocFromExternal(openCot.dataset.bodOpenCot); return; }

      const openOc = e.target.closest('[data-bod-open-oc]');
      if (openOc) { openModalDetalleOc(openOc.dataset.bodOpenOc); return; }

      const openProv = e.target.closest('[data-open-prov]');
      if (openProv) { openProveedorDetail(openProv.dataset.openProv); return; }

      const openProd = e.target.closest('#bodegaProveedorDetailView [data-open-prod]');
      if (openProd) { openProductoDetail(openProd.dataset.openProd); return; }

      const prodTab = e.target.closest('[data-prod-tab]');
      if (prodTab) { state.productoTab = prodTab.dataset.prodTab; renderProductoDetail(); return; }

      const traspBtn = e.target.closest('[data-traspasar-prod]');
      if (traspBtn) { openModalTraspaso(traspBtn.dataset.traspasarProd, traspBtn.dataset.traspasarOrigen); return; }

      const libBtn = e.target.closest('[data-liberar-res]');
      if (libBtn) { liberarReservaManual(libBtn.dataset.liberarRes); return; }
    });

    // Editar stock mínimo en ficha de producto
    els.prodDetailContent.addEventListener('submit', (e) => {
      if (e.target.id !== 'formEditStockMin') return;
      e.preventDefault();
      const p = getProductoById(state.selectedProductoId);
      const val = Number(document.getElementById('inputEditStockMin').value) || 1;
      if (p) {
        p.stockMinimo = val;
        CotizacionesModule.showToast(`Stock mínimo actualizado a ${val}.`);
        renderProductoDetail();
      }
    });

    // Guardar nuevo producto
    els.formNuevoProd.addEventListener('submit', (e) => {
      e.preventDefault();
      const sku = document.getElementById('npSku').value.trim();
      const costo = Number(document.getElementById('npCosto').value) || 0;
      const precio = Number(document.getElementById('npPrecio').value) || 0;
      const provId = document.getElementById('npProveedor').value;
      const initQty = Number(document.getElementById('npStockInicial').value) || 0;
      const targetBod = GlobalFilters.getState().branch === 'todas' ? 'santiago' : GlobalFilters.getState().branch;

      const nuevo = {
        id: sku,
        sku,
        nombre: document.getElementById('npNombre').value.trim(),
        categoria: document.getElementById('npCategoria').value,
        unidad: document.getElementById('npUnidad').value,
        costo,
        precio,
        proveedorId: provId,
        stockMinimo: Number(document.getElementById('npMinimo').value) || 5,
        stockPorBodega: { santiago: { fisico: 0, reservado: 0 }, valparaiso: { fisico: 0, reservado: 0 }, concepcion: { fisico: 0, reservado: 0 }, laserena: { fisico: 0, reservado: 0 } },
        historialCostos: [{ fecha: formatDateTodayCL(), proveedorId: provId, costo }],
      };
      productos.unshift(nuevo);
      syncCotizacionesCatalog();
      if (initQty > 0) {
        applyStockOperation({ tipo: 'Ajuste', productoId: nuevo.id, bodega: targetBod, cantidad: initQty, documentoId: 'INIT', documentoTipo: 'Ajuste', motivo: 'Stock inicial' });
      }
      populateFilterOptions();
      els.modalNuevoProd.classList.add('hidden');
      CotizacionesModule.showToast(`Producto <strong>${nuevo.sku}</strong> creado.`);
      renderMainView();
    });

    // Guardar ajuste de inventario
    els.formAjuste.addEventListener('submit', (e) => {
      e.preventDefault();
      const cantidad = Number(document.getElementById('ajCantidad').value);
      if (!cantidad) return;
      applyStockOperation({
        tipo: 'Ajuste',
        productoId: document.getElementById('ajProducto').value,
        bodega: document.getElementById('ajBodega').value,
        cantidad,
        documentoId: `AJ-${String(movimientos.length + 1).padStart(3, '0')}`,
        documentoTipo: 'Ajuste',
        motivo: `${document.getElementById('ajMotivo').value}${document.getElementById('ajObs').value ? ': ' + document.getElementById('ajObs').value.trim() : ''}`,
      });
      els.modalAjuste.classList.add('hidden');
      CotizacionesModule.showToast('Ajuste de inventario registrado.');
      refreshCurrentScreen();
    });

    // Traspaso: eventos de líneas y envío
    document.getElementById('trOrigen').addEventListener('change', (e) => {
      els.traspasoLinesWrap.querySelectorAll('.bod-traspaso-row').forEach((r) => updateTraspasoRowDisp(r, e.target.value));
    });
    document.getElementById('btnAddTraspasoLine').addEventListener('click', () => addTraspasoLine());
    els.traspasoLinesWrap.addEventListener('change', (e) => {
      const row = e.target.closest('.bod-traspaso-row');
      if (row && e.target.classList.contains('tr-prod')) updateTraspasoRowDisp(row, document.getElementById('trOrigen').value);
    });
    els.traspasoLinesWrap.addEventListener('click', (e) => {
      if (e.target.closest('.tr-del') && els.traspasoLinesWrap.children.length > 1) e.target.closest('.bod-traspaso-row').remove();
    });
    els.formTraspaso.addEventListener('submit', (e) => {
      e.preventDefault();
      const origen = document.getElementById('trOrigen').value;
      const destino = document.getElementById('trDestino').value;
      if (origen === destino) { CotizacionesModule.showToast('Origen y destino deben ser bodegas distintas.'); return; }

      const items = [];
      for (const row of els.traspasoLinesWrap.querySelectorAll('.bod-traspaso-row')) {
        const pid = row.querySelector('.tr-prod').value;
        const qty = Number(row.querySelector('.tr-qty').value) || 0;
        const disp = getStockMetrics(getProductoById(pid), origen).disponible;
        if (qty <= 0 || qty > disp) {
          CotizacionesModule.showToast(`Cantidad inválida o superior al disponible (${disp}) en origen.`);
          return;
        }
        items.push({ productoId: pid, cantidad: qty });
      }

      const trId = `TRA-${String(traspasos.length + 1).padStart(4, '0')}`;
      const motivo = document.getElementById('trMotivo').value.trim();
      traspasos.unshift({ id: trId, fecha: formatDateTodayCL(), origen, destino, motivo, estado: 'En tránsito', usuario: 'Andrés Rojas', items });
      items.forEach((it) => {
        applyStockOperation({ tipo: 'Traspaso salida', productoId: it.productoId, bodega: origen, cantidad: -it.cantidad, documentoId: trId, documentoTipo: 'Traspaso', motivo });
      });

      els.modalTraspaso.classList.add('hidden');
      CotizacionesModule.showToast(`Traspaso <strong>${trId}</strong> despachado (En tránsito).`);
      refreshCurrentScreen();
    });

    // Nueva OC: líneas y envío
    document.getElementById('btnAddOcLine').addEventListener('click', () => addOcLine());
    els.ocLinesWrap.addEventListener('change', (e) => {
      const row = e.target.closest('.bod-line-row');
      if (row && e.target.classList.contains('oc-prod')) {
        const p = getProductoById(e.target.value);
        if (p) row.querySelector('.oc-cost').value = p.costo;
      }
      recalcOcModalTotals();
    });
    els.ocLinesWrap.addEventListener('input', recalcOcModalTotals);
    els.ocLinesWrap.addEventListener('click', (e) => {
      if (e.target.closest('.oc-del') && els.ocLinesWrap.children.length > 1) {
        e.target.closest('.bod-line-row').remove();
        recalcOcModalTotals();
      }
    });
    els.formNuevaOc.addEventListener('submit', (e) => {
      e.preventDefault();
      const items = [...els.ocLinesWrap.querySelectorAll('.bod-line-row')].map((r) => ({
        productoId: r.querySelector('.oc-prod').value,
        cantidad: Number(r.querySelector('.oc-qty').value) || 1,
        recibida: 0,
        costoUnitario: Number(r.querySelector('.oc-cost').value) || 0,
      }));
      const ocId = `OC-${String(ocs.length + 1).padStart(4, '0')}`;
      ocs.unshift({
        id: ocId,
        proveedorId: document.getElementById('ocProveedor').value,
        bodega: document.getElementById('ocBodega').value,
        fecha: formatDateTodayCL(),
        estado: document.getElementById('ocEstadoInicial').value,
        items,
      });
      els.modalNuevaOc.classList.add('hidden');
      CotizacionesModule.showToast(`Orden de compra <strong>${ocId}</strong> creada.`);
      renderMainView();
    });

    // Detalle OC: enviar o registrar recepción (parcial/total)
    els.modalDetalleOcBody.addEventListener('click', (e) => {
      const sendBtn = e.target.closest('[data-enviar-oc]');
      if (sendBtn) {
        const oc = ocs.find((o) => o.id === sendBtn.dataset.enviarOc);
        if (oc) { oc.estado = 'Enviada'; openModalDetalleOc(oc.id); renderMainView(); }
      }
    });
    els.modalDetalleOcBody.addEventListener('submit', (e) => {
      if (e.target.id !== 'formRecepcionOc') return;
      e.preventDefault();
      const oc = ocs.find((o) => o.id === e.target.dataset.ocId);
      if (!oc) return;
      let totalRecibidoAhora = 0;
      e.target.querySelectorAll('.rec-now-input').forEach((inp) => {
        const idx = Number(inp.dataset.idx);
        const qty = Number(inp.value) || 0;
        if (qty <= 0) return;
        const line = oc.items[idx];
        line.recibida = (line.recibida || 0) + qty;
        totalRecibidoAhora += qty;
        applyStockOperation({
          tipo: 'Entrada por compra',
          productoId: line.productoId,
          bodega: oc.bodega,
          cantidad: qty,
          documentoId: oc.id,
          documentoTipo: 'OC',
          motivo: `Recepción ${oc.id}`,
        });
        const prod = getProductoById(line.productoId);
        if (prod) {
          prod.costo = line.costoUnitario;
          prod.historialCostos.push({ fecha: formatDateTodayCL(), proveedorId: oc.proveedorId, costo: line.costoUnitario });
        }
      });

      if (totalRecibidoAhora > 0) {
        const allDone = oc.items.every((i) => (i.recibida || 0) >= i.cantidad);
        oc.estado = allDone ? 'Recibida' : 'Recibida parcial';
        els.modalDetalleOc.classList.add('hidden');
        CotizacionesModule.showToast(`Recepción registrada para <strong>${oc.id}</strong> (${oc.estado}).`);
        refreshCurrentScreen();
      }
    });

    // Guardar nuevo proveedor
    els.formNuevoProv.addEventListener('submit', (e) => {
      e.preventDefault();
      const pr = {
        id: `PRV-${String(proveedores.length + 1).padStart(2, '0')}`,
        nombre: document.getElementById('prvNombre').value.trim(),
        rut: document.getElementById('prvRut').value.trim(),
        contacto: document.getElementById('prvContacto').value.trim(),
        categorias: document.getElementById('prvCategorias').value.split(',').map((s) => s.trim()).filter(Boolean),
        plazo: document.getElementById('prvPlazo').value.trim(),
        condicionPago: document.getElementById('prvPago').value.trim(),
      };
      proveedores.unshift(pr);
      populateFilterOptions();
      els.modalNuevoProv.classList.add('hidden');
      CotizacionesModule.showToast(`Proveedor <strong>${pr.nombre}</strong> agregado.`);
      renderMainView();
    });

    // Forzar consumo en OT cuando el stock es insuficiente
    els.btnForzarConsumo.addEventListener('click', () => {
      const fn = state.pendingForceConsumoFn;
      state.pendingForceConsumoFn = null;
      els.modalStockInsuficiente.classList.add('hidden');
      if (fn) fn();
    });
  }

  function init() {
    syncCotizacionesCatalog();
    cacheDom();
    populateFilterOptions();
    bindEvents();
    renderMainView();
  }

  return {
    init,
    applyStockOperation,
    reservarPorCotizacion,
    liberarReservasPorDocumento,
    getItemStockBadge,
    registrarConsumoOT,
    registrarSalidaPorVenta,
    getProductosEnQuiebre,
    getValorInventario,
    getRotacionInventario,
    getProductosBajoMinimo,
    getComprasPendientes,
  };
})();

// Exponer funciones de agregación de Bodega en window para el Dashboard
window.getProductosEnQuiebre = BodegaModule.getProductosEnQuiebre;
window.getValorInventario = BodegaModule.getValorInventario;
window.getRotacionInventario = BodegaModule.getRotacionInventario;
window.getProductosBajoMinimo = BodegaModule.getProductosBajoMinimo;
window.getComprasPendientes = BodegaModule.getComprasPendientes;