/* =============================================================================
 * LogiFinance · Comercio Exterior
 * view-carpetas.js — Núcleo operativo y financiero de Carpetas
 *
 * Renderiza en #app-content la vista "Carpetas y Embarques" con:
 *   - Toolbar: sub-vistas [Listado | Kanban | Calendario] + filtros + nueva carpeta
 *   - Listado: tabla con estado de provisión, alertas extras y margen (solo finanzas)
 *   - Kanban: 6 columnas, mover etapa in-place, badges contextuales por rol
 *   - Calendario: mes actual con hitos ETA / Demurrage / Rendición
 *   - Drawer detalle: tabs Operación / Rendición (solo finanzas), formulario
 *     inline para registrar gastos extras e imputar rendición.
 *   - Modal: alta de nueva carpeta de importación.
 * ========================================================================== */
(function (window, document) {
  'use strict';

  const AppStore = window.AppStore;
  if (!AppStore) {
    console.error('[view-carpetas] AppStore no disponible');
    return;
  }

  /* ---------------------------------------------------------------------------
   * 0. CONSTANTES
   * ------------------------------------------------------------------------ */

  const ETAPAS = [
    'Cotización / Apertura',
    'En Tránsito',
    'En Aduana',
    'Por Rendir / Facturar',
    'Facturado',
    'Cerrado / Pagado'
  ];

  const ETAPA_COLOR = {
    'Cotización / Apertura': '#94A3B8',
    'En Tránsito':           '#1D4ED8',
    'En Aduana':             '#F59E0B',
    'Por Rendir / Facturar': '#6D28D9',
    'Facturado':             '#0F766E',
    'Cerrado / Pagado':      '#10B981'
  };

  const ETAPA_BADGE = {
    'Cotización / Apertura': 'slate',
    'En Tránsito':           'blue',
    'En Aduana':             'amber',
    'Por Rendir / Facturar': 'violet',
    'Facturado':             'teal',
    'Cerrado / Pagado':      'green'
  };

  const CONCEPTOS_EXTRA = [
    'Demurrage Contenedor',
    'Almacenaje Puerto',
    'Aforo Físico',
    'Falso Flete'
  ];

  /* ---------------------------------------------------------------------------
   * 1. ESTADO LOCAL DE LA VISTA (no persistido en AppStore)
   * ------------------------------------------------------------------------ */

  let filtroCliente = 'todos';
  let filtroAlertas = false;
  let filtroCalendario = { eta: true, demurrage: true, rendicion: true };
  let currentMonth = null;      // se inicializa en getInitialMonth()
  let drawerCarpetaId = null;
  let drawerTab = 'operacion';

  /* ---------------------------------------------------------------------------
   * 2. INYECCIÓN DE components.css (fallback si no está en index.html)
   * ------------------------------------------------------------------------ */

  function ensureComponentsCss() {
    if (document.querySelector('link[href*="componentes.css"]') ||
        document.querySelector('link[href*="components.css"]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'css/componentes.css';
    document.head.appendChild(link);
  }

  /* ---------------------------------------------------------------------------
   * 3. HELPERS
   * ------------------------------------------------------------------------ */

  const fmtUSD = window.formatUSD || function (n) { return '$' + Number(n || 0).toFixed(0); };
  const fmtFecha = window.formatFecha || function (iso) { return iso || '—'; };
  const fmtFechaCorta = window.formatFechaCorta || fmtFecha;
  const diasHasta = window.diasHasta || function () { return null; };
  const showToast = window.showToast || function () {};
  const getFin = window.getCarpetaFinanzas || function () {
    return {
      honorarios: 0, totalGastosTerceros: 0, deficitProvision: 0,
      cajaComprometida: 0, margenNetoReal: 0, gastosExtras: [],
      gastosExtrasPendientes: 0, gastosExtrasRefacturados: 0,
      totalGastosExtras: 0, presupuestoTerceros: 0, provisionRecibida: 0,
      saldoAFavor: 0, cobertura: 1, pagosProveedor: 0
    };
  };

  function getCliente(id) {
    return AppStore.clientes.find(function (c) { return c.id === id; }) || null;
  }

  function getCarpeta(id) {
    return AppStore.carpetas.find(function (c) { return c.id === id; }) || null;
  }

  function esFinanzas() {
    return AppStore.state.userRole === 'finanzas';
  }

  function getEstadoProvision(carpeta) {
    const provision = Number(carpeta.provisionRecibida) || 0;
    const f = getFin(carpeta);
    if (provision <= 0) return { label: 'Sin Provisión', cls: 'red' };
    if (f.deficitProvision > 0) return { label: 'Parcial', cls: 'amber' };
    return { label: 'Cubierta', cls: 'green' };
  }

  function tieneAlertaFinanciera(carpeta) {
    const provision = Number(carpeta.provisionRecibida) || 0;
    const f = getFin(carpeta);
    return provision <= 0 || f.gastosExtrasPendientes > 0;
  }

  function carpetasFiltradas() {
    let list = AppStore.carpetas.slice();
    if (filtroCliente !== 'todos') {
      list = list.filter(function (c) { return c.clienteId === filtroCliente; });
    }
    if (filtroAlertas) {
      list = list.filter(tieneAlertaFinanciera);
    }
    return list;
  }

  function formatISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function getInitialMonth() {
    if (AppStore.HOY) {
      const parts = AppStore.HOY.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        if (!isNaN(y) && !isNaN(m)) return new Date(y, m, 1);
      }
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }

  function getMonthMatrix(date) {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const cells = [];

    let startDow = firstDay.getDay();
    startDow = (startDow + 6) % 7; // Lunes = 0

    for (let i = 0; i < startDow; i++) {
      const d = new Date(year, month, 1 - startDow + i);
      cells.push({ date: d, out: true });
    }
    for (let d = 1; d <= lastDay.getDate(); d++) {
      cells.push({ date: new Date(year, month, d), out: false });
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1].date;
      const nd = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
      cells.push({ date: nd, out: true });
    }
    return cells;
  }

  function getEventosPorDia() {
    const eventos = {};
    function add(iso, ev) {
      if (!iso) return;
      if (!eventos[iso]) eventos[iso] = [];
      eventos[iso].push(ev);
    }

    carpetasFiltradas().forEach(function (c) {
      if (filtroCalendario.eta && c.eta) {
        add(c.eta, { tipo: 'eta', label: 'ETA · ' + c.codigo, carpetaId: c.id });
      }
      if (filtroCalendario.demurrage && c.vencimientoDemurrage) {
        add(c.vencimientoDemurrage, { tipo: 'demurrage', label: 'Demurrage · ' + c.codigo, carpetaId: c.id });
      }
      if (filtroCalendario.rendicion && c.eta &&
          (c.etapa === 'Por Rendir / Facturar' || c.etapa === 'Facturado')) {
        const cli = getCliente(c.clienteId);
        const credito = cli ? (cli.creditoDias || 30) : 30;
        const etaParts = c.eta.split('-');
        if (etaParts.length === 3) {
          const etaDate = new Date(parseInt(etaParts[0], 10), parseInt(etaParts[1], 10) - 1, parseInt(etaParts[2], 10));
          etaDate.setDate(etaDate.getDate() + credito);
          const iso = formatISODate(etaDate);
          add(iso, { tipo: 'rendicion', label: 'Rendición · ' + c.codigo, carpetaId: c.id });
        }
      }
    });
    return eventos;
  }

  /* ---------------------------------------------------------------------------
- 4. RENDER — Toolbar
- ------------------------------------------------------------------------ */

  function renderToolbar(subview) {
    const subBtns = [
      { id: 'listado',    label: 'Listado' },
      { id: 'kanban',     label: 'Kanban' },
      { id: 'calendario', label: 'Calendario' }
    ].map(function (b) {
      const active = subview === b.id;
      return '<button type="button" role="tab" aria-selected="' + (active ? 'true' : 'false') + '" ' +
        'class="subview-btn' + (active ? ' is-active' : '') + '" ' +
        'data-subview="' + b.id + '">' + b.label + '</button>';
    }).join('');

    const opcionesCliente = AppStore.clientes.map(function (c) {
      return '<option value="' + c.id + '"' + (filtroCliente === c.id ? ' selected' : '') + '>' +
        c.nombreCorto + '</option>';
    }).join('');

    return '' +
      '<div class="carpetas-toolbar">' +
        '<div class="subview-switch" role="tablist" aria-label="Vista de carpetas">' + subBtns + '</div>' +
        '<div class="toolbar-filters">' +
          '<select class="select" id="filtro-cliente" style="min-width:190px">' +
            '<option value="todos">Todos los clientes</option>' +
            opcionesCliente +
          '</select>' +
          '<label class="filter-toggle">' +
            '<input type="checkbox" id="filtro-alertas"' + (filtroAlertas ? ' checked' : '') + ' />' +
            ' Solo con alertas financieras' +
          '</label>' +
          '<button type="button" class="btn btn--primary" id="btn-nueva-carpeta">+ Nueva Carpeta</button>' +
        '</div>' +
      '</div>';
  }

  /* ---------------------------------------------------------------------------
   * 5. RENDER — Listado
   * ------------------------------------------------------------------------ */

  function renderListado() {
    const list = carpetasFiltradas();
    const finanzas = esFinanzas();
    const cols = finanzas ? 7 : 6;

    let rows = list.map(function (c) {
      const cli = getCliente(c.clienteId);
      const prov = getEstadoProvision(c);
      const f = getFin(c);
      const extras = f.gastosExtrasPendientes;

      const alertasHtml = extras > 0
        ? '<span class="alert-chip">+' + fmtUSD(extras) + ' sin rendir</span>'
        : '<span class="text-soft">—</span>';

      const margenHtml = finanzas
        ? '<td class="num ' + (f.margenNetoReal < 0 ? 'text-red' : '') + '">' + fmtUSD(f.margenNetoReal) + '</td>'
        : '';

      return '' +
        '<tr class="table-row--click" data-carpeta="' + c.id + '">' +
          '<td>' +
            '<span class="table__primary">' + c.codigo + '</span>' +
            '<span class="table__secondary">' + (c.incoterm || '—') + '</span>' +
          '</td>' +
          '<td>' +
            '<span class="table__primary">' + (cli ? cli.nombreCorto : '—') + '</span>' +
            '<span class="table__secondary">' + (cli ? cli.ruc : '') + '</span>' +
          '</td>' +
          '<td>' +
            '<span class="table__primary">' + (c.via || '—') + '</span>' +
            '<span class="table__secondary">' + (c.bl_awb || '—') + '</span>' +
          '</td>' +
          '<td><span class="badge badge--' + (ETAPA_BADGE[c.etapa] || 'slate') + ' badge--dot">' + c.etapa + '</span></td>' +
          '<td><span class="prov-badge prov-badge--' + prov.cls + '">' + prov.label + '</span></td>' +
          '<td>' + alertasHtml + '</td>' +
          margenHtml +
        '</tr>';
    }).join('');

    if (!list.length) {
      rows = '<tr><td colspan="' + cols + '" style="text-align:center;padding:32px;color:#64748B">' +
        'Sin carpetas para los filtros seleccionados.</td></tr>';
    }

    return '' +
      '<div class="card">' +
        '<div class="card__head">' +
          '<div>' +
            '<h3 class="card__title">Carpetas de Importación</h3>' +
            '<p class="card__subtitle">' + list.length + ' carpeta' + (list.length !== 1 ? 's' : '') +
              ' · clic en cualquier fila para abrir el detalle</p>' +
          '</div>' +
        '</div>' +
        '<div class="card__body card__body--flush">' +
          '<div class="table-wrap">' +
            '<table class="table">' +
              '<thead><tr>' +
                '<th>Código Carpeta</th>' +
                '<th>Cliente</th>' +
                '<th>Vía / BL</th>' +
                '<th>Etapa</th>' +
                '<th>Estado Provisión</th>' +
                '<th>Alertas Extras</th>' +
                (finanzas ? '<th class="num">Margen Neto</th>' : '') +
              '</tr></thead>' +
              '<tbody>' + rows + '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------------------------------------------------------------------------
   * 6. RENDER — Kanban
   * ------------------------------------------------------------------------ */

  function renderKanbanCard(c, finanzas) {
    const cli = getCliente(c.clienteId);
    const f = getFin(c);
    const extras = f.gastosExtrasPendientes;
    const deficit = f.deficitProvision;

    let cardCls = 'kanban__card';
    if (finanzas) {
      if (extras > 0) cardCls += ' kanban__card--alert';
      else if (deficit > 0) cardCls += ' kanban__card--warn';
    } else {
      if (c.vencimientoDemurrage) {
        const dias = diasHasta(c.vencimientoDemurrage);
        if (dias !== null && dias <= 3) cardCls += ' kanban__card--alert';
      }
    }

    const opcionesEtapa = ETAPAS.map(function (e) {
      return '<option value="' + e + '"' + (e === c.etapa ? ' selected' : '') + '>' + e + '</option>';
    }).join('');

    // Chips contextuales: en operaciones SOLO chips operativos (vía, ETA, demurrage sin montos)
    const chips = [];
    chips.push('<span class="pill">' + (c.via || '—') + '</span>');
    if (c.eta) chips.push('<span class="pill">ETA ' + fmtFechaCorta(c.eta) + '</span>');

    if (c.vencimientoDemurrage) {
      const dias = diasHasta(c.vencimientoDemurrage);
      if (dias !== null && dias >= 0 && dias <= 3) {
        chips.push('<span class="alert-chip">Demurrage en ' + dias + 'd</span>');
      } else if (dias !== null && dias < 0) {
        chips.push('<span class="alert-chip">Demurrage vencido</span>');
      }
    }

    if (finanzas) {
      if (deficit > 0) {
        chips.push('<span class="alert-chip alert-chip--warn">Caja ' + fmtUSD(deficit) + '</span>');
      }
      if (extras > 0) {
        chips.push('<span class="alert-chip">+' + fmtUSD(extras) + ' sin rendir</span>');
      }
    }

    // Footer: finanzas ve fuga o utilidad; operaciones ve un marcador operativo (naviera)
    let footerLeft;
    if (finanzas) {
      if (extras > 0) {
        footerLeft = '<span class="kanban__card-amount kanban__card-amount--red">+' + fmtUSD(extras) + ' fuga</span>';
      } else if (f.margenNetoReal >= 0) {
        footerLeft = '<span class="kanban__card-amount kanban__card-amount--green">' + fmtUSD(f.margenNetoReal) + ' util.</span>';
      } else {
        footerLeft = '<span class="kanban__card-amount kanban__card-amount--red">' + fmtUSD(f.margenNetoReal) + ' util.</span>';
      }
    } else {
      footerLeft = '<span class="pill">' + (c.naviera || '—') + '</span>';
    }

    return '' +
      '<div class="' + cardCls + '" data-carpeta="' + c.id + '">' +
        '<div class="kanban__card-head">' +
          '<div class="kanban__card-codigo">' + c.codigo + '</div>' +
        '</div>' +
        '<div class="kanban__card-cliente">' + (cli ? cli.nombreCorto : '—') + '</div>' +
        '<div class="kanban__card-meta">' + chips.join('') + '</div>' +
        '<div class="kanban__card-footer">' +
          footerLeft +
          '<select class="kanban__card-move" data-move="' + c.id + '" title="Mover de etapa">' +
            opcionesEtapa +
          '</select>' +
        '</div>' +
      '</div>';
  }

  function renderKanban() {
    const list = carpetasFiltradas();
    const finanzas = esFinanzas();

    const cols = ETAPAS.map(function (etapa) {
      const items = list.filter(function (c) { return c.etapa === etapa; });
      const cards = items.map(function (c) { return renderKanbanCard(c, finanzas); }).join('');
      const body = cards || '<div class="kanban__col-empty">— Sin carpetas —</div>';

      return '' +
        '<div class="kanban__col">' +
          '<div class="kanban__col-head">' +
            '<div class="kanban__col-title">' +
              '<span class="kanban__col-dot" style="background:' + (ETAPA_COLOR[etapa] || '#94A3B8') + '"></span>' +
              etapa +
            '</div>' +
            '<span class="kanban__col-count">' + items.length + '</span>' +
          '</div>' +
          '<div class="kanban__col-body">' + body + '</div>' +
        '</div>';
    }).join('');

    return '<div class="kanban">' + cols + '</div>';
  }

  /* ---------------------------------------------------------------------------
   * 7. RENDER — Calendario
   * ------------------------------------------------------------------------ */

  function renderCalendario() {
    if (!currentMonth) currentMonth = getInitialMonth();

    const monthName = currentMonth.toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });
    const title = monthName.charAt(0).toUpperCase() + monthName.slice(1);

    const matrix = getMonthMatrix(currentMonth);
    const eventos = getEventosPorDia();
    const hoyISO = AppStore.HOY || formatISODate(new Date());
    const dows = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

    const cells = matrix.map(function (cell) {
      const iso = formatISODate(cell.date);
      const evts = eventos[iso] || [];
      const cls = ['calendar-cell'];
      if (cell.out) cls.push('calendar-cell--out');
      if (iso === hoyISO) cls.push('calendar-cell--today');

      let pillsHtml = '';
      if (evts.length <= 3) {
        pillsHtml = evts.map(function (ev) {
          return '<span class="calendar-pill calendar-pill--' + ev.tipo + '" ' +
                 'data-carpeta="' + ev.carpetaId + '" title="' + ev.label + '">' + ev.label + '</span>';
        }).join('');
      } else {
        const visible = evts.slice(0, 3);
        const remaining = evts.length - 3;
        const remainingTitles = evts.slice(3).map(function (ev) { return ev.label; }).join(' · ');
        pillsHtml = visible.map(function (ev) {
          return '<span class="calendar-pill calendar-pill--' + ev.tipo + '" ' +
                 'data-carpeta="' + ev.carpetaId + '" title="' + ev.label + '">' + ev.label + '</span>';
        }).join('') +
        '<span class="calendar-more" title="' + remainingTitles + '">+' + remaining + ' más</span>';
      }

      return '' +
        '<div class="' + cls.join(' ') + '">' +
          '<div class="calendar-cell__day">' + cell.date.getDate() + '</div>' +
          pillsHtml +
        '</div>';
    }).join('');

    const filters = [
      { id: 'eta',       label: 'ETA Arribo Nave' },
      { id: 'demurrage', label: 'Venc. Demurrage / Días Libres' },
      { id: 'rendicion', label: 'Venc. Rendición / Factura' }
    ].map(function (f) {
      return '<button type="button" class="calendar-filter' + (filtroCalendario[f.id] ? ' is-active' : '') + '" ' +
             'data-type="' + f.id + '">' + f.label + '</button>';
    }).join('');

    return '' +
      '<div class="calendar-shell">' +
        '<div class="calendar-toolbar">' +
          '<div class="calendar-toolbar__left">' +
            '<div class="calendar-toolbar__title">' + title + '</div>' +
            '<div class="calendar-nav">' +
              '<button type="button" class="btn btn--sm" data-cal-nav="-1" aria-label="Mes anterior">←</button>' +
              '<button type="button" class="btn btn--sm" data-cal-nav="0">Hoy</button>' +
              '<button type="button" class="btn btn--sm" data-cal-nav="1" aria-label="Mes siguiente">→</button>' +
            '</div>' +
          '</div>' +
          '<div class="calendar-filters">' + filters + '</div>' +
        '</div>' +
        '<div class="calendar-grid">' +
          dows.map(function (d) { return '<div class="calendar-dow">' + d + '</div>'; }).join('') +
          cells +
        '</div>' +
      '</div>';
  }

  /* ---------------------------------------------------------------------------
   * 8. RENDER PRINCIPAL
   * ------------------------------------------------------------------------ */

function renderCarpetas(root) {
    if (!root) return;
    ensureComponentsCss();
    const validas = ['listado', 'kanban', 'calendario'];
    const rawSub = AppStore.state.carpetasSubView;
    const subview = validas.indexOf(rawSub) !== -1 ? rawSub : 'listado';

    let content;
    if (subview === 'kanban') content = renderKanban();
    else if (subview === 'calendario') content = renderCalendario();
    else content = renderListado();

    root.innerHTML = '<div class="view-stack">' + renderToolbar(subview) + content + '</div>';

    wireToolbar(root);
    if (subview === 'kanban') wireKanban(root);
    else if (subview === 'calendario') wireCalendario(root);
    else wireListado(root);
  }

  /* ---------------------------------------------------------------------------
- 9. WIRE · Toolbar / Listado / Kanban / Calendario
- ------------------------------------------------------------------------ */

  function wireToolbar(root) {
    root.querySelectorAll('[data-subview]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const next = btn.getAttribute('data-subview');
        if (!next || AppStore.state.carpetasSubView === next) return;
        AppStore.state.carpetasSubView = next;
        if (typeof AppStore.setState === 'function') {
          AppStore.setState({ carpetasSubView: next });
        } else {
          renderCarpetas(document.getElementById('app-content'));
        }
      });
    });

    const selCliente = root.querySelector('#filtro-cliente');
    if (selCliente) {
      selCliente.addEventListener('change', function (e) {
        filtroCliente = e.target.value;
        renderCarpetas(document.getElementById('app-content'));
      });
    }

    const chkAlertas = root.querySelector('#filtro-alertas');
    if (chkAlertas) {
      chkAlertas.addEventListener('change', function (e) {
        filtroAlertas = !!e.target.checked;
        renderCarpetas(document.getElementById('app-content'));
      });
    }

    const btnNueva = root.querySelector('#btn-nueva-carpeta');
    if (btnNueva) {
      btnNueva.addEventListener('click', openNewCarpetaModal);
    }
  }

  function wireListado(root) {
    root.querySelectorAll('tr[data-carpeta]').forEach(function (tr) {
      tr.addEventListener('click', function () { openDrawer(tr.dataset.carpeta); });
    });
  }

  function wireKanban(root) {
    root.querySelectorAll('.kanban__card').forEach(function (card) {
      card.addEventListener('click', function (e) {
        if (e.target.closest('.kanban__card-move')) return;
        openDrawer(card.dataset.carpeta);
      });
    });
    root.querySelectorAll('.kanban__card-move').forEach(function (sel) {
      sel.addEventListener('click', function (e) { e.stopPropagation(); });
      sel.addEventListener('change', function (e) {
        e.stopPropagation();
        moverEtapa(sel.dataset.move, sel.value);
      });
    });
  }

  function wireCalendario(root) {
    root.querySelectorAll('[data-cal-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const dir = Number(btn.dataset.calNav);
        if (dir === 0) {
          currentMonth = getInitialMonth();
        } else {
          currentMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + dir, 1);
        }
        renderCarpetas(document.getElementById('app-content'));
      });
    });

    root.querySelectorAll('.calendar-filter').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const tipo = btn.dataset.type;
        filtroCalendario[tipo] = !filtroCalendario[tipo];
        renderCarpetas(document.getElementById('app-content'));
      });
    });

    root.querySelectorAll('.calendar-pill').forEach(function (pill) {
      pill.addEventListener('click', function (e) {
        e.stopPropagation();
        openDrawer(pill.dataset.carpeta);
      });
    });
  }

  /* ---------------------------------------------------------------------------
   * 10. ACCIONES · Mover etapa, gastos extras, refacturar
   * ------------------------------------------------------------------------ */

  function moverEtapa(carpetaId, nuevaEtapa) {
    const c = getCarpeta(carpetaId);
    if (!c || c.etapa === nuevaEtapa) return;
    const old = c.etapa;
    c.etapa = nuevaEtapa;
    if (typeof AppStore.setState === 'function') {
      AppStore.setState({ carpetas: AppStore.carpetas });
    } else {
      renderCarpetas(document.getElementById('app-content'));
    }
    showToast(c.codigo + ': ' + old + ' → ' + nuevaEtapa, 'success');
  }

  function agregarGastoExtra(carpetaId, concepto, monto) {
    const c = getCarpeta(carpetaId);
    if (!c) return;
    if (!Array.isArray(c.gastosExtras)) c.gastosExtras = [];
    c.gastosExtras.push({
      id: 'gx-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      concepto: concepto,
      monto: Number(monto),
      refacturado: false
    });
    AppStore.setState({});
    showToast(concepto + ' registrado · ' + fmtUSD(monto), 'warning');
  }

  function toggleRefacturado(carpetaId, gastoId) {
    const c = getCarpeta(carpetaId);
    if (!c || !Array.isArray(c.gastosExtras)) return;
    const g = c.gastosExtras.find(function (x) { return x.id === gastoId; });
    if (!g) return;
    g.refacturado = !g.refacturado;
    AppStore.setState({});
    showToast(g.refacturado ? 'Incluido en rendición' : 'Marcado como pendiente', 'success');
  }

  /* ---------------------------------------------------------------------------
   * 11. DRAWER
   * ------------------------------------------------------------------------ */

  function openDrawer(carpetaId) {
    drawerCarpetaId = carpetaId;
    drawerTab = 'operacion';
    renderDrawer();
  }

  function closeDrawer() {
    drawerCarpetaId = null;
    const container = document.getElementById('drawer-container');
    if (container) container.innerHTML = '';
  }

  function renderDrawer() {
    const container = document.getElementById('drawer-container');
    if (!container) return;

    if (!drawerCarpetaId) {
      container.innerHTML = '';
      return;
    }
    const c = getCarpeta(drawerCarpetaId);
    if (!c) { container.innerHTML = ''; drawerCarpetaId = null; return; }

    const cli = getCliente(c.clienteId);
    const finanzas = esFinanzas();
    const f = getFin(c);

    if (!finanzas && drawerTab === 'rendicion') drawerTab = 'operacion';

    const opcionesEtapa = ETAPAS.map(function (e) {
      return '<option value="' + e + '"' + (e === c.etapa ? ' selected' : '') + '>' + e + '</option>';
    }).join('');

    const tabs = '' +
      '<div class="lf-tabs">' +
        '<button type="button" class="lf-tab' + (drawerTab === 'operacion' ? ' is-active' : '') + '" data-tab="operacion">Operación e Imprevistos</button>' +
        (finanzas ? '<button type="button" class="lf-tab' + (drawerTab === 'rendicion' ? ' is-active' : '') + '" data-tab="rendicion">Rendición Financiera</button>' : '') +
      '</div>';

    const body = (drawerTab === 'rendicion' && finanzas)
      ? renderRendicionTab(c, cli, f)
      : renderOperacionTab(c, cli, f);

    const extrasBadge = f.gastosExtrasPendientes > 0
      ? '<span class="badge badge--red">' + fmtUSD(f.gastosExtrasPendientes) + ' sin rendir</span>'
      : '';

    container.innerHTML = '' +
      '<div class="drawer-overlay" data-close></div>' +
      '<div class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">' +
        '<div class="drawer__head">' +
          '<div style="min-width:0">' +
            '<div class="drawer__title" id="drawer-title">' + c.codigo + ' ' + extrasBadge + '</div>' +
            '<div class="drawer__subtitle">' + (cli ? cli.nombre : '—') + ' · ' + (c.bl_awb || '—') + '</div>' +
          '</div>' +
          '<button type="button" class="btn btn--ghost btn--icon" data-close aria-label="Cerrar">✕</button>' +
        '</div>' +
        '<div style="padding:14px 20px;border-bottom:1px solid #E2E8F0;background:#FFFFFF">' +
          '<div class="form-field">' +
            '<label class="form-label" for="drawer-etapa">Etapa del Despacho</label>' +
            '<select id="drawer-etapa">' + opcionesEtapa + '</select>' +
          '</div>' +
        '</div>' +
        tabs +
        '<div class="drawer__body">' + body + '</div>' +
      '</div>';

    wireDrawer(container);
  }

  function wireDrawer(container) {
    container.querySelectorAll('[data-close]').forEach(function (el) {
      el.addEventListener('click', closeDrawer);
    });

    container.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        drawerTab = btn.dataset.tab;
        renderDrawer();
      });
    });

    const etapaSel = container.querySelector('#drawer-etapa');
    if (etapaSel) {
      etapaSel.addEventListener('change', function (e) {
        moverEtapa(drawerCarpetaId, e.target.value);
      });
    }

    const formExtra = container.querySelector('#form-gasto-extra');
    if (formExtra) {
      formExtra.addEventListener('submit', function (e) {
        e.preventDefault();
        const fd = new FormData(formExtra);
        const concepto = String(fd.get('concepto') || '').trim();
        const monto = Number(fd.get('monto'));
        if (!concepto) { showToast('Selecciona un concepto.', 'error'); return; }
        if (!monto || monto <= 0) { showToast('Ingresa un monto mayor a 0.', 'error'); return; }
        agregarGastoExtra(drawerCarpetaId, concepto, monto);
      });
    }

    container.querySelectorAll('[data-toggle-refacturado]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        toggleRefacturado(drawerCarpetaId, btn.dataset.toggleRefacturado);
      });
    });
  }

  function renderOperacionTab(c, cli, f) {
    const demurrageDias = c.vencimientoDemurrage ? diasHasta(c.vencimientoDemurrage) : null;
    const demurrageWarn = demurrageDias !== null && demurrageDias >= 0 && demurrageDias <= 3;

    const infoHtml = '' +
      '<div class="dr-section">' +
        '<div class="dr-section__title">Datos Logísticos</div>' +
        '<div class="dr-info-grid">' +
          infoItem('Naviera / Aerolínea', c.naviera || '—') +
          infoItem('Vía', c.via || '—') +
          infoItem('Ruta', c.ruta || '—', true) +
          infoItem('Contenedor / Equipo', c.contenedor || '—') +
          infoItem('ETA', fmtFecha(c.eta)) +
          '<div class="dr-info-item">' +
            '<span class="dr-info-item__label">Venc. Demurrage</span>' +
            '<span class="dr-info-item__value' + (demurrageWarn ? ' text-red' : '') + '">' +
              (c.vencimientoDemurrage ? fmtFecha(c.vencimientoDemurrage) : '—') +
              (demurrageDias !== null && demurrageDias >= 0 ? ' · ' + demurrageDias + 'd' : '') +
            '</span>' +
          '</div>' +
          infoItem('Incoterm', c.incoterm || '—') +
          infoItem('Proveedor Origen', c.proveedor || '—', true) +
        '</div>' +
      '</div>';

    const gastosList = f.gastosExtras.length
      ? f.gastosExtras.map(function (g) {
          const pending = !g.refacturado;
          return '' +
            '<div class="dr-gasto-row' + (pending ? ' dr-gasto-row--pending' : '') + '">' +
              '<div class="dr-gasto-row__info">' +
                '<div class="dr-gasto-row__concepto">' + g.concepto + '</div>' +
                '<div class="dr-gasto-row__meta">' + (pending ? 'Pendiente de rendir' : 'Incluido en rendición') + '</div>' +
              '</div>' +
              '<div class="dr-gasto-row__monto">' + fmtUSD(g.monto) + '</div>' +
            '</div>';
        }).join('')
      : '<div style="color:#94A3B8;font-size:12px;padding:4px 0">Sin gastos extras registrados.</div>';

    const gastosHtml = '' +
      '<div class="dr-section">' +
        '<div class="dr-section__title">Gastos Extras / Imprevistos</div>' +
        '<div class="dr-gasto-list">' + gastosList + '</div>' +
      '</div>';

    const opcionesConcepto = CONCEPTOS_EXTRA.map(function (concepto) {
      return '<option value="' + concepto + '">' + concepto + '</option>';
    }).join('');

    const formHtml = '' +
      '<div class="dr-section">' +
        '<form id="form-gasto-extra" class="dr-extra-form" autocomplete="off">' +
          '<div class="dr-extra-form__title">Registrar Nuevo Gasto Extra / Imprevisto</div>' +
          '<div class="dr-extra-form__grid">' +
            '<div class="form-field">' +
              '<label class="form-label">Concepto</label>' +
              '<select name="concepto" required>' +
                '<option value="">— Selecciona —</option>' +
                opcionesConcepto +
              '</select>' +
            '</div>' +
            '<div class="form-field">' +
              '<label class="form-label">Monto USD</label>' +
              '<input name="monto" type="number" min="1" step="1" placeholder="0" required />' +
            '</div>' +
          '</div>' +
          '<div class="dr-extra-form__submit">' +
            '<button type="submit" class="btn btn--primary">Registrar Cargo</button>' +
          '</div>' +
        '</form>' +
      '</div>';

    const obsHtml = c.observaciones
      ? '<div class="dr-section">' +
          '<div class="dr-section__title">Observaciones</div>' +
          '<div style="font-size:12.5px;color:#475569;line-height:1.55">' + c.observaciones + '</div>' +
        '</div>'
      : '';

    return infoHtml + gastosHtml + formHtml + obsHtml;
  }

  function infoItem(label, value, muted) {
    return '' +
      '<div class="dr-info-item">' +
        '<span class="dr-info-item__label">' + label + '</span>' +
        '<span class="dr-info-item__value' + (muted ? ' dr-info-item__value--muted' : '') + '">' + value + '</span>' +
      '</div>';
  }

  function renderRendicionTab(c, cli, f) {
    // Provisiones aplicadas desde abonos vigentes en tesorería
    const provisiones = [];
    (AppStore.abonosClientes || []).forEach(function (a) {
      (a.asignaciones || []).forEach(function (asg) {
        if (asg.carpetaId === c.id) {
          provisiones.push({ abono: a, monto: Number(asg.monto) || 0 });
        }
      });
    });
    const totalTrazado = provisiones.reduce(function (s, p) { return s + p.monto; }, 0);
    const provisionRegistrada = Number(c.provisionRecibida) || 0;

    const utilidadNeta = f.honorarios - f.gastosExtrasPendientes;

    const gastosRows = f.gastosExtras.map(function (g) {
      return '' +
        '<tr>' +
          '<td>' + g.concepto + '</td>' +
          '<td class="num">' + fmtUSD(g.monto) + '</td>' +
          '<td style="text-align:right;width:170px">' +
            '<button type="button" class="btn btn--sm ' + (g.refacturado ? 'btn--ghost' : '') + '" ' +
                    'data-toggle-refacturado="' + g.id + '">' +
              (g.refacturado ? '✓ Incluido' : 'Incluir en Rendición') +
            '</button>' +
          '</td>' +
        '</tr>';
    }).join('');

    const provisionesRows = provisiones.map(function (p) {
      return '' +
        '<tr>' +
          '<td>' + p.abono.codigo + ' <span class="text-soft">· ' + fmtFecha(p.abono.fecha) + '</span></td>' +
          '<td class="num">' + fmtUSD(p.monto) + '</td>' +
          '<td></td>' +
        '</tr>';
    }).join('');

    let provisionBlock;
    if (provisiones.length) {
      provisionBlock = '' +
        '<table class="dr-rendicion-table"><tbody>' + provisionesRows + '</tbody></table>' +
        '<div class="prov-summary">' +
          '<span>Total trazado desde abonos</span>' +
          '<span class="money">' + fmtUSD(totalTrazado) + '</span>' +
        '</div>' +
        (provisionRegistrada !== totalTrazado
          ? '<div class="prov-note">Provisión registrada en carpeta: ' + fmtUSD(provisionRegistrada) +
            '. La diferencia puede corresponder a provisiones históricas o ajustes pendientes de conciliar.</div>'
          : '');
    } else {
      provisionBlock =
        '<div style="color:#94A3B8;font-size:12px;padding:4px 0">Sin abonos trazables en Tesorería.</div>' +
        (provisionRegistrada > 0
          ? '<div class="prov-note">Provisión registrada en carpeta: ' + fmtUSD(provisionRegistrada) +
            ' (no aplicada desde abonos vigentes).</div>'
          : '');
    }

    return '' +
      '<div class="dr-section">' +
        '<table class="dr-rendicion-table"><tbody>' +
          '<tr>' +
            '<td><strong>Ingresos · Honorarios Propios</strong></td>' +
            '<td class="num">' + fmtUSD(f.honorarios) + '</td>' +
            '<td></td>' +
          '</tr>' +
          '<tr>' +
            '<td>Costos Reembolsables Base (presupuesto)</td>' +
            '<td class="num">' + fmtUSD(f.presupuestoTerceros) + '</td>' +
            '<td></td>' +
          '</tr>' +
        '</tbody></table>' +
      '</div>' +
      '<div class="dr-section">' +
        '<div class="dr-section__title">Gastos Extras / Imprevistos</div>' +
        (f.gastosExtras.length
          ? '<table class="dr-rendicion-table"><tbody>' + gastosRows + '</tbody></table>'
          : '<div style="color:#94A3B8;font-size:12px">Sin gastos extras registrados.</div>') +
      '</div>' +
      '<div class="dr-section">' +
        '<div class="dr-section__title">Provisiones Aplicadas desde Tesorería</div>' +
        provisionBlock +
      '</div>' +
      '<div class="dr-section">' +
        '<table class="dr-rendicion-table"><tbody>' +
          '<tr class="total-row' + (utilidadNeta < 0 ? ' total-row--neg' : '') + '">' +
            '<td><strong>Utilidad Neta de la Carpeta</strong></td>' +
            '<td class="num">' + fmtUSD(utilidadNeta) + '</td>' +
            '<td></td>' +
          '</tr>' +
        '</tbody></table>' +
        '<div style="margin-top:10px;font-size:11.5px;color:#94A3B8;line-height:1.5">' +
          'Utilidad Neta = Honorarios Propios − Gastos Extras sin refacturar. ' +
          'La ganancia cambiaria se registra a nivel de Mesa de Cambio (FX).' +
        '</div>' +
      '</div>';
  }

  /* ---------------------------------------------------------------------------
   * 12. MODAL · Nueva Carpeta
   * ------------------------------------------------------------------------ */

  function openNewCarpetaModal() {
    const container = document.getElementById('modal-container');
    if (!container) return;

    const opcionesCliente = AppStore.clientes.map(function (c) {
      return '<option value="' + c.id + '">' + c.nombre + '</option>';
    }).join('');

    const opcionesEtapa = ETAPAS.map(function (e) {
      return '<option value="' + e + '">' + e + '</option>';
    }).join('');

    container.innerHTML = '' +
      '<div class="modal-overlay" data-close></div>' +
      '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
        '<div class="modal__head">' +
          '<div>' +
            '<div class="modal__title" id="modal-title">Nueva Carpeta de Importación</div>' +
            '<div class="modal__subtitle">Registra un nuevo despacho y asigna su provisión inicial.</div>' +
          '</div>' +
          '<button type="button" class="btn btn--ghost btn--icon" data-close aria-label="Cerrar">✕</button>' +
        '</div>' +
        '<form id="form-nueva-carpeta" autocomplete="off">' +
          '<div class="modal__body">' +
            '<div class="form-grid">' +
              fieldSelect('Cliente', 'clienteId', opcionesCliente, true) +
              fieldSelect('Vía', 'via', [
                '<option value="Marítimo FCL">Marítimo FCL</option>',
                '<option value="Marítimo LCL">Marítimo LCL</option>',
                '<option value="Aéreo">Aéreo</option>'
              ].join(''), true) +
              fieldInput('BL / AWB', 'bl_awb', 'MAEU-...', 'text', true) +
              fieldInput('Naviera / Aerolínea', 'naviera', 'Maersk Line', 'text', false) +
              fieldSelect('Etapa', 'etapa', opcionesEtapa, false) +
              fieldInput('ETA', 'eta', '', 'date', false) +
              fieldInput('Honorarios USD', 'honorarios', '600', 'number', false, '600') +
              fieldInput('Presupuesto Terceros USD', 'presupuestoTerceros', '3000', 'number', false, '3000') +
              fieldInput('Provisión Recibida USD', 'provisionRecibida', '0', 'number', false, '0') +
              fieldInput('Incoterm', 'incoterm', 'FOB', 'text', false, 'FOB') +
            '</div>' +
          '</div>' +
          '<div class="modal__foot">' +
            '<button type="button" class="btn" data-close>Cancelar</button>' +
            '<button type="submit" class="btn btn--primary">Crear Carpeta</button>' +
          '</div>' +
        '</form>' +
      '</div>';

    wireModal(container);
  }

  function fieldInput(label, name, placeholder, type, required, value) {
    return '' +
      '<div class="form-field">' +
        '<label class="form-label">' + label + (required ? ' *' : '') + '</label>' +
        '<input type="' + type + '" name="' + name + '" ' +
               (placeholder ? 'placeholder="' + placeholder + '" ' : '') +
               (value !== undefined ? 'value="' + value + '" ' : '') +
               (required ? 'required ' : '') + '/>' +
      '</div>';
  }

  function fieldSelect(label, name, optionsHtml, required) {
    return '' +
      '<div class="form-field">' +
        '<label class="form-label">' + label + (required ? ' *' : '') + '</label>' +
        '<select name="' + name + '"' + (required ? ' required' : '') + '>' +
          optionsHtml +
        '</select>' +
      '</div>';
  }

  function wireModal(container) {
    container.querySelectorAll('[data-close]').forEach(function (el) {
      el.addEventListener('click', closeModal);
    });
    const form = container.querySelector('#form-nueva-carpeta');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        handleNuevaCarpeta(form);
      });
    }
  }

  function closeModal() {
    const container = document.getElementById('modal-container');
    if (container) container.innerHTML = '';
  }

  function handleNuevaCarpeta(form) {
    const fd = new FormData(form);
    const year = new Date().getFullYear();
    const maxSeq = AppStore.carpetas.reduce(function (max, c) {
      const m = String(c.codigo || '').match(/-(\d+)$/);
      return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 0);
    const codigo = 'IMP-' + year + '-' + String(maxSeq + 1).padStart(3, '0');

    const nueva = {
      id: 'car-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      codigo: codigo,
      clienteId: String(fd.get('clienteId') || ''),
      via: String(fd.get('via') || 'Marítimo FCL'),
      bl_awb: String(fd.get('bl_awb') || '—'),
      naviera: String(fd.get('naviera') || '—'),
      etapa: String(fd.get('etapa') || 'Cotización / Apertura'),
      eta: String(fd.get('eta') || '') || null,
      vencimientoDemurrage: null,
      honorarios: Number(fd.get('honorarios')) || 0,
      presupuestoTerceros: Number(fd.get('presupuestoTerceros')) || 0,
      provisionRecibida: Number(fd.get('provisionRecibida')) || 0,
      gastosExtras: [],
      pagosProveedorUSD: 0,
      incoterm: String(fd.get('incoterm') || 'FOB'),
      proveedor: '—',
      ruta: '—',
      contenedor: '—',
      pesoKg: 0,
      valorFOB: 0,
      fechaApertura: new Date().toISOString().slice(0, 10),
      observaciones: ''
    };

    AppStore.carpetas.push(nueva);
    closeModal();
    AppStore.setState({});
    showToast('Carpeta ' + codigo + ' creada correctamente.', 'success');
  }

  /* ---------------------------------------------------------------------------
   * 13. SUSCRIPCIÓN AL STORE + ESC
   * ------------------------------------------------------------------------ */

  if (typeof AppStore.subscribe === 'function') {
    AppStore.subscribe(function () {
      if (drawerCarpetaId) renderDrawer();
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    const modal = document.getElementById('modal-container');
    if (modal && modal.innerHTML.trim()) { closeModal(); return; }
    if (drawerCarpetaId) closeDrawer();
  });

  /* ---------------------------------------------------------------------------
   * 14. REGISTRO EN APPRouter
   * ------------------------------------------------------------------------ */

  if (window.AppRouter && typeof window.AppRouter.register === 'function') {
    window.AppRouter.register('carpetas', renderCarpetas);
  } else {
    window.renderCarpetas = renderCarpetas;
  }

})(window, document);