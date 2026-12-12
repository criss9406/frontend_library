import { SUCURSALES_MAP, formatCLP, parseChileanDate, formatDateTodayCL, normalizeText, normalizeRut, isDateInPeriod, normalizeOtEstado, refreshIcons } from '../core/formato.js';
import { GlobalFilters } from '../core/filtros-globales.js';
import { PRODUCTOS_CATALOGO, COTIZACIONES_MOCK_DATA } from '../data/cotizaciones.js';
import { ClientesModule } from './clientes.js';
import { OrdenesModule } from './ordenes.js';
import { BodegaModule } from './bodega.js';

/* =========================================================
   MÓDULO COTIZACIONES / PROYECTOS
   ========================================================= */
const CotizacionesModule = (() => {
  const docs = COTIZACIONES_MOCK_DATA;
  const ESTADOS_KANBAN = ['Borrador', 'Enviada', 'En negociación', 'Aprobada', 'Rechazada', 'Vencida'];

  const state = {
    viewMode: 'lista', // 'lista' | 'kanban'
    activeScreen: 'main', // 'main' | 'detail' | 'form'
    selectedDocId: null,
    pendingActionDocId: null,
    formItems: [],
    formEtapas: [],
  };

  const els = {};
  let toastTimer = null;

  function cacheDom() {
    els.mainView = document.getElementById('cotizacionesMainView');
    els.detailView = document.getElementById('cotizacionDetailView');
    els.formView = document.getElementById('cotizacionFormView');

    els.viewTabs = document.getElementById('cotViewTabs');
    els.btnNueva = document.getElementById('btnNuevaCotizacion');

    // Filtros propios
    els.fEstado = document.getElementById('filterCotEstado');
    els.fServicio = document.getElementById('filterCotServicio');
    els.fVendedor = document.getElementById('filterCotVendedor');
    els.fTipoDoc = document.getElementById('filterCotTipoDoc');

    // Lista y Kanban
    els.listaContainer = document.getElementById('cotListaContainer');
    els.listaBody = document.getElementById('cotListaBody');
    els.listaEmpty = document.getElementById('cotListaEmpty');
    els.kanbanContainer = document.getElementById('cotKanbanContainer');
    els.kanbanBoard = document.getElementById('cotKanbanBoard');
    els.kanbanEmpty = document.getElementById('cotKanbanEmpty');

    // Detalle
    els.btnVolver = document.getElementById('btnVolverCotizaciones');
    els.detailContent = document.getElementById('cotDetailContent');

    // Formulario
    els.btnCancelarForm = document.getElementById('btnCancelarFormCot');
    els.form = document.getElementById('formNuevaCotizacion');
    els.fcTipoDoc = document.getElementById('fcTipoDoc');
    els.fcTipoServicio = document.getElementById('fcTipoServicio');
    els.fcLineaNegocio = document.getElementById('fcLineaNegocio');
    els.fcClienteSearch = document.getElementById('fcClienteSearch');
    els.fcClienteSelect = document.getElementById('fcClienteSelect');
    els.fcVigenciaDias = document.getElementById('fcVigenciaDias');
    els.btnToggleClienteRapido = document.getElementById('btnToggleClienteRapido');
    els.btnCerrarClienteRapido = document.getElementById('btnCerrarClienteRapido');
    els.fcClienteRapidoBox = document.getElementById('fcClienteRapidoBox');
    els.btnGuardarClienteRapido = document.getElementById('btnGuardarClienteRapido');
    els.fcUbicacionSelect = document.getElementById('fcUbicacionSelect');
    els.fcUbicacionNuevaWrap = document.getElementById('fcUbicacionNuevaWrap');
    els.fcUbicacionNueva = document.getElementById('fcUbicacionNueva');
    els.fcSucursal = document.getElementById('fcSucursal');
    els.fcVendedor = document.getElementById('fcVendedor');
    els.fcItemsTitle = document.getElementById('fcItemsSectionTitle');
    els.btnAgregarItemOEtapa = document.getElementById('btnAgregarItemOEtapa');
    els.btnAgregarItemOEtapaLabel = document.getElementById('btnAgregarItemOEtapaLabel');
    els.fcItemsBuilder = document.getElementById('fcItemsBuilder');
    els.fcTotalsBox = document.getElementById('fcTotalsBox');
    els.btnGuardarBorrador = document.getElementById('btnGuardarBorrador');
    els.btnGuardarEnviada = document.getElementById('btnGuardarEnviada');

    // Modales y Toast
    els.modalRechazo = document.getElementById('modalCotRechazo');
    els.formRechazo = document.getElementById('formCotRechazo');
    els.inputMotivoRechazo = document.getElementById('inputMotivoRechazo');
    els.btnCerrarModalRechazo = document.getElementById('btnCerrarModalRechazo');
    els.btnCancelarRechazo = document.getElementById('btnCancelarRechazo');

    els.modalAprobada = document.getElementById('modalCotAprobada');
    els.modalAprobadaTexto = document.getElementById('modalAprobadaTexto');
    els.btnCerrarModalAprobada = document.getElementById('btnCerrarModalAprobada');
    els.btnAprobadaDespues = document.getElementById('btnAprobadaDespues');
    els.btnAprobadaConvertir = document.getElementById('btnAprobadaConvertir');

    els.modalVigencia = document.getElementById('modalExtenderVigencia');
    els.formVigencia = document.getElementById('formExtenderVigencia');
    els.inputDiasExtension = document.getElementById('inputDiasExtension');
    els.btnCerrarModalVigencia = document.getElementById('btnCerrarModalVigencia');
    els.btnCancelarVigencia = document.getElementById('btnCancelarVigencia');

    els.toast = document.getElementById('appToast');
  }

  /* -------------------------------------------------------
     Helpers de cálculo, vigencia y badges
     ------------------------------------------------------- */
  function showToast(htmlMessage, duration = 4500) {
    els.toast.innerHTML = htmlMessage;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add('hidden');
    }, duration);
  }

  function addDaysCL(dateStr, days) {
    const d = parseChileanDate(dateStr);
    d.setDate(d.getDate() + Number(days || 0));
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}-${mm}-${d.getFullYear()}`;
  }

  function getVigenciaInfo(doc) {
    const fechaVenc = doc.fechaVencimientoCustom || addDaysCL(doc.fechaEmision, doc.vigenciaDias);
    const vencDate = parseChileanDate(fechaVenc);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diffDays = Math.ceil((vencDate - today) / 86400000);
    const isTerminal = doc.estado === 'Aprobada' || doc.estado === 'Rechazada';
    const soon = !isTerminal && doc.estado !== 'Vencida' && diffDays >= 0 && diffDays < 7;
    const expired = doc.estado === 'Vencida' || (!isTerminal && diffDays < 0);
    return { fechaVenc, diffDays, soon, expired };
  }

  function calcItemsTotals(items) {
    let bruto = 0;
    let descuentoTotal = 0;
    (items || []).forEach((it) => {
      const lineBruto = (Number(it.cantidad) || 0) * (Number(it.precioUnitario) || 0);
      const lineDesc = lineBruto * ((Number(it.descuento) || 0) / 100);
      bruto += lineBruto;
      descuentoTotal += lineDesc;
    });
    const neto = Math.max(0, bruto - descuentoTotal);
    const iva = Math.round(neto * 0.19);
    return { bruto, descuentoTotal, neto, iva, totalConIva: neto + iva };
  }

  function getDocTotals(doc) {
    if (doc.tipoDoc === 'Proyecto') {
      const allItems = doc.etapas.flatMap((e) => e.items || []);
      return calcItemsTotals(allItems);
    }
    return calcItemsTotals(doc.items);
  }

  function getEstadoBadge(estado) {
    const map = {
      Borrador: 'badge-borrador',
      Enviada: 'badge-enviada',
      'En negociación': 'badge-negociacion',
      Aprobada: 'badge-aprobada',
      Rechazada: 'badge-rechazada',
      Vencida: 'badge-vencida',
    };
    return `<span class="badge ${map[estado] || ''}">${estado}</span>`;
  }

  function getEtapaBadge(estado) {
    const map = {
      Pendiente: 'badge-borrador',
      'OT creada': 'badge-enviada',
      'En ejecución': 'badge-negociacion',
      Completada: 'badge-aprobada',
    };
    return `<span class="badge ${map[estado] || ''}">${estado}</span>`;
  }

  function getDocById(id) {
    return docs.find((d) => d.id === id);
  }

  function getNextDocId(tipoDoc) {
    const prefix = tipoDoc === 'Proyecto' ? 'PRY' : 'COT';
    let maxNum = 0;
    docs.forEach((d) => {
      const m = d.id.match(new RegExp(`^${prefix}-(\\d+)$`));
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    });
    return `${prefix}-${String(maxNum + 1).padStart(4, '0')}`;
  }

  function hasPendingOtToCreate(doc) {
    if (doc.estado !== 'Aprobada') return false;
    if (doc.tipoDoc === 'Proyecto') {
      return doc.etapas.some((e) => !e.otId);
    }
    return !doc.otIds || doc.otIds.length === 0;
  }

  /* -------------------------------------------------------
     Filtros y vistas principales (Lista y Kanban)
     ------------------------------------------------------- */
  function populateVendedorFilter() {
    const current = els.fVendedor.value;
    const vendedores = [...new Set(docs.map((d) => d.vendedor))].sort((a, b) => a.localeCompare(b, 'es'));
    els.fVendedor.innerHTML =
      '<option value="todos">Todos los vendedores</option>' +
      vendedores.map((v) => `<option value="${v}">${v}</option>`).join('');
    if (vendedores.includes(current)) els.fVendedor.value = current;
  }

  function getFilteredDocs() {
    const gf = GlobalFilters.getState();
    const q = normalizeText(gf.search);
    const qRut = normalizeRut(gf.search);

    const fEstado = els.fEstado.value;
    const fServicio = els.fServicio.value;
    const fVendedor = els.fVendedor.value;
    const fTipoDoc = els.fTipoDoc.value;

    return docs
      .filter((d) => {
        const cliente = ClientesModule.getClienteById(d.clienteId);

        // Filtros globales del index
        if (gf.branch !== 'todas' && d.sucursal !== gf.branch) return false;
        if (!isDateInPeriod(d.fechaEmision, gf.period)) return false;
        if (q) {
          const matchId = normalizeText(d.id).includes(q);
          const matchClient = cliente && normalizeText(cliente.nombre).includes(q);
          const matchRut = cliente && qRut.length > 0 && normalizeRut(cliente.rut).includes(qRut);
          if (!matchId && !matchClient && !matchRut) return false;
        }

        // Filtros propios
        if (fEstado !== 'todos' && d.estado !== fEstado) return false;
        if (fServicio !== 'todos' && d.tipoServicio !== fServicio) return false;
        if (fVendedor !== 'todos' && d.vendedor !== fVendedor) return false;
        if (fTipoDoc !== 'todos' && d.tipoDoc !== fTipoDoc) return false;

        return true;
      })
      .sort((a, b) => parseChileanDate(b.fechaEmision) - parseChileanDate(a.fechaEmision));
  }

  function renderMainView() {
    const filtered = getFilteredDocs();
    els.listaContainer.classList.toggle('hidden', state.viewMode !== 'lista');
    els.kanbanContainer.classList.toggle('hidden', state.viewMode !== 'kanban');

    if (state.viewMode === 'lista') {
      renderLista(filtered);
    } else {
      renderKanban(filtered);
    }
    refreshIcons();
  }

  function renderLista(list) {
    if (list.length === 0) {
      els.listaBody.innerHTML = '';
      els.listaEmpty.classList.remove('hidden');
      return;
    }

    els.listaEmpty.classList.add('hidden');
    els.listaBody.innerHTML = list
      .map((d) => {
        const cliente = ClientesModule.getClienteById(d.clienteId);
        const totals = getDocTotals(d);
        const vig = getVigenciaInfo(d);
        const docBadge =
          d.tipoDoc === 'Proyecto'
            ? '<span class="badge badge-accent">Proyecto</span>'
            : '<span class="badge badge-primary">Cotización</span>';

        let vigBadge = '';
        if (vig.soon) {
          vigBadge = `<span class="vigencia-alerta">Vence en ${vig.diffDays === 0 ? 'hoy' : vig.diffDays + ' d'}</span>`;
        } else if (d.estado === 'Vencida') {
          vigBadge = '<span class="vigencia-alerta vencida">Vencida</span>';
        }

        return `
          <tr class="clickable-row" data-doc-id="${d.id}">
            <td><strong>${d.id}</strong></td>
            <td>
              <span class="cell-primary">${cliente ? cliente.nombre : d.clienteId}</span>
              <span class="cell-secondary">${cliente ? cliente.rut : ''}</span>
            </td>
            <td>${docBadge}</td>
            <td>${d.tipoServicio}</td>
            <td>${d.vendedor}</td>
            <td>${SUCURSALES_MAP[d.sucursal] || d.sucursal}</td>
            <td class="text-right"><strong>${formatCLP(totals.totalConIva)}</strong></td>
            <td>${d.fechaEmision}</td>
            <td>
              <span>${vig.fechaVenc}</span>
              ${vigBadge}
            </td>
            <td>${getEstadoBadge(d.estado)}</td>
          </tr>
        `;
      })
      .join('');
  }

  function renderKanban(list) {
    if (list.length === 0) {
      els.kanbanBoard.innerHTML = '';
      els.kanbanEmpty.classList.remove('hidden');
      return;
    }

    els.kanbanEmpty.classList.add('hidden');
    els.kanbanBoard.innerHTML = ESTADOS_KANBAN.map((estado) => {
      const colDocs = list.filter((d) => d.estado === estado);
      const colTotal = colDocs.reduce((sum, d) => sum + getDocTotals(d).totalConIva, 0);

      const cardsHtml = colDocs
        .map((d) => {
          const cliente = ClientesModule.getClienteById(d.clienteId);
          const totals = getDocTotals(d);
          const vig = getVigenciaInfo(d);
          const docTag = d.tipoDoc === 'Proyecto' ? '<span class="badge badge-accent">Proyecto</span>' : '<span class="badge badge-primary">Cotización</span>';
          const vigAlert = vig.soon
            ? `<span class="vigencia-alerta">Vence en ${vig.diffDays === 0 ? 'hoy' : vig.diffDays + ' d'}</span>`
            : '';

          return `
            <div class="kanban-card" draggable="true" data-doc-id="${d.id}">
              <div class="kanban-card-top">
                <span class="kanban-card-id">${d.id}</span>
                ${docTag}
              </div>
              <div class="kanban-card-client">${cliente ? cliente.nombre : d.clienteId}</div>
              <div class="kanban-card-amount">${formatCLP(totals.totalConIva)}</div>
              ${vigAlert}
              <div class="kanban-card-meta">
                <span>${d.vendedor}</span>
                <span>Vig: ${vig.fechaVenc}</span>
              </div>
            </div>
          `;
        })
        .join('');

      return `
        <div class="kanban-column" data-estado="${estado}">
          <div class="kanban-col-header">
            <div class="kanban-col-top">
              <span class="kanban-col-title">${estado}</span>
              <span class="kanban-col-count">${colDocs.length}</span>
            </div>
            <span class="kanban-col-total">${formatCLP(colTotal)}</span>
          </div>
          <div class="kanban-col-body" data-estado="${estado}">
            ${cardsHtml}
          </div>
        </div>
      `;
    }).join('');

    bindKanbanDragEvents();
  }

  function bindKanbanDragEvents() {
    els.kanbanBoard.querySelectorAll('.kanban-card').forEach((card) => {
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', card.dataset.docId);
        card.classList.add('dragging');
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        els.kanbanBoard.querySelectorAll('.kanban-column').forEach((col) => col.classList.remove('drag-over'));
      });
    });

    els.kanbanBoard.querySelectorAll('.kanban-column').forEach((col) => {
      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.classList.add('drag-over');
      });
      col.addEventListener('dragleave', (e) => {
        if (!col.contains(e.relatedTarget)) col.classList.remove('drag-over');
      });
      col.addEventListener('drop', (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        const docId = e.dataTransfer.getData('text/plain');
        const targetEstado = col.dataset.estado;
        if (docId && targetEstado) requestEstadoChange(docId, targetEstado);
      });
    });
  }

  /* -------------------------------------------------------
     Reglas de transición de estado (Rechazada / Aprobada / Vencida)
     ------------------------------------------------------- */
  function requestEstadoChange(docId, targetEstado) {
    const doc = getDocById(docId);
    if (!doc || doc.estado === targetEstado) return;

    // Regla: Vencida no pasa a Aprobada sin extender vigencia
    if (doc.estado === 'Vencida' && targetEstado === 'Aprobada') {
      state.pendingActionDocId = docId;
      els.inputDiasExtension.value = 15;
      els.modalVigencia.classList.remove('hidden');
      refreshIcons();
      return;
    }

    // Regla: Rechazada exige motivo obligatorio
    if (targetEstado === 'Rechazada') {
      state.pendingActionDocId = docId;
      els.inputMotivoRechazo.value = '';
      els.modalRechazo.classList.remove('hidden');
      refreshIcons();
      return;
    }

    // Aplicar cambio normal
    applyEstadoChange(doc, targetEstado);

    // Regla: Al pasar a Aprobada, ofrecer convertir en OT ahora o después
    if (targetEstado === 'Aprobada' && hasPendingOtToCreate(doc)) {
      state.pendingActionDocId = docId;
      els.modalAprobadaTexto.textContent =
        doc.tipoDoc === 'Proyecto'
          ? `El proyecto ${doc.id} fue aprobado. ¿Deseas crear las OT para sus etapas pendientes ahora o hacerlo después?`
          : `La cotización ${doc.id} fue aprobada. ¿Deseas convertirla en Orden de Trabajo ahora o hacerlo después?`;
      els.modalAprobada.classList.remove('hidden');
      refreshIcons();
    }
  }

  function applyEstadoChange(doc, newEstado) {
    doc.estado = newEstado;
    doc.historialEstados.push({ estado: newEstado, fecha: formatDateTodayCL() });
    if (typeof BodegaModule !== 'undefined') {
      if (newEstado === 'Aprobada') BodegaModule.reservarPorCotizacion(doc);
      if (newEstado === 'Rechazada' || newEstado === 'Vencida') BodegaModule.liberarReservasPorDocumento(doc.id);
    }
    refreshCurrentScreen();
  }

  /* -------------------------------------------------------
     Conversión en OT (Cotización simple o Proyecto por etapas)
     ------------------------------------------------------- */
  function convertCotizacionToOt(docId, stageId = null) {
    const doc = getDocById(docId);
    if (!doc || doc.estado !== 'Aprobada') return;

    const createdOts = [];

    if (doc.tipoDoc === 'Cotización') {
      if (doc.otIds.length > 0) return;
      const totals = calcItemsTotals(doc.items);
      const otId = ClientesModule.getNextOtId();
      const otObj = {
        id: otId,
        fecha: formatDateTodayCL(),
        fechaTermino: formatDateTodayCL(),
        categoria: doc.lineaNegocio === 'Productos' ? 'productos' : 'servicios',
        tipo: doc.tipoServicio,
        ubicacion: doc.ubicacion,
        equipo: doc.items[0]?.descripcion || 'Por definir en terreno',
        estado: 'Programada',
        monto: totals.totalConIva,
        sucursal: doc.sucursal,
        tecnicos: 'Por asignar',
        supervisor: doc.visitaTecnica.tecnico || doc.vendedor,
        descripcion: `OT generada desde ${doc.id} (${doc.tipoServicio}).`,
        materiales: doc.items.map((it) => ({
          nombre: it.descripcion,
          cantidad: it.cantidad,
          precioUnitario: Math.round(it.precioUnitario * (1 - (it.descuento || 0) / 100)),
        })),
        notas: [],
        cotizacionId: doc.id,
        etapaNombre: null,
      };
      ClientesModule.addOtToCliente(doc.clienteId, otObj);
      doc.otIds.push(otId);
      createdOts.push(otObj);
    } else {
      // Proyecto: una etapa puntual o todas las pendientes
      const targetStages = stageId
        ? doc.etapas.filter((e) => e.id === stageId && !e.otId)
        : doc.etapas.filter((e) => !e.otId);

      targetStages.forEach((etapa) => {
        const totals = calcItemsTotals(etapa.items);
        const otId = ClientesModule.getNextOtId();
        const otObj = {
          id: otId,
          fecha: etapa.fechaEstimada || formatDateTodayCL(),
          fechaTermino: etapa.fechaEstimada || formatDateTodayCL(),
          categoria: doc.lineaNegocio === 'Productos' ? 'productos' : 'servicios',
          tipo: `${doc.tipoServicio} — ${etapa.nombre}`,
          ubicacion: doc.ubicacion,
          equipo: etapa.items[0]?.descripcion || 'Equipo de proyecto',
          estado: 'Programada',
          monto: totals.totalConIva,
          sucursal: doc.sucursal,
          tecnicos: 'Por asignar',
          supervisor: doc.visitaTecnica.tecnico || doc.vendedor,
          descripcion: `OT generada desde ${doc.id} · Etapa: ${etapa.nombre}.`,
          materiales: etapa.items.map((it) => ({
            nombre: it.descripcion,
            cantidad: it.cantidad,
            precioUnitario: Math.round(it.precioUnitario * (1 - (it.descuento || 0) / 100)),
          })),
          notas: [],
          cotizacionId: doc.id,
          etapaNombre: etapa.nombre,
        };
        ClientesModule.addOtToCliente(doc.clienteId, otObj);
        etapa.otId = otId;
        etapa.estado = 'OT creada';
        doc.otIds.push(otId);
        createdOts.push(otObj);
      });
    }

    if (createdOts.length > 0) {
      const firstOt = createdOts[0];
      const msg =
        createdOts.length === 1
          ? `OT <strong>${firstOt.id}</strong> creada exitosamente.`
          : `Se crearon <strong>${createdOts.length} OT</strong> para las etapas pendientes.`;
      showToast(
        `${msg} <button type="button" class="toast-link" data-open-ot="${firstOt.id}" data-open-cli="${doc.clienteId}">Ver ${firstOt.id}</button>`,
        6500
      );
      refreshCurrentScreen();
    }
  }

  /* -------------------------------------------------------
     VISTA DETALLE
     ------------------------------------------------------- */
  function openDetail(docId) {
    state.selectedDocId = docId;
    state.activeScreen = 'detail';
    els.mainView.classList.add('hidden');
    els.formView.classList.add('hidden');
    els.detailView.classList.remove('hidden');
    renderDetail();
  }

  function backToMain() {
    state.activeScreen = 'main';
    state.selectedDocId = null;
    els.detailView.classList.add('hidden');
    els.formView.classList.add('hidden');
    els.mainView.classList.remove('hidden');
    renderMainView();
  }

  function refreshCurrentScreen() {
    populateVendedorFilter();
    if (state.activeScreen === 'detail') {
      renderDetail();
    } else if (state.activeScreen === 'main') {
      renderMainView();
    }
  }

  function renderDetail() {
    const doc = getDocById(state.selectedDocId);
    if (!doc) return;

    const cliente = ClientesModule.getClienteById(doc.clienteId);
    const totals = getDocTotals(doc);
    const vig = getVigenciaInfo(doc);
    const canConvert = hasPendingOtToCreate(doc);

    const estadoOptions = ESTADOS_KANBAN.map(
      (st) => `<option value="${st}" ${doc.estado === st ? 'selected' : ''}>${st}</option>`
    ).join('');

    // Bloque C: Tabla de ítems (simple o agrupada por etapa)
    let itemsRowsHtml = '';
    if (doc.tipoDoc === 'Proyecto') {
      itemsRowsHtml = doc.etapas
        .map((etapa, idx) => {
          const etTotals = calcItemsTotals(etapa.items);
          const rows = etapa.items
            .map((it) => {
              const sub = Math.round(it.cantidad * it.precioUnitario * (1 - (it.descuento || 0) / 100));
              const stockInd = it.tipo === 'Producto' && typeof BodegaModule !== 'undefined'
                ? ' ' + BodegaModule.getItemStockBadge(it.descripcion, doc.sucursal, it.cantidad, doc.id)
                : '';
              return `
                <tr>
                  <td>${it.descripcion}${stockInd}</td>
                  <td><span class="badge ${it.tipo === 'Producto' ? 'badge-accent' : 'badge-primary'}">${it.tipo}</span></td>
                  <td class="text-right">${it.cantidad}</td>
                  <td class="text-right">${formatCLP(it.precioUnitario)}</td>
                  <td class="text-right">${it.descuento || 0}%</td>
                  <td class="text-right"><strong>${formatCLP(sub)}</strong></td>
                </tr>
              `;
            })
            .join('');
          return `
            <tr class="etapa-group-row"><td colspan="6">Etapa ${idx + 1}: ${etapa.nombre}</td></tr>
            ${rows}
            <tr class="etapa-subtotal-row">
              <td colspan="5" class="text-right">Subtotal neto etapa:</td>
              <td class="text-right">${formatCLP(etTotals.neto)}</td>
            </tr>
          `;
        })
        .join('');
    } else {
      itemsRowsHtml = doc.items
        .map((it) => {
          const sub = Math.round(it.cantidad * it.precioUnitario * (1 - (it.descuento || 0) / 100));
          return `
            <tr>
              <td>${it.descripcion}</td>
              <td><span class="badge ${it.tipo === 'Producto' ? 'badge-accent' : 'badge-primary'}">${it.tipo}</span></td>
              <td class="text-right">${it.cantidad}</td>
              <td class="text-right">${formatCLP(it.precioUnitario)}</td>
              <td class="text-right">${it.descuento || 0}%</td>
              <td class="text-right"><strong>${formatCLP(sub)}</strong></td>
            </tr>
          `;
        })
        .join('');
    }

    // Bloque D: Etapas (solo Proyectos)
    let etapasBlockHtml = '';
    if (doc.tipoDoc === 'Proyecto') {
      const completedCount = doc.etapas.filter((e) => e.estado === 'Completada').length;
      const pct = doc.etapas.length ? Math.round((completedCount / doc.etapas.length) * 100) : 0;

      const etapasCards = doc.etapas
        .map((et, i) => {
          const etTotals = calcItemsTotals(et.items);
          const otAction = et.otId
            ? `<button type="button" class="link-action" data-open-ot="${et.otId}" data-open-cli="${doc.clienteId}">Ver ${et.otId}</button>`
            : doc.estado === 'Aprobada'
              ? `<button type="button" class="btn btn-accent" data-create-stage-ot="${et.id}">Crear OT</button>`
              : '<span class="text-muted" style="font-size:12px;">Requiere aprobación</span>';

          return `
            <div class="etapa-card">
              <div class="etapa-info">
                <span class="etapa-title">${i + 1}. ${et.nombre}</span>
                <span class="text-muted" style="font-size:12px;">Fecha estimada: ${et.fechaEstimada || 'Por definir'}</span>
              </div>
              <div class="etapa-actions">
                ${getEtapaBadge(et.estado)}
                <strong>${formatCLP(etTotals.totalConIva)}</strong>
                ${otAction}
              </div>
            </div>
          `;
        })
        .join('');

      etapasBlockHtml = `
        <div class="card">
          <h3 class="card-subtitle-title mb-4">Etapas del proyecto</h3>
          <div class="progress-wrap">
            <div class="progress-header">
              <span>Avance del proyecto</span>
              <span>${completedCount} / ${doc.etapas.length} etapas completadas (${pct}%)</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
          </div>
          <div class="etapas-list">${etapasCards}</div>
        </div>
      `;
    }

    // OT vinculadas (si es Cotización simple y ya tiene OT)
    const otSimpleLink =
      doc.tipoDoc === 'Cotización' && doc.otIds.length > 0
        ? `<div class="meta-item">
             <span class="meta-label">OT generada</span>
             <span class="meta-value"><button type="button" class="link-action" data-open-ot="${doc.otIds[0]}" data-open-cli="${doc.clienteId}">${doc.otIds[0]}</button></span>
           </div>`
        : '';

    // Seguimiento ordenado más reciente primero
    const segSorted = [...doc.seguimiento].sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));
    const segHtml = segSorted.length
      ? segSorted
          .map(
            (s) => `
              <div class="nota-item">
                <div class="nota-item-header">
                  <span class="badge ${s.tipo === 'Recordatorio' ? 'badge-warning' : 'badge-primary'}">${s.tipo}</span>
                  <span class="nota-date">${s.fecha}${s.recordatorio ? ` · Recordatorio: ${s.recordatorio}` : ''}</span>
                </div>
                <p class="nota-text">${s.texto}</p>
              </div>
            `
          )
          .join('')
      : '<p class="text-muted">Sin notas de seguimiento registradas.</p>';

    // Historial de estados
    const histHtml = doc.historialEstados
      .map((h) => `<div class="status-history-item">${getEstadoBadge(h.estado)}<span class="text-muted">${h.fecha}</span></div>`)
      .join('<i data-lucide="arrow-right" style="width:14px;height:14px;color:var(--text-muted);"></i>');

    els.detailContent.innerHTML = `
      <div class="cot-detail-stack">
        <!-- Encabezado del detalle -->
        <div class="card cot-detail-header">
          <div class="cot-detail-id-group">
            <h2 class="section-title">${doc.id}</h2>
            <span class="badge ${doc.tipoDoc === 'Proyecto' ? 'badge-accent' : 'badge-primary'}">${doc.tipoDoc}</span>
            <select id="detailEstadoSelect" class="select-control" aria-label="Cambiar estado">${estadoOptions}</select>
          </div>
          <div class="cot-detail-actions">
            ${
              canConvert
                ? `<button type="button" class="btn btn-accent" id="btnDetailConvertirOt">
                     <i data-lucide="wrench"></i>
                     <span>${doc.tipoDoc === 'Proyecto' ? 'Convertir etapas en OT' : 'Convertir en OT'}</span>
                   </button>`
                : ''
            }
            <button type="button" class="btn btn-secondary" id="btnDetailPdf">
              <i data-lucide="file-down"></i>
              <span>Generar PDF</span>
            </button>
            <button type="button" class="btn btn-secondary" id="btnDetailDuplicar">
              <i data-lucide="copy"></i>
              <span>Duplicar</span>
            </button>
          </div>
        </div>

        ${
          doc.estado === 'Rechazada' && doc.motivoRechazo
            ? `<div class="cot-reject-banner"><strong>Motivo de rechazo:</strong> ${doc.motivoRechazo}</div>`
            : ''
        }

        <!-- A) Datos generales -->
        <div class="card">
          <h3 class="card-subtitle-title mb-4">Datos generales</h3>
          <div class="cliente-meta-grid">
            <div class="meta-item">
              <span class="meta-label">Cliente</span>
              <span class="meta-value">
                <button type="button" class="link-action" data-open-cliente="${doc.clienteId}">${cliente ? cliente.nombre : doc.clienteId}</button>
              </span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Ubicación</span>
              <span class="meta-value">${doc.ubicacion}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Vendedor</span>
              <span class="meta-value">${doc.vendedor}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Sucursal</span>
              <span class="meta-value">${SUCURSALES_MAP[doc.sucursal] || doc.sucursal}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Fecha de emisión</span>
              <span class="meta-value">${doc.fechaEmision}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Vigencia</span>
              <span class="meta-value">
                ${vig.fechaVenc} (${doc.vigenciaDias} días)
                ${vig.soon ? `<span class="vigencia-alerta">Vence en ${vig.diffDays} d</span>` : ''}
              </span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Línea de negocio</span>
              <span class="meta-value">${doc.lineaNegocio}</span>
            </div>
            <div class="meta-item">
              <span class="meta-label">Tipo de servicio</span>
              <span class="meta-value">${doc.tipoServicio}</span>
            </div>
            ${otSimpleLink}
          </div>
        </div>

        <!-- B) Visita técnica (editable) -->
        <form class="card" id="formVisitaTecnica">
          <div class="card-header-inline" style="padding:0 0 var(--space-3) 0; margin-bottom:var(--space-4);">
            <h3 class="card-subtitle-title">Visita técnica</h3>
            <button type="submit" class="btn btn-secondary">Guardar visita</button>
          </div>
          <div class="form-grid-2 mb-3">
            <div class="filter-group">
              <label class="filter-label" for="vtFecha">Fecha visita (dd-mm-aaaa)</label>
              <input type="text" id="vtFecha" class="input-control" value="${doc.visitaTecnica.fecha || ''}" placeholder="Ej: 10-12-2026" />
            </div>
            <div class="filter-group">
              <label class="filter-label" for="vtTecnico">Técnico / Supervisor</label>
              <input type="text" id="vtTecnico" class="input-control" value="${doc.visitaTecnica.tecnico || ''}" placeholder="Ej: Andrés Rojas" />
            </div>
          </div>
          <div class="filter-group">
            <label class="filter-label" for="vtObs">Observaciones previas (profundidad, tipo de suelo, acceso, napa, etc.)</label>
            <textarea id="vtObs" class="textarea-control" rows="3">${doc.visitaTecnica.observaciones || ''}</textarea>
          </div>
        </form>

        <!-- C) Ítems -->
        <div class="card">
          <h3 class="card-subtitle-title mb-4">Ítems presupuestados</h3>
          <div class="table-responsive" style="border:1px solid var(--border-color); border-radius:var(--radius-md);">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Descripción</th>
                  <th>Tipo</th>
                  <th class="text-right">Cant.</th>
                  <th class="text-right">P. Unitario</th>
                  <th class="text-right">Desc. %</th>
                  <th class="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>${itemsRowsHtml}</tbody>
            </table>
          </div>
          <div class="cot-totals-box">
            <div class="cot-total-line"><span>Subtotal</span><span>${formatCLP(totals.bruto)}</span></div>
            <div class="cot-total-line"><span>Descuento total</span><span>-${formatCLP(totals.descuentoTotal)}</span></div>
            <div class="cot-total-line"><span>Neto</span><span>${formatCLP(totals.neto)}</span></div>
            <div class="cot-total-line"><span>IVA (19%)</span><span>${formatCLP(totals.iva)}</span></div>
            <div class="cot-total-line grand-total"><span>Total</span><span>${formatCLP(totals.totalConIva)}</span></div>
          </div>
        </div>

        <!-- D) Etapas (solo Proyectos) -->
        ${etapasBlockHtml}

        <!-- E) Seguimiento -->
        <div class="notas-layout">
          <form class="card" id="formCotSeguimiento">
            <h3 class="card-subtitle-title mb-3">Agregar seguimiento</h3>
            <div class="filter-group mb-3">
              <label class="filter-label" for="segTipo">Tipo</label>
              <select id="segTipo" class="select-control">
                <option value="Llamada">Llamada</option>
                <option value="Visita">Visita</option>
                <option value="Recordatorio">Recordatorio</option>
              </select>
            </div>
            <div class="filter-group mb-3">
              <label class="filter-label" for="segRecordatorio">Fecha recordatorio (opcional)</label>
              <input type="text" id="segRecordatorio" class="input-control" placeholder="dd-mm-aaaa" />
            </div>
            <div class="filter-group mb-3">
              <label class="filter-label" for="segTexto">Detalle *</label>
              <textarea id="segTexto" class="textarea-control" rows="3" required placeholder="Registra acuerdos o próximos pasos..."></textarea>
            </div>
            <button type="submit" class="btn btn-primary">Guardar nota</button>
          </form>

          <div class="card">
            <h3 class="card-subtitle-title mb-4">Notas y seguimiento</h3>
            <div class="notas-list">${segHtml}</div>
          </div>
        </div>

        <!-- F) Historial de estados -->
        <div class="card">
          <h3 class="card-subtitle-title mb-3">Historial de estados</h3>
          <div class="status-history-list">${histHtml}</div>
        </div>
      </div>
    `;

    bindDetailEvents(doc);
    refreshIcons();
  }

  function bindDetailEvents(doc) {
    const estadoSelect = document.getElementById('detailEstadoSelect');
    if (estadoSelect) {
      estadoSelect.addEventListener('change', (e) => {
        const target = e.target.value;
        e.target.value = doc.estado; // Se actualiza solo si pasa validación/modal
        requestEstadoChange(doc.id, target);
      });
    }

    const btnConvert = document.getElementById('btnDetailConvertirOt');
    if (btnConvert) {
      btnConvert.addEventListener('click', () => convertCotizacionToOt(doc.id));
    }

    const btnPdf = document.getElementById('btnDetailPdf');
    if (btnPdf) {
      btnPdf.addEventListener('click', () => showToast('Función disponible próximamente.'));
    }

    const btnDup = document.getElementById('btnDetailDuplicar');
    if (btnDup) {
      btnDup.addEventListener('click', () => duplicateDoc(doc));
    }

    const formVt = document.getElementById('formVisitaTecnica');
    if (formVt) {
      formVt.addEventListener('submit', (e) => {
        e.preventDefault();
        doc.visitaTecnica.fecha = document.getElementById('vtFecha').value.trim();
        doc.visitaTecnica.tecnico = document.getElementById('vtTecnico').value.trim();
        doc.visitaTecnica.observaciones = document.getElementById('vtObs').value.trim();
        showToast('Datos de visita técnica actualizados.');
      });
    }

    const formSeg = document.getElementById('formCotSeguimiento');
    if (formSeg) {
      formSeg.addEventListener('submit', (e) => {
        e.preventDefault();
        const texto = document.getElementById('segTexto').value.trim();
        if (!texto) return;
        doc.seguimiento.unshift({
          id: `SEG-${Date.now()}`,
          fecha: formatDateTodayCL(),
          tipo: document.getElementById('segTipo').value,
          recordatorio: document.getElementById('segRecordatorio').value.trim(),
          texto,
        });
        renderDetail();
      });
    }
  }

  function duplicateDoc(doc) {
    const copy = JSON.parse(JSON.stringify(doc));
    copy.id = getNextDocId(doc.tipoDoc);
    copy.estado = 'Borrador';
    copy.fechaEmision = formatDateTodayCL();
    copy.fechaVencimientoCustom = null;
    copy.otIds = [];
    copy.motivoRechazo = '';
    copy.historialEstados = [{ estado: 'Borrador', fecha: formatDateTodayCL() }];
    if (copy.tipoDoc === 'Proyecto') {
      copy.etapas.forEach((et, idx) => {
        et.id = `ETP-${Date.now()}-${idx}`;
        et.estado = 'Pendiente';
        et.otId = null;
      });
    }
    docs.unshift(copy);
    populateVendedorFilter();
    showToast(`Documento duplicado como <strong>${copy.id}</strong> (Borrador).`);
    openDetail(copy.id);
  }

  /* -------------------------------------------------------
     FORMULARIO: NUEVA COTIZACIÓN / PROYECTO
     ------------------------------------------------------- */
  function openNewForm() {
    state.activeScreen = 'form';
    els.mainView.classList.add('hidden');
    els.detailView.classList.add('hidden');
    els.formView.classList.remove('hidden');

    els.form.reset();
    els.fcTipoDoc.value = 'Cotización';
    els.fcVigenciaDias.value = 15;
    els.fcClienteRapidoBox.classList.add('hidden');
    els.fcClienteSearch.value = '';

    populateFormClientes('');
    populateFormUbicaciones();

    state.formItems = [{ tipo: 'Servicio', productoId: '', descripcion: '', cantidad: 1, precioUnitario: 0, descuento: 0 }];
    state.formEtapas = [
      {
        nombre: 'Etapa 1: Perforación / Obras iniciales',
        fechaEstimada: '',
        items: [{ tipo: 'Servicio', productoId: '', descripcion: '', cantidad: 1, precioUnitario: 0, descuento: 0 }],
      },
    ];

    renderFormBuilder();
    refreshIcons();
  }

  function populateFormClientes(searchTerm = '', selectId = null) {
    const q = normalizeText(searchTerm);
    const qRut = normalizeRut(searchTerm);
    const list = ClientesModule.getClientes().filter((c) => {
      if (!q) return true;
      return normalizeText(c.nombre).includes(q) || (qRut && normalizeRut(c.rut).includes(qRut));
    });

    els.fcClienteSelect.innerHTML = list.length
      ? list.map((c) => `<option value="${c.id}">${c.nombre} (${c.rut})</option>`).join('')
      : '<option value="">Sin coincidencias</option>';

    if (selectId) els.fcClienteSelect.value = selectId;
  }

  function populateFormUbicaciones() {
    const cliente = ClientesModule.getClienteById(els.fcClienteSelect.value);
    const ubis = new Set();
    if (cliente) {
      Object.keys(cliente.ubicacionesMeta || {}).forEach((u) => ubis.add(u));
      (cliente.ots || []).forEach((ot) => ubis.add(ot.ubicacion));
      els.fcSucursal.value = cliente.sucursal;
      els.fcVendedor.value = cliente.vendedor;
    }

    const opts = [...ubis].map((u) => `<option value="${u}">${u}</option>`).join('');
    els.fcUbicacionSelect.innerHTML = opts + '<option value="__nueva__">+ Ingresar nueva ubicación...</option>';
    toggleNuevaUbicacionInput();
  }

  function toggleNuevaUbicacionInput() {
    const isNew = els.fcUbicacionSelect.value === '__nueva__';
    els.fcUbicacionNuevaWrap.classList.toggle('hidden', !isNew);
    els.fcUbicacionNueva.required = isNew;
  }

  function renderItemRowHtml(item, stageIdx, itemIdx) {
    const catOpts =
      '<option value="">Catálogo (opcional)...</option>' +
      PRODUCTOS_CATALOGO.map(
        (p) => `<option value="${p.id}" ${item.productoId === p.id ? 'selected' : ''}>${p.nombre} (${formatCLP(p.precio)})</option>`
      ).join('');
    const sub = Math.round((Number(item.cantidad) || 0) * (Number(item.precioUnitario) || 0) * (1 - (Number(item.descuento) || 0) / 100));

    return `
      <div class="builder-item-row" data-stage-idx="${stageIdx}" data-item-idx="${itemIdx}">
        <select class="select-control" data-field="tipo">
          <option value="Servicio" ${item.tipo === 'Servicio' ? 'selected' : ''}>Servicio</option>
          <option value="Producto" ${item.tipo === 'Producto' ? 'selected' : ''}>Producto</option>
        </select>
        <select class="select-control" data-field="productoId" ${item.tipo !== 'Producto' ? 'disabled' : ''}>${catOpts}</select>
        <input type="text" class="input-control" data-field="descripcion" value="${item.descripcion}" placeholder="Descripción del ítem" required />
        <input type="number" class="input-control" data-field="cantidad" min="1" value="${item.cantidad}" />
        <input type="number" class="input-control" data-field="precioUnitario" min="0" step="1000" value="${item.precioUnitario}" />
        <input type="number" class="input-control" data-field="descuento" min="0" max="100" value="${item.descuento}" />
        <strong class="text-right" data-line-subtotal>${formatCLP(sub)}</strong>
        <button type="button" class="btn-icon" data-remove-item aria-label="Eliminar ítem"><i data-lucide="trash-2"></i></button>
      </div>
    `;
  }

  function renderFormBuilder() {
    const isProyecto = els.fcTipoDoc.value === 'Proyecto';
    els.fcItemsTitle.textContent = isProyecto ? 'Etapas e ítems del proyecto' : 'Ítems de la cotización';
    els.btnAgregarItemOEtapaLabel.textContent = isProyecto ? 'Agregar etapa' : 'Agregar ítem';

    const headerHtml = `
      <div class="builder-item-row builder-item-header">
        <span>Tipo</span><span>Catálogo</span><span>Descripción</span><span>Cant.</span><span>P. Unitario</span><span>Desc %</span><span class="text-right">Subtotal</span><span></span>
      </div>
    `;

    if (!isProyecto) {
      els.fcItemsBuilder.innerHTML =
        headerHtml + state.formItems.map((it, idx) => renderItemRowHtml(it, -1, idx)).join('');
    } else {
      els.fcItemsBuilder.innerHTML = state.formEtapas
        .map(
          (et, sIdx) => `
            <div class="builder-stage-block" data-stage-block="${sIdx}">
              <div class="builder-stage-header">
                <div class="filter-group">
                  <label class="filter-label">Nombre de la etapa *</label>
                  <input type="text" class="input-control" data-stage-field="nombre" data-sidx="${sIdx}" value="${et.nombre}" required />
                </div>
                <div class="filter-group">
                  <label class="filter-label">Fecha estimada</label>
                  <input type="text" class="input-control" data-stage-field="fechaEstimada" data-sidx="${sIdx}" value="${et.fechaEstimada}" placeholder="dd-mm-aaaa" />
                </div>
                <div style="display:flex; gap:6px;">
                  <button type="button" class="btn btn-secondary" data-add-stage-item="${sIdx}">+ Ítem</button>
                  <button type="button" class="btn-icon" data-remove-stage="${sIdx}" aria-label="Eliminar etapa"><i data-lucide="trash-2"></i></button>
                </div>
              </div>
              ${headerHtml}
              ${et.items.map((it, iIdx) => renderItemRowHtml(it, sIdx, iIdx)).join('')}
            </div>
          `
        )
        .join('');
    }

    renderFormTotals();
    refreshIcons();
  }

  function renderFormTotals() {
    const isProyecto = els.fcTipoDoc.value === 'Proyecto';
    const allItems = isProyecto ? state.formEtapas.flatMap((e) => e.items) : state.formItems;
    const t = calcItemsTotals(allItems);
    els.fcTotalsBox.innerHTML = `
      <div class="cot-total-line"><span>Subtotal</span><span>${formatCLP(t.bruto)}</span></div>
      <div class="cot-total-line"><span>Descuento total</span><span>-${formatCLP(t.descuentoTotal)}</span></div>
      <div class="cot-total-line"><span>Neto</span><span>${formatCLP(t.neto)}</span></div>
      <div class="cot-total-line"><span>IVA (19%)</span><span>${formatCLP(t.iva)}</span></div>
      <div class="cot-total-line grand-total"><span>Total</span><span>${formatCLP(t.totalConIva)}</span></div>
    `;
  }

  function saveNewCotizacion(estadoInicial) {
    if (!els.form.reportValidity()) return;

    const tipoDoc = els.fcTipoDoc.value;
    const clienteId = els.fcClienteSelect.value;
    if (!clienteId) {
      showToast('Debes seleccionar o crear un cliente.');
      return;
    }

    const ubicacion =
      els.fcUbicacionSelect.value === '__nueva__'
        ? els.fcUbicacionNueva.value.trim()
        : els.fcUbicacionSelect.value;

    const today = formatDateTodayCL();
    const newId = getNextDocId(tipoDoc);

    const newDoc = {
      id: newId,
      tipoDoc,
      clienteId,
      ubicacion,
      sucursal: els.fcSucursal.value,
      vendedor: els.fcVendedor.value.trim(),
      tipoServicio: els.fcTipoServicio.value,
      lineaNegocio: els.fcLineaNegocio.value,
      fechaEmision: today,
      vigenciaDias: Number(els.fcVigenciaDias.value) || 15,
      estado: estadoInicial,
      otIds: [],
      motivoRechazo: '',
      visitaTecnica: { fecha: '', tecnico: '', observaciones: '' },
      items: tipoDoc === 'Cotización' ? JSON.parse(JSON.stringify(state.formItems)) : [],
      etapas:
        tipoDoc === 'Proyecto'
          ? state.formEtapas.map((et, idx) => ({
              id: `ETP-${Date.now()}-${idx}`,
              nombre: et.nombre.trim(),
              fechaEstimada: et.fechaEstimada.trim(),
              estado: 'Pendiente',
              otId: null,
              items: JSON.parse(JSON.stringify(et.items)),
            }))
          : [],
      seguimiento: [],
      historialEstados:
        estadoInicial === 'Enviada'
          ? [{ estado: 'Borrador', fecha: today }, { estado: 'Enviada', fecha: today }]
          : [{ estado: 'Borrador', fecha: today }],
    };

    docs.unshift(newDoc);
    populateVendedorFilter();
    showToast(`${tipoDoc} <strong>${newId}</strong> guardada como ${estadoInicial}.`);
    backToMain();
  }

  /* -------------------------------------------------------
     Eventos e inicialización
     ------------------------------------------------------- */
  function bindEvents() {
    // Suscripción a filtros globales del index
    GlobalFilters.subscribe((gf) => {
      if (gf.activeSection === 'cotizaciones' && state.activeScreen === 'main') {
        renderMainView();
      }
    });

    // Selector de vista Lista | Kanban
    els.viewTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn[data-view]');
      if (!btn) return;
      state.viewMode = btn.dataset.view;
      els.viewTabs.querySelectorAll('.tab-btn').forEach((b) => {
        const active = b.dataset.view === state.viewMode;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderMainView();
    });

    // Filtros propios
    [els.fEstado, els.fServicio, els.fVendedor, els.fTipoDoc].forEach((el) => {
      el.addEventListener('change', renderMainView);
    });

    // Abrir detalle desde Lista o Kanban
    els.listaBody.addEventListener('click', (e) => {
      const row = e.target.closest('tr[data-doc-id]');
      if (row) openDetail(row.dataset.docId);
    });

    els.kanbanBoard.addEventListener('click', (e) => {
      const card = e.target.closest('.kanban-card[data-doc-id]');
      if (card) openDetail(card.dataset.docId);
    });

    // Botones Volver y Nueva Cotización
    els.btnVolver.addEventListener('click', backToMain);
    els.btnNueva.addEventListener('click', openNewForm);
    els.btnCancelarForm.addEventListener('click', backToMain);

    // Delegación en detalle (enlaces a Cliente, OT y Crear OT por etapa)
    els.detailContent.addEventListener('click', (e) => {
      const cliBtn = e.target.closest('[data-open-cliente]');
      if (cliBtn) {
        ClientesModule.openClienteFromExternal(cliBtn.dataset.openCliente);
        return;
      }
const otBtn = e.target.closest('[data-open-ot]');
      if (otBtn) {
        OrdenesModule.openOtFromExternal(otBtn.dataset.openOt);
        return;
      }
      const stageBtn = e.target.closest('[data-create-stage-ot]');
      if (stageBtn) {
        convertCotizacionToOt(state.selectedDocId, stageBtn.dataset.createStageOt);
      }
    });

    // Delegación en Toast (enlace a OT recién creada)
    els.toast.addEventListener('click', (e) => {
      const otBtn = e.target.closest('[data-open-ot]');
      if (otBtn) {
        els.toast.classList.add('hidden');
        OrdenesModule.openOtFromExternal(otBtn.dataset.openOt);
      }
    });

    // Formulario: tipo doc, cliente, ubicación y creación rápida de cliente
    els.fcTipoDoc.addEventListener('change', renderFormBuilder);
    els.fcClienteSearch.addEventListener('input', (e) => {
      populateFormClientes(e.target.value);
      populateFormUbicaciones();
    });
    els.fcClienteSelect.addEventListener('change', populateFormUbicaciones);
    els.fcUbicacionSelect.addEventListener('change', toggleNuevaUbicacionInput);

    els.btnToggleClienteRapido.addEventListener('click', () => els.fcClienteRapidoBox.classList.remove('hidden'));
    els.btnCerrarClienteRapido.addEventListener('click', () => els.fcClienteRapidoBox.classList.add('hidden'));
    els.btnGuardarClienteRapido.addEventListener('click', () => {
      const nombre = document.getElementById('qcNombre').value.trim();
      const rut = document.getElementById('qcRut').value.trim();
      const telefono = document.getElementById('qcTelefono').value.trim();
      if (!nombre || !rut || !telefono) {
        showToast('Completa nombre, RUT y teléfono para crear el cliente.');
        return;
      }
      const nuevo = ClientesModule.addClienteQuick({
        nombre,
        rut,
        telefono,
        sucursal: els.fcSucursal.value,
        vendedor: els.fcVendedor.value.trim(),
      });
      els.fcClienteSearch.value = '';
      populateFormClientes('', nuevo.id);
      populateFormUbicaciones();
      els.fcClienteRapidoBox.classList.add('hidden');
      document.getElementById('qcNombre').value = '';
      document.getElementById('qcRut').value = '';
      document.getElementById('qcTelefono').value = '';
      showToast(`Cliente <strong>${nuevo.nombre}</strong> agregado a Clientes.`);
    });

    // Builder dinámico de ítems y etapas
    els.btnAgregarItemOEtapa.addEventListener('click', () => {
      if (els.fcTipoDoc.value === 'Proyecto') {
        state.formEtapas.push({
          nombre: `Etapa ${state.formEtapas.length + 1}`,
          fechaEstimada: '',
          items: [{ tipo: 'Servicio', productoId: '', descripcion: '', cantidad: 1, precioUnitario: 0, descuento: 0 }],
        });
      } else {
        state.formItems.push({ tipo: 'Servicio', productoId: '', descripcion: '', cantidad: 1, precioUnitario: 0, descuento: 0 });
      }
      renderFormBuilder();
    });

    els.fcItemsBuilder.addEventListener('click', (e) => {
      const addStageItemBtn = e.target.closest('[data-add-stage-item]');
      if (addStageItemBtn) {
        const sIdx = Number(addStageItemBtn.dataset.addStageItem);
        state.formEtapas[sIdx].items.push({ tipo: 'Servicio', productoId: '', descripcion: '', cantidad: 1, precioUnitario: 0, descuento: 0 });
        renderFormBuilder();
        return;
      }
      const remStageBtn = e.target.closest('[data-remove-stage]');
      if (remStageBtn) {
        const sIdx = Number(remStageBtn.dataset.removeStage);
        if (state.formEtapas.length > 1) {
          state.formEtapas.splice(sIdx, 1);
          renderFormBuilder();
        }
        return;
      }
      const remItemBtn = e.target.closest('[data-remove-item]');
      if (remItemBtn) {
        const row = remItemBtn.closest('.builder-item-row');
        const sIdx = Number(row.dataset.stageIdx);
        const iIdx = Number(row.dataset.itemIdx);
        const arr = sIdx >= 0 ? state.formEtapas[sIdx].items : state.formItems;
        if (arr.length > 1) {
          arr.splice(iIdx, 1);
          renderFormBuilder();
        }
      }
    });

    els.fcItemsBuilder.addEventListener('input', handleBuilderFieldChange);
    els.fcItemsBuilder.addEventListener('change', handleBuilderFieldChange);

    els.btnGuardarBorrador.addEventListener('click', () => saveNewCotizacion('Borrador'));
    els.btnGuardarEnviada.addEventListener('click', () => saveNewCotizacion('Enviada'));

    // Modal Motivo de rechazo
    const closeRechazo = () => {
      els.modalRechazo.classList.add('hidden');
      state.pendingActionDocId = null;
    };
    els.btnCerrarModalRechazo.addEventListener('click', closeRechazo);
    els.btnCancelarRechazo.addEventListener('click', closeRechazo);
    els.formRechazo.addEventListener('submit', (e) => {
      e.preventDefault();
      const doc = getDocById(state.pendingActionDocId);
      const motivo = els.inputMotivoRechazo.value.trim();
      if (!doc || !motivo) return;
      doc.motivoRechazo = motivo;
      applyEstadoChange(doc, 'Rechazada');
      closeRechazo();
    });

    // Modal Aprobada -> Convertir en OT
    const closeAprobada = () => {
      els.modalAprobada.classList.add('hidden');
      state.pendingActionDocId = null;
    };
    els.btnCerrarModalAprobada.addEventListener('click', closeAprobada);
    els.btnAprobadaDespues.addEventListener('click', closeAprobada);
    els.btnAprobadaConvertir.addEventListener('click', () => {
      const docId = state.pendingActionDocId;
      closeAprobada();
      if (docId) convertCotizacionToOt(docId);
    });

    // Modal Extender vigencia (para Vencida -> Aprobada)
    const closeVigencia = () => {
      els.modalVigencia.classList.add('hidden');
      state.pendingActionDocId = null;
    };
    els.btnCerrarModalVigencia.addEventListener('click', closeVigencia);
    els.btnCancelarVigencia.addEventListener('click', closeVigencia);
    els.formVigencia.addEventListener('submit', (e) => {
      e.preventDefault();
      const doc = getDocById(state.pendingActionDocId);
      const dias = Number(els.inputDiasExtension.value) || 15;
      if (!doc) return;
      doc.vigenciaDias = dias;
      doc.fechaVencimientoCustom = addDaysCL(formatDateTodayCL(), dias);
      applyEstadoChange(doc, 'Aprobada');
      const docId = doc.id;
      closeVigencia();
      if (hasPendingOtToCreate(doc)) {
        state.pendingActionDocId = docId;
        els.modalAprobadaTexto.textContent = `Vigencia extendida y ${doc.id} aprobada. ¿Deseas convertirla en OT ahora?`;
        els.modalAprobada.classList.remove('hidden');
      }
    });
  }

  function handleBuilderFieldChange(e) {
    // Campos de etapa
    if (e.target.dataset.stageField) {
      const sIdx = Number(e.target.dataset.sidx);
      state.formEtapas[sIdx][e.target.dataset.stageField] = e.target.value;
      return;
    }

    const row = e.target.closest('.builder-item-row');
    if (!row || !e.target.dataset.field) return;

    const sIdx = Number(row.dataset.stageIdx);
    const iIdx = Number(row.dataset.itemIdx);
    const item = sIdx >= 0 ? state.formEtapas[sIdx].items[iIdx] : state.formItems[iIdx];
    const field = e.target.dataset.field;

    if (field === 'tipo') {
      item.tipo = e.target.value;
      if (item.tipo !== 'Producto') item.productoId = '';
      renderFormBuilder();
      return;
    }

    if (field === 'productoId') {
      item.productoId = e.target.value;
      const prod = PRODUCTOS_CATALOGO.find((p) => p.id === item.productoId);
      if (prod) {
        item.descripcion = prod.nombre;
        item.precioUnitario = prod.precio;
      }
      renderFormBuilder();
      return;
    }

    item[field] = field === 'descripcion' ? e.target.value : Number(e.target.value) || 0;
    const sub = Math.round((Number(item.cantidad) || 0) * (Number(item.precioUnitario) || 0) * (1 - (Number(item.descuento) || 0) / 100));
    const subEl = row.querySelector('[data-line-subtotal]');
    if (subEl) subEl.textContent = formatCLP(sub);
    renderFormTotals();
  }

function openDocFromExternal(docId) {
    if (window.AppNav) window.AppNav.activateSection('cotizaciones', 'Cotizaciones / Proyectos');
    openDetail(docId);
  }

  function syncStageFromOt(ot) {
    const est = normalizeOtEstado(ot.estado);
    docs.forEach((d) => {
      if (d.tipoDoc !== 'Proyecto') return;
      d.etapas.forEach((et) => {
        if (et.otId !== ot.id) return;
        if (est === 'En ejecución' || est === 'En pausa') et.estado = 'En ejecución';
        else if (est === 'Completada' || est === 'Cerrada/Facturada') et.estado = 'Completada';
        else et.estado = 'OT creada';
      });
    });
    if (state.activeScreen === 'detail') renderDetail();
  }

  function init() {
    cacheDom();
    populateVendedorFilter();
    bindEvents();
    renderMainView();
  }

  return { init, openDocFromExternal, syncStageFromOt, showToast };
})();

export { CotizacionesModule };
