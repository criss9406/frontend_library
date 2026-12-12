import { SUCURSALES_MAP, formatCLP, parseChileanDate, formatDateTodayCL, normalizeText, normalizeRut, isDateInPeriod, refreshIcons } from '../core/formato.js';
import { GlobalFilters } from '../core/filtros-globales.js';
import { CLIENTES_MOCK_DATA } from '../data/clientes.js';
import { OrdenesModule } from './ordenes.js';

/* =========================================================
   MÓDULO CLIENTES (NIVEL 1, NIVEL 2 Y NIVEL 3)
   ========================================================= */
const ClientesModule = (() => {
  // Datos en memoria
  const clientes = CLIENTES_MOCK_DATA;

  // Estado interno del módulo
  const state = {
    selectedClienteId: null,
    activeDetailTab: 'servicios', // 'servicios' | 'facturas' | 'notas'
    detailFilters: {
      ubicacion: 'todas',
      equipo: 'todos',
      tipo: 'todos',
    },
    expandedPagoIds: new Set(),
    highlightedPagoId: null,
    drawerOtId: null,
    drawerTab: 'detalle',
  };

  // Referencias del DOM
  const els = {};

  function cacheDom() {
    els.listView = document.getElementById('clientesListView');
    els.detailView = document.getElementById('clienteDetailView');

    // Filtros Nivel 1
    els.fTipo = document.getElementById('filterClienteTipo');
    els.fEstado = document.getElementById('filterClienteEstado');
    els.fComuna = document.getElementById('filterClienteComuna');
    els.fLinea = document.getElementById('filterClienteLinea');
    els.tableBody = document.getElementById('clientesTableBody');
    els.emptyState = document.getElementById('clientesEmptyState');

    // Modal Nuevo Cliente
    els.btnNuevo = document.getElementById('btnNuevoCliente');
    els.modal = document.getElementById('modalNuevoCliente');
    els.btnCerrarModal = document.getElementById('btnCerrarModalCliente');
    els.btnCancelarModal = document.getElementById('btnCancelarModalCliente');
    els.formNuevo = document.getElementById('formNuevoCliente');

    // Nivel 2: Ficha
    els.btnVolver = document.getElementById('btnVolverClientes');
    els.summaryContainer = document.getElementById('clienteSummaryContainer');
    els.detailTabs = document.getElementById('clienteDetailTabs');
    els.sharedFilters = document.getElementById('clienteSharedFilters');
    els.dfUbicacion = document.getElementById('detailFilterUbicacion');
    els.dfEquipo = document.getElementById('detailFilterEquipo');
    els.dfTipo = document.getElementById('detailFilterTipo');
    els.ubicacionInfo = document.getElementById('detailUbicacionInfo');

    els.tabServicios = document.getElementById('clienteTabServicios');
    els.tabFacturas = document.getElementById('clienteTabFacturas');
    els.tabNotas = document.getElementById('clienteTabNotas');

    els.otsTableBody = document.getElementById('clienteOtsTableBody');
    els.otsEmpty = document.getElementById('clienteOtsEmpty');
    els.facturasTableBody = document.getElementById('clienteFacturasTableBody');
    els.facturasEmpty = document.getElementById('clienteFacturasEmpty');
    els.pagosTableBody = document.getElementById('clientePagosTableBody');
    els.pagosEmpty = document.getElementById('clientePagosEmpty');
    els.facturasSummary = document.getElementById('clienteFacturasSummary');

    els.notaForm = document.getElementById('clienteNotaForm');
    els.notaTipo = document.getElementById('notaTipo');
    els.notaTexto = document.getElementById('notaTexto');
    els.notasList = document.getElementById('clienteNotasList');

    // Nivel 3: Drawer OT
    els.drawerOverlay = document.getElementById('otDrawerOverlay');
    els.drawer = document.getElementById('otDrawer');
    els.drawerHeader = document.getElementById('otDrawerHeader');
    els.drawerTabs = document.getElementById('otDrawerTabs');
    els.drawerBody = document.getElementById('otDrawerBody');
    els.btnCloseDrawer = document.getElementById('btnCloseOtDrawer');
  }

  /* -------------------------------------------------------
     Helpers de cálculo del dominio Clientes
     ------------------------------------------------------- */
  function getClienteById(id) {
    return clientes.find((c) => c.id === id);
  }

  function getFacturaPaidAmount(cliente, facturaId) {
    return cliente.pagos.reduce((sum, pago) => {
      const imp = pago.imputaciones.find((i) => i.facturaId === facturaId);
      return sum + (imp ? imp.monto : 0);
    }, 0);
  }

  function getPagoUnallocatedAmount(pago) {
    const allocated = pago.imputaciones.reduce((sum, i) => sum + i.monto, 0);
    return Math.max(0, pago.monto - allocated);
  }

  function getClienteMetrics(cliente) {
    const totalFacturado = cliente.facturas.reduce((sum, f) => sum + f.monto, 0);
    const totalPagadoFacturas = cliente.facturas.reduce(
      (sum, f) => sum + getFacturaPaidAmount(cliente, f.id),
      0
    );
    const saldoPendiente = Math.max(0, totalFacturado - totalPagadoFacturas);

    const sortedOts = [...cliente.ots].sort(
      (a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha)
    );
    const ultimoServicio = sortedOts.length ? sortedOts[0].fecha : 'Sin registros';

    return {
      totalFacturado,
      saldoPendiente,
      cantidadOts: cliente.ots.length,
      ultimoServicio,
    };
  }

  function clientHasActivityInPeriod(cliente, period) {
    if (cliente.fechaCreacion && isDateInPeriod(cliente.fechaCreacion, period)) return true;
    const hasOt = cliente.ots.some((ot) => isDateInPeriod(ot.fecha, period));
    if (hasOt) return true;
    const hasFactura = cliente.facturas.some((f) => isDateInPeriod(f.fecha, period));
    if (hasFactura) return true;
    return false;
  }

  function getEstadoClienteBadge(estado) {
    if (estado === 'Con deuda') return '<span class="badge badge-danger">Con deuda</span>';
    if (estado === 'Activo') return '<span class="badge badge-accent">Activo</span>';
    return '<span class="badge">Inactivo</span>';
  }

  function getEstadoOtBadge(estado) {
    if (estado === 'Completada' || estado === 'Entregada') return `<span class="badge badge-accent">${estado}</span>`;
    if (estado === 'En proceso') return `<span class="badge badge-primary">${estado}</span>`;
    return `<span class="badge badge-warning">${estado}</span>`;
  }

  function getEstadoFacturaBadge(estado) {
    if (estado === 'Pagada') return '<span class="badge badge-accent">Pagada</span>';
    if (estado === 'Parcial') return '<span class="badge badge-warning">Parcial</span>';
    if (estado === 'Vencida') return '<span class="badge badge-danger">Vencida</span>';
    return '<span class="badge badge-primary">Pendiente</span>';
  }

  /* -------------------------------------------------------
     NIVEL 1: Filtros y tabla de clientes
     ------------------------------------------------------- */
  function populateComunaFilter() {
    const current = els.fComuna.value;
    const comunas = [...new Set(clientes.map((c) => c.comuna))].sort((a, b) => a.localeCompare(b, 'es'));
    els.fComuna.innerHTML =
      '<option value="todas">Todas las comunas</option>' +
      comunas.map((c) => `<option value="${c}">${c}</option>`).join('');
    if (comunas.includes(current)) {
      els.fComuna.value = current;
    }
  }

  function renderClientesTable() {
    const gf = GlobalFilters.getState();
    const q = normalizeText(gf.search);
    const qRut = normalizeRut(gf.search);

    const fTipo = els.fTipo.value;
    const fEstado = els.fEstado.value;
    const fComuna = els.fComuna.value;
    const fLinea = els.fLinea.value;

    const filtered = clientes.filter((c) => {
      // Filtros globales del index
      if (gf.branch !== 'todas' && c.sucursal !== gf.branch) return false;
      if (!clientHasActivityInPeriod(c, gf.period)) return false;

      if (q) {
        const matchName = normalizeText(c.nombre).includes(q);
        const matchRut = qRut.length > 0 && normalizeRut(c.rut).includes(qRut);
        const matchPhone = normalizeText(c.contacto.telefono).includes(q);
        if (!matchName && !matchRut && !matchPhone) return false;
      }

      // Filtros propios de Clientes
      if (fTipo !== 'todos' && c.tipo !== fTipo) return false;
      if (fEstado !== 'todos' && c.estado !== fEstado) return false;
      if (fComuna !== 'todas' && c.comuna !== fComuna) return false;
      if (fLinea !== 'todas' && c.lineaNegocio !== fLinea) return false;

      return true;
    });

    if (filtered.length === 0) {
      els.tableBody.innerHTML = '';
      els.emptyState.classList.remove('hidden');
      refreshIcons();
      return;
    }

    els.emptyState.classList.add('hidden');
    els.tableBody.innerHTML = filtered
      .map((c) => {
        const m = getClienteMetrics(c);
        return `
          <tr class="clickable-row" data-cliente-id="${c.id}">
            <td>
              <span class="cell-primary">${c.nombre}</span>
              <span class="cell-secondary">${c.rut} · ${c.comuna}</span>
            </td>
            <td>${c.tipo}</td>
            <td>${SUCURSALES_MAP[c.sucursal] || c.sucursal}</td>
            <td>
              <span>${c.contacto.telefono}</span>
              <span class="cell-secondary">${c.contacto.email}</span>
            </td>
            <td>${m.ultimoServicio}</td>
            <td class="text-right"><strong>${formatCLP(m.totalFacturado)}</strong></td>
            <td>${getEstadoClienteBadge(c.estado)}</td>
          </tr>
        `;
      })
      .join('');
  }

  /* -------------------------------------------------------
     Modal: Nuevo Cliente
     ------------------------------------------------------- */
  function openModalNuevoCliente() {
    els.modal.classList.remove('hidden');
    els.modal.setAttribute('aria-hidden', 'false');
    refreshIcons();
  }

  function closeModalNuevoCliente() {
    els.modal.classList.add('hidden');
    els.modal.setAttribute('aria-hidden', 'true');
    els.formNuevo.reset();
  }

  function handleGuardarNuevoCliente(e) {
    e.preventDefault();
    const nuevo = {
      id: `CLI-${String(clientes.length + 1).padStart(3, '0')}`,
      nombre: document.getElementById('ncNombre').value.trim(),
      rut: document.getElementById('ncRut').value.trim(),
      tipo: document.getElementById('ncTipo').value,
      sucursal: document.getElementById('ncSucursal').value,
      vendedor: document.getElementById('ncVendedor').value.trim(),
      lineaNegocio: 'Servicios',
      estado: 'Activo',
      comuna: document.getElementById('ncComuna').value.trim(),
      direccion: document.getElementById('ncDireccion').value.trim(),
      contacto: {
        telefono: document.getElementById('ncTelefono').value.trim(),
        email: document.getElementById('ncEmail').value.trim(),
      },
      fechaCreacion: formatDateTodayCL(),
      ubicacionesMeta: {},
      ots: [],
      facturas: [],
      pagos: [],
      notas: [],
    };

    clientes.unshift(nuevo);
    populateComunaFilter();
    renderClientesTable();
    closeModalNuevoCliente();
  }

  /* -------------------------------------------------------
     NIVEL 2: Ficha del Cliente
     ------------------------------------------------------- */
  function openClienteDetail(clienteId) {
    state.selectedClienteId = clienteId;
    state.activeDetailTab = 'servicios';
    state.detailFilters = { ubicacion: 'todas', equipo: 'todos', tipo: 'todos' };
    state.expandedPagoIds.clear();
    state.highlightedPagoId = null;

    els.listView.classList.add('hidden');
    els.detailView.classList.remove('hidden');

    renderClienteSummary();
    buildDynamicLocationFilter();
    buildDynamicEquipmentFilter();
    els.dfTipo.value = 'todos';
    setActiveDetailTab('servicios');
  }

  function closeClienteDetail() {
    state.selectedClienteId = null;
    closeOtDrawer();
    els.detailView.classList.add('hidden');
    els.listView.classList.remove('hidden');
  }

  function renderClienteSummary() {
    const cliente = getClienteById(state.selectedClienteId);
    if (!cliente) return;
    const m = getClienteMetrics(cliente);

    els.summaryContainer.innerHTML = `
      <div class="cliente-summary-grid">
        <div>
          <div class="cliente-summary-header">
            <h2 class="cliente-summary-name">${cliente.nombre}</h2>
            ${getEstadoClienteBadge(cliente.estado)}
            <span class="badge badge-primary">${cliente.tipo}</span>
          </div>
          <div class="cliente-meta-grid">
            <div class="meta-item">
              <span class="meta-label">RUT</span>
              <span class="meta-value">${cliente.rut}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Sucursal</span>
              <span class="meta-value">${SUCURSALES_MAP[cliente.sucursal] || cliente.sucursal}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Vendedor asignado</span>
              <span class="meta-value">${cliente.vendedor}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Dirección</span>
              <span class="meta-value">${cliente.direccion}, ${cliente.comuna}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Contacto</span>
              <span class="meta-value">${cliente.contacto.telefono} · ${cliente.contacto.email}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Línea de negocio</span>
              <span class="meta-value">${cliente.lineaNegocio}</span>
            </div>
          </div>
        </div>

        <div class="cliente-kpis">
          <div class="mini-kpi">
            <span class="mini-kpi-label">Total facturado</span>
            <span class="mini-kpi-value">${formatCLP(m.totalFacturado)}</span>
          </div>
          <div class="mini-kpi">
            <span class="mini-kpi-label">Saldo pendiente</span>
            <span class="mini-kpi-value ${m.saldoPendiente > 0 ? 'is-debt' : ''}">${formatCLP(m.saldoPendiente)}</span>
          </div>
          <div class="mini-kpi">
            <span class="mini-kpi-label">N° de OT</span>
            <span class="mini-kpi-value">${m.cantidadOts}</span>
          </div>
        </div>
      </div>
    `;
  }

  // Filtros dinámicos de Ubicación y Equipo construidos desde las OT del cliente
  function buildDynamicLocationFilter() {
    const cliente = getClienteById(state.selectedClienteId);
    const ubicaciones = [...new Set(cliente.ots.map((ot) => ot.ubicacion))];
    els.dfUbicacion.innerHTML =
      '<option value="todas">Todas</option>' +
      ubicaciones.map((u) => `<option value="${u}">${u}</option>`).join('');
    els.dfUbicacion.value = state.detailFilters.ubicacion;
    renderUbicacionMeta();
  }

  function buildDynamicEquipmentFilter() {
    const cliente = getClienteById(state.selectedClienteId);
    const selectedUbi = state.detailFilters.ubicacion;
    const otsScope = selectedUbi === 'todas'
      ? cliente.ots
      : cliente.ots.filter((ot) => ot.ubicacion === selectedUbi);

    const equipos = [...new Set(otsScope.map((ot) => ot.equipo))];
    els.dfEquipo.innerHTML =
      '<option value="todos">Todos</option>' +
      equipos.map((eq) => `<option value="${eq}">${eq}</option>`).join('');

    if (!equipos.includes(state.detailFilters.equipo)) {
      state.detailFilters.equipo = 'todos';
    }
    els.dfEquipo.value = state.detailFilters.equipo;
  }

  function renderUbicacionMeta() {
    const cliente = getClienteById(state.selectedClienteId);
    const selectedUbi = state.detailFilters.ubicacion;
    const meta = selectedUbi !== 'todas' ? cliente.ubicacionesMeta?.[selectedUbi] : null;

    if (!meta) {
      els.ubicacionInfo.classList.add('hidden');
      els.ubicacionInfo.innerHTML = '';
      return;
    }

    els.ubicacionInfo.classList.remove('hidden');
    els.ubicacionInfo.innerHTML = `
      <span class="ubicacion-meta-item"><strong>Ubicación:</strong> ${selectedUbi}</span>
      <span class="ubicacion-meta-item"><strong>Profundidad pozo:</strong> ${meta.profundidad}</span>
      <span class="ubicacion-meta-item"><strong>Equipo instalado:</strong> ${meta.equipoInstalado}</span>
      <span class="ubicacion-meta-item"><strong>Caudal ref.:</strong> ${meta.caudal}</span>
    `;
  }

  function getFilteredClienteOts(cliente) {
    const { ubicacion, equipo, tipo } = state.detailFilters;
    return cliente.ots
      .filter((ot) => {
        if (ubicacion !== 'todas' && ot.ubicacion !== ubicacion) return false;
        if (equipo !== 'todos' && ot.equipo !== equipo) return false;
        if (tipo !== 'todos' && ot.categoria !== tipo) return false;
        return true;
      })
      .sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));
  }

  function setActiveDetailTab(tabKey) {
    state.activeDetailTab = tabKey;

    els.detailTabs.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.tab === tabKey;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    // Los filtros compartidos solo se muestran en Servicios y Facturas y pagos
    els.sharedFilters.classList.toggle('hidden', tabKey === 'notas');

    els.tabServicios.classList.toggle('hidden', tabKey !== 'servicios');
    els.tabFacturas.classList.toggle('hidden', tabKey !== 'facturas');
    els.tabNotas.classList.toggle('hidden', tabKey !== 'notas');

    renderActiveDetailTab();
  }

  function renderActiveDetailTab() {
    if (state.activeDetailTab === 'servicios') renderClienteOtsTab();
    if (state.activeDetailTab === 'facturas') renderClienteFacturasTab();
    if (state.activeDetailTab === 'notas') renderClienteNotasTab();
  }

  // D) Pestaña Servicios (OT)
  function renderClienteOtsTab() {
    const cliente = getClienteById(state.selectedClienteId);
    const ots = getFilteredClienteOts(cliente);

    if (ots.length === 0) {
      els.otsTableBody.innerHTML = '';
      els.otsEmpty.classList.remove('hidden');
      return;
    }

    els.otsEmpty.classList.add('hidden');
    els.otsTableBody.innerHTML = ots
      .map((ot) => {
        const tipoBadge = ot.categoria === 'productos'
          ? '<span class="badge badge-accent">Compra de productos</span>'
          : `<span class="badge badge-primary">${ot.tipo}</span>`;
        return `
          <tr class="clickable-row" data-ot-id="${ot.id}">
            <td><strong>${ot.id}</strong></td>
            <td>${ot.fecha}</td>
            <td>${tipoBadge}</td>
            <td>${ot.ubicacion}</td>
            <td>${ot.equipo}</td>
            <td>${getEstadoOtBadge(ot.estado)}</td>
            <td class="text-right"><strong>${formatCLP(ot.monto)}</strong></td>
          </tr>
        `;
      })
      .join('');
  }

  // E) Pestaña Facturas y pagos
  function renderClienteFacturasTab() {
    const cliente = getClienteById(state.selectedClienteId);
    const filteredOts = getFilteredClienteOts(cliente);
    const visibleOtIds = new Set(filteredOts.map((ot) => ot.id));
    const hasFilter =
      state.detailFilters.ubicacion !== 'todas' ||
      state.detailFilters.equipo !== 'todos' ||
      state.detailFilters.tipo !== 'todos';

    // Facturas visibles según OT asociadas
    const visibleFacturas = cliente.facturas
      .filter((f) => (!hasFilter && f.otIds.length === 0) || f.otIds.some((id) => visibleOtIds.has(id)))
      .sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));

    const visibleFacturaIds = new Set(visibleFacturas.map((f) => f.id));

    // Render tabla Facturas
    if (visibleFacturas.length === 0) {
      els.facturasTableBody.innerHTML = '';
      els.facturasEmpty.classList.remove('hidden');
    } else {
      els.facturasEmpty.classList.add('hidden');
      els.facturasTableBody.innerHTML = visibleFacturas
        .map((f) => {
          const pagado = getFacturaPaidAmount(cliente, f.id);
          const saldo = Math.max(0, f.monto - pagado);
          return `
            <tr>
              <td><strong>${f.id}</strong></td>
              <td>${f.fecha}</td>
              <td>${f.otIds.join(', ')}</td>
              <td class="text-right">${formatCLP(f.monto)}</td>
              <td class="text-right">${formatCLP(pagado)}</td>
              <td class="text-right"><strong>${formatCLP(saldo)}</strong></td>
              <td>${getEstadoFacturaBadge(f.estado)}</td>
            </tr>
          `;
        })
        .join('');
    }

    // Pagos visibles si imputan al menos a una factura visible
    const visiblePagos = cliente.pagos
      .filter((p) => p.imputaciones.some((imp) => visibleFacturaIds.has(imp.facturaId)))
      .sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));

    if (visiblePagos.length === 0) {
      els.pagosTableBody.innerHTML = '';
      els.pagosEmpty.classList.remove('hidden');
    } else {
      els.pagosEmpty.classList.add('hidden');
      els.pagosTableBody.innerHTML = visiblePagos
        .map((p) => {
          const isExpanded = state.expandedPagoIds.has(p.id);
          const isHighlighted = state.highlightedPagoId === p.id;
          const sinImputar = getPagoUnallocatedAmount(p);
          const facturasResumen = p.imputaciones.map((i) => i.facturaId).join(', ');

          const detailRow = isExpanded
            ? `
              <tr class="pago-detail-row">
                <td colspan="6">
                  <div class="imputaciones-list">
                    <strong style="font-size:12px; color:var(--color-primary);">Desglose de imputaciones (${p.id}):</strong>
                    ${p.imputaciones
                      .map(
                        (imp) => `
                          <div class="imputacion-item">
                            <span>Factura <strong>${imp.facturaId}</strong></span>
                            <strong>${formatCLP(imp.monto)}</strong>
                          </div>
                        `
                      )
                      .join('')}
                    ${
                      sinImputar > 0
                        ? `<div class="imputacion-item">
                             <span class="badge badge-warning">Saldo sin imputar</span>
                             <strong>${formatCLP(sinImputar)}</strong>
                           </div>`
                        : ''
                    }
                  </div>
                </td>
              </tr>
            `
            : '';

          return `
            <tr class="clickable-row ${isHighlighted ? 'pago-row-highlighted' : ''}" data-pago-id="${p.id}" id="pago-row-${p.id}">
              <td>
                <button class="pago-expand-btn" type="button" aria-label="Expandir detalle de pago">
                  <i data-lucide="${isExpanded ? 'chevron-down' : 'chevron-right'}"></i>
                </button>
              </td>
              <td>${p.fecha}</td>
              <td>${p.medio}</td>
              <td class="text-right"><strong>${formatCLP(p.monto)}</strong></td>
              <td>${facturasResumen}</td>
              <td class="text-right">${sinImputar > 0 ? `<span class="badge badge-warning">${formatCLP(sinImputar)}</span>` : formatCLP(0)}</td>
            </tr>
            ${detailRow}
          `;
        })
        .join('');
    }

    // Resumen financiero de lo filtrado
    const totalFact = visibleFacturas.reduce((s, f) => s + f.monto, 0);
    const totalPag = visibleFacturas.reduce((s, f) => s + getFacturaPaidAmount(cliente, f.id), 0);
    const totalSaldo = Math.max(0, totalFact - totalPag);

    els.facturasSummary.innerHTML = `
      <h3 class="card-subtitle-title">Resumen (filtrado)</h3>
      <div class="summary-row">
        <span class="meta-label">Total facturado</span>
        <span class="summary-amount">${formatCLP(totalFact)}</span>
      </div>
      <div class="summary-row">
        <span class="meta-label">Total pagado</span>
        <span class="summary-amount accent">${formatCLP(totalPag)}</span>
      </div>
      <div class="summary-row">
        <span class="meta-label">Saldo pendiente</span>
        <span class="summary-amount ${totalSaldo > 0 ? 'danger' : ''}">${formatCLP(totalSaldo)}</span>
      </div>
    `;

    refreshIcons();
  }

  // F) Pestaña Notas y seguimiento
  function renderClienteNotasTab() {
    const cliente = getClienteById(state.selectedClienteId);
    const sorted = [...cliente.notas].sort(
      (a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha)
    );

    if (sorted.length === 0) {
      els.notasList.innerHTML = '<p class="text-muted">Aún no hay notas registradas para este cliente.</p>';
      return;
    }

    els.notasList.innerHTML = sorted
      .map((n) => {
        const badgeClass =
          n.tipo === 'Recordatorio' ? 'badge-warning' : n.tipo === 'Visita' ? 'badge-accent' : 'badge-primary';
        return `
          <div class="nota-item">
            <div class="nota-item-header">
              <span class="badge ${badgeClass}">${n.tipo}</span>
              <span class="nota-date">${n.fecha} · ${n.autor}</span>
            </div>
            <p class="nota-text">${n.texto}</p>
          </div>
        `;
      })
      .join('');
  }

  function handleAgregarNota(e) {
    e.preventDefault();
    const cliente = getClienteById(state.selectedClienteId);
    const texto = els.notaTexto.value.trim();
    if (!cliente || !texto) return;

    cliente.notas.unshift({
      id: `NOT-${Date.now()}`,
      fecha: formatDateTodayCL(),
      tipo: els.notaTipo.value,
      autor: 'Andrés Rojas',
      texto,
    });

    els.notaTexto.value = '';
    renderClienteNotasTab();
  }

