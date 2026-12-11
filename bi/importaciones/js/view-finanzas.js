/* =============================================================================
 * LogiFinance · Comercio Exterior
 * view-finanzas.js — Vistas financieras desacopladas (Etapa 4)
 *
 *   tesoreria → Transferencias recibidas + Imputación multi-carpeta
 *   fx        → Mesa de cambio + Registro de compras de divisa con spread
 *   clientes  → Directorio de importadores + Cartola cronológica
 *
 * Depende de: window.AppStore, window.AppRouter, window.formatUSD,
 *             window.formatUSD2, window.formatFecha, window.getCarpetaFinanzas,
 *             window.showToast
 * ========================================================================== */
(function (window, document) {
  'use strict';

  const AppStore = window.AppStore;
  if (!AppStore) {
    console.error('[view-finanzas] AppStore no disponible');
    return;
  }

  /* ---------------------------------------------------------------------------
   * 1. ALIASES DE HELPERS (con fallback defensivo)
   * ------------------------------------------------------------------------ */

  const fmtUSD = window.formatUSD || function (n) { return '$' + Number(n || 0).toFixed(0); };
  const fmtUSD2 = window.formatUSD2 || function (n) { return '$' + Number(n || 0).toFixed(2); };
  const fmtFecha = window.formatFecha || function (iso) { return iso || '—'; };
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
  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }
  function sumImputado(abono) {
    return (abono.asignaciones || []).reduce(function (s, a) {
      return s + (Number(a.monto) || 0);
    }, 0);
  }
  function saldoAbono(abono) {
    return Math.max(0, (Number(abono.montoTotal) || 0) - sumImputado(abono));
  }
  function fxSpread(op) {
    const spread = (Number(op.tcCobradoCliente) || 0) - (Number(op.tcReal) || 0);
    return (Number(op.montoUSD) || 0) * spread;
  }

  /* ---------------------------------------------------------------------------
   * 2. MODAL UTILITIES
   * ------------------------------------------------------------------------ */

  function openModal(html) {
    const c = document.getElementById('modal-container');
    if (!c) return;
    c.innerHTML = '<div class="modal-overlay" data-close></div>' + html;
    c.querySelectorAll('[data-close]').forEach(function (el) {
      el.addEventListener('click', closeModal);
    });
  }

  function closeModal() {
    const c = document.getElementById('modal-container');
    if (c) c.innerHTML = '';
  }

  function kpiMini(label, value, color) {
    const map = {
      blue:  { bg: 'var(--blue-soft)',  fg: 'var(--blue)' },
      green: { bg: 'var(--green-soft)', fg: 'var(--green-ink)' },
      amber: { bg: 'var(--amber-soft)', fg: 'var(--amber-ink)' },
      slate: { bg: 'var(--surface-2)',  fg: 'var(--text)' }
    };
    const c = map[color] || map.slate;
    return '' +
      '<div style="padding:14px 16px;background:' + c.bg + ';border-radius:10px;border:1px solid var(--border)">' +
        '<div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:' + c.fg + ';opacity:.8">' + label + '</div>' +
        '<div style="margin-top:4px;font-size:18px;font-weight:700;letter-spacing:-.02em;color:' + c.fg + ';font-variant-numeric:tabular-nums;font-feature-settings:\'tnum\' 1">' + value + '</div>' +
      '</div>';
  }

  /* ===========================================================================
   * 3. VISTA TESORERÍA Y PROVISIONES
   * ======================================================================== */

  function renderTesoreria(root) {
    const abonos = (AppStore.abonosClientes || []).slice().sort(function (a, b) {
      return (b.fecha || '').localeCompare(a.fecha || '');
    });

    let totalRecibido = 0, totalImputado = 0, totalDisponible = 0;
    abonos.forEach(function (a) {
      totalRecibido += Number(a.montoTotal) || 0;
      totalImputado += sumImputado(a);
      totalDisponible += saldoAbono(a);
    });

    const rows = abonos.map(function (a) {
      const cli = getCliente(a.clienteId);
      const imputado = sumImputado(a);
      const saldo = saldoAbono(a);
      const asignCount = (a.asignaciones || []).length;
      const puedeImputar = saldo > 0;

      return '' +
        '<tr>' +
          '<td>' +
            '<span class="table__primary">' + fmtFecha(a.fecha) + '</span>' +
            '<span class="table__secondary">' + (a.codigo || '—') + '</span>' +
          '</td>' +
          '<td>' +
            '<span class="table__primary">' + (cli ? cli.nombreCorto : '—') + '</span>' +
            '<span class="table__secondary">' + (a.medio || '—') + '</span>' +
          '</td>' +
          '<td class="num">' + fmtUSD(a.montoTotal) + '</td>' +
          '<td class="num">' + fmtUSD(imputado) +
            (asignCount > 0
              ? '<span class="table__secondary" style="text-align:right">' + asignCount +
                ' carpeta' + (asignCount !== 1 ? 's' : '') + '</span>'
              : '') +
          '</td>' +
          '<td class="num ' + (saldo > 0 ? 'text-blue' : 'text-soft') + '">' + fmtUSD(saldo) + '</td>' +
          '<td style="text-align:right">' +
            (puedeImputar
              ? '<button class="btn btn--sm btn--primary" data-imputar="' + a.id + '">Imputar a Carpetas</button>'
              : '<span class="text-soft fs-11">Totalmente imputado</span>') +
          '</td>' +
        '</tr>';
    }).join('');

    root.innerHTML = '' +
      '<div class="view-stack">' +
        '<div class="card">' +
          '<div class="card__head">' +
            '<div>' +
              '<h3 class="card__title">Tesorería y Provisiones</h3>' +
            '</div>' +
            '<button class="btn btn--primary" id="btn-nueva-transferencia">+ Registrar Transferencia de Cliente</button>' +
          '</div>' +
          '<div class="card__body card__body--flush">' +
            '<div class="grid grid--3" style="padding:16px 18px;gap:12px">' +
              kpiMini('Total Recibido', fmtUSD(totalRecibido), 'blue') +
              kpiMini('Total Imputado', fmtUSD(totalImputado), 'green') +
              kpiMini('Saldo Disponible', fmtUSD(totalDisponible), totalDisponible > 0 ? 'amber' : 'slate') +
            '</div>' +
            '<div class="table-wrap">' +
              '<table class="table">' +
                '<thead><tr>' +
                  '<th>Fecha</th>' +
                  '<th>Cliente</th>' +
                  '<th class="num">Monto Recibido</th>' +
                  '<th class="num">Imputado a Carpetas</th>' +
                  '<th class="num">Saldo Disponible</th>' +
                  '<th style="text-align:right">Acciones</th>' +
                '</tr></thead>' +
                '<tbody>' +
                  (rows || '<tr><td colspan="6" style="text-align:center;padding:32px;color:#94A3B8">Sin transferencias registradas.</td></tr>') +
                '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    const btnNew = root.querySelector('#btn-nueva-transferencia');
    if (btnNew) btnNew.addEventListener('click', openNuevaTransferenciaModal);

    root.querySelectorAll('[data-imputar]').forEach(function (btn) {
      btn.addEventListener('click', function () { openImputarModal(btn.dataset.imputar); });
    });
  }

  /* --- 3.A Modal: Nueva Transferencia --- */
  function openNuevaTransferenciaModal() {
    const opcionesCliente = AppStore.clientes.map(function (c) {
      return '<option value="' + c.id + '">' + c.nombre + '</option>';
    }).join('');

    openModal('' +
      '<div class="modal" role="dialog" aria-modal="true">' +
        '<div class="modal__head">' +
          '<div>' +
            '<div class="modal__title">Registrar Transferencia de Cliente</div>' +
            '<div class="modal__subtitle">Ingresa el abono global recibido en cuenta. Quedará como saldo a favor hasta imputarse a carpetas.</div>' +
          '</div>' +
          '<button type="button" class="btn btn--ghost btn--icon" data-close aria-label="Cerrar">&times;</button>' +
        '</div>' +
        '<form id="form-transferencia" novalidate autocomplete="off">' +
          '<div class="modal__body">' +
            '<div class="form-grid">' +
              '<div class="form-field" data-field="clienteId">' +
                '<label class="form-label" for="trf-cliente">Cliente *</label>' +
                '<select id="trf-cliente" name="clienteId">' +
                  '<option value="">— Selecciona —</option>' +
                  opcionesCliente +
                '</select>' +
                '<div class="form-error" style="display:none"></div>' +
              '</div>' +
              '<div class="form-field" data-field="fecha">' +
                '<label class="form-label" for="trf-fecha">Fecha *</label>' +
                '<input id="trf-fecha" name="fecha" type="date" value="' + todayISO() + '" />' +
                '<div class="form-error" style="display:none"></div>' +
              '</div>' +
              '<div class="form-field" data-field="montoTotal">' +
                '<label class="form-label" for="trf-monto">Monto USD *</label>' +
                '<input id="trf-monto" name="montoTotal" type="number" min="1" step="0.01" placeholder="0.00" />' +
                '<div class="form-error" style="display:none"></div>' +
              '</div>' +
              '<div class="form-field" data-field="medio">' +
                '<label class="form-label" for="trf-medio">Medio / Referencia</label>' +
                '<input id="trf-medio" name="medio" type="text" placeholder="Transferencia — BCP" />' +
                '<span class="form-hint">Banco o número de operación</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="modal__foot">' +
            '<button type="button" class="btn" data-close>Cancelar</button>' +
            '<button type="submit" class="btn btn--primary">Registrar</button>' +
          '</div>' +
        '</form>' +
      '</div>'
    );

    const form = document.getElementById('form-transferencia');

    function setFieldError(fieldName, msg) {
      const field = form.querySelector('[data-field="' + fieldName + '"]');
      if (!field) return;
      const input = field.querySelector('input, select, textarea');
      const errEl = field.querySelector('.form-error');
      if (msg) {
        if (input) input.classList.add('is-invalid');
        field.classList.add('is-invalid');
        if (errEl) {
          errEl.textContent = msg;
          errEl.style.display = 'flex';
        }
      } else {
        if (input) input.classList.remove('is-invalid');
        field.classList.remove('is-invalid');
        if (errEl) {
          errEl.textContent = '';
          errEl.style.display = 'none';
        }
      }
    }

    form.querySelectorAll('input, select').forEach(function (inp) {
      inp.addEventListener('input', function () {
        if (inp.name) setFieldError(inp.name, null);
      });
      inp.addEventListener('change', function () {
        if (inp.name) setFieldError(inp.name, null);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const fd = new FormData(form);
      const clienteId = String(fd.get('clienteId') || '').trim();
      const fecha = String(fd.get('fecha') || '').trim();
      const rawMonto = fd.get('montoTotal');
      const monto = Number(rawMonto);
      const medio = String(fd.get('medio') || 'Transferencia').trim();

      let hasErrors = false;
      if (!clienteId) {
        setFieldError('clienteId', 'Selecciona un cliente.');
        hasErrors = true;
      }
      if (!fecha) {
        setFieldError('fecha', 'Ingresa una fecha.');
        hasErrors = true;
      }
      if (!rawMonto || isNaN(monto) || monto <= 0) {
        setFieldError('montoTotal', 'Ingresa un monto válido mayor a 0.');
        hasErrors = true;
      }

      if (hasErrors) return;

      const count = (AppStore.abonosClientes || []).length + 1;
      const nuevo = {
        id: 'abo-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        codigo: 'TRF-' + new Date().getFullYear() + '-' + String(count + 140).padStart(4, '0'),
        fecha: fecha,
        clienteId: clienteId,
        montoTotal: monto,
        moneda: 'USD',
        medio: medio || 'Transferencia',
        referencia: 'AUTO',
        asignaciones: []
      };
      if (!Array.isArray(AppStore.abonosClientes)) AppStore.abonosClientes = [];
      AppStore.abonosClientes.push(nuevo);

      closeModal();
      AppStore.setState({});
      showToast('Transferencia registrada · ' + fmtUSD(monto), 'success');
    });
  }

  /* --- 3.B Modal: Imputación multi-carpeta --- */
  function openImputarModal(abonoId) {
    const abono = (AppStore.abonosClientes || []).find(function (a) { return a.id === abonoId; });
    if (!abono) return;

    const saldo = saldoAbono(abono);
    if (saldo <= 0) {
      showToast('Esta transferencia no tiene saldo disponible.', 'warning');
      return;
    }

    const cliente = getCliente(abono.clienteId);
    const carpetasCliente = AppStore.carpetas.filter(function (c) {
      return c.clienteId === abono.clienteId && c.etapa !== 'Cerrado / Pagado';
    });

    if (!carpetasCliente.length) {
      showToast('El cliente no tiene carpetas abiertas.', 'info');
      return;
    }

    const filas = carpetasCliente.map(function (c) {
      const f = getFin(c);
      const prov = Number(c.provisionRecibida) || 0;
      const total = f.totalGastosTerceros;
      const deficit = f.deficitProvision;

      return '' +
        '<tr>' +
          '<td>' +
            '<span class="table__primary">' + c.codigo + '</span>' +
            '<span class="table__secondary">' + c.etapa + '</span>' +
          '</td>' +
          '<td class="num">' + fmtUSD(prov) + '</td>' +
          '<td class="num">' + fmtUSD(total) + '</td>' +
          '<td class="num ' + (deficit > 0 ? 'text-red' : 'text-green') + '">' +
            (deficit > 0 ? fmtUSD(deficit) : '— Cubierta —') +
          '</td>' +
          '<td style="text-align:right;width:150px">' +
            '<div class="form-field">' +
              '<input type="number" style="text-align:right;width:100%" ' +
                'data-carpeta-input="' + c.id + '" min="0" max="' + Math.max(0, deficit) + '" step="1" placeholder="0" value="0" />' +
            '</div>' +
          '</td>' +
        '</tr>';
    }).join('');

    openModal('' +
      '<div class="modal modal--lg" role="dialog" aria-modal="true" style="max-width:min(780px,94vw);width:100%">' +
        '<div class="modal__head">' +
          '<div>' +
            '<div class="modal__title">Imputar Abono a Carpetas</div>' +
            '<div class="modal__subtitle">' +
              (cliente ? cliente.nombre : '—') + ' · ' + (abono.codigo || '') +
              ' · Saldo disponible: <b class="tabular">' + fmtUSD(saldo) + '</b>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn btn--ghost btn--icon" data-close aria-label="Cerrar">&times;</button>' +
        '</div>' +
        '<div class="modal__body">' +
          '<p style="margin:0 0 12px;font-size:12.5px;color:#64748B">' +
            'Distribuye el saldo entre las carpetas abiertas del cliente. El déficit mostrado es el monto pendiente de provisión actual.' +
          '</p>' +
          '<div style="background:#EFF6FF;border:1px solid #DBEAFE;border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:12.5px">' +
            'Distribuido: <b id="imputar-total" class="tabular">' + fmtUSD(0) + '</b> / ' + fmtUSD(saldo) +
            ' · Restante: <b id="imputar-restante" class="tabular">' + fmtUSD(saldo) + '</b>' +
          '</div>' +
          '<div class="table-wrap">' +
            '<table class="table table--compact">' +
              '<thead><tr>' +
                '<th>Carpeta</th>' +
                '<th class="num">Provisión Actual</th>' +
                '<th class="num">Gastos Terceros</th>' +
                '<th class="num">Déficit</th>' +
                '<th style="text-align:right">Imputar USD</th>' +
              '</tr></thead>' +
              '<tbody>' + filas + '</tbody>' +
            '</table>' +
          '</div>' +
          '<div id="imputar-error" class="form-error" style="display:none;margin-top:10px"></div>' +
        '</div>' +
        '<div class="modal__foot">' +
          '<button type="button" class="btn" data-close>Cancelar</button>' +
          '<button type="button" class="btn btn--primary" id="btn-guardar-imputacion" disabled>Guardar Imputación</button>' +
        '</div>' +
      '</div>'
    );

    const inputs = document.querySelectorAll('[data-carpeta-input]');
    const totalEl = document.getElementById('imputar-total');
    const restEl = document.getElementById('imputar-restante');
    const guardarBtn = document.getElementById('btn-guardar-imputacion');
    const errorEl = document.getElementById('imputar-error');

    function recalc() {
      let total = 0;
      let hasNegative = false;
      inputs.forEach(function (inp) {
        const val = Number(inp.value) || 0;
        if (val < 0) {
          hasNegative = true;
          inp.classList.add('is-invalid');
        } else {
          inp.classList.remove('is-invalid');
        }
        total += val;
      });
      totalEl.textContent = fmtUSD(total);
      restEl.textContent = fmtUSD(saldo - total);

      let errMsg = '';
      if (hasNegative) {
        errMsg = 'Los montos a imputar no pueden ser negativos.';
      } else if (total > saldo) {
        errMsg = 'El monto total a imputar (' + fmtUSD(total) + ') supera el saldo disponible (' + fmtUSD(saldo) + ').';
      }

      if (errMsg) {
        if (errorEl) { errorEl.textContent = errMsg; errorEl.style.display = 'flex'; }
      } else {
        if (errorEl) { errorEl.textContent = ''; errorEl.style.display = 'none'; }
      }

      const ok = total > 0 && total <= saldo && !hasNegative;
      guardarBtn.disabled = !ok;
      guardarBtn.style.opacity = ok ? '1' : '.5';
    }

    inputs.forEach(function (inp) { inp.addEventListener('input', recalc); });
    recalc();

    guardarBtn.addEventListener('click', function () {
      const asignaciones = [];
      let hasNegative = false;
      inputs.forEach(function (inp) {
        const monto = Number(inp.value) || 0;
        if (monto < 0) hasNegative = true;
        if (monto > 0) asignaciones.push({ carpetaId: inp.dataset.carpetaInput, monto: monto });
      });
      const total = asignaciones.reduce(function (s, a) { return s + a.monto; }, 0);

      if (hasNegative || total <= 0 || total > saldo) {
        if (errorEl) {
          errorEl.textContent = total > saldo
            ? 'El monto total supera el saldo disponible.'
            : 'Distribución inválida. Ingresa al menos un monto.';
          errorEl.style.display = 'flex';
        }
        return;
      }

      asignaciones.forEach(function (asg) {
        const carp = getCarpeta(asg.carpetaId);
        if (carp) {
          carp.provisionRecibida = (Number(carp.provisionRecibida) || 0) + asg.monto;
        }
        if (!Array.isArray(abono.asignaciones)) abono.asignaciones = [];
        abono.asignaciones.push({ carpetaId: asg.carpetaId, monto: asg.monto });
      });

      closeModal();
      AppStore.setState({});
      showToast(
        'Imputados ' + fmtUSD(total) + ' en ' + asignaciones.length +
        ' carpeta' + (asignaciones.length !== 1 ? 's' : ''),
        'success'
      );
    });
  }

  /* ===========================================================================
   * 4. VISTA MESA DE CAMBIO (FX)
   * ======================================================================== */

  function renderCambio(root) {
    const ops = (AppStore.operacionesFX || []).slice().sort(function (a, b) {
      return (b.fecha || '').localeCompare(a.fecha || '');
    });

    let totalSpread = 0, totalUSD = 0;
    ops.forEach(function (op) {
      totalSpread += fxSpread(op);
      totalUSD += Number(op.montoUSD) || 0;
    });

    const rows = ops.map(function (op) {
      const spread = fxSpread(op);
      const spreadPos = spread >= 0;
      const carpetas = (op.carpetasVinculadas || []).map(function (id) {
        const c = getCarpeta(id);
        return c ? c.codigo : id;
      });

      return '' +
        '<tr>' +
          '<td>' +
            '<span class="table__primary">' + fmtFecha(op.fecha) + '</span>' +
            '<span class="table__secondary">' + (op.codigo || '—') + '</span>' +
          '</td>' +
          '<td>' + (op.banco || '—') + '</td>' +
          '<td class="num">' + fmtUSD(op.montoUSD) + '</td>' +
          '<td class="num">' + (Number(op.tcReal) || 0).toFixed(4) + '</td>' +
          '<td class="num">' + (Number(op.tcCobradoCliente) || 0).toFixed(4) + '</td>' +
          '<td>' +
            '<span class="table__primary">' + (op.proveedorDestino || '—') + '</span>' +
            (carpetas.length
              ? '<span class="table__secondary">' + carpetas.join(' · ') + '</span>'
              : '') +
          '</td>' +
          '<td class="num ' + (spreadPos ? 'text-green' : 'text-red') + '">' +
            (spreadPos ? '+' : '') + fmtUSD2(spread) +
          '</td>' +
        '</tr>';
    }).join('');

    root.innerHTML = '' +
      '<div class="view-stack">' +
        '<div class="card">' +
          '<div class="card__head">' +
            '<div>' +
              '<h3 class="card__title">Mesa de Cambio y Pagos Internacionales</h3>' +
            '</div>' +
            '<button class="btn btn--primary" id="btn-nueva-fx">+ Registrar Compra de Divisa (FX)</button>' +
          '</div>' +
          '<div class="card__body card__body--flush">' +
            '<div class="grid grid--3" style="padding:16px 18px;gap:12px">' +
              kpiMini('Volumen Comprado', fmtUSD(totalUSD), 'blue') +
              kpiMini('Operaciones FX', String(ops.length), 'slate') +
              kpiMini(
                'Resultado Cambiario',
                (totalSpread >= 0 ? '+' : '') + fmtUSD2(totalSpread),
                totalSpread >= 0 ? 'green' : 'amber'
              ) +
            '</div>' +
            '<div class="table-wrap">' +
              '<table class="table">' +
                '<thead><tr>' +
                  '<th>Fecha</th>' +
                  '<th>Institución / Mesa</th>' +
                  '<th class="num">Monto USD</th>' +
                  '<th class="num">T.C. Real</th>' +
                  '<th class="num">T.C. Cobrado</th>' +
                  '<th>Proveedor / Carpetas</th>' +
                  '<th class="num">Resultado Cambiario</th>' +
                '</tr></thead>' +
                '<tbody>' +
                  (rows || '<tr><td colspan="7" style="text-align:center;padding:32px;color:#94A3B8">Sin operaciones registradas.</td></tr>') +
                '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    const btn = root.querySelector('#btn-nueva-fx');
    if (btn) btn.addEventListener('click', openNuevaFXModal);
  }

  function openNuevaFXModal() {
    const carpetasOpts = AppStore.carpetas
      .filter(function (c) { return c.etapa !== 'Cerrado / Pagado'; })
      .map(function (c) {
        const cli = getCliente(c.clienteId);
        return '<option value="' + c.id + '">' +
          c.codigo + ' · ' + (cli ? cli.nombreCorto : '—') +
        '</option>';
      }).join('');

    openModal('' +
      '<div class="modal modal--lg" role="dialog" aria-modal="true" style="max-width:min(760px,94vw);width:100%">' +
        '<div class="modal__head">' +
          '<div>' +
            '<div class="modal__title">Registrar Compra de Divisa (FX)</div>' +
            '<div class="modal__subtitle">Ingresa los tipos de cambio real y cobrado al cliente. El spread se calcula al instante y suma al margen neto.</div>' +
          '</div>' +
          '<button type="button" class="btn btn--ghost btn--icon" data-close aria-label="Cerrar">&times;</button>' +
        '</div>' +
        '<form id="form-fx" novalidate autocomplete="off">' +
          '<div class="modal__body">' +
            '<div class="form-grid">' +
              '<div class="form-field" data-field="fecha">' +
                '<label class="form-label" for="fx-fecha">Fecha *</label>' +
                '<input id="fx-fecha" name="fecha" type="date" value="' + todayISO() + '" />' +
                '<div class="form-error" style="display:none"></div>' +
              '</div>' +
              '<div class="form-field" data-field="banco">' +
                '<label class="form-label" for="fx-banco">Institución / Mesa *</label>' +
                '<input id="fx-banco" name="banco" type="text" placeholder="Banco de Crédito" />' +
                '<div class="form-error" style="display:none"></div>' +
              '</div>' +
              '<div class="form-field" data-field="montoUSD">' +
                '<label class="form-label" for="fx-monto">Monto USD *</label>' +
                '<input id="fx-monto" name="montoUSD" type="number" min="1" step="0.01" placeholder="0.00" data-fx-input />' +
                '<div class="form-error" style="display:none"></div>' +
              '</div>' +
              '<div class="form-field" data-field="tcReal">' +
                '<label class="form-label" for="fx-tc-real">T.C. Real Cierre *</label>' +
                '<input id="fx-tc-real" name="tcReal" type="number" min="0" step="0.0001" placeholder="3.7400" data-fx-input />' +
                '<div class="form-error" style="display:none"></div>' +
              '</div>' +
              '<div class="form-field" data-field="tcCobradoCliente">' +
                '<label class="form-label" for="fx-tc-cobrado">T.C. Cobrado Cliente *</label>' +
                '<input id="fx-tc-cobrado" name="tcCobradoCliente" type="number" min="0" step="0.0001" placeholder="3.7650" data-fx-input />' +
                '<div class="form-error" style="display:none"></div>' +
              '</div>' +
              '<div class="form-field" data-field="proveedorDestino">' +
                '<label class="form-label" for="fx-proveedor">Proveedor / Naviera Destino</label>' +
                '<input id="fx-proveedor" name="proveedorDestino" type="text" placeholder="Maersk Line — flete" />' +
                '<span class="form-hint">Beneficiario del giro o pago al exterior</span>' +
              '</div>' +
              '<div class="form-field form-field--full" data-field="carpetasVinculadas">' +
                '<label class="form-label" for="fx-carpetas">Carpetas Cubiertas</label>' +
                '<select id="fx-carpetas" name="carpetasVinculadas" multiple size="4" ' +
                        'style="min-height:104px;height:auto">' +
                  carpetasOpts +
                '</select>' +
                '<span class="form-hint">Ctrl / Cmd + clic para seleccionar varias.</span>' +
              '</div>' +
            '</div>' +
            '<div id="fx-preview" style="margin-top:14px;padding:12px 14px;border-radius:8px;background:var(--surface-2, #F8FAFC);border:1px solid var(--border, #E2E8F0);font-size:13px">' +
              'Spread estimado: <b class="tabular">—</b>' +
            '</div>' +
          '</div>' +
          '<div class="modal__foot">' +
            '<button type="button" class="btn" data-close>Cancelar</button>' +
            '<button type="submit" class="btn btn--primary">Registrar FX</button>' +
          '</div>' +
        '</form>' +
      '</div>'
    );

    const form = document.getElementById('form-fx');
    const preview = document.getElementById('fx-preview');

    function setFxError(fieldName, msg) {
      const field = form.querySelector('[data-field="' + fieldName + '"]');
      if (!field) return;
      const input = field.querySelector('input, select, textarea');
      const errEl = field.querySelector('.form-error');
      if (msg) {
        if (input) input.classList.add('is-invalid');
        field.classList.add('is-invalid');
        if (errEl) {
          errEl.textContent = msg;
          errEl.style.display = 'flex';
        }
      } else {
        if (input) input.classList.remove('is-invalid');
        field.classList.remove('is-invalid');
        if (errEl) {
          errEl.textContent = '';
          errEl.style.display = 'none';
        }
      }
    }

    form.querySelectorAll('input, select').forEach(function (inp) {
      inp.addEventListener('input', function () {
        if (inp.name) setFxError(inp.name, null);
      });
      inp.addEventListener('change', function () {
        if (inp.name) setFxError(inp.name, null);
      });
    });

    function updatePreview() {
      const fd = new FormData(form);
      const monto = Number(fd.get('montoUSD'));
      const tcReal = Number(fd.get('tcReal'));
      const tcCobrado = Number(fd.get('tcCobradoCliente'));
      if (monto > 0 && tcReal > 0 && tcCobrado > 0) {
        const spread = monto * (tcCobrado - tcReal);
        const isPos = spread >= 0;
        preview.innerHTML =
          'Spread estimado: <b class="tabular" style="color:' + (isPos ? '#047857' : '#B91C1C') + '">' +
            (isPos ? '+' : '') + fmtUSD2(spread) + '</b> ' +
          '<span class="text-soft fs-11">(' + (isPos ? 'ganancia' : 'pérdida') + ' cambiaria)</span>';
      } else {
        preview.innerHTML = 'Spread estimado: <b class="tabular">—</b>';
      }
    }

    form.querySelectorAll('[data-fx-input]').forEach(function (inp) {
      inp.addEventListener('input', updatePreview);
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const fd = new FormData(form);
      const rawMonto = fd.get('montoUSD');
      const monto = Number(rawMonto);
      const rawTcReal = fd.get('tcReal');
      const tcReal = Number(rawTcReal);
      const rawTcCobrado = fd.get('tcCobradoCliente');
      const tcCobrado = Number(rawTcCobrado);
      const banco = String(fd.get('banco') || '').trim();
      const fecha = String(fd.get('fecha') || '').trim();
      const proveedorDestino = String(fd.get('proveedorDestino') || '').trim();
      const select = form.querySelector('select[name="carpetasVinculadas"]');
      const carpetasSel = select
        ? Array.from(select.selectedOptions).map(function (o) { return o.value; })
        : [];

      let hasErrors = false;
      if (!fecha) {
        setFxError('fecha', 'Ingresa una fecha.');
        hasErrors = true;
      }
      if (!banco) {
        setFxError('banco', 'Ingresa la institución o mesa.');
        hasErrors = true;
      }
      if (!rawMonto || isNaN(monto) || monto <= 0) {
        setFxError('montoUSD', 'Ingresa un monto USD mayor a 0.');
        hasErrors = true;
      }
      if (!rawTcReal || isNaN(tcReal) || tcReal <= 0) {
        setFxError('tcReal', 'El tipo de cambio debe ser mayor a 0.');
        hasErrors = true;
      }
      if (!rawTcCobrado || isNaN(tcCobrado) || tcCobrado <= 0) {
        setFxError('tcCobradoCliente', 'El tipo de cambio debe ser mayor a 0.');
        hasErrors = true;
      }

      if (hasErrors) return;

      const count = (AppStore.operacionesFX || []).length + 1;
      const nueva = {
        id: 'fx-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        codigo: 'FX-' + new Date().getFullYear() + '-' + String(count + 30).padStart(4, '0'),
        fecha: fecha,
        banco: banco,
        montoUSD: monto,
        tcReal: tcReal,
        tcCobradoCliente: tcCobrado,
        proveedorDestino: proveedorDestino || '—',
        carpetasVinculadas: carpetasSel,
        estado: 'Pendiente de liquidar'
      };
      if (!Array.isArray(AppStore.operacionesFX)) AppStore.operacionesFX = [];
      AppStore.operacionesFX.push(nueva);

      closeModal();
      AppStore.setState({});
      const spread = monto * (tcCobrado - tcReal);
      showToast(
        'FX registrado · spread ' + (spread >= 0 ? '+' : '') + fmtUSD2(spread),
        'success'
      );
    });
  }

  /* ===========================================================================
   * 5. VISTA CLIENTES Y CARTOLAS
   * ======================================================================== */

  function renderClientes(root) {
    const rows = AppStore.clientes.map(function (cli) {
      const carpets = AppStore.carpetas.filter(function (c) { return c.clienteId === cli.id; });
      const activas = carpets.filter(function (c) { return c.etapa !== 'Cerrado / Pagado'; }).length;

      let aFavor = 0;
      (AppStore.abonosClientes || []).forEach(function (a) {
        if (a.clienteId === cli.id) aFavor += saldoAbono(a);
      });

      let caja = 0, honorarios = 0, fugas = 0;
      let dsoSum = 0, dsoCount = 0;
      const hoyISO = todayISO();

      carpets.forEach(function (c) {
        const f = getFin(c);
        caja += f.deficitProvision;
        aFavor += f.saldoAFavor;
        honorarios += f.honorarios;
        fugas += f.gastosExtrasPendientes;

        if (c.etapa === 'Facturado' && c.eta) {
          const dias = Math.max(0, Math.round(
            (new Date(hoyISO + 'T00:00:00') - new Date(c.eta + 'T00:00:00')) / 86400000
          ));
          dsoSum += dias; dsoCount++;
        } else if (c.etapa === 'Cerrado / Pagado') {
          dsoSum += cli.creditoDias; dsoCount++;
        }
      });

      let fxAttr = 0;
      (AppStore.operacionesFX || []).forEach(function (op) {
        const vin = op.carpetasVinculadas || [];
        if (!vin.length) return;
        const propias = vin.filter(function (id) {
          const c = getCarpeta(id);
          return c && c.clienteId === cli.id;
        }).length;
        if (propias > 0) fxAttr += (fxSpread(op) / vin.length) * propias;
      });

      const margen = honorarios - fugas + fxAttr;
      const dso = dsoCount ? Math.round(dsoSum / dsoCount) : cli.creditoDias;

      return { cli: cli, activas: activas, aFavor: aFavor, caja: caja, dso: dso, margen: margen };
    }).sort(function (a, b) { return b.caja - a.caja; });

    const body = rows.map(function (r) {
      return '' +
        '<tr>' +
          '<td>' +
            '<span class="table__primary">' + r.cli.nombreCorto + '</span>' +
            '<span class="table__secondary">' + r.cli.ruc + '</span>' +
          '</td>' +
          '<td class="num">' + r.activas + '</td>' +
          '<td class="num ' + (r.aFavor > 0 ? 'text-blue' : 'text-soft') + '">' + fmtUSD(r.aFavor) + '</td>' +
          '<td class="num ' + (r.caja > 0 ? 'text-red' : 'text-green') + '">' + fmtUSD(r.caja) + '</td>' +
          '<td class="num">' + r.dso + 'd</td>' +
          '<td class="num ' + (r.margen < 0 ? 'text-red' : '') + '">' + fmtUSD(r.margen) + '</td>' +
          '<td style="text-align:right">' +
            '<button class="btn btn--sm" data-cartola="' + r.cli.id + '">Ver Cartola</button>' +
          '</td>' +
        '</tr>';
    }).join('');

    root.innerHTML = '' +
      '<div class="view-stack">' +
        '<div class="card">' +
          '<div class="card__head">' +
            '<div>' +
              '<h3 class="card__title">Directorio de Clientes y Cuenta Corriente</h3>' +
              '<p class="card__subtitle">Consolidado de exposiciones, provisiones a favor y utilidad por importador.</p>' +
            '</div>' +
          '</div>' +
          '<div class="card__body card__body--flush">' +
            '<div class="table-wrap">' +
              '<table class="table">' +
                '<thead><tr>' +
                  '<th>Cliente</th>' +
                  '<th class="num">proyect Activas</th>' +
                  '<th class="num">Provisiones a Favor</th>' +
                  '<th class="num">Caja Financiada</th>' +
                  '<th class="num">DSO Histórico</th>' +
                  '<th class="num">Margen Neto</th>' +
                  '<th style="text-align:right">Acciones</th>' +
                '</tr></thead>' +
                '<tbody>' + body + '</tbody>' +
              '</table>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    root.querySelectorAll('[data-cartola]').forEach(function (btn) {
      btn.addEventListener('click', function () { openCartolaModal(btn.dataset.cartola); });
    });
  }

  /* --- 5.A Modal: Cartola / Estado de cuenta --- */
  function openCartolaModal(clienteId) {
    const cli = getCliente(clienteId);
    if (!cli) return;

    const abonos = (AppStore.abonosClientes || []).filter(function (a) { return a.clienteId === clienteId; });
    const carpets = AppStore.carpetas.filter(function (c) { return c.clienteId === clienteId; });

    const movs = [];

    abonos.forEach(function (a) {
      movs.push({
        fecha: a.fecha,
        tipo: 'HABER',
        desc: 'Transferencia ' + (a.codigo || '') + ' · ' + (a.medio || ''),
        monto: Number(a.montoTotal) || 0
      });
    });

    carpets.forEach(function (c) {
      const f = getFin(c);
      const totalCargo = f.totalGastosTerceros + f.honorarios;
      movs.push({
        fecha: c.fechaApertura || c.eta || todayISO(),
        tipo: 'DEBE',
        desc: 'Rendición ' + c.codigo + ' · ' + c.etapa,
        monto: -totalCargo
      });
    });

    movs.sort(function (a, b) { return (a.fecha || '').localeCompare(b.fecha || ''); });

    let saldo = 0;
    const rows = movs.map(function (m) {
      saldo += m.monto;
      const isHaber = m.tipo === 'HABER';
      return '' +
        '<tr>' +
          '<td>' + fmtFecha(m.fecha) + '</td>' +
          '<td>' + m.desc + '</td>' +
          '<td class="num ' + (isHaber ? 'text-green' : 'text-red') + '">' +
            (isHaber ? '+' : '') + fmtUSD(m.monto) +
          '</td>' +
          '<td class="num">' + fmtUSD(saldo) + '</td>' +
        '</tr>';
    }).join('');

    const saldoFinal = saldo;
    const saldoColor = saldoFinal >= 0 ? '#047857' : '#B91C1C';
    const saldoLabel = saldoFinal >= 0 ? 'Saldo a favor del cliente' : 'Saldo pendiente de cobro';

    const bodyHtml = movs.length === 0
      ? '<div class="empty-state">' +
          '<div class="empty-state__title">Sin movimientos</div>' +
          '<div class="empty-state__text">Este cliente no registra abonos ni rendiciones.</div>' +
        '</div>'
      : '<div class="table-wrap">' +
          '<table class="table table--compact">' +
            '<thead><tr>' +
              '<th>Fecha</th>' +
              '<th>Concepto</th>' +
              '<th class="num">Cargo / Abono</th>' +
              '<th class="num">Saldo</th>' +
            '</tr></thead>' +
            '<tbody>' + rows + '</tbody>' +
          '</table>' +
        '</div>' +
        '<div style="margin-top:16px;padding:14px 16px;border-radius:10px;background:#F8FAFC;border:1px solid #E2E8F0;display:flex;justify-content:space-between;align-items:center;gap:12px">' +
          '<div>' +
            '<div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#94A3B8">' + saldoLabel + '</div>' +
            '<div style="font-size:12px;color:#64748B;margin-top:2px">Listo para enviar al cliente.</div>' +
          '</div>' +
          '<div style="font-size:22px;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums;font-feature-settings:\'tnum\' 1;color:' + saldoColor + '">' +
            fmtUSD2(saldoFinal) +
          '</div>' +
        '</div>';

    openModal('' +
      '<div class="modal modal--lg" role="dialog" aria-modal="true" style="max-width:min(780px,94vw);width:100%">' +
        '<div class="modal__head">' +
          '<div>' +
            '<div class="modal__title">Cartola · ' + cli.nombre + '</div>' +
            '<div class="modal__subtitle">' +
              cli.ruc + ' · Línea de crédito ' + fmtUSD(cli.lineaCreditoUSD) +
              ' · Plazo ' + cli.creditoDias + ' días' +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn btn--ghost btn--icon" data-close aria-label="Cerrar">&times;</button>' +
        '</div>' +
        '<div class="modal__body">' + bodyHtml + '</div>' +
        '<div class="modal__foot">' +
          '<button type="button" class="btn" data-close>Cerrar</button>' +
          '<button type="button" class="btn btn--primary" id="btn-print-cartola">Imprimir / PDF</button>' +
        '</div>' +
      '</div>'
    );

    const printBtn = document.getElementById('btn-print-cartola');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        try { window.print(); }
        catch (err) { showToast('Tu navegador bloqueó la impresión.', 'warning'); }
      });
    }
  }

  /* ===========================================================================
   * 6. REGISTRO EN APPRouter
   * ======================================================================== */

  if (window.AppRouter && typeof window.AppRouter.register === 'function') {
    window.AppRouter.register('tesoreria', renderTesoreria);
    window.AppRouter.register('fx', renderCambio);
    window.AppRouter.register('cambio', renderCambio); // alias defensivo
    window.AppRouter.register('clientes', renderClientes);
  } else {
    // Fallback si app.js no está cargado primero
    window.renderTesoreria = renderTesoreria;
    window.renderCambio = renderCambio;
    window.renderClientes = renderClientes;
  }

})(window, document);