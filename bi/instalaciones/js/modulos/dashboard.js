import { SUCURSALES_MAP, formatCLP, formatVariacion, parseChileanDate, normalizeText, normalizeOtEstado, isOtOverdue, refreshIcons } from '../core/formato.js';
import { GlobalFilters } from '../core/filtros-globales.js';
import { COTIZACIONES_MOCK_DATA } from '../data/cotizaciones.js';
import { LINEAS_NEGOCIO_LIST, LINEAS_NEGOCIO_COLORS, METAS_MENSUALES_SUCURSAL, COSTO_MANO_OBRA_SERVICIOS_PCT, COSTO_MATERIALES_FALLBACK_PCT, VENTAS_PRODUCTOS_HISTORICO, FACTURACION_SERVICIOS_HISTORICO } from '../data/dashboard.js';
import { ClientesModule } from './clientes.js';
import { CotizacionesModule } from './cotizaciones.js';
import { BodegaModule } from './bodega.js';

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

export { DashboardModule };
