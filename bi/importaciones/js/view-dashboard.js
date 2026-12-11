/* =============================================================================
 * LogiFinance · Comercio Exterior
 * view-dashboard.js — Tablero Ejecutivo Financiero y Operativo
 *
 * Características:
 *   1. Gráficos interactivos con Chart.js 4.4.1 (UMD)
 *   2. Barra de filtros propia (sticky top): Período, Cliente, Etapa, Limpiar
 *   3. Filtrado interactivo al hacer clic en elementos de gráficos
 *   4. Ciclo de vida robusto: registro y destrucción de instancias Chart para evitar fugas
 *   5. Modos de rol: Finanzas (flujo de caja, rentabilidad, fugas, DSO) vs
 *      Operaciones (tráfico de carpetas, ETAs 15 días, alertas de demurrage)
 *   6. Tarjetas KPI con sparklines SVG y deltas vs período anterior
 *   7. Tabla de rentabilidad detallada accesible vía <details> 'Ver detalle'
 * ========================================================================== */
(function (window, document) {
  'use strict';

  const AppStore = window.AppStore;
  if (!AppStore) return;

  /* ---------------------------------------------------------------------------
   * 1. ESTADO DE FILTROS DEL DASHBOARD (módulo-level, no en el store global)
   * ------------------------------------------------------------------------ */

  const filterState = {
    periodo: 'todos',    // 'todos' | 'mes_actual' | '30' | '60' | '90'
    clienteId: 'todos',  // 'todos' | 'cli-01' | ...
    etapa: 'todas'       // 'todas' | 'En Aduana' | ...
  };

  /* ---------------------------------------------------------------------------
   * 2. REGISTRO Y DESTRUCCIÓN DE INSTANCIAS DE CHART.JS
   * ------------------------------------------------------------------------ */

  let chartInstances = [];
  let currentDashboardRoot = null;

  function destroyAllCharts() {
    while (chartInstances.length > 0) {
      const chart = chartInstances.pop();
      if (chart && typeof chart.destroy === 'function') {
        try {
          chart.destroy();
        } catch (e) {
          console.warn('[Dashboard] Error destruyendo gráfico:', e);
        }
      }
    }
  }

  function registerChart(chart) {
    if (chart) chartInstances.push(chart);
    return chart;
  }

  /* ---------------------------------------------------------------------------
   * 3. ESTILOS PROPIOS DEL DASHBOARD (inyectados, respeta estilos globales)
   * ------------------------------------------------------------------------ */

  const STYLE_ID = 'lf-dashboard-styles';

  function injectStyles() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }

    style.textContent = [
      /* Hero contextual */
      '.dash-hero{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:2px 0 6px}',
      '.dash-hero__badges{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px}',
      '.dash-hero__title{font-size:19px;font-weight:700;letter-spacing:-.02em;color:#0F172A;margin:0}',
      '.dash-hero__sub{margin-top:4px;font-size:12.5px;color:#64748B}',

      /* Barra de Filtros Sticky */
      '.dash-filter-bar{position:sticky;top:var(--topbar-h,78px);z-index:25;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 18px;margin:4px 0 16px 0;border-radius:14px;background:rgba(255,255,255,.94);backdrop-filter:saturate(180%) blur(12px);border:1px solid #CBD5E1;box-shadow:0 4px 16px -6px rgba(15,23,42,.08);transition:box-shadow .2s ease}',
      '.dash-filter-group{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '.dash-filter-label{font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#64748B;margin-right:2px}',
      '.dash-select{appearance:none;-webkit-appearance:none;padding:7px 28px 7px 12px;border-radius:8px;border:1px solid #CBD5E1;background:#FFF url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'12\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%2364748B\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'m6 9 6 6 6-6\'/%3E%3C/svg%3E") no-repeat right 10px center;color:#0F172A;font-size:12.5px;font-weight:500;outline:none;cursor:pointer;transition:border-color .15s ease,box-shadow .15s ease}',
      '.dash-select:focus{border-color:#1D4ED8;box-shadow:0 0 0 2px #DBEAFE}',
      '.dash-filter-chips{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
      '.dash-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:600;background:#EFF6FF;color:#1D4ED8;border:1px solid #DBEAFE}',
      '.dash-chip__remove{cursor:pointer;font-size:13px;line-height:1;opacity:.65;transition:opacity .15s ease}',
      '.dash-chip__remove:hover{opacity:1}',
      '.dash-filter-counter{font-size:12px;color:#64748B;font-weight:500;white-space:nowrap}',

      /* KPI Cards con Sparkline y Deltas */
      '.kpi-card__top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}',
      '.kpi-card__sparkline{width:86px;height:30px;flex-shrink:0;overflow:visible}',
      '.kpi-delta{display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:700;padding:2px 6px;border-radius:4px}',
      '.kpi-delta--up{background:#ECFDF5;color:#047857}',
      '.kpi-delta--down{background:#FEF2F2;color:#B91C1C}',
      '.kpi-delta--neutral{background:#F1F5F9;color:#64748B}',
      '.kpi-card__hint{margin-top:8px;font-size:11.5px;color:#94A3B8;line-height:1.45}',
      '.kpi-card__alerts{margin-top:10px;display:flex;gap:6px;flex-wrap:wrap}',

      /* Tarjetas de Gráficos */
      '.dash-card{background:#FFFFFF;border:1px solid #E2E8F0;border-radius:14px;box-shadow:0 1px 2px rgba(15,23,42,.05);display:flex;flex-direction:column;overflow:hidden;transition:box-shadow .2s ease,border-color .2s ease}',
      '.dash-card:hover{box-shadow:0 4px 20px -8px rgba(15,23,42,.15);border-color:#CBD5E1}',
      '.dash-card__head{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #E2E8F0;background:#FFF;flex-wrap:wrap;gap:8px}',
      '.dash-card__title-box{min-width:0}',
      '.dash-card__title{font-size:13.5px;font-weight:700;letter-spacing:-.005em;color:#0F172A;display:flex;align-items:center;gap:6px}',
      '.dash-card__subtitle{font-size:11.5px;color:#64748B;margin-top:2px}',
      '.dash-card__body{padding:16px 18px;position:relative;flex:1;min-height:0}',
      '.dash-card__foot{padding:11px 18px;border-top:1px solid #E2E8F0;background:#F8FAFC;font-size:11.5px;color:#64748B;line-height:1.5;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px}',

      /* Contenedores de gráficos fijos y responsivos */
      '.dash-chart-box{position:relative;width:100%;height:260px}',
      '.dash-chart-box--sm{height:220px}',
      '.dash-chart-box--lg{height:300px}',

      /* DSO Gauge Layout */
      '.dso-gauge-wrap{position:relative;height:220px;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-end}',
      '.dso-gauge-center{position:absolute;bottom:25px;left:50%;transform:translateX(-50%);text-align:center;pointer-events:none}',
      '.dso-gauge-center__num{font-size:27px;font-weight:800;color:#0F172A;line-height:1;letter-spacing:-.02em}',
      '.dso-gauge-center__label{font-size:11px;font-weight:600;color:#64748B;text-transform:uppercase;letter-spacing:.05em;margin-top:3px}',
      '.dso-buckets{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px;width:100%}',
      '.dso-bucket-card{padding:8px 10px;border-radius:8px;background:#F8FAFC;border:1px solid #E2E8F0;text-align:center}',
      '.dso-bucket-card__title{font-size:10.5px;font-weight:700;color:#64748B;text-transform:uppercase;letter-spacing:.04em}',
      '.dso-bucket-card__val{font-size:13px;font-weight:700;color:#0F172A;margin-top:3px;font-variant-numeric:tabular-nums}',

      /* Tabla Collapsible de Rentabilidad (<details>) */
      '.dash-details{border:1px solid #E2E8F0;border-radius:14px;background:#FFFFFF;overflow:hidden;box-shadow:0 1px 2px rgba(15,23,42,.05);margin-top:4px}',
      '.dash-details__summary{padding:14px 18px;font-size:13px;font-weight:600;color:#0F172A;cursor:pointer;display:flex;align-items:center;justify-content:space-between;user-select:none;background:#F8FAFC;transition:background .15s ease;border-bottom:1px solid transparent}',
      '.dash-details__summary:hover{background:#F1F5F9}',
      '.dash-details[open] .dash-details__summary{border-bottom-color:#E2E8F0;background:#FFFFFF}',
      '.dash-details__arrow{transition:transform .2s ease;color:#64748B}',
      '.dash-details[open] .dash-details__arrow{transform:rotate(90deg);color:#0F172A}',
      '.dash-details__content{padding:0}',

      /* Clientes Vampiro */
      '.vampire-row{background:linear-gradient(90deg,rgba(239,68,68,.05),transparent 75%)!important}',
      '.vampire-row td:first-child{border-left:3px solid #EF4444}',
      '.vampire-tag{display:inline-block;margin-left:8px;padding:1px 6px;font-size:9.5px;font-weight:700;letter-spacing:.06em;border-radius:4px;background:#FEF2F2;color:#B91C1C;border:1px solid #FECACA;text-transform:uppercase;vertical-align:middle}',

      /* Operaciones: Timeline y Alertas */
      '.op-alert-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:700}',
      '.op-alert-chip--danger{background:#FEF2F2;color:#B91C1C;border:1px solid #FECACA}',
      '.op-alert-chip--warning{background:#FFFBEB;color:#B45309;border:1px solid #FDE68A}',
      '.op-alert-chip--ok{background:#ECFDF5;color:#047857;border:1px solid #D1FAE5}',

      /* Nota al pie */
      '.panel-foot-note{padding:12px 18px;border-top:1px solid #E2E8F0;background:#F8FAFC;font-size:11.5px;color:#64748B;line-height:1.5}'
    ].join('');
  }

  /* ---------------------------------------------------------------------------
   * 4. HELPERS DE CÁLCULO Y FORMATO
   * ------------------------------------------------------------------------ */

  const fmtUSD = window.formatUSD || function (n) { return '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 }); };
  const fmtFecha = window.formatFecha || function (s) { return s || '—'; };
  const fmtFechaCorta = window.formatFechaCorta || function (s) {
    if (!s) return '—';
    const d = new Date(s + 'T00:00:00');
    return isNaN(d.getTime()) ? s : d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
  };

  const getFin = window.getCarpetaFinanzas || function () {
    return {
      honorarios: 0,
      totalGastosTerceros: 0,
      deficitProvision: 0,
      cajaComprometida: 0,
      margenNetoReal: 0,
      gastosExtras: [],
      totalGastosExtras: 0,
      gastosExtrasPendientes: 0,
      gastosExtrasRefacturados: 0,
      presupuestoTerceros: 0,
      provisionRecibida: 0,
      saldoAFavor: 0,
      cobertura: 1,
      pagosProveedor: 0
    };
  };

  // Escapa texto para insertarlo de forma segura en innerHTML
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Fecha local -> 'YYYY-MM-DD' (evita el desfase de toISOString() que usa UTC)
  function toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function getHoy() {
    if (AppStore.HOY) {
      const d = new Date(AppStore.HOY + 'T00:00:00');
      if (!isNaN(d.getTime())) return d;
    }
    return new Date();
  }

  function getHoyISO() {
    return toISODate(getHoy());
  }

  function addDays(date, n) {
    const d = new Date(date.getTime());
    d.setDate(d.getDate() + n);
    return d;
  }

  function getMesActualLabel() {
    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const d = getHoy();
    return meses[d.getMonth()] + ' ' + d.getFullYear();
  }

  function daysBetween(isoA, isoB) {
    const a = new Date(isoA + 'T00:00:00').getTime();
    const b = new Date(isoB + 'T00:00:00').getTime();
    if (isNaN(a) || isNaN(b)) return 0;
    return Math.round((b - a) / 86400000);
  }

  function sumBy(arr, key) {
    let total = 0;
    for (let i = 0; i < arr.length; i++) {
      total += Number(arr[i][key]) || 0;
    }
    return total;
  }

  function getCliente(id) {
    for (let i = 0; i < (AppStore.clientes || []).length; i++) {
      if (AppStore.clientes[i].id === id) return AppStore.clientes[i];
    }
    return null;
  }

  // Re-render diferido: evita destruir un Chart desde dentro de su propio handler
  function rerender() {
    setTimeout(function () {
      renderDashboard(currentDashboardRoot);
    }, 0);
  }

  /* ---------------------------------------------------------------------------
   * 5. GENERADOR DE SPARKLINE SVG (alto rendimiento, sin canvas)
   * ------------------------------------------------------------------------ */

  function renderSparklineSVG(points, color) {
    if (!points || points.length < 2) return '';
    const min = Math.min.apply(null, points);
    const max = Math.max.apply(null, points);
    const range = (max - min) || 1;
    const w = 84;
    const h = 28;
    const pad = 3;

    const coords = points.map(function (p, i) {
      const x = pad + (i / (points.length - 1)) * (w - 2 * pad);
      const y = h - pad - ((p - min) / range) * (h - 2 * pad);
      return [x.toFixed(1), y.toFixed(1)];
    });

    const linePath = 'M ' + coords.map(function (c) { return c.join(' '); }).join(' L ');
    const lastCoord = coords[coords.length - 1];
    const areaPath = linePath + ' L ' + lastCoord[0] + ' ' + (h - pad) + ' L ' + coords[0][0] + ' ' + (h - pad) + ' Z';
    const gradId = 'spk-' + Math.random().toString(36).substring(2, 8);

    return (
      '<svg class="kpi-card__sparkline" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.32" />' +
            '<stop offset="100%" stop-color="' + color + '" stop-opacity="0.0" />' +
          '</linearGradient>' +
        '</defs>' +
        '<path d="' + areaPath + '" fill="url(#' + gradId + ')" />' +
        '<path d="' + linePath + '" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />' +
        '<circle cx="' + lastCoord[0] + '" cy="' + lastCoord[1] + '" r="2.6" fill="' + color + '" />' +
      '</svg>'
    );
  }

  /* ---------------------------------------------------------------------------
   * 6. FILTRADO DE CARPETAS SEGÚN filterState
   * ------------------------------------------------------------------------ */

  function getFilteredCarpetas() {
    const hoyISO = getHoyISO();
    let list = (AppStore.carpetas || []).slice();

    // 1. Período
    if (filterState.periodo === 'mes_actual') {
      const mesActual = hoyISO.slice(0, 7); // 'YYYY-MM'
      list = list.filter(function (c) {
        const etaMes = c.eta && c.eta.slice(0, 7) === mesActual;
        const aperturaMes = c.fechaApertura && c.fechaApertura.slice(0, 7) === mesActual;
        const demMes = c.vencimientoDemurrage && c.vencimientoDemurrage.slice(0, 7) === mesActual;
        return etaMes || aperturaMes || demMes;
      });
    } else if (filterState.periodo === '30' || filterState.periodo === '60' || filterState.periodo === '90') {
      const maxDias = parseInt(filterState.periodo, 10);
      list = list.filter(function (c) {
        const dApertura = c.fechaApertura ? Math.abs(daysBetween(c.fechaApertura, hoyISO)) : 999;
        const dEta = c.eta ? Math.abs(daysBetween(hoyISO, c.eta)) : 999;
        return dApertura <= maxDias || dEta <= maxDias;
      });
    }

    // 2. Cliente
    if (filterState.clienteId && filterState.clienteId !== 'todos') {
      list = list.filter(function (c) {
        return c.clienteId === filterState.clienteId;
      });
    }

    // 3. Etapa
    if (filterState.etapa && filterState.etapa !== 'todas') {
      list = list.filter(function (c) {
        return c.etapa === filterState.etapa;
      });
    }

    return list;
  }

  /* ---------------------------------------------------------------------------
   * 7. FUNCIONES DE CÁLCULO REFACTORIZADAS (Aceptan lista de carpetas)
   * ------------------------------------------------------------------------ */

  // KPI 1 — Caja Propia Comprometida
  function calcCajaComprometida(carpetasList) {
    const list = carpetasList || getFilteredCarpetas();
    let total = 0;
    const detalle = [];

    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const f = getFin(c);
      if (f.cajaComprometida > 0) {
        total += f.cajaComprometida;
        detalle.push({
          codigo: c.codigo,
          monto: f.cajaComprometida,
          etapa: c.etapa,
          clienteId: c.clienteId
        });
      }
    }
    return { total: total, detalle: detalle, count: detalle.length };
  }

  // KPI 2 — Fugas por Gastos Extras sin Rendir
  function calcFugasExtras(carpetasList) {
    const list = carpetasList || getFilteredCarpetas();
    let total = 0;
    let refacturadoTotal = 0;
    const setCarpetas = {};
    const items = [];
    const porTipo = {};

    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const f = getFin(c);
      const extrasC = f.gastosExtras || [];
      for (let j = 0; j < extrasC.length; j++) {
        const g = extrasC[j];
        const monto = Number(g.monto) || 0;
        const concepto = g.concepto || 'Otro';

        if (!porTipo[concepto]) {
          porTipo[concepto] = { pendiente: 0, refacturado: 0, total: 0 };
        }
        porTipo[concepto].total += monto;

        if (!g.refacturado) {
          total += monto;
          porTipo[concepto].pendiente += monto;
          setCarpetas[c.codigo] = true;
          items.push({ codigo: c.codigo, concepto: concepto, monto: monto, clienteId: c.clienteId });
        } else {
          refacturadoTotal += monto;
          porTipo[concepto].refacturado += monto;
        }
      }
    }

    return {
      total: total,
      refacturadoTotal: refacturadoTotal,
      granTotal: total + refacturadoTotal,
      porTipo: porTipo,
      count: Object.keys(setCarpetas).length,
      carpetas: Object.keys(setCarpetas),
      items: items
    };
  }

  // KPI 3 — Margen Neto Real (Honorarios + FX)
  function calcMargenNeto(carpetasList) {
    const list = carpetasList || getFilteredCarpetas();
    const listIds = {};
    for (let i = 0; i < list.length; i++) listIds[list[i].id] = true;

    const honorarios = sumBy(list, 'honorarios');

    let fxGain = 0;
    const ops = AppStore.operacionesFX || [];
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      const spread = (Number(op.tcCobradoCliente) || 0) - (Number(op.tcReal) || 0);
      const gain = (Number(op.montoUSD) || 0) * spread;
      const vinculadas = op.carpetasVinculadas || [];

      if (!vinculadas.length) {
        if (list.length === (AppStore.carpetas || []).length) fxGain += gain;
        continue;
      }
      const matched = vinculadas.filter(function (cid) { return listIds[cid]; });
      if (matched.length > 0) {
        fxGain += (gain / vinculadas.length) * matched.length;
      }
    }

    let reembolsables = 0;
    for (let i = 0; i < list.length; i++) {
      const f = getFin(list[i]);
      reembolsables += f.totalGastosTerceros;
    }

    return {
      honorarios: honorarios,
      fxGain: fxGain,
      total: honorarios + fxGain,
      reembolsables: reembolsables
    };
  }

  // KPI 4 — DSO y Cartera Vencida
  function calcDSO(carpetasList) {
    const list = carpetasList || getFilteredCarpetas();
    const hoyISO = getHoyISO();

    const facturadas = [];
    const cerradas = [];

    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.etapa === 'Facturado') facturadas.push(c);
      else if (c.etapa === 'Cerrado / Pagado') cerradas.push(c);
    }

    const items = [];
    for (let i = 0; i < facturadas.length; i++) {
      const c = facturadas[i];
      const cli = getCliente(c.clienteId);
      const credito = cli ? cli.creditoDias : 30;
      const dias = Math.max(0, daysBetween(c.eta, hoyISO));
      const atraso = Math.max(0, dias - credito);
      const f = getFin(c);
      const monto = f.honorarios + f.totalGastosTerceros;
      items.push({
        codigo: c.codigo, clienteId: c.clienteId, eta: c.eta,
        dias: dias, credito: credito, atraso: atraso, monto: monto
      });
    }

    const cerradasItems = [];
    for (let i = 0; i < cerradas.length; i++) {
      const c = cerradas[i];
      const cli = getCliente(c.clienteId);
      const credito = cli ? cli.creditoDias : 30;
      const f = getFin(c);
      const monto = f.honorarios + f.totalGastosTerceros;
      cerradasItems.push({
        codigo: c.codigo, clienteId: c.clienteId, eta: c.eta,
        dias: credito, credito: credito, atraso: 0, monto: monto
      });
    }

    const todos = items.concat(cerradasItems);
    const dso = todos.length
      ? Math.round(todos.reduce(function (s, x) { return s + x.dias; }, 0) / todos.length)
      : 0;

    let porVencer = 0, vencidas30 = 0, vencidas = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.atraso === 0) porVencer += it.monto;
      else if (it.atraso <= 30) vencidas30 += it.monto;
      else vencidas += it.monto;
    }

    return {
      dso: dso,
      porVencer: porVencer,
      vencidas: vencidas,
      vencidas30: vencidas30,
      totalCartera: porVencer + vencidas30 + vencidas,
      items: items,
      cerradasItems: cerradasItems
    };
  }

  // Panel A — Cobertura de Caja Internacional (próximos 15 días)
  function calcCobertura15Dias(carpetasList) {
    const list = carpetasList || getFilteredCarpetas();
    const hoy = getHoy();
    const hoyISO = toISODate(hoy);
    const in15ISO = toISODate(addDays(hoy, 15));

    const grupos = {};
    const dayMap = {};

    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const etaOK = c.eta && c.eta >= hoyISO && c.eta <= in15ISO;
      const demOK = c.vencimientoDemurrage && c.vencimientoDemurrage >= hoyISO && c.vencimientoDemurrage <= in15ISO;
      if (!etaOK && !demOK) continue;

      const key = c.naviera || 'Otros';
      if (!grupos[key]) {
        grupos[key] = {
          naviera: key,
          compromiso: 0,
          provision: 0,
          carpetas: []
        };
      }
      grupos[key].compromiso += Number(c.pagosProveedorUSD) || 0;
      grupos[key].provision += Number(c.provisionRecibida) || 0;
      grupos[key].carpetas.push(c.codigo);

      // Agrupamiento por día
      const targetDate = demOK ? c.vencimientoDemurrage : c.eta;
      if (!dayMap[targetDate]) {
        dayMap[targetDate] = {
          date: targetDate,
          label: fmtFechaCorta(targetDate),
          compromiso: 0,
          provision: 0,
          carpetas: [],
          navieras: []
        };
      }
      dayMap[targetDate].compromiso += Number(c.pagosProveedorUSD) || 0;
      dayMap[targetDate].provision += Number(c.provisionRecibida) || 0;
      dayMap[targetDate].carpetas.push(c.codigo);
      if (c.naviera && dayMap[targetDate].navieras.indexOf(c.naviera) === -1) {
        dayMap[targetDate].navieras.push(c.naviera);
      }
    }

    const claves = Object.keys(grupos);
    const items = claves.map(function (k) {
      const g = grupos[k];
      const cobertura = g.compromiso > 0 ? Math.min(2, g.provision / g.compromiso) : (g.provision > 0 ? 2 : 1);
      return {
        naviera: g.naviera,
        compromiso: g.compromiso,
        provision: g.provision,
        carpetas: g.carpetas,
        cobertura: cobertura,
        gap: g.provision - g.compromiso
      };
    }).sort(function (a, b) { return b.compromiso - a.compromiso; });

    const byDay = Object.keys(dayMap).sort().map(function (k) { return dayMap[k]; });

    return { items: items, byDay: byDay, hoyISO: hoyISO, in15ISO: in15ISO };
  }

  // Panel B — Rentabilidad por cliente
  function calcRentabilidadCliente(carpetasList) {
    const list = carpetasList || getFilteredCarpetas();
    const listIds = {};
    for (let i = 0; i < list.length; i++) listIds[list[i].id] = true;

    // 1) FX por cliente para el set filtrado
    const fxPorCliente = {};
    const ops = AppStore.operacionesFX || [];
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      const spread = (Number(op.tcCobradoCliente) || 0) - (Number(op.tcReal) || 0);
      const gain = (Number(op.montoUSD) || 0) * spread;
      const vinculadas = op.carpetasVinculadas || [];
      if (!vinculadas.length) continue;
      const per = gain / vinculadas.length;
      for (let j = 0; j < vinculadas.length; j++) {
        const cid = vinculadas[j];
        if (listIds[cid]) {
          const c = (AppStore.carpetas || []).find(function (x) { return x.id === cid; });
          if (c) {
            fxPorCliente[c.clienteId] = (fxPorCliente[c.clienteId] || 0) + per;
          }
        }
      }
    }

    const hoyISO = getHoyISO();

    // 2) Clientes relevantes
    const relevantClients = (AppStore.clientes || []).filter(function (cli) {
      if (list.length === (AppStore.carpetas || []).length) return true;
      return list.some(function (c) { return c.clienteId === cli.id; });
    });

    const rows = relevantClients.map(function (cli) {
      const cs = list.filter(function (c) { return c.clienteId === cli.id; });

      let honorarios = 0;
      let fugs = 0;
      let caja = 0;
      let volumen = 0;
      let dsoSum = 0;
      let dsoCount = 0;

      for (let i = 0; i < cs.length; i++) {
        const c = cs[i];
        const f = getFin(c);
        honorarios += f.honorarios;
        fugs += f.gastosExtrasPendientes;
        caja += f.cajaComprometida;
        volumen += Number(c.valorFOB) || 0;

        if (c.etapa === 'Facturado') {
          dsoSum += Math.max(0, daysBetween(c.eta, hoyISO));
          dsoCount++;
        } else if (c.etapa === 'Cerrado / Pagado') {
          dsoSum += cli.creditoDias;
          dsoCount++;
        }
      }

      const fxGain = fxPorCliente[cli.id] || 0;
      const margenNeto = honorarios + fxGain - fugs;

      return {
        clienteId: cli.id,
        nombre: cli.nombreCorto || cli.nombre,
        nombreCompleto: cli.nombre,
        ruc: cli.ruc,
        carpetas: cs.length,
        volumen: volumen,
        honorarios: honorarios,
        fxGain: fxGain,
        fugs: fugs,
        margenNeto: margenNeto,
        caja: caja,
        dso: dsoCount ? Math.round(dsoSum / dsoCount) : cli.creditoDias
      };
    });

    // 3) Detección de vampiros
    let maxVol = 1, maxCaja = 1;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].volumen > maxVol) maxVol = rows[i].volumen;
      if (rows[i].caja > maxCaja) maxCaja = rows[i].caja;
    }

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const volScore = r.volumen / maxVol;
      const cajaScore = r.caja / maxCaja;
      const margenPct = r.volumen > 0 ? r.margenNeto / r.volumen : 0;
      const bajoMargen = margenPct < 0.02;
      const muchaCaja = cajaScore > 0.6;
      r.margenPct = margenPct;
      r.esVampiro = volScore > 0.5 && (muchaCaja || bajoMargen);
    }

    rows.sort(function (a, b) { return b.margenNeto - a.margenNeto; });

    return rows;
  }

  /* ---------------------------------------------------------------------------
   * 8. CÁLCULOS OPERACIONALES (Rol Operaciones)
   * ------------------------------------------------------------------------ */

  function calcCarpetasPorEtapa(carpetasList) {
    const list = carpetasList || getFilteredCarpetas();
    const etapas = AppStore.ETAPAS || [];
    return etapas.map(function (etapa) {
      const count = list.filter(function (c) { return c.etapa === etapa; }).length;
      const meta = (AppStore.ETAPA_META && AppStore.ETAPA_META[etapa]) || {};
      return {
        etapa: etapa,
        count: count,
        badge: meta.badge || 'slate'
      };
    });
  }

  function calcEtasProximos(carpetasList) {
    const list = carpetasList || getFilteredCarpetas();
    const hoy = getHoy();
    const hoyISO = toISODate(hoy);
    const in15ISO = toISODate(addDays(hoy, 15));

    const items = [];
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.eta && c.eta >= hoyISO && c.eta <= in15ISO) {
        const cli = getCliente(c.clienteId);
        items.push({
          codigo: c.codigo,
          clienteId: c.clienteId,
          cliente: cli ? cli.nombreCorto : '—',
          eta: c.eta,
          dias: daysBetween(hoyISO, c.eta),
          naviera: c.naviera,
          via: c.via,
          contenedor: c.contenedor,
          bl_awb: c.bl_awb
        });
      }
    }
    items.sort(function (a, b) { return a.dias - b.dias; });
    return items;
  }

  function calcDemurragePorVencer(carpetasList) {
    const list = carpetasList || getFilteredCarpetas();
    const hoyISO = getHoyISO();

    const items = [];
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.vencimientoDemurrage) {
        const dias = daysBetween(hoyISO, c.vencimientoDemurrage);
        const cli = getCliente(c.clienteId);
        items.push({
          codigo: c.codigo,
          clienteId: c.clienteId,
          cliente: cli ? cli.nombreCorto : '—',
          vencimiento: c.vencimientoDemurrage,
          dias: dias,
          naviera: c.naviera,
          contenedor: c.contenedor,
          bl_awb: c.bl_awb,
          urgencia: dias < 0 ? 'vencido' : (dias <= 2 ? 'critico' : (dias <= 5 ? 'advertencia' : 'ok'))
        });
      }
    }
    items.sort(function (a, b) { return a.dias - b.dias; });
    return items;
  }

  /* ---------------------------------------------------------------------------
   * 9. COMPONENTES HTML — HERO Y FILTROS
   * ------------------------------------------------------------------------ */

  function renderHero(isOps, list) {
    return (
      '<div class="dash-hero">' +
        '<div>' +
          '<h2 class="dash-hero__title">' +
            (isOps ? 'Control operativo de tráfico y arribos' : 'Pulso financiero de la operación') +
          '</h2>' +
        '</div>' +
      '</div>'
    );
  }

  function renderFilterBar(isOps, list) {
    const globalCarpetas = AppStore.carpetas || [];
    const isFilterActive = filterState.periodo !== 'todos' ||
                           filterState.clienteId !== 'todos' ||
                           filterState.etapa !== 'todas';

    // Generar opciones de clientes
    let clienteOpts = '<option value="todos"' + (filterState.clienteId === 'todos' ? ' selected' : '') + '>Todos los clientes</option>';
    const clientes = AppStore.clientes || [];
    for (let i = 0; i < clientes.length; i++) {
      const cli = clientes[i];
      const sel = filterState.clienteId === cli.id ? ' selected' : '';
      clienteOpts += '<option value="' + esc(cli.id) + '"' + sel + '>' + esc(cli.nombreCorto || cli.nombre) + '</option>';
    }

    // Generar opciones de etapa
    let etapaOpts = '<option value="todas"' + (filterState.etapa === 'todas' ? ' selected' : '') + '>Todas las etapas</option>';
    const etapas = AppStore.ETAPAS || [];
    for (let i = 0; i < etapas.length; i++) {
      const et = etapas[i];
      const sel = filterState.etapa === et ? ' selected' : '';
      etapaOpts += '<option value="' + esc(et) + '"' + sel + '>' + esc(et) + '</option>';
    }

    // Generar chips de filtros activos
    let chipsHtml = '';
    if (filterState.periodo !== 'todos') {
      const pLabel = filterState.periodo === 'mes_actual' ? 'Mes actual' : 'Últimos ' + filterState.periodo + 'd';
      chipsHtml += '<span class="dash-chip">' + pLabel + ' <span class="dash-chip__remove" data-clear="periodo">✕</span></span>';
    }
    if (filterState.clienteId !== 'todos') {
      const cObj = getCliente(filterState.clienteId);
      chipsHtml += '<span class="dash-chip">' + esc(cObj ? (cObj.nombreCorto || cObj.nombre) : filterState.clienteId) + ' <span class="dash-chip__remove" data-clear="clienteId">✕</span></span>';
    }
    if (filterState.etapa !== 'todas') {
      chipsHtml += '<span class="dash-chip">' + esc(filterState.etapa) + ' <span class="dash-chip__remove" data-clear="etapa">✕</span></span>';
    }

    return (
      '<div class="dash-filter-bar" id="dash-filter-bar">' +
        '<div class="dash-filter-group">' +
          '<span class="dash-filter-label">Filtros:</span>' +

          // Período
          '<select id="dash-filter-periodo" class="dash-select" aria-label="Filtrar por período">' +
            '<option value="todos"' + (filterState.periodo === 'todos' ? ' selected' : '') + '>Período: Todo</option>' +
            '<option value="mes_actual"' + (filterState.periodo === 'mes_actual' ? ' selected' : '') + '>Mes actual (' + getMesActualLabel() + ')</option>' +
            '<option value="30"' + (filterState.periodo === '30' ? ' selected' : '') + '>Últimos 30 días</option>' +
            '<option value="60"' + (filterState.periodo === '60' ? ' selected' : '') + '>Últimos 60 días</option>' +
            '<option value="90"' + (filterState.periodo === '90' ? ' selected' : '') + '>Últimos 90 días</option>' +
          '</select>' +

          // Cliente
          '<select id="dash-filter-cliente" class="dash-select" aria-label="Filtrar por cliente">' +
            clienteOpts +
          '</select>' +

          // Etapa
          '<select id="dash-filter-etapa" class="dash-select" aria-label="Filtrar por etapa">' +
            etapaOpts +
          '</select>' +

          // Limpiar
          (isFilterActive
            ? '<button type="button" class="btn btn--sm btn--ghost" id="dash-filter-clear" style="color:#B91C1C;font-weight:700">✕ Limpiar</button>'
            : '') +

        '</div>' +

        '<div class="dash-filter-group">' +
          chipsHtml +
          '<span class="dash-filter-counter">' +
            'Mostrando <strong>' + list.length + '</strong> de ' + globalCarpetas.length + ' carpetas' +
          '</span>' +
        '</div>' +
      '</div>'
    );
  }

  /* ---------------------------------------------------------------------------
   * 10. COMPONENTES HTML — KPIS FINANCIEROS Y OPERACIONALES
   * ------------------------------------------------------------------------ */

  function renderKpisFinanzas(caja, extras, margen, dso) {
    // Sparklines (series de ejemplo + valor actual; reemplazar por histórico real)
    const spkCaja = renderSparklineSVG([5600, 5200, 4800, 5100, 4650, caja.total], '#EF4444');
    const spkExtras = renderSparklineSVG([1200, 950, 820, 920, 800, extras.total], '#F59E0B');
    const spkMargen = renderSparklineSVG([4100, 4600, 5300, 5900, 6800, margen.total], '#10B981');
    const spkDso = renderSparklineSVG([45, 42, 40, 39, 41, dso.dso], '#3B82F6');

    // Chips de carpetas con caja comprometida
    let chipsCaja = '';
    for (let i = 0; i < Math.min(3, caja.detalle.length); i++) {
      const d = caja.detalle[i];
      chipsCaja += '<span class="pill" title="' + esc(d.etapa) + '">' + esc(d.codigo) + '</span>';
    }
    if (caja.detalle.length > 3) {
      chipsCaja += '<span class="pill">+' + (caja.detalle.length - 3) + '</span>';
    }

    // Chips de fugas extras
    let chipsExtras = '';
    for (let i = 0; i < Math.min(2, extras.items.length); i++) {
      const it = extras.items[i];
      chipsExtras += '<span class="pill" title="' + esc(it.concepto) + '">' + esc(it.codigo) + ' · ' + fmtUSD(it.monto) + '</span>';
    }

    return (
      '<div class="grid grid--4">' +

        // KPI 1: Caja Comprometida
        '<article class="kpi-card kpi-card--red">' +
          '<div class="kpi-card__top">' +
            '<div class="kpi-card__label">Caja Propia Comprometida</div>' +
            spkCaja +
          '</div>' +
          '<div class="kpi-card__value text-red">' + fmtUSD(caja.total) + '</div>' +
          '<div class="kpi-card__meta">' +
            '<span class="kpi-delta kpi-delta--down">▲ +12%</span>' +
        '</article>' +

        // KPI 2: Fugas Gastos Extras
        '<article class="kpi-card kpi-card--amber">' +
          '<div class="kpi-card__top">' +
            '<div class="kpi-card__label">Gastos Extras</div>' +
            spkExtras +
          '</div>' +
          '<div class="kpi-card__value' + (extras.total > 0 ? ' text-red' : '') + '">' + fmtUSD(extras.total) + '</div>' +
          '<div class="kpi-card__meta">' +
            '<span class="kpi-delta kpi-delta--up">▼ -8.5%</span>' +
        '</article>' +

        // KPI 3: Margen Neto Real
        '<article class="kpi-card kpi-card--blue">' +
          '<div class="kpi-card__top">' +
            '<div class="kpi-card__label">Margen Neto Real</div>' +
            spkMargen +
          '</div>' +
          '<div class="kpi-card__value">' + fmtUSD(margen.total) + '</div>' +
          '<div class="kpi-card__meta">' +
            '<span class="kpi-delta kpi-delta--up">▲ +15.3%</span>' +
          '</div>' +
        '</article>' +

        // KPI 4: DSO Cartera
        '<article class="kpi-card kpi-card--amber">' +
          '<div class="kpi-card__top">' +
            '<div class="kpi-card__label">Plazo medio de cobro</div>' +
            spkDso +
          '</div>' +
          '<div class="kpi-card__value">' + dso.dso +
            '<span style="font-size:14px;font-weight:500;color:#94A3B8;margin-left:4px">días</span>' +
          '</div>' +
          '<div class="kpi-card__meta">' +
            '<span class="kpi-delta kpi-delta--up">▼ -4d</span>' +
          '</div>' +
        '</article>' +

      '</div>'
    );
  }

  function renderKpisOperaciones(list, etas, demurrage) {
    const spkActivas = renderSparklineSVG([5, 6, 6, 7, 8, list.length], '#3B82F6');
    const spkTransito = renderSparklineSVG([2, 3, 4, 3, 4, 4], '#F59E0B');
    const spkEtas = renderSparklineSVG([1, 2, 2, 3, etas.length], '#10B981');
    const spkDem = renderSparklineSVG([1, 1, 2, 2, demurrage.length], '#EF4444');

    const enAduana = list.filter(function (c) { return c.etapa === 'En Aduana'; }).length;
    const enTransito = list.filter(function (c) { return c.etapa === 'En Tránsito'; }).length;
    const demCriticos = demurrage.filter(function (d) { return d.dias <= 2; }).length;

    return (
      '<div class="grid grid--4">' +

        '<article class="kpi-card kpi-card--blue">' +
          '<div class="kpi-card__top">' +
            '<div class="kpi-card__label">Operaciones en ejecución</div>' +
            spkActivas +
          '</div>' +
          '<div class="kpi-card__value">' + list.length + '</div>' +
          '<div class="kpi-card__meta">' +
            '<span class="kpi-delta kpi-delta--neutral">' + 
          '</div>' +
        '</article>' +

        '<article class="kpi-card kpi-card--amber">' +
          '<div class="kpi-card__top">' +
            '<div class="kpi-card__label">En Aduana</div>' +
            spkTransito +
          '</div>' +
          '<div class="kpi-card__value text-amber">' + enAduana + '</div>' +
          '<div class="kpi-card__meta"></div>' +
        '</article>' +

        '<article class="kpi-card kpi-card--green">' +
          '<div class="kpi-card__top">' +
            '<div class="kpi-card__label">ETAs Próximos 15 Días</div>' +
            spkEtas +
          '</div>' +
          '<div class="kpi-card__value text-green">' + etas.length + '</div>' +
          '<div class="kpi-card__meta"></div>' +
        '</article>' +

        '<article class="kpi-card kpi-card--red">' +
          '<div class="kpi-card__top">' +
            '<div class="kpi-card__label">Sobrestadía por Vencer</div>' +
            spkDem +
          '</div>' +
          '<div class="kpi-card__value text-red">' + demurrage.length + '</div>' +
          '<div class="kpi-card__meta">' +
          '</div>' +
        '</article>' +

      '</div>'
    );
  }

  /* ---------------------------------------------------------------------------
   * 11. COMPONENTES HTML — LAYOUT DE GRÁFICOS Y TABLAS
   * ------------------------------------------------------------------------ */

  function renderChartsFinanzas() {
    return (
      // Fila 1 de gráficos: Cobertura 15 días + Rentabilidad por cliente
      '<div class="grid grid--2">' +

        // Gráfico 1: Cobertura 15 días
        '<section class="dash-card">' +
          '<header class="dash-card__head">' +
            '<div class="dash-card__title-box">' +
              '<h3 class="dash-card__title">Cobertura de Caja Internacional (15 días)</h3>' +
              '<p class="dash-card__subtitle">Compromiso a navieras vs. provisión recaudada por fecha</p>' +
            '</div>' +
          '</header>' +
          '<div class="dash-card__body">' +
            '<div class="dash-chart-box">' +
              '<canvas id="chart-cobertura"></canvas>' +
            '</div>' +
          '</div>' +
        '</section>' +

        // Gráfico 2: Rentabilidad por Cliente
        '<section class="dash-card">' +
          '<header class="dash-card__head">' +
            '<div class="dash-card__title-box">' +
              '<h3 class="dash-card__title">Rentabilidad por Cliente</h3>' +
              '<p class="dash-card__subtitle">Margen neto real</p>' +
            '</div>' +
          '</header>' +
          '<div class="dash-card__body">' +
            '<div class="dash-chart-box">' +
              '<canvas id="chart-rentabilidad"></canvas>' +
            '</div>' +
          '</div>' +
        '</section>' +

      '</div>' +

      // Fila 2 de gráficos: Fugas (Doughnut) + Carpetas por etapa (Bar) + DSO Gauge
      '<div class="grid grid--3">' +

        // Gráfico 3: Fugas por Gasto Extra
        '<section class="dash-card">' +
          '<header class="dash-card__head">' +
            '<div class="dash-card__title-box">' +
              '<h3 class="dash-card__title">Sobrecostos Operativos</h3>' +
            '</div>' +
          '</header>' +
          '<div class="dash-card__body">' +
            '<div class="dash-chart-box">' +
              '<canvas id="chart-fugas"></canvas>' +
            '</div>' +
          '</div>' +
        '</section>' +

        // Gráfico 4: Carpetas por Etapa
        '<section class="dash-card">' +
          '<header class="dash-card__head">' +
            '<div class="dash-card__title-box">' +
              '<h3 class="dash-card__title">proyectos por Etapa</h3>' +
            '</div>' +
          '</header>' +
          '<div class="dash-card__body">' +
            '<div class="dash-chart-box">' +
              '<canvas id="chart-etapas"></canvas>' +
            '</div>' +
          '</div>' +
        '</section>' +

        // Gráfico 5: DSO y Cartera Vencida (Gauge Doughnut)
        '<section class="dash-card">' +
          '<header class="dash-card__head">' +
            '<div class="dash-card__title-box">' +
              '<h3 class="dash-card__title">Distribución de tramos por vencer</h3>' +
            '</div>' +
          '</header>' +
          '<div class="dash-card__body">' +
            '<div class="dso-gauge-wrap">' +
              '<div style="position:relative;width:100%;height:150px">' +
                '<canvas id="chart-dso"></canvas>' +
              '</div>' +
              '<div class="dso-gauge-center" id="dso-gauge-center">' +
                '<div class="dso-gauge-center__num" id="dso-center-num">0d</div>' +
                '<div class="dso-gauge-center__label">Plazo Medio</div>' +
              '</div>' +
            '</div>' +
            '<div class="dso-buckets" id="dso-buckets-container"></div>' +
          '</div>' +
        '</section>' +

      '</div>'
    );
  }

  function renderTableRentabilidad(clientes) {
    const rowsHtml = clientes.map(function (r) {
      const margenClass = r.margenNeto < 0 ? 'text-red' : '';
      return (
        '<tr class="' + (r.esVampiro ? 'vampire-row' : '') + '">' +
          '<td>' +
            '<span class="table__primary">' + esc(r.nombre) +
              (r.esVampiro ? '<span class="vampire-tag">vampiro</span>' : '') +
            '</span>' +
            '<span class="table__secondary">' + esc(r.ruc) + '</span>' +
          '</td>' +
          '<td class="num">' + r.carpetas + '</td>' +
          '<td class="num">' + fmtUSD(r.volumen) + '</td>' +
          '<td class="num ' + margenClass + '">' + fmtUSD(r.margenNeto) + '</td>' +
          '<td class="num">' + r.dso + 'd</td>' +
          '<td class="num">' + fmtUSD(r.caja) + '</td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<details class="dash-details">' +
        '<summary class="dash-details__summary">' +
          '<div class="row" style="gap:10px">' +
            '<svg class="dash-details__arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>' +
            '<span>Ver detalle de rentabilidad</span>' +
          '</div>' +
          '<span class="badge badge--slate">' + clientes.length + ' cliente' + (clientes.length !== 1 ? 's' : '') + '</span>' +
        '</summary>' +
        '<div class="dash-details__content">' +
          '<div class="table-wrap">' +
            '<table class="table table--compact">' +
              '<thead>' +
                '<tr>' +
                  '<th>Cliente</th>' +
                  '<th class="num">Carpetas</th>' +
                  '<th class="num">Volumen FOB</th>' +
                  '<th class="num">Margen neto</th>' +
                  '<th class="num">DSO</th>' +
                  '<th class="num">Caja financiada</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody>' +
                (rowsHtml || '<tr><td colspan="6" style="text-align:center;padding:16px;color:#94A3B8">Sin datos para los filtros seleccionados</td></tr>') +
              '</tbody>' +
            '</table>' +
          '</div>' +
          '<div class="panel-foot-note">' +
            'Margen neto = honorarios + FX prorrateado − gastos extras sin refacturar. ' +
            'Caja financiada = déficit de provisión acumulado por cliente.' +
          '</div>' +
        '</div>' +
      '</details>'
    );
  }

  function renderChartsOperaciones() {
    return (
      '<div class="grid grid--2">' +

        // Gráfico Operaciones 1: Carpetas por etapa
        '<section class="dash-card">' +
          '<header class="dash-card__head">' +
            '<div class="dash-card__title-box">' +
              '<h3 class="dash-card__title">Distribución por Etapa</h3>' +
              '<p class="dash-card__subtitle">Carpetas en curso por estado del despacho · Clic para filtrar</p>' +
            '</div>' +
          '</header>' +
          '<div class="dash-card__body">' +
            '<div class="dash-chart-box">' +
              '<canvas id="chart-op-etapas"></canvas>' +
            '</div>' +
          '</div>' +
        '</section>' +

        // Gráfico Operaciones 2: Demurrage por vencer
        '<section class="dash-card">' +
          '<header class="dash-card__head">' +
            '<div class="dash-card__title-box">' +
              '<h3 class="dash-card__title">Alertas de Sobrestadía</h3>' +
              '<p class="dash-card__subtitle">Días restantes de contenedor libre antes de penalidades</p>' +
            '</div>' +
          '</header>' +
          '<div class="dash-card__body">' +
            '<div class="dash-chart-box">' +
              '<canvas id="chart-op-demurrage"></canvas>' +
            '</div>' +
          '</div>' +
        '</section>' +

      '</div>' +

      // Fila 2: Arribos programados (ETAs 15 días)
      '<div class="grid grid--1">' +
        '<section class="dash-card">' +
          '<header class="dash-card__head">' +
            '<div class="dash-card__title-box">' +
              '<h3 class="dash-card__title">Calendario de Arribos</h3>' +
              '<p class="dash-card__subtitle">Próximos 15 días · días restantes hasta el arribo</p>' +
            '</div>' +
          '</header>' +
          '<div class="dash-card__body">' +
            '<div id="timeline-op-etas" class="etas-tl"></div>' +
          '</div>' +
        '</section>' +
      '</div>'
    );
  } // <-- FIX: faltaba esta llave de cierre

  function renderTableOperaciones(list) {
    const rowsHtml = list.map(function (c) {
      const cli = getCliente(c.clienteId);
      const meta = (AppStore.ETAPA_META && AppStore.ETAPA_META[c.etapa]) || { badge: 'slate' };
      return (
        '<tr>' +
          '<td>' +
            '<span class="table__primary">' + esc(c.codigo) + '</span>' +
            '<span class="table__secondary">' + esc(c.bl_awb || '—') + '</span>' +
          '</td>' +
          '<td>' +
            '<span>' + esc(cli ? cli.nombreCorto : '—') + '</span>' +
          '</td>' +
          '<td>' +
            '<span class="badge badge--' + esc(meta.badge) + ' badge--dot">' + esc(c.etapa) + '</span>' +
          '</td>' +
          '<td>' + fmtFecha(c.eta) + '</td>' +
          '<td>' + (c.vencimientoDemurrage ? fmtFecha(c.vencimientoDemurrage) : '—') + '</td>' +
          '<td>' + esc(c.naviera || '—') + '</td>' +
          '<td>' + esc(c.contenedor || '—') + '</td>' +
        '</tr>'
      );
    }).join('');

    return (
      '<details class="dash-details">' +
        '<summary class="dash-details__summary">' +
          '<div class="row" style="gap:10px">' +
            '<svg class="dash-details__arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>' +
            '<span>Ver detalle operativo de despachos y BLs</span>' +
          '</div>' +
          '<span class="badge badge--slate">' + list.length + ' carpeta' + (list.length !== 1 ? 's' : '') + '</span>' +
        '</summary>' +
        '<div class="dash-details__content">' +
          '<div class="table-wrap">' +
            '<table class="table table--compact">' +
              '<thead>' +
                '<tr>' +
                  '<th>Carpeta / BL</th>' +
                  '<th>Cliente</th>' +
                  '<th>Etapa</th>' +
                  '<th>ETA</th>' +
                  '<th>Sobrestadía</th>' +
                  '<th>Naviera / Línea</th>' +
                  '<th>Contenedor</th>' +
                '</tr>' +
              '</thead>' +
              '<tbody>' +
                (rowsHtml || '<tr><td colspan="7" style="text-align:center;padding:16px;color:#94A3B8">Sin despachos para los filtros seleccionados</td></tr>') +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>' +
      '</details>'
    );
  }

  /* ---------------------------------------------------------------------------
   * 12. INSTANCIACIÓN DE GRÁFICOS CHART.JS
   * ------------------------------------------------------------------------ */

  function initChartsFinanzas(list, caja, extras, margen, dso, cobertura, clientes) {
    const ChartClass = window.Chart;
    if (!ChartClass) {
      console.warn('[view-dashboard] Chart.js no cargado en window.Chart');
      return;
    }

    // Configuración tipográfica de Inter
    ChartClass.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ChartClass.defaults.color = '#64748B';

    // 1. Chart Cobertura 15 Días (barras agrupadas: Compromiso vs Provisión por día)
    const ctxCob = document.getElementById('chart-cobertura');
    if (ctxCob) {
      const byDay = cobertura.byDay || [];
      const labelsCob = byDay.map(function (d) { return d.label; });
      const compData = byDay.map(function (d) { return d.compromiso; });
      const provData = byDay.map(function (d) { return d.provision; });

      registerChart(new ChartClass(ctxCob, {
        type: 'bar',
        data: {
          labels: labelsCob.length ? labelsCob : ['Sin vencimientos'],
          datasets: [
            {
              label: 'Compromiso pago navieras',
              data: compData.length ? compData : [0],
              backgroundColor: '#EF4444',
              borderRadius: 5
            },
            {
              label: 'Provisión recibida',
              data: provData.length ? provData : [0],
              backgroundColor: '#10B981',
              borderRadius: 5
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 400 },
          plugins: {
            legend: {
              position: 'top',
              labels: { boxWidth: 12, font: { size: 11, weight: '600' }, color: '#0F172A' }
            },
            tooltip: {
              backgroundColor: '#0F172A',
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                label: function (ctx) {
                  return ctx.dataset.label + ': ' + fmtUSD(ctx.raw);
                },
                afterBody: function (ctxItems) {
                  if (!ctxItems.length) return '';
                  const idx = ctxItems[0].dataIndex;
                  const item = byDay[idx];
                  if (!item) return '';
                  return 'Carpetas: ' + item.carpetas.join(', ') + '\nLíneas: ' + item.navieras.join(', ');
                }
              }
            }
          },
          scales: {
            x: {
              grid: { display: false }
            },
            y: {
              beginAtZero: true,
              grid: { color: '#F1F5F9' },
              ticks: {
                callback: function (val) { return fmtUSD(val); }
              }
            }
          }
        }
      }));
    }

    // 2. Chart Rentabilidad por Cliente (Horizontal Bar, ordenada)
    const ctxRent = document.getElementById('chart-rentabilidad');
    if (ctxRent) {
      const labelsCli = clientes.map(function (c) { return c.nombre; });
      const dataMargen = clientes.map(function (c) { return c.margenNeto; });
      const colorsRent = clientes.map(function (c) { return c.esVampiro ? '#EF4444' : '#1E3A8A'; });

      registerChart(new ChartClass(ctxRent, {
        type: 'bar',
        data: {
          labels: labelsCli.length ? labelsCli : ['Sin clientes'],
          datasets: [{
            label: 'Margen Neto Real',
            data: dataMargen.length ? dataMargen : [0],
            backgroundColor: colorsRent.length ? colorsRent : ['#1E3A8A'],
            borderRadius: 6
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 400 },
          onClick: function (evt, elements) {
            if (!elements || !elements.length) return;
            const idx = elements[0].index;
            const target = clientes[idx];
            if (target && target.clienteId) {
              filterState.clienteId = (filterState.clienteId === target.clienteId) ? 'todos' : target.clienteId;
              rerender();
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0F172A',
              padding: 10,
              cornerRadius: 8,
              callbacks: {
                label: function (ctx) {
                  const cli = clientes[ctx.dataIndex];
                  let s = 'Margen neto: ' + fmtUSD(ctx.raw);
                  if (cli && cli.esVampiro) s += ' (Cliente vampiro)';
                  return s;
                },
                afterBody: function (ctxItems) {
                  if (!ctxItems.length) return '';
                  const cli = clientes[ctxItems[0].dataIndex];
                  if (!cli) return '';
                  return 'Volumen FOB: ' + fmtUSD(cli.volumen) +
                         '\nCaja propia financiada: ' + fmtUSD(cli.caja) +
                         '\nDSO promedio: ' + cli.dso + ' días';
                }
              }
            }
          },
          scales: {
            x: {
              grid: { color: '#F1F5F9' },
              ticks: { callback: function (val) { return fmtUSD(val); } }
            },
            y: {
              grid: { display: false },
              ticks: { font: { weight: '600' } }
            }
          }
        }
      }));
    }

    // 3. Chart Fugas por Gasto Extra (Doughnut)
    const ctxFugas = document.getElementById('chart-fugas');
    if (ctxFugas) {
      const fugasData = [];
      const fugasLabels = [];
      const fugasColors = [];

      const pTipos = extras.porTipo || {};
      const tKeys = Object.keys(pTipos);

      for (let i = 0; i < tKeys.length; i++) {
        const k = tKeys[i];
        const val = pTipos[k];
        if (val.pendiente > 0) {
          fugasLabels.push(k + ' (Fuga activa)');
          fugasData.push(val.pendiente);
          fugasColors.push(k.toLowerCase().indexOf('demurrage') !== -1 ? '#EF4444' : '#F59E0B');
        }
      }

      if (extras.refacturadoTotal > 0) {
        fugasLabels.push('Extras Refacturados');
        fugasData.push(extras.refacturadoTotal);
        fugasColors.push('#10B981');
      }

      if (!fugasData.length) {
        fugasLabels.push('Sin gastos extras');
        fugasData.push(1);
        fugasColors.push('#E2E8F0');
      }

      registerChart(new ChartClass(ctxFugas, {
        type: 'doughnut',
        data: {
          labels: fugasLabels,
          datasets: [{
            data: fugasData,
            backgroundColor: fugasColors,
            borderWidth: 2,
            borderColor: '#FFFFFF'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '66%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { boxWidth: 10, font: { size: 10.5, weight: '500' } }
            },
            tooltip: {
              backgroundColor: '#0F172A',
              callbacks: {
                label: function (ctx) {
                  // Si es el placeholder "Sin gastos extras" no mostrar monto falso
                  if (ctx.label === 'Sin gastos extras') return ctx.label;
                  return ctx.label + ': ' + fmtUSD(ctx.raw);
                }
              }
            }
          }
        }
      }));
    }

    // 4. Chart Carpetas por Etapa (Bar)
    const ctxEtapas = document.getElementById('chart-etapas');
    if (ctxEtapas) {
      const etapas = AppStore.ETAPAS || [];
      const counts = etapas.map(function (et) {
        return list.filter(function (c) { return c.etapa === et; }).length;
      });
      const stageColors = ['#94A3B8', '#3B82F6', '#F59E0B', '#8B5CF6', '#0D9488', '#10B981'];
      const shortLabels = ['Apertura', 'Tránsito', 'Aduana', 'Por Rendir', 'Facturado', 'Cerrado'];

      registerChart(new ChartClass(ctxEtapas, {
        type: 'bar',
        data: {
          labels: etapas.map(function (et, i) { return shortLabels[i] || et; }),
          datasets: [{
            label: 'Carpetas',
            data: counts,
            backgroundColor: stageColors,
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 400 },
          onClick: function (evt, elements) {
            if (!elements || !elements.length) return;
            const idx = elements[0].index;
            const stageName = etapas[idx];
            if (stageName) {
              filterState.etapa = (filterState.etapa === stageName) ? 'todas' : stageName;
              rerender();
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0F172A',
              callbacks: {
                title: function (items) {
                  return etapas[items[0].dataIndex] || '';
                },
                label: function (ctx) {
                  return ctx.raw + ' carpeta' + (ctx.raw !== 1 ? 's' : '');
                }
              }
            }
          },
          scales: {
            x: { grid: { display: false } },
            y: {
              grid: { color: '#F1F5F9' },
              ticks: { precision: 0 }
            }
          }
        }
      }));
    }

    // 5. Chart DSO y Cartera Vencida (Gauge-like Doughnut)
    const ctxDSO = document.getElementById('chart-dso');
    if (ctxDSO) {
      const pVencer = dso.porVencer || 0;
      const v30 = dso.vencidas30 || 0;
      const vMas = dso.vencidas || 0;
      const hasCartera = (pVencer + v30 + vMas) > 0;

      const gaugeData = hasCartera ? [pVencer, v30, vMas] : [1];
      const gaugeColors = hasCartera ? ['#10B981', '#F59E0B', '#EF4444'] : ['#E2E8F0'];
      const gaugeLabels = hasCartera ? ['Por vencer', 'Vencido 1-30d', 'Vencido >30d'] : ['Sin cartera pendiente'];

      registerChart(new ChartClass(ctxDSO, {
        type: 'doughnut',
        data: {
          labels: gaugeLabels,
          datasets: [{
            data: gaugeData,
            backgroundColor: gaugeColors,
            borderWidth: 2,
            borderColor: '#FFFFFF'
          }]
        },
        options: {
          circumference: 180,
          rotation: -90,
          responsive: true,
          maintainAspectRatio: false,
          cutout: '72%',
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0F172A',
              callbacks: {
                label: function (ctx) {
                  if (!hasCartera) return ctx.label;
                  return ctx.label + ': ' + fmtUSD(ctx.raw);
                }
              }
            }
          }
        }
      }));

      // Inyectar datos en el centro del gauge y buckets inferiores
      const centerEl = document.getElementById('dso-center-num');
      if (centerEl) centerEl.textContent = dso.dso + 'd';

      const bucketsEl = document.getElementById('dso-buckets-container');
      if (bucketsEl) {
        bucketsEl.innerHTML = (
          '<div class="dso-bucket-card">' +
            '<div class="dso-bucket-card__title">Por vencer</div>' +
            '<div class="dso-bucket-card__val text-green">' + fmtUSD(pVencer) + '</div>' +
          '</div>' +
          '<div class="dso-bucket-card">' +
            '<div class="dso-bucket-card__title">1–30d</div>' +
            '<div class="dso-bucket-card__val text-amber">' + fmtUSD(v30) + '</div>' +
          '</div>' +
          '<div class="dso-bucket-card">' +
            '<div class="dso-bucket-card__title">+30d</div>' +
            '<div class="dso-bucket-card__val text-red">' + fmtUSD(vMas) + '</div>' +
          '</div>'
        );
      }
    }
  }

  function initChartsOperaciones(list, etas, demurrage) {
    const ChartClass = window.Chart;
    if (!ChartClass) return;

    // 1. Chart Etapas Operaciones (Bar)
    const ctxOpEtapas = document.getElementById('chart-op-etapas');
    if (ctxOpEtapas) {
      const etapas = AppStore.ETAPAS || [];
      const counts = etapas.map(function (et) {
        return list.filter(function (c) { return c.etapa === et; }).length;
      });
      const stageColors = ['#94A3B8', '#3B82F6', '#F59E0B', '#8B5CF6', '#0D9488', '#10B981'];

      registerChart(new ChartClass(ctxOpEtapas, {
        type: 'bar',
        data: {
          labels: etapas,
          datasets: [{
            label: 'Carpetas',
            data: counts,
            backgroundColor: stageColors,
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          onClick: function (evt, elements) {
            if (!elements || !elements.length) return;
            const idx = elements[0].index;
            const stageName = etapas[idx];
            if (stageName) {
              filterState.etapa = (filterState.etapa === stageName) ? 'todas' : stageName;
              rerender();
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0F172A',
              callbacks: {
                label: function (ctx) {
                  return ctx.raw + ' carpeta' + (ctx.raw !== 1 ? 's' : '');
                }
              }
            }
          },
          scales: {
            x: { grid: { display: false } },
            y: { grid: { color: '#F1F5F9' }, ticks: { precision: 0 } }
          }
        }
      }));
    }

    // 2. Chart Demurrage por Vencer (Bar horizontal)
    const ctxOpDem = document.getElementById('chart-op-demurrage');
    if (ctxOpDem) {
      const labels = demurrage.map(function (d) { return d.codigo + ' (' + (d.naviera || '—') + ')'; });
      const diasData = demurrage.map(function (d) { return d.dias; });
      const colors = demurrage.map(function (d) {
        return d.dias <= 1 ? '#EF4444' : (d.dias <= 3 ? '#F59E0B' : '#3B82F6');
      });

      registerChart(new ChartClass(ctxOpDem, {
        type: 'bar',
        data: {
          labels: labels.length ? labels : ['Sin contenedores con sobrestadía por vencer'],
          datasets: [{
            label: 'Días libres restantes',
            data: diasData.length ? diasData : [0],
            backgroundColor: colors.length ? colors : ['#E2E8F0'],
            borderRadius: 6
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0F172A',
              callbacks: {
                label: function (ctx) {
                  return ctx.raw + ' días libres para devolución';
                },
                afterBody: function (ctxItems) {
                  if (!ctxItems.length) return '';
                  const it = demurrage[ctxItems[0].dataIndex];
                  if (!it) return '';
                  return 'Contenedor: ' + (it.contenedor || '—') + '\nBL: ' + (it.bl_awb || '—') + '\nCliente: ' + it.cliente;
                }
              }
            }
          },
          scales: {
            x: {
              grid: { color: '#F1F5F9' },
              ticks: { precision: 0 }
            },
            y: { grid: { display: false } }
          }
        }
      }));
    }

    // 3. Línea de tiempo de ETAs (0 a 15 días)
    const tlOpEtas = document.getElementById('timeline-op-etas');
    if (tlOpEtas) {
      const HORIZONTE = 15;
      const TICKS = [0, 3, 6, 9, 12, 15];

      const mk = function (tag, cls, txt) {
        const n = document.createElement(tag);
        if (cls) n.className = cls;
        if (txt) n.textContent = txt;
        return n;
      };
      const colorUrgencia = function (d) {
        return d <= 3 ? '#EF4444' : (d <= 7 ? '#F59E0B' : '#10B981');
      };
      const pctDe = function (d) {
        return Math.min(Math.max(d, 0), HORIZONTE) / HORIZONTE * 100;
      };

      tlOpEtas.innerHTML = '';

      if (!etas.length) {
        tlOpEtas.appendChild(mk('p', 'etas-tl__empty', 'Sin arribos programados en los próximos 15 días'));
      } else {
        const plot = mk('div', 'etas-tl__plot');
        const grid = mk('div', 'etas-tl__grid');
        TICKS.forEach(function (t) {
          const line = mk('div', 'etas-tl__gridline');
          line.style.left = pctDe(t) + '%';
          grid.appendChild(line);
        });
        plot.appendChild(grid);

        etas.slice().sort(function (a, b) { return a.dias - b.dias; }).forEach(function (e) {
          const pct = pctDe(e.dias);
          const color = colorUrgencia(e.dias);

          const lane = mk('div', 'etas-tl__lane');
          lane.title = 'Línea: ' + (e.naviera || '—') + ' (' + (e.via || '—') + ')\nBL/AWB: ' + (e.bl_awb || '—') + '\nFecha ETA: ' + fmtFecha(e.eta);

          const stem = mk('div', 'etas-tl__stem');
          stem.style.width = pct + '%';
          stem.style.background = color;

          const dot = mk('div', 'etas-tl__dot');
          dot.style.left = pct + '%';
          dot.style.background = color;

          const label = mk('div', 'etas-tl__label');
          label.appendChild(mk('strong', '', e.codigo));
          label.appendChild(mk('span', '', ' · ' + e.cliente));
          label.appendChild(mk('small', '',
            fmtFechaCorta(e.eta) + ' · ' + (e.dias === 0 ? 'hoy' : 'en ' + e.dias + ' día' + (e.dias !== 1 ? 's' : ''))
          ));
          if (pct <= 60) {
            label.style.left = 'calc(' + pct + '% + 16px)';
          } else {
            label.style.right = 'calc(' + (100 - pct) + '% + 16px)';
            label.style.textAlign = 'right';
          }

          lane.appendChild(stem);
          lane.appendChild(dot);
          lane.appendChild(label);
          plot.appendChild(lane);
        });
        tlOpEtas.appendChild(plot);

        const axis = mk('div', 'etas-tl__axis');
        TICKS.forEach(function (t) {
          const s = mk('span', '', t === 0 ? 'Hoy' : t + ' d');
          s.style.left = pctDe(t) + '%';
          axis.appendChild(s);
        });
        tlOpEtas.appendChild(axis);
      }
    }
  }

  /* ---------------------------------------------------------------------------
   * 13. ENLACE DE EVENTOS DE FILTRO
   * ------------------------------------------------------------------------ */

  function bindFilterEvents() {
    const selPeriodo = document.getElementById('dash-filter-periodo');
    if (selPeriodo) {
      selPeriodo.addEventListener('change', function () {
        filterState.periodo = this.value;
        renderDashboard(currentDashboardRoot);
      });
    }

    const selCliente = document.getElementById('dash-filter-cliente');
    if (selCliente) {
      selCliente.addEventListener('change', function () {
        filterState.clienteId = this.value;
        renderDashboard(currentDashboardRoot);
      });
    }

    const selEtapa = document.getElementById('dash-filter-etapa');
    if (selEtapa) {
      selEtapa.addEventListener('change', function () {
        filterState.etapa = this.value;
        renderDashboard(currentDashboardRoot);
      });
    }

    const btnClear = document.getElementById('dash-filter-clear');
    if (btnClear) {
      btnClear.addEventListener('click', function () {
        filterState.periodo = 'todos';
        filterState.clienteId = 'todos';
        filterState.etapa = 'todas';
        renderDashboard(currentDashboardRoot);
      });
    }

    const chips = document.querySelectorAll('.dash-chip__remove');
    for (let i = 0; i < chips.length; i++) {
      chips[i].addEventListener('click', function (e) {
        e.stopPropagation();
        const type = this.getAttribute('data-clear');
        if (type === 'periodo') filterState.periodo = 'todos';
        else if (type === 'clienteId') filterState.clienteId = 'todos';
        else if (type === 'etapa') filterState.etapa = 'todas';
        renderDashboard(currentDashboardRoot);
      });
    }
  }

  /* ---------------------------------------------------------------------------
   * 14. RENDER PRINCIPAL
   * ------------------------------------------------------------------------ */

  function renderDashboard(root) {
    if (root) currentDashboardRoot = root;
    if (!currentDashboardRoot) return;

    // Destruir instancias previas de gráficos para evitar colisiones y fugas
    destroyAllCharts();

    // Inyectar estilos actualizados
    injectStyles();

    // Obtener lista filtrada y estado de rol
    const list = getFilteredCarpetas();
    const isOps = !!(AppStore.state && AppStore.state.userRole === 'operaciones');

    // Generar estructura HTML según el perfil
    if (isOps) {
      const etas = calcEtasProximos(list);
      const demurrage = calcDemurragePorVencer(list);

      currentDashboardRoot.innerHTML = (
        '<div class="view-stack">' +
          renderHero(true, list) +
          renderFilterBar(true, list) +
          renderKpisOperaciones(list, etas, demurrage) +
          renderChartsOperaciones() +
          renderTableOperaciones(list) +
        '</div>'
      );

      // Instanciar gráficos de operaciones
      initChartsOperaciones(list, etas, demurrage);

    } else {
      const caja = calcCajaComprometida(list);
      const extras = calcFugasExtras(list);
      const margen = calcMargenNeto(list);
      const dso = calcDSO(list);
      const cobertura = calcCobertura15Dias(list);
      const clientes = calcRentabilidadCliente(list);

      currentDashboardRoot.innerHTML = (
        '<div class="view-stack">' +
          renderHero(false, list) +
          renderFilterBar(false, list) +
          renderKpisFinanzas(caja, extras, margen, dso) +
          renderChartsFinanzas() +
          renderTableRentabilidad(clientes) +
        '</div>'
      );

      // Instanciar gráficos de finanzas
      initChartsFinanzas(list, caja, extras, margen, dso, cobertura, clientes);
    }

    // Vincular selectores y botones de filtro
    bindFilterEvents();
  }

  /* ---------------------------------------------------------------------------
   * 15. REGISTRO EN EL ROUTER
   * ------------------------------------------------------------------------ */

  if (window.AppRouter && typeof window.AppRouter.register === 'function') {
    window.AppRouter.register('dashboard', renderDashboard);
  } else {
    window.renderDashboard = renderDashboard;
  }

})(window, document);