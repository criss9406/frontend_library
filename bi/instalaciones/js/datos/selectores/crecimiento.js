/* =========================================================
   SELECTORES — dashboard «Crecimiento» (el Dashboard actual)
   ---------------------------------------------------------
   Equivalentes de las funciones de js/modulos/dashboard.js,
   ahora como (f) => resultado, con f = { sucursal, periodo, linea }.
   Devuelven exactamente las mismas cifras (validado en la Etapa 2).
   Igual que hoy, el Dashboard ignora f.busqueda.
   ========================================================= */
import { SUCURSALES_MAP, formatVariacion } from '../../core/formato.js';
import { LINEAS_NEGOCIO_COLORS, METAS_MENSUALES_SUCURSAL } from '../../data/dashboard.js';
import { BodegaModule } from '../../modulos/bodega.js';
import { consulta } from '../consulta.js';
import { LINEAS_NEGOCIO_LIST, nombreCliente, nombreSucursal } from '../hechos.js';
import { getPeriodRanges, rangoMes, inRange } from '../periodos.js';

const SUC_META = Object.keys(METAS_MENSUALES_SUCURSAL);
const sumaMetas = () => Object.values(METAS_MENSUALES_SUCURSAL).reduce((a, b) => a + b, 0);

/* Solo los filtros que usa el Dashboard (sin búsqueda) */
function base(f = {}, extra = {}) {
  return { sucursal: f.sucursal || 'todas', periodo: f.periodo || 'mes-actual', linea: f.linea || 'todas', ...extra };
}

/* Equivale a aggregateRange(): total, servicios, productos, costo, utilidad y margen */
function resumenIngresos(f, cual) {
  const filas = consulta('ingresos', f).periodo(cual).filas();
  let total = 0;
  let servicios = 0;
  let productos = 0;
  let costoTotal = 0;
  filas.forEach((e) => {
    total += e.monto;
    costoTotal += e.costo;
    if (e.linea === 'Venta de productos') productos += e.monto;
    else servicios += e.monto;
  });
  const utilidad = Math.max(0, total - costoTotal);
  const margenPct = total > 0 ? Math.round((utilidad / total) * 1000) / 10 : 0;
  return { total, servicios, productos, costoTotal, utilidad, margenPct };
}

/* Meta del período: global y por sucursal (equivale al bloque de metas de getIngresos) */
function getMetas(f = {}) {
  const fb = base(f);
  const ranges = getPeriodRanges(fb.periodo);
  const metaBase = fb.sucursal === 'todas' ? sumaMetas() : (METAS_MENSUALES_SUCURSAL[fb.sucursal] || 0);
  const metaPeriodo = metaBase * ranges.monthsCount;

  const totalGlobalIng = consulta('ingresos', { ...fb, sucursal: 'todas' }).sumar('monto');
  const metaGlobalVal = sumaMetas() * ranges.monthsCount;
  const metaGlobal = {
    ingresos: totalGlobalIng,
    meta: metaGlobalVal,
    pct: metaGlobalVal > 0 ? Math.round((totalGlobalIng / metaGlobalVal) * 100) : 0,
  };

  const metaSucursales = SUC_META
    .map((suc) => {
      const ingSuc = consulta('ingresos', { ...fb, sucursal: suc }).sumar('monto');
      const metaSuc = METAS_MENSUALES_SUCURSAL[suc] * ranges.monthsCount;
      return {
        sucursal: suc,
        nombre: nombreSucursal(suc),
        ingresos: ingSuc,
        meta: metaSuc,
        pct: metaSuc > 0 ? Math.round((ingSuc / metaSuc) * 100) : 0,
      };
    })
    .sort((a, b) => b.pct - a.pct);

  return { metaPeriodo, metaGlobal, metaSucursales };
}

/* KPIs de ingresos con variación vs. período anterior y año anterior + sparklines + metas */
function getIngresos(f = {}) {
  const fb = base(f);
  const ranges = getPeriodRanges(fb.periodo);
  const actual = resumenIngresos(fb, 'actual');
  const anterior = resumenIngresos(fb, 'anterior');
  const anioAnt = resumenIngresos(fb, 'anioAnterior');

  // Sparklines: últimos 6 meses terminando en el período
  const endAnchor = ranges.current.end;
  const spark = { total: [], servicios: [], productos: [], utilidad: [] };
  for (let i = 5; i >= 0; i--) {
    const agg = resumenIngresos(fb, rangoMes(endAnchor.getFullYear(), endAnchor.getMonth() - i));
    spark.total.push(agg.total);
    spark.servicios.push(agg.servicios);
    spark.productos.push(agg.productos);
    spark.utilidad.push(agg.utilidad);
  }

  const variaciones = {};
  ['total', 'servicios', 'productos', 'utilidad'].forEach((k) => {
    variaciones[k] = {
      vsAnterior: formatVariacion(actual[k], anterior[k]),
      vsAnioAnterior: formatVariacion(actual[k], anioAnt[k]),
    };
  });

  return {
    actual,
    anterior,
    anioAnt,
    variaciones,
    spark,
    ...getMetas(fb),
    sucursalActiva: fb.sucursal,
    ranges,
    lineaFiltrada: fb.linea !== 'todas',
  };
}