/* -------------------------------------------------------
     NIVEL 3: Panel Lateral de la OT (delegado a OrdenesModule)
     ------------------------------------------------------- */
  function openOtDrawer(otId) {
    if (typeof OrdenesModule !== 'undefined' && OrdenesModule.openDrawer) {
      OrdenesModule.openDrawer(otId);
    }
  }

  function closeOtDrawer() {
    state.drawerOtId = null;
    els.drawer.classList.remove('open');
    els.drawer.setAttribute('aria-hidden', 'true');
    els.drawerOverlay.classList.add('hidden');
  }

  function setDrawerTab(tabKey) {
    state.drawerTab = tabKey;
    els.drawerTabs.querySelectorAll('.drawer-tab-btn').forEach((btn) => {
      const active = btn.dataset.drawerTab === tabKey;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    renderOtDrawerBody();
  }

  function renderOtDrawerHeader() {
    const cliente = getClienteById(state.selectedClienteId);
    const ot = cliente?.ots.find((o) => o.id === state.drawerOtId);
    if (!ot) return;

    els.drawerHeader.innerHTML = `
      <span class="drawer-ot-code">${ot.id}</span>
      <div class="drawer-badges">
        <span class="badge badge-primary">${ot.tipo}</span>
        ${getEstadoOtBadge(ot.estado)}
      </div>
    `;
  }

  function renderOtDrawerBody() {
    const cliente = getClienteById(state.selectedClienteId);
    const ot = cliente?.ots.find((o) => o.id === state.drawerOtId);
    if (!ot) return;

    if (state.drawerTab === 'detalle') {
      const materialesRows = ot.materiales
        .map(
          (mat) => `
            <tr>
              <td>${mat.nombre}</td>
              <td class="text-right">${mat.cantidad}</td>
              <td class="text-right">${formatCLP(mat.cantidad * mat.precioUnitario)}</td>
            </tr>
          `
        )
        .join('');

      els.drawerBody.innerHTML = `
        <div class="drawer-info-grid">
          <div class="meta-item"><span class="meta-label">Fecha inicio</span><span class="meta-value">${ot.fecha}</span></div>
          <div class="meta-item"><span class="meta-label">Fecha término</span><span class="meta-value">${ot.fechaTermino}</span></div>
          <div class="meta-item"><span class="meta-label">Sucursal</span><span class="meta-value">${SUCURSALES_MAP[ot.sucursal] || ot.sucursal}</span></div>
          <div class="meta-item"><span class="meta-label">Supervisor</span><span class="meta-value">${ot.supervisor}</span></div>
          <div class="meta-item"><span class="meta-label">Técnicos</span><span class="meta-value">${ot.tecnicos}</span></div>
          <div class="meta-item"><span class="meta-label">Ubicación</span><span class="meta-value">${ot.ubicacion}</span></div>
          <div class="meta-item" style="grid-column: span 2;"><span class="meta-label">Equipo</span><span class="meta-value">${ot.equipo}</span></div>
        </div>

        <div>
          <h4 class="drawer-section-title">Descripción</h4>
          <p>${ot.descripcion}</p>
        </div>

        <div>
          <h4 class="drawer-section-title">Materiales / Productos usados</h4>
          <div class="table-responsive" style="border:1px solid var(--border-color); border-radius:var(--radius-md);">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Ítem</th>
                  <th class="text-right">Cant.</th>
                  <th class="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>${materialesRows}</tbody>
            </table>
          </div>
        </div>

        <div class="drawer-total-bar">
          <span>Monto total OT</span>
          <span>${formatCLP(ot.monto)}</span>
        </div>
      `;
    } else if (state.drawerTab === 'facturacion') {
      const otFacturas = cliente.facturas.filter((f) => f.otIds.includes(ot.id));
      const otFacturaIds = new Set(otFacturas.map((f) => f.id));
      const otPagos = cliente.pagos.filter((p) => p.imputaciones.some((i) => otFacturaIds.has(i.facturaId)));

      const facturasHtml = otFacturas.length
        ? otFacturas
            .map((f) => {
              const pagado = getFacturaPaidAmount(cliente, f.id);
              const saldo = Math.max(0, f.monto - pagado);
              return `
                <div class="drawer-card-item">
                  <div class="drawer-card-row">
                    <strong>${f.id}</strong>
                    ${getEstadoFacturaBadge(f.estado)}
                  </div>
                  <div class="drawer-card-row text-muted" style="font-size:12px;">
                    <span>Fecha: ${f.fecha}</span>
                    <span>Monto: ${formatCLP(f.monto)} · Saldo: ${formatCLP(saldo)}</span>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<p class="text-muted">Esta OT aún no tiene facturas asociadas.</p>';

      const pagosHtml = otPagos.length
        ? otPagos
            .map((p) => {
              const aplicado = p.imputaciones
                .filter((i) => otFacturaIds.has(i.facturaId))
                .reduce((s, i) => s + i.monto, 0);
              return `
                <div class="drawer-card-item">
                  <div class="drawer-card-row">
                    <strong>${p.id} · ${p.medio}</strong>
                    <strong>${formatCLP(aplicado)}</strong>
                  </div>
                  <div class="drawer-card-row" style="font-size:12px;">
                    <span class="text-muted">Fecha: ${p.fecha} (Total pago: ${formatCLP(p.monto)})</span>
                    <button type="button" class="link-action" data-ver-pago="${p.id}">Ver pago completo</button>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<p class="text-muted">No hay pagos aplicados a las facturas de esta OT.</p>';

      els.drawerBody.innerHTML = `
        <div>
          <h4 class="drawer-section-title">Facturas asociadas</h4>
          <div style="display:flex; flex-direction:column; gap:10px;">${facturasHtml}</div>
        </div>
        <div>
          <h4 class="drawer-section-title">Pagos aplicados</h4>
          <div style="display:flex; flex-direction:column; gap:10px;">${pagosHtml}</div>
        </div>
      `;
    } else if (state.drawerTab === 'notas') {
      const notasHtml = ot.notas.length
        ? ot.notas
            .map(
              (n) => `
                <div class="nota-item">
                  <div class="nota-item-header">
                    <strong>${n.autor}</strong>
                    <span class="nota-date">${n.fecha}</span>
                  </div>
                  <p class="nota-text">${n.texto}</p>
                </div>
              `
            )
            .join('')
        : '<p class="text-muted">Sin notas técnicas registradas en esta OT.</p>';

      els.drawerBody.innerHTML = `
        <div>
          <h4 class="drawer-section-title">Notas de la orden de trabajo</h4>
          <div class="notas-list">${notasHtml}</div>
        </div>
      `;
    }
  }

  function navigateToFullPayment(pagoId) {
    closeOtDrawer();
    state.expandedPagoIds.add(pagoId);
    state.highlightedPagoId = pagoId;
    setActiveDetailTab('facturas');

    requestAnimationFrame(() => {
      const row = document.getElementById(`pago-row-${pagoId}`);
      if (row) {
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }

  /* -------------------------------------------------------
     Eventos e inicialización
     ------------------------------------------------------- */
  function bindEvents() {
    // Suscribirse a filtros globales (solo re-renderiza si Clientes está activo)
    GlobalFilters.subscribe((gf) => {
      if (gf.activeSection === 'clientes') {
        renderClientesTable();
      }
    });

    // Filtros propios de Nivel 1
    [els.fTipo, els.fEstado, els.fComuna, els.fLinea].forEach((el) => {
      el.addEventListener('change', renderClientesTable);
    });

    // Click en fila de cliente -> Nivel 2
    els.tableBody.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-cliente-id]');
      if (row) openClienteDetail(row.dataset.clienteId);
    });

    // Modal Nuevo Cliente
    els.btnNuevo.addEventListener('click', openModalNuevoCliente);
    els.btnCerrarModal.addEventListener('click', closeModalNuevoCliente);
    els.btnCancelarModal.addEventListener('click', closeModalNuevoCliente);
    els.modal.addEventListener('click', (e) => {
      if (e.target === els.modal) closeModalNuevoCliente();
    });
    els.formNuevo.addEventListener('submit', handleGuardarNuevoCliente);

    // Nivel 2: Volver y pestañas
    els.btnVolver.addEventListener('click', closeClienteDetail);
    els.detailTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn[data-tab]');
      if (btn) setActiveDetailTab(btn.dataset.tab);
    });

    // Nivel 2: Filtros compartidos Ubicación / Equipo / Tipo
    els.dfUbicacion.addEventListener('change', (e) => {
      state.detailFilters.ubicacion = e.target.value;
      buildDynamicEquipmentFilter();
      renderUbicacionMeta();
      renderActiveDetailTab();
    });

    els.dfEquipo.addEventListener('change', (e) => {
      state.detailFilters.equipo = e.target.value;
      renderActiveDetailTab();
    });

    els.dfTipo.addEventListener('change', (e) => {
      state.detailFilters.tipo = e.target.value;
      renderActiveDetailTab();
    });

    // Click en OT -> Nivel 3
    els.otsTableBody.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-ot-id]');
      if (row) openOtDrawer(row.dataset.otId);
    });

    // Expandir / contraer pago en Facturas y pagos
    els.pagosTableBody.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-pago-id]');
      if (!row) return;
      const pagoId = row.dataset.pagoId;
      if (state.expandedPagoIds.has(pagoId)) {
        state.expandedPagoIds.delete(pagoId);
      } else {
        state.expandedPagoIds.add(pagoId);
      }
      state.highlightedPagoId = null;
      renderClienteFacturasTab();
    });

    // Formulario Notas
    els.notaForm.addEventListener('submit', handleAgregarNota);

    // Nivel 3: Drawer OT
    els.btnCloseDrawer.addEventListener('click', closeOtDrawer);
    els.drawerOverlay.addEventListener('click', closeOtDrawer);
    els.drawerTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.drawer-tab-btn[data-drawer-tab]');
      if (btn) setDrawerTab(btn.dataset.drawerTab);
    });
    els.drawerBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ver-pago]');
      if (btn) navigateToFullPayment(btn.dataset.verPago);
    });

    // Cierre con tecla Esc (panel lateral OT o modal)
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (els.drawer.classList.contains('open')) {
        closeOtDrawer();
      } else if (!els.modal.classList.contains('hidden')) {
        closeModalNuevoCliente();
      }
    });
  }

  function init() {
    cacheDom();
    populateComunaFilter();
    bindEvents();
renderClientesTable();
  }

  /* Métodos de integración expuestos para otros módulos (Cotizaciones / OT) */
  function openClienteFromExternal(clienteId) {
    if (window.AppNav) window.AppNav.activateSection('clientes', 'Clientes');
    openClienteDetail(clienteId);
  }

  function openOtFromExternal(clienteId, otId) {
    if (window.AppNav) window.AppNav.activateSection('clientes', 'Clientes');
    openClienteDetail(clienteId);
    openOtDrawer(otId);
  }

  function addClienteQuick({ nombre, rut, telefono, sucursal, vendedor }) {
    const nuevo = {
      id: `CLI-${String(clientes.length + 1).padStart(3, '0')}`,
      nombre,
      rut,
      tipo: 'Empresa/Industria',
      sucursal: sucursal || 'santiago',
      vendedor: vendedor || 'Camila Fuentes',
      lineaNegocio: 'Servicios',
      estado: 'Activo',
      comuna: 'Santiago',
      direccion: 'Por definir',
      contacto: { telefono, email: 'sin-correo@cliente.cl' },
      fechaCreacion: formatDateTodayCL(),
      ubicacionesMeta: {},
      ots: [],
      facturas: [],
      pagos: [],
      notas: [],
    };
    clientes.unshift(nuevo);
    populateComunaFilter();
    renderClientesTable();
    return nuevo;
  }

  function getNextOtId() {
    let maxNum = 415;
    clientes.forEach((c) => {
      c.ots.forEach((ot) => {
        const match = ot.id.match(/OT-2026-(\d+)/);
        if (match) maxNum = Math.max(maxNum, Number(match[1]));
      });
    });
    return `OT-2026-${String(maxNum + 1).padStart(4, '0')}`;
  }

  function addOtToCliente(clienteId, otObj) {
    const cliente = getClienteById(clienteId);
    if (!cliente) return null;
    cliente.ots.unshift(otObj);
    if (state.selectedClienteId === clienteId) {
      renderClienteSummary();
      buildDynamicLocationFilter();
      buildDynamicEquipmentFilter();
      renderActiveDetailTab();
    }
    renderClientesTable();
    return otObj;
  }

function navigateToFullPaymentFromExternal(clienteId, pagoId) {
    if (window.AppNav) window.AppNav.activateSection('clientes', 'Clientes');
    openClienteDetail(clienteId);
    navigateToFullPayment(pagoId);
  }

  function refreshView() {
    renderClientesTable();
    if (state.selectedClienteId) {
      renderClienteSummary();
      buildDynamicLocationFilter();
      buildDynamicEquipmentFilter();
      renderActiveDetailTab();
    }
  }

  return {
    init,
    getClientes: () => clientes,
    getClienteById,
    getFacturaPaidAmount,
    getEstadoFacturaBadge,
    openClienteFromExternal,
    openOtFromExternal,
    navigateToFullPaymentFromExternal,
    addClienteQuick,
    getNextOtId,
    addOtToCliente,
    refreshView,
  };
})();

export { ClientesModule };
