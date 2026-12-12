/* =========================================================
   SELECTORES — dashboard «Ventas»
   ---------------------------------------------------------
   (f) => resultado, con f = { sucursal, periodo, busqueda, ...filtros propios }.
   Lo que sale con una sola consulta se deja como ejemplo de
   consulta en el config; aquí va lo que combina varias.
   ========================================================= */
import { formatVariacion } from '../../core/formato.js';
import { METAS_MENSUALES_SUCURSAL } from '../../data/dashboard.js';
import { consulta } from '../consulta.js';
import { getPeriodRanges } from '../periodos.js';
import { resumenEmbudo } from './crecimiento.js';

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

/* Ciclo de venta: días promedio entre emisión y aprobación (cotizaciones aprobadas del período) */
function getCicloVenta(f = {}) {
  const q = () => consulta('cotizaciones', f).donde('estado', 'Aprobada').donde('diasHastaAprobacion', (v) => v !== null);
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

/* Top clientes por ingresos del período (excluye ventas de mesón) */
function getTopClientes(f = {}, n = 5) {
  return consulta('ingresos', f)
    .donde('clienteId', (id) => Boolean(id) && id !== 'MOSTRADOR')
    .agruparPor('clienteId')
    .sumar('monto')
    .top(n);
}

/* Cartera por cobrar: saldo pendiente de facturas por estado (foto de hoy) */
function getCarteraPorEstado(f = {}) {
  return consulta('facturas', f).periodo('todo').agruparPor('estado').sumar('saldo');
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
  getTopClientes,
  getCarteraPorEstado,
};