/* Serie de 12 meses por línea + total del año anterior.
   modo 'acumulado' devuelve las mismas series acumuladas. */
function getSerieMensual(f = {}, { modo = 'mensual' } = {}) {
  const fb = base(f);
  const porLinea = consulta('ingresos', fb).periodo({ meses: 12 }).agruparPor('mes').separarPor('linea').sumar('monto');
  const anioAnterior = consulta('ingresos', fb).periodo({ meses: 12, anioAnterior: true }).agruparPor('mes').sumar('monto');

  const acumular = (arr) => {
    if (modo !== 'acumulado') return arr;
    let acc = 0;
    return arr.map((v) => { acc += v; return acc; });
  };

  const total = porLinea.etiquetas.map((_, i) => porLinea.series.reduce((s, se) => s + se.valores[i], 0));
  return {
    etiquetas: porLinea.etiquetas,
    series: porLinea.series.map((s) => ({ nombre: s.nombre, valores: acumular(s.valores) })),
    total: acumular(total),
    totalAnioAnterior: acumular(anioAnterior.valores),
  };
}

/* Mezcla de ingresos por línea en el período, con variación y tendencia */
function getMezclaIngresos(f = {}) {
  const fb = base(f);
  const sinLinea = { ...fb, linea: 'todas' };
  const cur = consulta('ingresos', sinLinea).agruparPor('linea').sumar('monto');
  const prev = consulta('ingresos', sinLinea).periodo('anterior').agruparPor('linea').sumar('monto');

  const items = LINEAS_NEGOCIO_LIST.map((l) => {
    const monto = cur.valores[cur.claves.indexOf(l)];
    const prevVal = prev.valores[prev.claves.indexOf(l)];
    const variacion = formatVariacion(monto, prevVal);
    let estadoCrec = 'Estancada';
    if (variacion.pct !== null) {
      if (variacion.pct > 3) estadoCrec = 'En crecimiento';
      else if (variacion.pct < -3) estadoCrec = 'En caída';
    }
    return {
      linea: l,
      monto,
      prev: prevVal,
      variacion,
      estadoCrec,
      color: LINEAS_NEGOCIO_COLORS[l],
      selected: fb.linea !== 'todas' && fb.linea === l,
      dimmed: fb.linea !== 'todas' && fb.linea !== l,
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

/* Ranking de sucursales (ignora f.sucursal, como hoy) */
function getRankingSucursales(f = {}) {
  const fb = base(f, { sucursal: 'todas' });
  const ranges = getPeriodRanges(fb.periodo);
  const cur = consulta('ingresos', fb).agruparPor('sucursal').sumar('monto');
  const prev = consulta('ingresos', fb).periodo('anterior').agruparPor('sucursal').sumar('monto');
  const porLinea = consulta('ingresos', { ...fb, linea: 'todas' }).agruparPor('sucursal').separarPor('linea').sumar('monto');

  const rows = SUC_META.map((suc) => {
    const i = cur.claves.indexOf(suc);
    const ingresos = cur.valores[i];
    const variacion = formatVariacion(ingresos, prev.valores[prev.claves.indexOf(suc)]);
    const meta = METAS_MENSUALES_SUCURSAL[suc] * ranges.monthsCount;
    const cumplimiento = meta > 0 ? Math.round((ingresos / meta) * 100) : 0;

    // Línea líder (la primera con el mayor monto, como hoy)
    const j = porLinea.claves.indexOf(suc);
    let lider = LINEAS_NEGOCIO_LIST[0];
    let liderVal = -1;
    porLinea.series.forEach((s) => {
      if (s.valores[j] > liderVal) { liderVal = s.valores[j]; lider = s.clave; }
    });

    return { sucursal: suc, nombre: SUCURSALES_MAP[suc], ingresos, variacion, cumplimiento, lineaLider: lider };
  });

  rows.sort((a, b) => b.ingresos - a.ingresos);
  const maxIng = rows[0]?.ingresos || 1;
  rows.forEach((r) => { r.proporcion = Math.round((r.ingresos / maxIng) * 100); });
  return rows;
}

/* Clientes nuevos vs. recurrentes, venta cruzada y top 5 del período.
   Respeta todos los filtros de f que sean campos de 'ingresos' (linea,
   vendedor, ...): recurrente = ya tenía ingresos, con esos mismos filtros,
   antes del inicio del período. `anterior` trae lo mismo para el período
   anterior (para variaciones). */
function getClientesNuevosVsRecurrentes(f = {}) {
  const fb = { ...f, ...base(f) };
  const ranges = getPeriodRanges(fb.periodo);
  const entries = consulta('ingresos', fb)
    .periodo('todo')
    .donde('clienteId', (id) => Boolean(id) && id !== 'MOSTRADOR')
    .filas();

  const analyzeWindow = (range) => {
    const inWin = entries.filter((e) => inRange(e.fecha, range));
    const beforeWin = new Set(entries.filter((e) => e.fecha < range.start).map((e) => e.clienteId));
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
        const mainLine = Object.entries(val.byLine).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
        return { clienteId: cid, nombre: nombreCliente(cid), monto: val.monto, lineaPrincipal: mainLine };
      })
      .sort((a, b) => b.monto - a.monto)
      .slice(0, 5);

    return { nuevos, recurrentes, totalActivos, crossSell, crossPct, top5 };
  };

  const cur = analyzeWindow(ranges.current);
  const prev = analyzeWindow(ranges.prev);
  return { ...cur, crossVariacion: formatVariacion(cur.crossPct, prev.crossPct), anterior: prev };
}

/* Embudo comercial de cotizaciones emitidas en el período */
function resumenEmbudo(f, cual) {
  const list = consulta('cotizaciones', f).periodo(cual).filas();
  const emitidas = list.filter((d) => d.estado !== 'Borrador');
  const enNegociacion = list.filter((d) => d.estado === 'En negociación' || d.estado === 'Aprobada');
  const aprobadas = list.filter((d) => d.estado === 'Aprobada');
  const pendientes = list.filter((d) => d.estado === 'Enviada' || d.estado === 'En negociación');
  const suma = (arr) => arr.reduce((s, d) => s + d.monto, 0);
  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

  const conDias = aprobadas.filter((d) => d.diasHastaAprobacion !== null);
  const diasSum = conDias.reduce((s, d) => s + d.diasHastaAprobacion, 0);

  return {
    countEmitidas: emitidas.length,
    countNegociacion: enNegociacion.length,
    countAprobadas: aprobadas.length,
    montoCotizado: suma(emitidas),
    montoNegociacion: suma(enNegociacion),
    montoAprobado: suma(aprobadas),
    montoPendiente: suma(pendientes),
    conversionPct: pct(aprobadas.length, emitidas.length),
    pasoNegociacionPct: pct(enNegociacion.length, emitidas.length),
    pasoAprobacionPct: pct(aprobadas.length, enNegociacion.length),
    diasPromedioCierre: conDias.length > 0 ? Math.round(diasSum / conDias.length) : 0,
  };
}

function getEmbudoComercial(f = {}) {
  const fb = base(f);
  const cur = resumenEmbudo(fb, 'actual');
  const prev = resumenEmbudo(fb, 'anterior');
  return { ...cur, conversionVar: formatVariacion(cur.conversionPct, prev.conversionPct) };
}

/* Alertas operativas. Son una foto de hoy: no dependen del período,
   salvo «OT completadas a tiempo» y la rotación de inventario. */
function getAlertasOperativas(f = {}) {
  const fb = { sucursal: f.sucursal || 'todas', periodo: f.periodo || 'mes-actual' };
  const otAtrasadas = consulta('ots', fb).periodo('todo').donde('atrasada', true).contar();
  const otEnPausa = consulta('ots', fb).periodo('todo').donde('estado', 'En pausa').contar();

  // «OT completadas a tiempo» del Dashboard actual (siempre ~100%, ver MIGRACION.md)
  const completadas = consulta('ots', fb).donde('abierta', false).filas();
  const aTiempo = completadas.filter((o) => (o.fechaTerminoReal || o.fechaTermino) <= o.fechaTermino).length;
  const cumplimientoPlazosPct = completadas.length > 0 ? Math.round((aTiempo / completadas.length) * 100) : 100;

  const rot = BodegaModule.getRotacionInventario(fb.periodo);
  const rotacionLabel = typeof rot === 'object' && rot !== null ? (rot.rotacion || rot.label || '4,2x') : String(rot);

  const facVencidas = consulta('facturas', fb).periodo('todo').donde('estado', 'Vencida');

  return {
    otAtrasadas,
    otEnPausa,
    productosQuiebre: BodegaModule.getProductosEnQuiebre(fb.sucursal).length,
    productosBajoMin: BodegaModule.getProductosBajoMinimo(fb.sucursal).length,
    comprasPendientes: BodegaModule.getComprasPendientes(fb.sucursal).length,
    cotPorVencer: consulta('cotizaciones', fb).periodo('todo').donde('porVencer', true).contar(),
    facVencidasCount: facVencidas.contar(),
    facVencidasMonto: facVencidas.sumar('saldo'),
    cumplimientoPlazosPct,
    rotacionLabel,
  };
}

export {
  resumenIngresos,
  getMetas,
  getIngresos,
  getSerieMensual,
  getMezclaIngresos,
  getRankingSucursales,
  getClientesNuevosVsRecurrentes,
  resumenEmbudo,
  getEmbudoComercial,
  getAlertasOperativas,
};
