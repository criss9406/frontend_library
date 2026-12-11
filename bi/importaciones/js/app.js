/* =============================================================================
 * LogiFinance · Comercio Exterior
 * app.js — Router de vistas, rol global, helpers de formato y toasts
 *
 * Responsabilidades:
 *   1. Navegación entre las 5 vistas (dashboard | carpetas | tesoreria | fx | clientes)
 *   2. Interruptor [Vista Finanzas | Vista Operaciones] con guardas
 *   3. Re-render automático vía AppStore.subscribe()
 *   4. Helpers globales: formatUSD, getCarpetaFinanzas, showToast, etc.
 *   5. Registro de renderers para view-*.js (window.AppRouter.register)
 * ========================================================================== */
(function (window, document) {
  'use strict';

  const AppStore = window.AppStore;
  if (!AppStore) {
    console.error('[app] AppStore no encontrado. Carga js/store.js antes de js/app.js');
    return;
  }

  /* ---------------------------------------------------------------------------
   * 1. ALIASES DE VISTA
   * ------------------------------------------------------------------------ */

  // El HTML de Etapa 1 usa data-view="fx"; aceptamos también "cambio".
  const VIEW_ALIAS = { cambio: 'fx', 'mesa-de-cambio': 'fx', 'mesa-cambio': 'fx' };

  function normalizeView(id) {
    if (!id) return 'dashboard';
    return VIEW_ALIAS[id] || id;
  }

  const DEFAULT_TITLES = {
    dashboard: {
      titulo: 'Tablero Ejecutivo',
      subtitulo: 'Resumen consolidado de carpetas de importación, provisiones y caja.'
    },
    carpetas: {
      titulo: 'Carpetas y Embarques',
      subtitulo: 'Seguimiento operativo de despachos, BL/AWB y rendiciones.'
    },
    tesoreria: {
      titulo: 'Tesorería y Provisiones',
      subtitulo: 'Provisiones de fondos, anticipos de terceros y saldos imputables.'
    },
    fx: {
      titulo: 'Mesa de Cambio (FX)',
      subtitulo: 'Compras de divisas, tipo de cambio real y spread por operación.'
    },
    clientes: {
      titulo: 'Clientes y Cartolas',
      subtitulo: 'Estado de cuenta, líneas de crédito y cartolas por importador.'
    }
  };

  const RESTRICTED_VIEWS = ['tesoreria', 'fx'];

  /* ---------------------------------------------------------------------------
   * 2. REGISTRO DE RENDERERS + API PÚBLICA (window.AppRouter)
   * ------------------------------------------------------------------------ */

  const renderers = {};

  window.AppRouter = window.AppRouter || {};

  window.AppRouter.register = function (viewId, renderer) {
    if (typeof renderer !== 'function') {
      console.warn('[AppRouter] renderer inválido para', viewId);
      return;
    }
    renderers[normalizeView(viewId)] = renderer;
  };

  window.AppRouter.navigate = function (viewId) {
    navigate(viewId);
  };

  window.AppRouter.setRole = function (role) {
    setRole(role);
  };

  window.AppRouter.currentView = function () {
    return normalizeView(AppStore.state.currentView);
  };

  window.AppRouter.normalizeView = normalizeView;

  window.AppRouter.list = function () {
    return Object.keys(renderers);
  };

  /* ---------------------------------------------------------------------------
   * 3. HELPERS DE FORMATO
   * ------------------------------------------------------------------------ */

  const _nf0 = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0
  });
  const _nf2 = new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  const _nfPEN = new Intl.NumberFormat('es-PE', {
    style: 'currency', currency: 'PEN', minimumFractionDigits: 2, maximumFractionDigits: 4
  });
  const _numPE = new Intl.NumberFormat('es-PE');

  window.formatUSD = function (num) {
    const n = Number(num);
    return _nf0.format(isFinite(n) ? n : 0);
  };

  window.formatUSD2 = function (num) {
    const n = Number(num);
    return _nf2.format(isFinite(n) ? n : 0);
  };

  window.formatPEN = function (num) {
    const n = Number(num);
    return _nfPEN.format(isFinite(n) ? n : 0);
  };

  window.formatNumber = function (num) {
    const n = Number(num);
    return _numPE.format(isFinite(n) ? n : 0);
  };

  window.formatFecha = function (iso) {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  window.formatFechaCorta = function (iso) {
    if (!iso) return '—';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' });
  };

  window.diasHasta = function (iso) {
    if (!iso) return null;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return null;
    return Math.round((d - hoy) / 86400000);
  };

  /* ---------------------------------------------------------------------------
   * 4. FINANZAS POR CARPETA
   *
   * Devuelve:
   *   honorarios              → ingreso propio de la agencia
   *   totalGastosTerceros     → flete + derechos + almacenaje + extras
   *   gastosExtrasPendientes  → extras NO refacturados (fuga real)
   *   deficitProvision        → caja propia comprometida
   *   margenNetoReal          → honorarios − fugas (per-carpeta, sin FX)
   *   cobertura               → 0..1 (provisión / totalGastosTerceros)
   * ------------------------------------------------------------------------ */

  const FINANZAS_VACIO = {
    honorarios: 0,
    presupuestoTerceros: 0,
    provisionRecibida: 0,
    totalGastosExtras: 0,
    gastosExtrasPendientes: 0,
    gastosExtrasRefacturados: 0,
    totalGastosTerceros: 0,
    deficitProvision: 0,
    saldoAFavor: 0,
    cajaComprometida: 0,
    margenNetoReal: 0,
    cobertura: 1,
    pagosProveedor: 0,
    gastosExtras: []
  };

  window.getCarpetaFinanzas = function (carpeta) {
    if (!carpeta) return Object.assign({}, FINANZAS_VACIO);

    const honorarios = Number(carpeta.honorarios) || 0;
    const presupuestoTerceros = Number(carpeta.presupuestoTerceros) || 0;
    const provisionRecibida = Number(carpeta.provisionRecibida) || 0;
    const gastosExtras = Array.isArray(carpeta.gastosExtras) ? carpeta.gastosExtras : [];

    let totalGastosExtras = 0;
    let gastosExtrasPendientes = 0;

    for (let i = 0; i < gastosExtras.length; i++) {
      const monto = Number(gastosExtras[i].monto) || 0;
      totalGastosExtras += monto;
      if (!gastosExtras[i].refacturado) {
        gastosExtrasPendientes += monto;
      }
    }

    const gastosExtrasRefacturados = totalGastosExtras - gastosExtrasPendientes;
    const totalGastosTerceros = presupuestoTerceros + totalGastosExtras;
    const deficitProvision = Math.max(0, totalGastosTerceros - provisionRecibida);
    const saldoAFavor = Math.max(0, provisionRecibida - totalGastosTerceros);
    const cobertura = totalGastosTerceros > 0
      ? Math.min(1, provisionRecibida / totalGastosTerceros)
      : 1;

    // Margen neto operativo (sin FX, que se atribuye a nivel de operación):
    // honorarios propios menos las fugas (extras no refacturados).
    const margenNetoReal = honorarios - gastosExtrasPendientes;

    return {
      honorarios: honorarios,
      presupuestoTerceros: presupuestoTerceros,
      provisionRecibida: provisionRecibida,
      totalGastosExtras: totalGastosExtras,
      gastosExtrasPendientes: gastosExtrasPendientes,
      gastosExtrasRefacturados: gastosExtrasRefacturados,
      totalGastosTerceros: totalGastosTerceros,
      deficitProvision: deficitProvision,
      saldoAFavor: saldoAFavor,
      cajaComprometida: deficitProvision,
      margenNetoReal: margenNetoReal,
      cobertura: cobertura,
      pagosProveedor: Number(carpeta.pagosProveedorUSD) || 0,
      gastosExtras: gastosExtras
    };
  };

  /* ---------------------------------------------------------------------------
   * 5. TOASTS
   * ------------------------------------------------------------------------ */

  const TOAST_STYLE_ID = 'lf-toast-styles';

  function injectToastStyles() {
    if (document.getElementById(TOAST_STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = TOAST_STYLE_ID;
    style.textContent = [
      '.toast-host{position:fixed;right:24px;bottom:24px;z-index:200;display:flex;flex-direction:column;gap:10px;pointer-events:none}',
      '.toast{display:flex;align-items:center;gap:10px;padding:11px 16px;min-width:220px;max-width:360px;border-radius:10px;background:#0F172A;color:#FFF;font-size:13px;font-weight:500;box-shadow:0 18px 40px -18px rgba(15,23,42,.55);opacity:0;transform:translateY(8px);transition:opacity .2s ease,transform .2s ease;pointer-events:auto}',
      '.toast.is-visible{opacity:1;transform:translateY(0)}',
      '.toast__icon{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;font-size:11px;font-weight:700;background:rgba(255,255,255,.15);color:#FFF;flex:0 0 20px}',
      '.toast__msg{flex:1;line-height:1.35}',
      '.toast--success{background:#065F46}',
      '.toast--success .toast__icon{background:rgba(16,185,129,.4)}',
      '.toast--error{background:#991B1B}',
      '.toast--error .toast__icon{background:rgba(239,68,68,.4)}',
      '.toast--warning{background:#92400E}',
      '.toast--warning .toast__icon{background:rgba(245,158,11,.4)}',
      '.toast--info{background:#1E3A8A}',
      '.toast--info .toast__icon{background:rgba(59,130,246,.4)}'
    ].join('');
    document.head.appendChild(style);
  }

  window.showToast = function (message, type) {
    type = type || 'success';
    injectToastStyles();

    let host = document.getElementById('toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toast-host';
      host.className = 'toast-host';
      document.body.appendChild(host);
    }

    const icons = { success: '✓', error: '✕', warning: '!', info: 'i' };
    const el = document.createElement('div');
    el.className = 'toast toast--' + type;
    el.setAttribute('role', 'status');
    el.innerHTML = '<span class="toast__icon">' + (icons[type] || '·') + '</span><span class="toast__msg"></span>';
    el.querySelector('.toast__msg').textContent = String(message);

    host.appendChild(el);
    requestAnimationFrame(function () {
      el.classList.add('is-visible');
    });

    setTimeout(function () {
      el.classList.remove('is-visible');
      setTimeout(function () { el.remove(); }, 260);
    }, 3200);
  };

  /* ---------------------------------------------------------------------------
   * 6. SINCRONIZACIÓN DE UI (header / nav / role switch / sidebar)
   * ------------------------------------------------------------------------ */

  function updateHeader(viewId) {
    let meta = null;
    if (AppStore.VIEW_META && AppStore.VIEW_META[viewId]) {
      meta = AppStore.VIEW_META[viewId];
    } else {
      meta = DEFAULT_TITLES[viewId] || { titulo: 'Vista', subtitulo: '' };
    }
    const elTitulo = document.getElementById('view-title');
    const elSub = document.getElementById('view-subtitle');
    if (elTitulo) elTitulo.textContent = meta.titulo || '';
    if (elSub) elSub.textContent = meta.subtitulo || '';
  }

  function updateNavActive(viewId) {
    const items = document.querySelectorAll('#main-nav .nav-item');
    for (let i = 0; i < items.length; i++) {
      const a = items[i];
      const v = normalizeView(a.getAttribute('data-view'));
      const isActive = v === viewId;
      a.classList.toggle('is-active', isActive);
      if (isActive) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  }

  function updateRoleSwitch(role) {
    const btns = document.querySelectorAll('.role-switch__btn');
    for (let i = 0; i < btns.length; i++) {
      const btn = btns[i];
      const isActive = btn.getAttribute('data-role') === role;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
    }
  }

  function updateSidebarVisibility(role) {
    const items = document.querySelectorAll('#main-nav .nav-item');
    for (let i = 0; i < items.length; i++) {
      const a = items[i];
      const v = normalizeView(a.getAttribute('data-view'));
      const hide = role === 'operaciones' && RESTRICTED_VIEWS.indexOf(v) !== -1;
      a.style.display = hide ? 'none' : '';
    }
  }

  /* ---------------------------------------------------------------------------
   * 7. RENDER
   * ------------------------------------------------------------------------ */

  function render() {
    const viewId = normalizeView(AppStore.state.currentView);
    const role = AppStore.state.userRole;

    // Guarda: modo operaciones nunca debe ver vistas financieras
    if (role === 'operaciones' && RESTRICTED_VIEWS.indexOf(viewId) !== -1) {
      if (AppStore.setState) {
        AppStore.setState({ currentView: 'carpetas' });
      } else {
        AppStore.state.currentView = 'carpetas';
      }
      return;
    }

    updateHeader(viewId);
    updateNavActive(viewId);
    updateRoleSwitch(role);
    updateSidebarVisibility(role);

    const main = document.getElementById('app-content');
    if (!main) return;

    const renderer = renderers[viewId];
    if (typeof renderer === 'function') {
      try {
        renderer(main, AppStore);
      } catch (err) {
        console.error('[app] Error renderizando vista "' + viewId + '":', err);
        main.innerHTML =
          '<div class="empty-state">' +
            '<div class="empty-state__icon">!</div>' +
            '<div class="empty-state__title">No se pudo renderizar la vista</div>' +
            '<div class="empty-state__text">' +
              (err && err.message ? String(err.message) : 'Error desconocido') +
            '</div>' +
          '</div>';
      }
    } else {
      main.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-state__icon">◌</div>' +
          '<div class="empty-state__title">Vista en construcción</div>' +
          '<div class="empty-state__text">La vista <b>' + viewId + '</b> aún no tiene renderer registrado.</div>' +
        '</div>';
    }
  }

  /* ---------------------------------------------------------------------------
   * 8. NAVEGACIÓN Y ROL
   * ------------------------------------------------------------------------ */

  function navigate(viewIdRaw) {
    let viewId = normalizeView(viewIdRaw);

    // Guarda: no permitir navegar a vistas restringidas en modo operaciones
    if (AppStore.state.userRole === 'operaciones' && RESTRICTED_VIEWS.indexOf(viewId) !== -1) {
      viewId = 'carpetas';
    }

    if (typeof AppStore.navigate === 'function') {
      AppStore.navigate(viewId);
    } else if (typeof AppStore.setState === 'function') {
      AppStore.setState({ currentView: viewId });
    } else {
      AppStore.state.currentView = viewId;
      render();
    }
  }

  function setRole(role) {
    if (role !== 'finanzas' && role !== 'operaciones') return;
    if (AppStore.state.userRole === role) return;

    if (typeof AppStore.setRole === 'function') {
      AppStore.setRole(role);
    } else if (typeof AppStore.setState === 'function') {
      AppStore.setState({ userRole: role });
    } else {
      AppStore.state.userRole = role;
      render();
    }

    // Guarda defensiva: si el store no redirigió, forzamos la salida
    const current = normalizeView(AppStore.state.currentView);
    if (role === 'operaciones' && RESTRICTED_VIEWS.indexOf(current) !== -1) {
      navigate('carpetas');
    }
  }

  /* ---------------------------------------------------------------------------
   * 9. BOOT
   * ------------------------------------------------------------------------ */

  function init() {
    // Sidebar nav
    const navItems = document.querySelectorAll('#main-nav .nav-item');
    for (let i = 0; i < navItems.length; i++) {
      navItems[i].addEventListener('click', function (e) {
        e.preventDefault();
        navigate(this.getAttribute('data-view'));
      });
    }

    // Role switch
    const roleBtns = document.querySelectorAll('.role-switch__btn');
    for (let i = 0; i < roleBtns.length; i++) {
      roleBtns[i].addEventListener('click', function () {
        setRole(this.getAttribute('data-role'));
      });
    }

    // Suscripción al store → render automático
    if (typeof AppStore.subscribe === 'function') {
      AppStore.subscribe(function () { render(); });
    }

    // Render inicial
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})(window, document);