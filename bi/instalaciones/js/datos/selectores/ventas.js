/* =========================================================
   SELECTORES — dashboard «Ventas»
   ---------------------------------------------------------
   (f) => resultado, con f = { sucursal, periodo, busqueda, ...filtros propios }.
   Lo que sale con una sola consulta se deja como ejemplo de
   consulta en el config; aquí va lo que combina varias.
   ========================================================= */
import { formatVariacion } from '../../core/formato.js';
import { METAS_MENSUALES_SUCURSAL } from '../../data/dashboard.js';
import { ClientesModule } from '../../modulos/clientes.js';
import { consulta } from '../consulta.js';
import { getPeriodRanges } from '../periodos.js';
import { resumenEmbudo, getClientesNuevosVsRecurrentes } from './crecimiento.js';

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
const SIN_FILTRO = ['todas', 'todos', '', null, undefined];

/* ---------- Cálculos por grupo de filas (sirven a .agregar()) ---------- */
// Ticket: monto por documento (sin redondear)
const ticketDeFilas = (filas) => {
  const docs = new Set(filas.map((r) => r.documentoId)).size;
  return docs ? filas.reduce((s, r) => s + r.monto, 0) / docs : 0;
};
// Conversión: aprobadas / emitidas, % entero
const conversionDeFilas = (filas) => pct(filas.filter((r) => r.estado === 'Aprobada').length, filas.filter((r) => r.emitida).length);
// Ciclo: días promedio hasta la aprobación de las aprobadas (sin redondear; 0 sin datos)
const cicloDeFilas = (filas) => {
  const d = filas.filter((r) => r.estado === 'Aprobada' && r.diasHastaAprobacion !== null).map((r) => r.diasHastaAprobacion);
  return d.length ? d.reduce((a, b) => a + b, 0) / d.length : 0;
};

function metaMensual(sucursal) {
  return !sucursal || sucursal === 'todas'
    ? Object.values(METAS_MENSUALES_SUCURSAL).reduce((a, b) => a + b, 0)
    : (METAS_MENSUALES_SUCURSAL[sucursal] || 0);
}

/* Ingresos del período vs. meta (meta mensual × meses del período) */
function getIngresosVsMeta(f = {}) {
  const ingresos = consulta('ingresos', f).sumar('monto');
  const meta = metaMensual(f.sucursal) * getPeriodRanges(f.periodo || 'mes-actual').monthsCount;
  return {
    ingresos,
    meta,
    pct: meta > 0 ? Math.round((ingresos / meta) * 100) : 0,
    faltante: Math.max(0, meta - ingresos),
  };
}

/* Últimos 12 meses: ingresos y meta mensual (dos series) */
function getIngresosVsMetaMensual(f = {}) {
  const ing = consulta('ingresos', f).periodo({ meses: 12 }).agruparPor('mes').sumar('monto');
  const meta = metaMensual(f.sucursal);
  return {
    etiquetas: ing.etiquetas,
    series: [
      { nombre: 'Ingresos', valores: ing.valores },
      { nombre: 'Meta', valores: ing.valores.map(() => meta) },
    ],
  };
}

/* Ticket promedio: monto por documento (factura, facturación o venta),
   no por fila (las facturas con varias OT se prorratean en varias filas). */
function ticketDe(q) {
  const filas = q.filas();
  const docs = new Set(filas.map((r) => r.documentoId)).size;
  return docs > 0 ? Math.round(filas.reduce((s, r) => s + r.monto, 0) / docs) : 0;
}
function getTicketPromedio(f = {}) {
  const actual = ticketDe(consulta('ingresos', f));
  const anterior = ticketDe(consulta('ingresos', f).periodo('anterior'));
  return { valor: actual, anterior, variacion: formatVariacion(actual, anterior) };
}

/* Tasa de conversión de cotizaciones (aprobadas / emitidas) del período */
function getTasaConversion(f = {}) {
  const cur = resumenEmbudo(f, 'actual');
  const prev = resumenEmbudo(f, 'anterior');
  return {
    pct: cur.conversionPct,
    aprobadas: cur.countAprobadas,
    emitidas: cur.countEmitidas,
    variacion: formatVariacion(cur.conversionPct, prev.conversionPct),
  };
}

/* Ciclo de venta: días promedio entre emisión y aprobación (cotizaciones aprobadas del período).
   cual: 'actual' (defecto) | 'anterior' | 'anioAnterior' | cualquier valor de .periodo() */
function getCicloVenta(f = {}, cual = 'actual') {
  const q = () => consulta('cotizaciones', f).periodo(cual).donde('estado', 'Aprobada').donde('diasHastaAprobacion', (v) => v !== null);
  const n = q().contar();
  return { dias: n ? Math.round(q().promedio('diasHastaAprobacion')) : 0, cotizaciones: n };
}

/* Embudo comercial (mismo cálculo del Dashboard actual) */
function getEmbudo(f = {}) {
  return resumenEmbudo(f, 'actual');
}

/* Cotizaciones que vencen en menos de 7 días (foto de hoy: ignora el período) */
function getCotizacionesPorVencer(f = {}) {
  return consulta('cotizaciones', f)
    .periodo('todo')
    .donde('porVencer', true)
    .filas()
    .slice()
    .sort((a, b) => a.diasParaVencer - b.diasParaVencer);
}

