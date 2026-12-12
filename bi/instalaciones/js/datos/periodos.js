/* =========================================================
   PERÍODOS — rangos de fechas para los dashboards
   ---------------------------------------------------------
   Copia fiel de getPeriodRanges() e inRange() del Dashboard
   antiguo (js/modulos/dashboard.js), más ayudas para meses,
   semanas y días que usa consulta.js.

   Claves de período (las del select de la topbar):
     'mes-actual' | 'mes-anterior' | 'trimestre' | 'anio'

   Cada período tiene tres rangos { start, end }:
     current → el período elegido
     prev    → el período inmediatamente anterior
     yoy     → el mismo período, un año antes
   ('anio' es acumulado al mes actual: prev y yoy son el mismo tramo del año anterior).
   ========================================================= */
import { parseChileanDate } from '../core/formato.js';

const PERIODOS = [
  { clave: 'mes-actual', etiqueta: 'Este mes' },
  { clave: 'mes-anterior', etiqueta: 'Mes anterior' },
  { clave: 'trimestre', etiqueta: 'Trimestre' },
  { clave: 'anio', etiqueta: 'Año' },
];

const DIA_MS = 86400000;

/* Copiado de dashboard.js (getPeriodRanges), sin cambios de lógica */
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

/* Copia de inRange() del Dashboard; acepta Date o texto 'dd-mm-aaaa' */
function inRange(fecha, range) {
  if (!fecha || !range) return false;
  const d = fecha instanceof Date ? fecha : parseChileanDate(fecha);
  return d >= range.start && d <= range.end;
}

/* Rango de un mes completo (mismo formato que usa el Dashboard en sparklines y serie) */
function rangoMes(anio, mes) {
  return {
    start: new Date(anio, mes, 1, 0, 0, 0),
    end: new Date(anio, mes + 1, 0, 23, 59, 59),
  };
}

/* Rango de los últimos `n` meses que terminan en el mes final del período elegido.
   aniosAtras = 1 → el mismo tramo, un año antes (serie "año anterior"). */
function ultimosMeses(periodo, n, aniosAtras = 0) {
  const end = getPeriodRanges(periodo).current.end;
  return {
    start: new Date(end.getFullYear() - aniosAtras, end.getMonth() - (n - 1), 1, 0, 0, 0),
    end: new Date(end.getFullYear() - aniosAtras, end.getMonth() + 1, 0, 23, 59, 59),
  };
}

/* Resuelve qué rango usar.
   cual: 'actual' | 'anterior' | 'anioAnterior' | 'todo' | { inicio, fin } | { start, end }
         | { meses: n } | { meses: n, anioAnterior: true }
   Devuelve null cuando no hay filtro de fecha ('todo'). */
function resolverRango(periodo, cual = 'actual') {
  if (cual === 'todo' || cual === null) return null;
  const ranges = getPeriodRanges(periodo);
  if (cual === 'actual') return ranges.current;
  if (cual === 'anterior') return ranges.prev;
  if (cual === 'anioAnterior') return ranges.yoy;
  if (typeof cual === 'object') {
    if (cual.meses) return ultimosMeses(periodo, cual.meses, cual.anioAnterior ? 1 : 0);
    const ini = cual.inicio ?? cual.start;
    const fin = cual.fin ?? cual.end;
    const toDate = (v) => (v instanceof Date ? v : parseChileanDate(v));
    const start = toDate(ini);
    const end = toDate(fin);
    if (!(fin instanceof Date)) end.setHours(23, 59, 59, 0);
    return { start, end };
  }
  throw new Error(`Período desconocido: ${cual}`);
}

/* ---------- Claves y etiquetas de tiempo para agrupar ---------- */
// Mes: mismo texto que el eje del gráfico de evolución ("Dic 26")
function etiquetaMes(d) {
  const label = d.toLocaleDateString('es-CL', { month: 'short', year: '2-digit' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}
function claveMes(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// Semana: comienza el lunes. Etiqueta "Sem dd-mm" (fecha del lunes)
function inicioSemana(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (x.getDay() + 6) % 7; // lunes = 0
  x.setDate(x.getDate() - dow);
  return x;
}
function claveDia(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function etiquetaDia(d) {
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const UNIDADES_TIEMPO = {
  mes: {
    inicio: (d) => new Date(d.getFullYear(), d.getMonth(), 1),
    siguiente: (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1),
    clave: claveMes,
    etiqueta: etiquetaMes,
  },
  semana: {
    inicio: inicioSemana,
    siguiente: (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7),
    clave: (d) => claveDia(inicioSemana(d)),
    etiqueta: (d) => `Sem ${etiquetaDia(inicioSemana(d))}`,
  },
  dia: {
    inicio: (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()),
    siguiente: (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1),
    clave: claveDia,
    etiqueta: etiquetaDia,
  },
};

/* Lista ordenada de { clave, etiqueta } entre dos fechas (inclusive) */
function pasosTiempo(unidad, desde, hasta) {
  const u = UNIDADES_TIEMPO[unidad];
  const out = [];
  let cur = u.inicio(desde);
  let guard = 0;
  while (cur <= hasta && guard < 5000) {
    out.push({ clave: u.clave(cur), etiqueta: u.etiqueta(cur) });
    cur = u.siguiente(cur);
    guard++;
  }
  return out;
}

/* Días enteros entre dos fechas (b - a), redondeado */
function diasEntre(a, b) {
  if (!a || !b) return null;
  return Math.round((b - a) / DIA_MS);
}

function hoy() {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  return t;
}

export {
  PERIODOS,
  DIA_MS,
  getPeriodRanges,
  inRange,
  rangoMes,
  ultimosMeses,
  resolverRango,
  etiquetaMes,
  UNIDADES_TIEMPO,
  pasosTiempo,
  diasEntre,
  hoy,
};
