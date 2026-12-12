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

export { SUCURSALES_MAP, formatCLP, formatVariacion, parseChileanDate, formatDateTodayCL, normalizeText, normalizeRut, isDateInPeriod, formatDateObjCL, relDateCL, isoToCL, clToIso, OT_ESTADOS, normalizeOtEstado, getOtEstadoClass, getOtEstadoBadge, isOtOverdue, refreshIcons };