/* Ventas aprobadas por vendedor (monto de cotizaciones aprobadas emitidas en el período) */
function getVentasPorVendedor(f = {}) {
  return consulta('cotizaciones', f).donde('estado', 'Aprobada').agruparPor('vendedor').sumar('monto').ordenar('desc');
}

/* Motivos de rechazo (cantidad de cotizaciones rechazadas por motivo) */
function getMotivosRechazo(f = {}) {
  return consulta('cotizaciones', f).donde('estado', 'Rechazada').agruparPor('motivoRechazo').contar().ordenar('desc');
}

/* Monto perdido por motivo de rechazo: { etiquetas, valores, claves } (orden alfabético) */
function getMontoPorMotivoRechazo(f = {}) {
  return consulta('cotizaciones', f).donde('estado', 'Rechazada').agruparPor('motivoRechazo').sumar('monto');
}

/* Series mensuales (sparklines): últimos `meses` meses que terminan en el período */
const mensual = (fuente, f, meses, fn) => consulta(fuente, f).periodo({ meses }).agruparPor('mes').agregar(fn);
function getTicketMensual(f = {}, meses = 6) { return mensual('ingresos', f, meses, ticketDeFilas); }
function getConversionMensual(f = {}, meses = 6) { return mensual('cotizaciones', f, meses, conversionDeFilas); }
function getCicloMensual(f = {}, meses = 6) { return mensual('cotizaciones', f, meses, cicloDeFilas); }

/* Vendedores conocidos (todas las cotizaciones, sin filtros) */
function getVendedores() {
  return consulta('cotizaciones', {}).periodo('todo').agruparPor('vendedor').contar().claves.filter((v) => v !== 'Sin dato');
}

/* Desempeño por vendedor (cotizaciones emitidas en el período). Con f.vendedor,
   solo ese vendedor; si no, todos los conocidos aunque no hayan cotizado.
   Filas ordenadas por monto aprobado (desc) y nombre:
   { vendedor, aprobado, aprobadas, emitidas, conversionPct (null sin emitidas),
     cicloDias (entero; null sin aprobadas con fecha), proporcion (0–100 vs. el primero) } */
function getDesempenoPorVendedor(f = {}) {
  const filas = consulta('cotizaciones', f).filas();
  const lista = SIN_FILTRO.includes(f.vendedor) ? getVendedores() : [f.vendedor];
  const rows = lista.map((v) => {
    const propias = filas.filter((r) => r.vendedor === v);
    const aprobadas = propias.filter((r) => r.estado === 'Aprobada');
    const emitidas = propias.filter((r) => r.emitida).length;
    const ciclo = Math.round(cicloDeFilas(propias));
    return {
      vendedor: v,
      aprobado: aprobadas.reduce((s, r) => s + r.monto, 0),
      aprobadas: aprobadas.length,
      emitidas,
      conversionPct: emitidas ? pct(aprobadas.length, emitidas) : null,
      cicloDias: ciclo || null,
    };
  });
  rows.sort((a, b) => b.aprobado - a.aprobado || a.vendedor.localeCompare(b.vendedor, 'es'));
  const max = rows[0] && rows[0].aprobado ? rows[0].aprobado : 1;
  rows.forEach((r) => { r.proporcion = Math.round((r.aprobado / max) * 100); });
  return rows;
}

/* Top clientes por ingresos del período (excluye ventas de mesón) */
function getTopClientes(f = {}, n = 5) {
  return consulta('ingresos', f)
    .donde('clienteId', (id) => Boolean(id) && id !== 'MOSTRADOR')
    .agruparPor('clienteId')
    .sumar('monto')
    .top(n);
}

/* Vendedor de un cliente (las facturas no tienen vendedor propio) */
function vendedorDeCliente(id) {
  const c = ClientesModule.getClienteById(id);
  return c ? c.vendedor || null : null;
}

/* Cartera por cobrar: saldo pendiente de facturas por estado (foto de hoy).
   Con f.vendedor, solo facturas de clientes de ese vendedor. f.linea no
   aplica (la fuente 'facturas' no tiene línea). */
function getCarteraPorEstado(f = {}) {
  const q = consulta('facturas', f).periodo('todo');
  if (!SIN_FILTRO.includes(f.vendedor)) q.donde('clienteId', (id) => vendedorDeCliente(id) === f.vendedor);
  return q.agruparPor('estado').sumar('saldo');
}

export {
  getIngresosVsMeta,
  getIngresosVsMetaMensual,
  getTicketPromedio,
  getTasaConversion,
  getCicloVenta,
  getEmbudo,
  getCotizacionesPorVencer,
  getVentasPorVendedor,
  getMotivosRechazo,
  getMontoPorMotivoRechazo,
  getTicketMensual,
  getConversionMensual,
  getCicloMensual,
  getVendedores,
  getDesempenoPorVendedor,
  getTopClientes,
  getCarteraPorEstado,
  vendedorDeCliente,
  getClientesNuevosVsRecurrentes,
};
