import { SUCURSALES_MAP, formatCLP, parseChileanDate, formatDateTodayCL, normalizeText, normalizeRut, isDateInPeriod, refreshIcons } from '../core/formato.js';
import { GlobalFilters } from '../core/filtros-globales.js';
import { PRODUCTOS_CATALOGO } from '../data/cotizaciones.js';
import { BODEGA_PROVEEDORES, BODEGA_PRODUCTOS, BODEGA_OCS, BODEGA_MOVIMIENTOS, BODEGA_RESERVAS, BODEGA_TRASPASOS } from '../data/bodega.js';
import { CotizacionesModule } from './cotizaciones.js';
import { OrdenesModule } from './ordenes.js';

/* =========================================================
   MÓDULO BODEGA / INVENTARIO
   ========================================================= */
const BodegaModule = (() => {
  const productos = BODEGA_PRODUCTOS;
  const proveedores = BODEGA_PROVEEDORES;
  const ocs = BODEGA_OCS;
  const movimientos = BODEGA_MOVIMIENTOS;
  const reservas = BODEGA_RESERVAS;
  const traspasos = BODEGA_TRASPASOS;
  const BODEGAS_LIST = ['santiago', 'valparaiso', 'concepcion', 'laserena'];

  const state = {
    activeView: 'stock', // 'stock' | 'movimientos' | 'compras' | 'reposicion'
    comprasSubTab: 'oc', // 'oc' | 'proveedores'
    activeScreen: 'main', // 'main' | 'producto' | 'proveedor'
    selectedProductoId: null,
    productoTab: 'kardex', // 'kardex' | 'reservas' | 'proveedores' | 'uso'
    selectedProveedorId: null,
    expandedStockIds: new Set(),
    pendingForceConsumoFn: null,
  };

  const els = {};

  /* -------------------------------------------------------
     1. FUNCIÓN CENTRAL DE OPERACIONES DE STOCK
     (Toda entrada/salida/traspaso/ajuste/consumo/venta pasa aquí)
     ------------------------------------------------------- */
  function applyStockOperation({
    tipo,
    productoId,
    bodega,
    cantidad,
    documentoId = '',
    documentoTipo = '',
    usuario = 'Andrés Rojas',
    motivo = '',
    consumirReservaDocId = null,
  }) {
    const prod = productos.find((p) => p.id === productoId);
    if (!prod || !prod.stockPorBodega[bodega]) return null;

    const slot = prod.stockPorBodega[bodega];
    const delta = Number(cantidad) || 0;
    slot.fisico += delta;

    // Si consume reserva activa asociada al documento, baja reservado sin duplicar descuento
    if (consumirReservaDocId && delta < 0) {
      const res = reservas.find(
        (r) =>
          r.productoId === productoId &&
          r.bodega === bodega &&
          r.documentoId === consumirReservaDocId &&
          (r.estado === 'Activa' || r.estado === 'Faltante')
      );
      if (res) {
        slot.reservado = Math.max(0, slot.reservado - res.cantidad);
        res.estado = 'Consumida';
        res.faltanteCantidad = 0;
      }
    }

    const mov = {
      id: `MOV-${String(movimientos.length + 1).padStart(4, '0')}`,
      fecha: formatDateTodayCL(),
      tipo,
      productoId,
      bodega,
      cantidad: delta,
      saldo: slot.fisico,
      documentoId,
      documentoTipo,
      usuario,
      motivo,
    };
    movimientos.unshift(mov);
    return mov;
  }

  // Sincroniza PRODUCTOS_CATALOGO para que Cotizaciones vea los 45 productos
  function syncCotizacionesCatalog() {
    if (typeof PRODUCTOS_CATALOGO === 'undefined') return;
    PRODUCTOS_CATALOGO.length = 0;
    productos.forEach((p) => {
      PRODUCTOS_CATALOGO.push({ id: p.id, nombre: p.nombre, precio: p.precio });
    });
  }

  /* -------------------------------------------------------
     2. HELPERS DE STOCK, ESTADOS Y RESERVAS
     ------------------------------------------------------- */
  function getProductoById(id) {
    return productos.find((p) => p.id === id);
  }

  function findProductoByNameOrId(desc) {
    if (!desc) return null;
    const direct = productos.find((p) => p.id === desc || p.sku === desc);
    if (direct) return direct;
    const norm = normalizeText(desc);
    return productos.find((p) => normalizeText(p.nombre) === norm || norm.includes(normalizeText(p.nombre)));
  }

  function getProveedorById(id) {
    return proveedores.find((pr) => pr.id === id);
  }

  function getStockMetrics(prod, sucursal) {
    if (sucursal === 'todas') {
      let fisico = 0;
      let reservado = 0;
      BODEGAS_LIST.forEach((b) => {
        fisico += prod.stockPorBodega[b].fisico;
        reservado += prod.stockPorBodega[b].reservado;
      });
      const minimo = prod.stockMinimo * BODEGAS_LIST.length;
      const disponible = fisico - reservado;
      return { fisico, reservado, disponible, minimo };
    }
    const slot = prod.stockPorBodega[sucursal] || { fisico: 0, reservado: 0 };
    return {
      fisico: slot.fisico,
      reservado: slot.reservado,
      disponible: slot.fisico - slot.reservado,
      minimo: prod.stockMinimo,
    };
  }

  function getStockEstado(disponible, minimo) {
    if (disponible <= 0) return 'Sin stock';
    if (disponible < minimo * 0.5) return 'Crítico';
    if (disponible < minimo) return 'Bajo';
    return 'OK';
  }

  function getStockEstadoBadge(estado, isNegative = false) {
    if (isNegative) return '<span class="badge badge-stock-cero">Negativo</span>';
    const map = {
      OK: 'badge-stock-ok',
      Bajo: 'badge-stock-bajo',
      Crítico: 'badge-stock-critico',
      'Sin stock': 'badge-stock-cero',
    };
    return `<span class="badge ${map[estado] || ''}">${estado}</span>`;
  }

  function getEnCaminoQty(productoId, bodega) {
    return ocs
      .filter((oc) => (oc.estado === 'Enviada' || oc.estado === 'Recibida parcial') && (bodega === 'todas' || oc.bodega === bodega))
      .reduce((sum, oc) => {
        const line = oc.items.find((i) => i.productoId === productoId);
        return sum + (line ? Math.max(0, line.cantidad - (line.recibida || 0)) : 0);
      }, 0);
  }

  function getEnTransitoQty(productoId, bodega) {
    return traspasos
      .filter((t) => t.estado === 'En tránsito' && (bodega === 'todas' || t.destino === bodega))
      .reduce((sum, t) => {
        const line = t.items.find((i) => i.productoId === productoId);
        return sum + (line ? line.cantidad : 0);
      }, 0);
  }

  function getFaltanteReservasQty(productoId, bodega) {
    return reservas
      .filter((r) => r.productoId === productoId && r.estado === 'Faltante' && (bodega === 'todas' || r.bodega === bodega))
      .reduce((sum, r) => sum + (r.faltanteCantidad || r.cantidad), 0);
  }

  function calcOcTotalConIva(oc) {
    const neto = (oc.items || []).reduce((s, it) => s + it.cantidad * it.costoUnitario, 0);
    return Math.round(neto * 1.19);
  }

  /* -------------------------------------------------------
     3. LÓGICA DE RESERVAS Y CONEXIÓN CON COTIZACIONES / OT / VENTAS
     ------------------------------------------------------- */
  function createReserva({ productoId, bodega, cantidad, documentoId, documentoTipo }) {
    const prod = getProductoById(productoId);
    if (!prod || !prod.stockPorBodega[bodega]) return null;

    // Evitar duplicar reserva activa para mismo doc y producto
    const existing = reservas.find(
      (r) => r.productoId === productoId && r.bodega === bodega && r.documentoId === documentoId && (r.estado === 'Activa' || r.estado === 'Faltante')
    );
    if (existing) return existing;

    const slot = prod.stockPorBodega[bodega];
    const dispAntes = slot.fisico - slot.reservado;
    const faltante = Math.max(0, cantidad - Math.max(0, dispAntes));
    slot.reservado += cantidad;

    const res = {
      id: `RES-${String(reservas.length + 1).padStart(3, '0')}`,
      productoId,
      bodega,
      cantidad,
      documentoId,
      documentoTipo,
      fecha: formatDateTodayCL(),
      estado: faltante > 0 ? 'Faltante' : 'Activa',
      faltanteCantidad: faltante,
    };
    reservas.unshift(res);
    return res;
  }

  function reservarPorCotizacion(doc) {
    const items = doc.tipoDoc === 'Proyecto' ? doc.etapas.flatMap((e) => e.items || []) : (doc.items || []);
    let faltantes = 0;
    items.forEach((it) => {
      if (it.tipo !== 'Producto') return;
      const prod = findProductoByNameOrId(it.descripcion);
      if (!prod) return;
      const res = createReserva({
        productoId: prod.id,
        bodega: doc.sucursal,
        cantidad: Number(it.cantidad) || 1,
        documentoId: doc.id,
        documentoTipo: doc.tipoDoc,
      });
      if (res && res.estado === 'Faltante') faltantes++;
    });
    if (faltantes > 0) {
      CotizacionesModule.showToast(`Reservas creadas para ${doc.id} con ${faltantes} producto(s) marcados como Faltante en Bodega.`);
    }
    refreshIfVisible();
  }

  function liberarReservasPorDocumento(docId) {
    reservas.forEach((r) => {
      if (r.documentoId === docId && (r.estado === 'Activa' || r.estado === 'Faltante')) {
        const prod = getProductoById(r.productoId);
        if (prod && prod.stockPorBodega[r.bodega]) {
          prod.stockPorBodega[r.bodega].reservado = Math.max(0, prod.stockPorBodega[r.bodega].reservado - r.cantidad);
        }
        r.estado = 'Liberada';
        r.faltanteCantidad = 0;
      }
    });
    refreshIfVisible();
  }

  function liberarReservaManual(resId) {
    const r = reservas.find((x) => x.id === resId);
    if (!r || (r.estado !== 'Activa' && r.estado !== 'Faltante')) return;
    const prod = getProductoById(r.productoId);
    if (prod && prod.stockPorBodega[r.bodega]) {
      prod.stockPorBodega[r.bodega].reservado = Math.max(0, prod.stockPorBodega[r.bodega].reservado - r.cantidad);
    }
    r.estado = 'Liberada';
    r.faltanteCantidad = 0;
    CotizacionesModule.showToast(`Reserva ${r.id} liberada.`);
    refreshCurrentScreen();
  }

  // Indicador de stock usado en Detalle de Cotización y Pestaña Materiales de OT
  function getItemStockBadge(descripcion, sucursal, cantidad, docId = '') {
    const prod = findProductoByNameOrId(descripcion);
    if (!prod) return '<span class="badge">Servicio / Externo</span>';

    const res = reservas.find(
      (r) => r.productoId === prod.id && r.bodega === sucursal && r.documentoId === docId && (r.estado === 'Activa' || r.estado === 'Faltante')
    );
    if (res) {
      return res.estado === 'Faltante'
        ? '<span class="badge badge-danger">Faltante</span>'
        : '<span class="badge badge-primary">Reservado</span>';
    }
    const m = getStockMetrics(prod, sucursal);
    if (m.disponible >= cantidad) return '<span class="badge badge-stock-ok">Disponible</span>';
    return '<span class="badge badge-danger">Faltante</span>';
  }

  // Consumo real desde pestaña Materiales del panel de OT
  function registrarConsumoOT(ot, onDone) {
    const pendientes = (ot.materiales || []).filter((m) => !m.consumido);
    if (pendientes.length === 0) {
      CotizacionesModule.showToast(`Los materiales de ${ot.id} ya fueron consumidos.`);
      return;
    }

    const faltantes = [];
    const lineasCatalogo = [];

    pendientes.forEach((m) => {
      const prod = findProductoByNameOrId(m.nombre);
      if (!prod) {
        lineasCatalogo.push({ mat: m, prod: null });
        return;
      }
      const resActiva = reservas.find(
        (r) => r.productoId === prod.id && r.bodega === ot.sucursal && (r.documentoId === ot.id || r.documentoId === ot.cotizacionId) && (r.estado === 'Activa' || r.estado === 'Faltante')
      );
      const metrics = getStockMetrics(prod, ot.sucursal);
      const disponibleEfectivo = metrics.disponible + (resActiva ? resActiva.cantidad : 0);
      if (disponibleEfectivo < m.cantidad) {
        faltantes.push(`${prod.nombre}: requiere ${m.cantidad}, disponible ${disponibleEfectivo}.`);
      }
      lineasCatalogo.push({ mat: m, prod, resDocId: resActiva ? resActiva.documentoId : null });
    });

    const ejecutarConsumo = () => {
      let movCount = 0;
      lineasCatalogo.forEach(({ mat, prod, resDocId }) => {
        if (prod) {
          applyStockOperation({
            tipo: 'Salida por OT',
            productoId: prod.id,
            bodega: ot.sucursal,
            cantidad: -Number(mat.cantidad || 1),
            documentoId: ot.id,
            documentoTipo: 'OT',
            usuario: 'Andrés Rojas',
            motivo: `Consumo en ${ot.id}`,
            consumirReservaDocId: resDocId || ot.id,
          });
          movCount++;
        }
        mat.consumido = true;
      });
      CotizacionesModule.showToast(`Consumo registrado en ${ot.id} (${movCount} salida(s) de bodega).`);
      refreshIfVisible();
      if (onDone) onDone();
    };

    if (faltantes.length > 0) {
      state.pendingForceConsumoFn = ejecutarConsumo;
      els.stockInsuficienteList.innerHTML = faltantes.map((f) => `<li>${f}</li>`).join('');
      els.modalStockInsuficiente.classList.remove('hidden');
      refreshIcons();
    } else {
      ejecutarConsumo();
    }
  }

  // Función preparada para el futuro módulo Ventas de Productos
  function registrarSalidaPorVenta({ productoId, bodega, cantidad, ventaId, usuario = 'Andrés Rojas' }) {
    const prod = getProductoById(productoId);
    if (!prod) return { ok: false, error: 'Producto no encontrado' };
    const m = getStockMetrics(prod, bodega);
    if (m.disponible < cantidad) {
      return { ok: false, error: 'Stock disponible insuficiente', disponible: m.disponible };
    }
    const mov = applyStockOperation({
      tipo: 'Salida por venta',
      productoId,
      bodega,
      cantidad: -Math.abs(Number(cantidad) || 1),
      documentoId: ventaId,
      documentoTipo: 'Venta',
      usuario,
    });
    refreshIfVisible();
    return { ok: true, movimiento: mov };
  }

  /* -------------------------------------------------------
     4. FUNCIONES PREPARADAS PARA EL DASHBOARD
     ------------------------------------------------------- */
  function getProductosEnQuiebre(sucursal = 'todas') {
    return productos.filter((p) => getStockMetrics(p, sucursal).disponible <= 0);
  }

  function getProductosBajoMinimo(sucursal = 'todas') {
    return productos.filter((p) => {
      const m = getStockMetrics(p, sucursal);
      return m.disponible > 0 && m.disponible < m.minimo;
    });
  }

  function getValorInventario(sucursal = 'todas') {
    return productos.reduce((sum, p) => {
      const m = getStockMetrics(p, sucursal);
      return sum + Math.max(0, m.fisico) * p.costo;
    }, 0);
  }

  function getRotacionInventario(periodo = 'mes-actual') {
    const costoSalidas = movimientos
      .filter((m) => m.cantidad < 0 && isDateInPeriod(m.fecha, periodo))
      .reduce((sum, m) => {
        const p = getProductoById(m.productoId);
        return sum + Math.abs(m.cantidad) * (p ? p.costo : 0);
      }, 0);
    const valorInv = getValorInventario('todas') || 1;
    const mult = periodo === 'anio' ? 1 : periodo === 'trimestre' ? 4 : 12;
    const rot = Math.max(0.8, Math.round(((costoSalidas * mult) / valorInv) * 10) / 10);
    return `${String(rot).replace('.', ',')}x`;
  }

  function getComprasPendientes(sucursal = 'todas') {
    return ocs.filter((oc) => (oc.estado === 'Enviada' || oc.estado === 'Recibida parcial') && (sucursal === 'todas' || oc.bodega === sucursal));
  }

  /* -------------------------------------------------------
     5. DOM, FILTROS Y RENDER DE LAS 4 VISTAS
     ------------------------------------------------------- */
  function cacheDom() {
    els.mainView = document.getElementById('bodegaMainView');
    els.prodDetailView = document.getElementById('bodegaProductoDetailView');
    els.prodDetailContent = document.getElementById('bodProductoDetailContent');
    els.provDetailView = document.getElementById('bodegaProveedorDetailView');
    els.provDetailContent = document.getElementById('bodProveedorDetailContent');

    els.viewTabs = document.getElementById('bodViewTabs');
    els.contextActions = document.getElementById('bodContextActions');

    els.vStock = document.getElementById('bodViewStock');
    els.vMovs = document.getElementById('bodViewMovimientos');
    els.vCompras = document.getElementById('bodViewCompras');
    els.vRepo = document.getElementById('bodViewReposicion');

    els.fCat = document.getElementById('filterBodCategoria');
    els.fEst = document.getElementById('filterBodEstado');
    els.fProv = document.getElementById('filterBodProveedor');
    els.stockBody = document.getElementById('bodStockBody');
    els.stockEmpty = document.getElementById('bodStockEmpty');

    els.transitoBox = document.getElementById('bodTransitoBox');
    els.fMovTipo = document.getElementById('filterMovTipo');
    els.fMovProd = document.getElementById('filterMovProducto');
    els.movsBody = document.getElementById('bodMovimientosBody');
    els.movsEmpty = document.getElementById('bodMovimientosEmpty');

    els.comprasSubTabs = document.getElementById('bodComprasSubTabs');
    els.subTabOc = document.getElementById('bodSubTabOc');
    els.subTabProv = document.getElementById('bodSubTabProveedores');
    els.ocBody = document.getElementById('bodOcBody');
    els.ocEmpty = document.getElementById('bodOcEmpty');
    els.provBody = document.getElementById('bodProveedoresBody');
    els.provEmpty = document.getElementById('bodProveedoresEmpty');

    els.chkRepoAll = document.getElementById('chkRepoAll');
    els.repoBody = document.getElementById('bodReposicionBody');
    els.repoEmpty = document.getElementById('bodReposicionEmpty');

    els.btnVolverBodega = document.getElementById('btnVolverBodega');
    els.btnVolverProv = document.getElementById('btnVolverProveedores');

    // Modales
    els.modalNuevoProd = document.getElementById('modalNuevoProducto');
    els.formNuevoProd = document.getElementById('formNuevoProducto');
    els.modalAjuste = document.getElementById('modalAjusteStock');
    els.formAjuste = document.getElementById('formAjusteStock');
    els.modalTraspaso = document.getElementById('modalNuevoTraspaso');
    els.formTraspaso = document.getElementById('formNuevoTraspaso');
    els.traspasoLinesWrap = document.getElementById('traspasoLinesWrap');
    els.modalNuevaOc = document.getElementById('modalNuevaOc');
    els.formNuevaOc = document.getElementById('formNuevaOc');
    els.ocLinesWrap = document.getElementById('ocLinesWrap');
    els.ocTotalsBox = document.getElementById('ocTotalsBox');
    els.modalDetalleOc = document.getElementById('modalDetalleOc');
    els.modalDetalleOcTitle = document.getElementById('modalDetalleOcTitle');
    els.modalDetalleOcBody = document.getElementById('modalDetalleOcBody');
    els.modalNuevoProv = document.getElementById('modalNuevoProveedor');
    els.formNuevoProv = document.getElementById('formNuevoProveedor');
    els.modalStockInsuficiente = document.getElementById('modalStockInsuficiente');
    els.stockInsuficienteList = document.getElementById('stockInsuficienteList');
    els.btnForzarConsumo = document.getElementById('btnForzarConsumoStock');
  }

  function populateFilterOptions() {
    const cats = [...new Set(productos.map((p) => p.categoria))].sort((a, b) => a.localeCompare(b, 'es'));
    els.fCat.innerHTML = '<option value="todas">Todas las categorías</option>' + cats.map((c) => `<option value="${c}">${c}</option>`).join('');
    els.fProv.innerHTML = '<option value="todos">Todos los proveedores</option>' + proveedores.map((pr) => `<option value="${pr.id}">${pr.nombre}</option>`).join('');
    els.fMovProd.innerHTML = '<option value="todos">Todos los productos</option>' + productos.map((p) => `<option value="${p.id}">${p.sku} — ${p.nombre}</option>`).join('');
  }

  function renderContextActions() {
    if (state.activeView === 'stock') {
      els.contextActions.innerHTML = `
        <button class="btn btn-secondary" data-bod-action="ajuste"><i data-lucide="sliders-horizontal"></i><span>Ajuste de inventario</span></button>
        <button class="btn btn-secondary" data-bod-action="traspaso"><i data-lucide="arrow-left-right"></i><span>Nuevo traspaso</span></button>
        <button class="btn btn-primary" data-bod-action="nuevo-producto"><i data-lucide="plus"></i><span>Nuevo producto</span></button>
      `;
    } else if (state.activeView === 'movimientos') {
      els.contextActions.innerHTML = `
        <button class="btn btn-primary" data-bod-action="ajuste"><i data-lucide="sliders-horizontal"></i><span>Registrar ajuste</span></button>
      `;
    } else if (state.activeView === 'compras') {
      els.contextActions.innerHTML = state.comprasSubTab === 'oc'
        ? '<button class="btn btn-primary" data-bod-action="nueva-oc"><i data-lucide="plus"></i><span>Nueva orden de compra</span></button>'
        : '<button class="btn btn-primary" data-bod-action="nuevo-proveedor"><i data-lucide="plus"></i><span>Nuevo proveedor</span></button>';
    } else if (state.activeView === 'reposicion') {
      els.contextActions.innerHTML = `
        <button class="btn btn-primary" data-bod-action="generar-oc-repo"><i data-lucide="shopping-bag"></i><span>Generar orden de compra</span></button>
      `;
    }
    refreshIcons();
  }

  function renderMainView() {
    els.vStock.classList.toggle('hidden', state.activeView !== 'stock');
    els.vMovs.classList.toggle('hidden', state.activeView !== 'movimientos');
    els.vCompras.classList.toggle('hidden', state.activeView !== 'compras');
    els.vRepo.classList.toggle('hidden', state.activeView !== 'reposicion');

    renderContextActions();
    if (state.activeView === 'stock') renderStockView();
    if (state.activeView === 'movimientos') renderMovimientosView();
    if (state.activeView === 'compras') renderComprasView();
    if (state.activeView === 'reposicion') renderReposicionView();
    refreshIcons();
  }

  // A) STOCK
  function renderStockView() {
    const gf = GlobalFilters.getState();
    const q = normalizeText(gf.search);
    const fCat = els.fCat.value;
    const fEst = els.fEst.value;
    const fProv = els.fProv.value;
    const isTodas = gf.branch === 'todas';

    const list = productos.filter((p) => {
      const prov = getProveedorById(p.proveedorId);
      const m = getStockMetrics(p, gf.branch);
      const est = getStockEstado(m.disponible, m.minimo);

      if (q) {
        const ok = normalizeText(p.sku).includes(q) || normalizeText(p.nombre).includes(q) || (prov && normalizeText(prov.nombre).includes(q));
        if (!ok) return false;
      }
      if (fCat !== 'todas' && p.categoria !== fCat) return false;
      if (fEst !== 'todos' && est !== fEst) return false;
      if (fProv !== 'todos' && p.proveedorId !== fProv) return false;
      return true;
    });

    if (list.length === 0) {
      els.stockBody.innerHTML = '';
      els.stockEmpty.classList.remove('hidden');
      return;
    }

    els.stockEmpty.classList.add('hidden');
    els.stockBody.innerHTML = list
      .map((p) => {
        const m = getStockMetrics(p, gf.branch);
        const est = getStockEstado(m.disponible, m.minimo);
        const isNeg = m.fisico < 0 || m.disponible < 0;
        const expanded = isTodas && state.expandedStockIds.has(p.id);
        const faltante = getFaltanteReservasQty(p.id, gf.branch);
        const transito = getEnTransitoQty(p.id, gf.branch);

        const expandCell = isTodas
          ? `<button type="button" class="pago-expand-btn" data-expand-prod="${p.id}" aria-label="Ver desglose por bodega"><i data-lucide="${expanded ? 'chevron-down' : 'chevron-right'}"></i></button>`
          : '';

        const subRow = expanded
          ? `
            <tr class="bod-branch-subrow">
              <td colspan="12">
                <table class="bod-subtable">
                  <thead><tr><th>Bodega</th><th class="text-right">Físico</th><th class="text-right">Reservado</th><th class="text-right">Disponible</th><th class="text-right">Mínimo</th><th>Estado</th></tr></thead>
                  <tbody>
                    ${BODEGAS_LIST.map((b) => {
                      const bm = getStockMetrics(p, b);
                      const be = getStockEstado(bm.disponible, bm.minimo);
                      return `<tr><td>${SUCURSALES_MAP[b]}</td><td class="text-right">${bm.fisico}</td><td class="text-right">${bm.reservado}</td><td class="text-right ${bm.disponible < 0 ? 'stock-negative' : ''}">${bm.disponible}</td><td class="text-right">${bm.minimo}</td><td>${getStockEstadoBadge(be, bm.disponible < 0)}</td></tr>`;
                    }).join('')}
                  </tbody>
                </table>
              </td>
            </tr>
          `
          : '';

        return `
          <tr class="clickable-row" data-open-prod="${p.id}">
            <td>${expandCell}</td>
            <td><strong>${p.sku}</strong></td>
            <td>
              <span class="cell-primary">${p.nombre}</span>
              ${faltante > 0 ? `<span class="badge badge-danger">Reserva faltante: ${faltante}</span>` : ''}
              ${transito > 0 ? `<span class="badge badge-warning">En tránsito: ${transito}</span>` : ''}
            </td>
            <td>${p.categoria}</td>
            <td>${isTodas ? 'Todas (4)' : SUCURSALES_MAP[gf.branch]}</td>
            <td class="text-right ${m.fisico < 0 ? 'stock-negative' : ''}">${m.fisico} ${p.unidad}</td>
            <td class="text-right">${m.reservado}</td>
            <td class="text-right ${isNeg ? 'stock-negative' : ''}"><strong>${m.disponible}</strong></td>
            <td class="text-right">${m.minimo}</td>
            <td class="text-right">${formatCLP(p.costo)}</td>
            <td class="text-right">${formatCLP(p.precio)}</td>
            <td>${getStockEstadoBadge(est, isNeg)}</td>
          </tr>
          ${subRow}
        `;
      })
      .join('');
  }

  // B) MOVIMIENTOS (KARDEX GENERAL + TRASPASOS EN TRÁNSITO)
  function renderMovimientosView() {
    const gf = GlobalFilters.getState();
    const q = normalizeText(gf.search);
    const fTipo = els.fMovTipo.value;
    const fProd = els.fMovProd.value;

    // Traspasos en tránsito
    const enTransito = traspasos.filter((t) => t.estado === 'En tránsito' && (gf.branch === 'todas' || t.origen === gf.branch || t.destino === gf.branch));
    if (enTransito.length > 0) {
      els.transitoBox.classList.remove('hidden');
      els.transitoBox.innerHTML = `
        <h3 class="card-subtitle-title mb-3">Traspasos en tránsito (${enTransito.length})</h3>
        <div style="display:flex; flex-direction:column; gap:8px;">
          ${enTransito
            .map((t) => {
              const detalle = t.items.map((i) => `${i.cantidad}× ${getProductoById(i.productoId)?.nombre || i.productoId}`).join(', ');
              return `
                <div class="transito-item">
                  <div>
                    <strong>${t.id}</strong> · ${SUCURSALES_MAP[t.origen]} → <strong>${SUCURSALES_MAP[t.destino]}</strong>
                    <span class="cell-secondary">${t.fecha} · ${detalle} · ${t.motivo}</span>
                  </div>
                  <button type="button" class="btn btn-accent" data-recibir-traspaso="${t.id}">Registrar recepción</button>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    } else {
      els.transitoBox.classList.add('hidden');
    }

    const list = movimientos
      .filter((m) => {
        const prod = getProductoById(m.productoId);
        const prov = prod ? getProveedorById(prod.proveedorId) : null;
        if (gf.branch !== 'todas' && m.bodega !== gf.branch) return false;
        if (!isDateInPeriod(m.fecha, gf.period)) return false;
        if (q) {
          const ok = (prod && (normalizeText(prod.sku).includes(q) || normalizeText(prod.nombre).includes(q))) || (prov && normalizeText(prov.nombre).includes(q)) || normalizeText(m.documentoId).includes(q);
          if (!ok) return false;
        }
        if (fTipo !== 'todos') {
          if (fTipo === 'Traspaso') {
            if (!m.tipo.startsWith('Traspaso')) return false;
          } else if (m.tipo !== fTipo) return false;
        }
        if (fProd !== 'todos' && m.productoId !== fProd) return false;
        return true;
      })
      .sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));

    if (list.length === 0) {
      els.movsBody.innerHTML = '';
      els.movsEmpty.classList.remove('hidden');
      return;
    }

    els.movsEmpty.classList.add('hidden');
    els.movsBody.innerHTML = list
      .map((m) => {
        const prod = getProductoById(m.productoId);
        let docHtml = m.documentoId || '—';
        if (m.documentoTipo === 'OT' && m.documentoId) {
          docHtml = `<button type="button" class="link-action" data-bod-open-ot="${m.documentoId}">${m.documentoId}</button>`;
        } else if (m.documentoTipo === 'OC' && m.documentoId) {
          docHtml = `<button type="button" class="link-action" data-bod-open-oc="${m.documentoId}">${m.documentoId}</button>`;
        }
        return `
          <tr>
            <td>${m.fecha}</td>
            <td><span class="badge ${m.cantidad >= 0 ? 'badge-accent' : 'badge-primary'}">${m.tipo}</span></td>
            <td>${prod ? `<strong>${prod.sku}</strong> · ${prod.nombre}` : m.productoId}</td>
            <td>${SUCURSALES_MAP[m.bodega] || m.bodega}</td>
            <td class="text-right ${m.cantidad >= 0 ? 'qty-plus' : 'qty-minus'}">${m.cantidad > 0 ? '+' : ''}${m.cantidad}</td>
            <td class="text-right"><strong>${m.saldo}</strong></td>
            <td>${docHtml}</td>
            <td>${m.usuario}</td>
          </tr>
        `;
      })
      .join('');
  }

  // C) COMPRAS Y PROVEEDORES
  function renderComprasView() {
    els.subTabOc.classList.toggle('hidden', state.comprasSubTab !== 'oc');
    els.subTabProv.classList.toggle('hidden', state.comprasSubTab !== 'proveedores');

    const gf = GlobalFilters.getState();
    const q = normalizeText(gf.search);

    if (state.comprasSubTab === 'oc') {
      const list = ocs
        .filter((oc) => {
          const prov = getProveedorById(oc.proveedorId);
          if (gf.branch !== 'todas' && oc.bodega !== gf.branch) return false;
          if (!isDateInPeriod(oc.fecha, gf.period)) return false;
          if (q) {
            const ok = normalizeText(oc.id).includes(q) || (prov && normalizeText(prov.nombre).includes(q));
            if (!ok) return false;
          }
          return true;
        })
        .sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));

      if (list.length === 0) {
        els.ocBody.innerHTML = '';
        els.ocEmpty.classList.remove('hidden');
      } else {
        els.ocEmpty.classList.add('hidden');
        els.ocBody.innerHTML = list
          .map((oc) => {
            const prov = getProveedorById(oc.proveedorId);
            const badgeCls = oc.estado === 'Recibida' ? 'badge-stock-ok' : oc.estado === 'Recibida parcial' ? 'badge-warning' : oc.estado === 'Enviada' ? 'badge-primary' : 'badge-borrador';
            return `
              <tr class="clickable-row" data-bod-open-oc="${oc.id}">
                <td><strong>${oc.id}</strong></td>
                <td>${prov ? prov.nombre : oc.proveedorId}</td>
                <td>${SUCURSALES_MAP[oc.bodega]}</td>
                <td>${oc.fecha}</td>
                <td class="text-right"><strong>${formatCLP(calcOcTotalConIva(oc))}</strong></td>
                <td><span class="badge ${badgeCls}">${oc.estado}</span></td>
              </tr>
            `;
          })
          .join('');
      }
    } else {
      const list = proveedores.filter((pr) => !q || normalizeText(pr.nombre).includes(q) || normalizeRut(pr.rut).includes(normalizeRut(gf.search)));
      if (list.length === 0) {
        els.provBody.innerHTML = '';
        els.provEmpty.classList.remove('hidden');
      } else {
        els.provEmpty.classList.add('hidden');
        els.provBody.innerHTML = list
          .map(
            (pr) => `
              <tr class="clickable-row" data-open-prov="${pr.id}">
                <td><strong>${pr.nombre}</strong></td>
                <td>${pr.rut}</td>
                <td>${pr.contacto}</td>
                <td>${pr.categorias.join(', ')}</td>
                <td>${pr.plazo}</td>
                <td>${pr.condicionPago}</td>
              </tr>
            `
          )
          .join('');
      }
    }
  }

  // D) REPOSICIÓN
  function getReposicionItems() {
    const gf = GlobalFilters.getState();
    const targetBodegas = gf.branch === 'todas' ? BODEGAS_LIST : [gf.branch];
    const rows = [];

    productos.forEach((p) => {
      targetBodegas.forEach((b) => {
        const m = getStockMetrics(p, b);
        const faltante = getFaltanteReservasQty(p.id, b);
        if (m.disponible < m.minimo || faltante > 0) {
          const enCamino = getEnCaminoQty(p.id, b);
          const objetivo = m.minimo * 2;
          const sugerida = Math.max(1, objetivo - Math.max(0, m.disponible) - enCamino + faltante);
          rows.push({
            key: `${p.id}__${b}`,
            producto: p,
            bodega: b,
            disponible: m.disponible,
            minimo: m.minimo,
            enCamino,
            faltante,
            sugerida,
            proveedor: getProveedorById(p.proveedorId),
            costoEstimado: sugerida * p.costo,
          });
        }
      });
    });
    return rows;
  }

  function renderReposicionView() {
    const rows = getReposicionItems();
    els.chkRepoAll.checked = false;

    if (rows.length === 0) {
      els.repoBody.innerHTML = '';
      els.repoEmpty.classList.remove('hidden');
      return;
    }

    els.repoEmpty.classList.add('hidden');
    els.repoBody.innerHTML = rows
      .map(
        (r) => `
          <tr>
            <td><input type="checkbox" class="chk-repo-item" value="${r.key}" data-qty="${r.sugerida}" /></td>
            <td>
              <span class="cell-primary">${r.producto.sku} · ${r.producto.nombre}</span>
              <span class="cell-secondary">${r.producto.categoria}</span>
            </td>
            <td>${SUCURSALES_MAP[r.bodega]}</td>
            <td class="text-right ${r.disponible <= 0 ? 'stock-negative' : ''}"><strong>${r.disponible}</strong></td>
            <td class="text-right">${r.minimo}</td>
            <td>
              ${r.enCamino > 0 ? `<span class="badge badge-primary">En camino: ${r.enCamino}</span>` : ''}
              ${r.faltante > 0 ? `<span class="badge badge-danger">Faltante reserva: ${r.faltante}</span>` : ''}
              ${r.enCamino === 0 && r.faltante === 0 ? '<span class="text-muted">—</span>' : ''}
            </td>
            <td class="text-right"><strong>${r.sugerida} ${r.producto.unidad}</strong></td>
            <td>${r.proveedor ? r.proveedor.nombre : '—'}</td>
            <td class="text-right"><strong>${formatCLP(r.costoEstimado)}</strong></td>
          </tr>
        `
      )
      .join('');
  }

  /* -------------------------------------------------------
     6. FICHA DE PRODUCTO Y FICHA DE PROVEEDOR
     ------------------------------------------------------- */
  function openProductoDetail(prodId) {
    state.selectedProductoId = prodId;
    state.productoTab = 'kardex';
    state.activeScreen = 'producto';
    els.mainView.classList.add('hidden');
    els.provDetailView.classList.add('hidden');
    els.prodDetailView.classList.remove('hidden');
    renderProductoDetail();
  }

  function buildCostChartSvg(hist) {
    if (!hist || hist.length < 2) return '<p class="text-muted">Sin suficientes registros para graficar.</p>';
    const vals = hist.map((h) => h.costo);
    const min = Math.min(...vals) * 0.95;
    const max = Math.max(...vals) * 1.05;
    const span = max - min || 1;
    const w = 520;
    const h = 130;
    const pts = hist.map((item, i) => {
      const x = 35 + (i / (hist.length - 1)) * (w - 70);
      const y = h - 28 - ((item.costo - min) / span) * (h - 50);
      return { x, y, item };
    });
    const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const circles = pts
      .map(
        (p) => `
          <circle cx="${p.x}" cy="${p.y}" r="4" fill="#1CA7B8" />
          <text x="${p.x}" y="${p.y - 9}" text-anchor="middle" font-size="10" fill="#0B3C5D" font-weight="600">${formatCLP(p.item.costo)}</text>
          <text x="${p.x}" y="${h - 8}" text-anchor="middle" font-size="10" fill="#5A6B7C">${p.item.fecha}</text>
        `
      )
      .join('');
    return `<svg class="cost-chart-svg" viewBox="0 0 ${w} ${h}"><polyline fill="none" stroke="#0B3C5D" stroke-width="2.2" points="${poly}" />${circles}</svg>`;
  }

  function renderProductoDetail() {
    const p = getProductoById(state.selectedProductoId);
    if (!p) return;
    const prov = getProveedorById(p.proveedorId);
    const margenMonto = p.precio - p.costo;
    const margenPct = p.precio > 0 ? Math.round((margenMonto / p.precio) * 1000) / 10 : 0;
    const faltanteTotal = getFaltanteReservasQty(p.id, 'todas');

    const bodegaRows = BODEGAS_LIST.map((b) => {
      const m = getStockMetrics(p, b);
      const est = getStockEstado(m.disponible, m.minimo);
      const tr = getEnTransitoQty(p.id, b);
      return `
        <tr>
          <td><strong>${SUCURSALES_MAP[b]}</strong></td>
          <td class="text-right ${m.fisico < 0 ? 'stock-negative' : ''}">${m.fisico}</td>
          <td class="text-right">${m.reservado}</td>
          <td class="text-right ${m.disponible < 0 ? 'stock-negative' : ''}"><strong>${m.disponible}</strong></td>
          <td class="text-right">${m.minimo}</td>
          <td class="text-right">${tr > 0 ? `<span class="badge badge-warning">${tr}</span>` : '0'}</td>
          <td>${getStockEstadoBadge(est, m.disponible < 0)}</td>
          <td class="text-right"><button type="button" class="btn btn-secondary" data-traspasar-prod="${p.id}" data-traspasar-origen="${b}">Traspasar</button></td>
        </tr>
      `;
    }).join('');

    let tabBodyHtml = '';
    if (state.productoTab === 'kardex') {
      const movs = movimientos.filter((m) => m.productoId === p.id).sort((a, b) => parseChileanDate(b.fecha) - parseChileanDate(a.fecha));
      tabBodyHtml = `
        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Bodega</th><th class="text-right">Cant.</th><th class="text-right">Saldo</th><th>Origen</th><th>Usuario</th></tr></thead>
            <tbody>
              ${movs.length ? movs.map((m) => `<tr><td>${m.fecha}</td><td>${m.tipo}</td><td>${SUCURSALES_MAP[m.bodega]}</td><td class="text-right ${m.cantidad >= 0 ? 'qty-plus' : 'qty-minus'}">${m.cantidad > 0 ? '+' : ''}${m.cantidad}</td><td class="text-right">${m.saldo}</td><td>${m.documentoId || '—'}</td><td>${m.usuario}</td></tr>`).join('') : '<tr><td colspan="7" class="text-muted">Sin movimientos registrados.</td></tr>'}
            </tbody>
          </table>
        </div>
      `;
    } else if (state.productoTab === 'reservas') {
      const resList = reservas.filter((r) => r.productoId === p.id);
      tabBodyHtml = `
        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>ID</th><th>Fecha</th><th>Bodega</th><th class="text-right">Cant.</th><th>Documento origen</th><th>Estado</th><th class="text-right">Acción</th></tr></thead>
            <tbody>
              ${
                resList.length
                  ? resList
                      .map((r) => {
                        const docLink =
                          r.documentoTipo === 'OT'
                            ? `<button type="button" class="link-action" data-bod-open-ot="${r.documentoId}">${r.documentoId}</button>`
                            : `<button type="button" class="link-action" data-bod-open-cot="${r.documentoId}">${r.documentoId}</button>`;
                        const stBadge =
                          r.estado === 'Faltante'
                            ? `<span class="badge badge-danger">Faltante (${r.faltanteCantidad})</span>`
                            : r.estado === 'Activa'
                              ? '<span class="badge badge-primary">Activa</span>'
                              : r.estado === 'Consumida'
                                ? '<span class="badge badge-stock-ok">Consumida</span>'
                                : '<span class="badge">Liberada</span>';
                        const actionBtn =
                          r.estado === 'Activa' || r.estado === 'Faltante'
                            ? `<button type="button" class="link-action" data-liberar-res="${r.id}">Liberar</button>`
                            : '—';
                        return `<tr><td><strong>${r.id}</strong></td><td>${r.fecha}</td><td>${SUCURSALES_MAP[r.bodega]}</td><td class="text-right">${r.cantidad}</td><td>${docLink}</td><td>${stBadge}</td><td class="text-right">${actionBtn}</td></tr>`;
                      })
                      .join('')
                  : '<tr><td colspan="7" class="text-muted">No hay reservas para este producto.</td></tr>'
              }
            </tbody>
          </table>
        </div>
      `;
    } else if (state.productoTab === 'proveedores') {
      tabBodyHtml = `
        <div class="cost-chart-box mb-4">
          <h4 class="drawer-section-title">Evolución del costo</h4>
          ${buildCostChartSvg(p.historialCostos)}
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>Fecha</th><th>Proveedor</th><th class="text-right">Costo neto</th></tr></thead>
            <tbody>
              ${[...p.historialCostos].reverse().map((h) => `<tr><td>${h.fecha}</td><td>${getProveedorById(h.proveedorId)?.nombre || h.proveedorId}</td><td class="text-right"><strong>${formatCLP(h.costo)}</strong></td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (state.productoTab === 'uso') {
      const usos = movimientos.filter((m) => m.productoId === p.id && (m.tipo === 'Salida por OT' || m.tipo === 'Salida por venta'));
      tabBodyHtml = `
        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Bodega</th><th class="text-right">Cant.</th><th>Documento</th></tr></thead>
            <tbody>
              ${
                usos.length
                  ? usos
                      .map((u) => {
                        const link = u.documentoTipo === 'OT'
                          ? `<button type="button" class="link-action" data-bod-open-ot="${u.documentoId}">${u.documentoId}</button>`
                          : u.documentoId;
                        return `<tr><td>${u.fecha}</td><td>${u.tipo}</td><td>${SUCURSALES_MAP[u.bodega]}</td><td class="text-right">${Math.abs(u.cantidad)}</td><td>${link}</td></tr>`;
                      })
                      .join('')
                  : '<tr><td colspan="5" class="text-muted">Sin registros de uso en OT ni ventas.</td></tr>'
              }
            </tbody>
          </table>
        </div>
      `;
    }

    els.prodDetailContent.innerHTML = `
      <div class="cot-detail-stack">
        ${faltanteTotal > 0 ? `<div class="cot-reject-banner"><strong>Alerta de reserva faltante:</strong> Existen ${faltanteTotal} unidad(es) comprometidas sin stock disponible suficiente.</div>` : ''}

        <div class="card">
          <div class="cliente-summary-header">
            <h2 class="cliente-summary-name">${p.nombre}</h2>
            <span class="badge badge-primary">${p.sku}</span>
            <span class="badge badge-accent">${p.categoria}</span>
          </div>
          <div class="cliente-meta-grid">
            <div class="meta-item"><span class="meta-label">Unidad de medida</span><span class="meta-value">${p.unidad}</span></div>
            <div class="meta-item"><span class="meta-label">Costo neto</span><span class="meta-value">${formatCLP(p.costo)}</span></div>
            <div class="meta-item"><span class="meta-label">Precio de venta</span><span class="meta-value"><strong>${formatCLP(p.precio)}</strong></span></div>
            <div class="meta-item"><span class="meta-label">Margen</span><span class="meta-value">${formatCLP(margenMonto)} (${margenPct}%)</span></div>
            <div class="meta-item"><span class="meta-label">Proveedor principal</span><span class="meta-value">${prov ? prov.nombre : '—'}</span></div>
            <div class="meta-item">
              <span class="meta-label">Stock mínimo por bodega (editable)</span>
              <form id="formEditStockMin" style="display:flex; gap:6px; align-items:center; margin-top:2px;">
                <input type="number" id="inputEditStockMin" class="input-control" style="width:85px; height:30px;" min="1" value="${p.stockMinimo}" />
                <button type="submit" class="btn btn-secondary" style="padding:5px 10px;">Guardar</button>
              </form>
            </div>
          </div>
        </div>

        <div class="card table-card">
          <div class="card-header-inline"><h3 class="card-subtitle-title">Stock por bodega</h3></div>
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>Bodega</th><th class="text-right">Físico</th><th class="text-right">Reservado</th><th class="text-right">Disponible</th><th class="text-right">Mínimo</th><th class="text-right">En tránsito</th><th>Estado</th><th></th></tr></thead>
              <tbody>${bodegaRows}</tbody>
            </table>
          </div>
        </div>

        <div class="view-tabs" id="bodProdTabs">
          <button class="tab-btn ${state.productoTab === 'kardex' ? 'active' : ''}" data-prod-tab="kardex">Kardex del producto</button>
          <button class="tab-btn ${state.productoTab === 'reservas' ? 'active' : ''}" data-prod-tab="reservas">Reservas</button>
          <button class="tab-btn ${state.productoTab === 'proveedores' ? 'active' : ''}" data-prod-tab="proveedores">Proveedores y precios</button>
          <button class="tab-btn ${state.productoTab === 'uso' ? 'active' : ''}" data-prod-tab="uso">Uso</button>
        </div>

        <div class="card">${tabBodyHtml}</div>
      </div>
    `;
    refreshIcons();
  }

  function openProveedorDetail(provId) {
    state.selectedProveedorId = provId;
    state.activeScreen = 'proveedor';
    els.mainView.classList.add('hidden');
    els.prodDetailView.classList.add('hidden');
    els.provDetailView.classList.remove('hidden');

    const pr = getProveedorById(provId);
    if (!pr) return;
    const prods = productos.filter((p) => p.proveedorId === provId);
    const provOcs = ocs.filter((o) => o.proveedorId === provId);

    els.provDetailContent.innerHTML = `
      <div class="cot-detail-stack">
        <div class="card">
          <h2 class="cliente-summary-name mb-3">${pr.nombre}</h2>
          <div class="cliente-meta-grid">
            <div class="meta-item"><span class="meta-label">RUT</span><span class="meta-value">${pr.rut}</span></div>
            <div class="meta-item"><span class="meta-label">Contacto</span><span class="meta-value">${pr.contacto}</span></div>
            <div class="meta-item"><span class="meta-label">Categorías</span><span class="meta-value">${pr.categorias.join(', ')}</span></div>
            <div class="meta-item"><span class="meta-label">Plazo entrega</span><span class="meta-value">${pr.plazo}</span></div>
            <div class="meta-item"><span class="meta-label">Condición de pago</span><span class="meta-value">${pr.condicionPago}</span></div>
          </div>
        </div>
        <div class="card table-card">
          <div class="card-header-inline"><h3 class="card-subtitle-title">Productos suministrados (${prods.length})</h3></div>
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>SKU</th><th>Producto</th><th>Categoría</th><th class="text-right">Último costo</th></tr></thead>
              <tbody>${prods.map((p) => `<tr class="clickable-row" data-open-prod="${p.id}"><td><strong>${p.sku}</strong></td><td>${p.nombre}</td><td>${p.categoria}</td><td class="text-right"><strong>${formatCLP(p.costo)}</strong></td></tr>`).join('')}</tbody>
            </table>
          </div>
        </div>
        <div class="card table-card">
          <div class="card-header-inline"><h3 class="card-subtitle-title">Historial de órdenes de compra</h3></div>
          <div class="table-responsive">
            <table class="data-table">
              <thead><tr><th>N° OC</th><th>Fecha</th><th>Bodega</th><th class="text-right">Monto (c/IVA)</th><th>Estado</th></tr></thead>
              <tbody>${provOcs.length ? provOcs.map((o) => `<tr class="clickable-row" data-bod-open-oc="${o.id}"><td><strong>${o.id}</strong></td><td>${o.fecha}</td><td>${SUCURSALES_MAP[o.bodega]}</td><td class="text-right">${formatCLP(calcOcTotalConIva(o))}</td><td><span class="badge">${o.estado}</span></td></tr>`).join('') : '<tr><td colspan="5" class="text-muted">Sin órdenes de compra.</td></tr>'}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
    refreshIcons();
  }

  function backToMain() {
    state.activeScreen = 'main';
    state.selectedProductoId = null;
    state.selectedProveedorId = null;
    els.prodDetailView.classList.add('hidden');
    els.provDetailView.classList.add('hidden');
    els.mainView.classList.remove('hidden');
    renderMainView();
  }

  function refreshCurrentScreen() {
    if (state.activeScreen === 'producto') renderProductoDetail();
    else if (state.activeScreen === 'proveedor') openProveedorDetail(state.selectedProveedorId);
    else renderMainView();
  }

  function refreshIfVisible() {
    if (GlobalFilters.getState().activeSection === 'bodega') refreshCurrentScreen();
  }

  /* -------------------------------------------------------
     7. MODALES: PRODUCTO, AJUSTE, TRASPASO, OC Y RECEPCIÓN
     ------------------------------------------------------- */
  function openModalNuevoProducto() {
    els.formNuevoProd.reset();
    document.getElementById('npSku').value = `PROD-${String(productos.length + 1).padStart(2, '0')}`;
    document.getElementById('npProveedor').innerHTML = proveedores.map((pr) => `<option value="${pr.id}">${pr.nombre}</option>`).join('');
    els.modalNuevoProd.classList.remove('hidden');
    refreshIcons();
  }

  function openModalAjuste() {
    els.formAjuste.reset();
    document.getElementById('ajProducto').innerHTML = productos.map((p) => `<option value="${p.id}">${p.sku} — ${p.nombre}</option>`).join('');
    const br = GlobalFilters.getState().branch;
    if (br !== 'todas') document.getElementById('ajBodega').value = br;
    els.modalAjuste.classList.remove('hidden');
    refreshIcons();
  }

  function addTraspasoLine(preProdId = '') {
    const origen = document.getElementById('trOrigen').value;
    const opts = productos.map((p) => `<option value="${p.id}" ${p.id === preProdId ? 'selected' : ''}>${p.sku} — ${p.nombre}</option>`).join('');
    const row = document.createElement('div');
    row.className = 'bod-traspaso-row';
    row.innerHTML = `
      <select class="select-control tr-prod">${opts}</select>
      <span class="text-muted tr-disp" style="font-size:12px;">Disp: 0</span>
      <input type="number" class="input-control tr-qty" min="1" value="1" required />
      <button type="button" class="btn-icon tr-del"><i data-lucide="trash-2"></i></button>
    `;
    els.traspasoLinesWrap.appendChild(row);
    updateTraspasoRowDisp(row, origen);
    refreshIcons();
  }

  function updateTraspasoRowDisp(row, origen) {
    const pid = row.querySelector('.tr-prod').value;
    const prod = getProductoById(pid);
    const disp = prod ? getStockMetrics(prod, origen).disponible : 0;
    row.querySelector('.tr-disp').textContent = `Disp: ${disp}`;
    row.querySelector('.tr-qty').max = Math.max(0, disp);
  }

  function openModalTraspaso(preProdId = '', preOrigen = '') {
    els.formTraspaso.reset();
    const origenSel = document.getElementById('trOrigen');
    const destSel = document.getElementById('trDestino');
    if (preOrigen) origenSel.value = preOrigen;
    if (origenSel.value === destSel.value) destSel.value = BODEGAS_LIST.find((b) => b !== origenSel.value);
    els.traspasoLinesWrap.innerHTML = '';
    addTraspasoLine(preProdId);
    els.modalTraspaso.classList.remove('hidden');
  }

  function addOcLine(preProdId = '', preQty = 1) {
    const opts = productos.map((p) => `<option value="${p.id}" ${p.id === preProdId ? 'selected' : ''}>${p.sku} — ${p.nombre}</option>`).join('');
    const firstProd = getProductoById(preProdId || productos[0].id);
    const row = document.createElement('div');
    row.className = 'bod-line-row';
    row.innerHTML = `
      <select class="select-control oc-prod">${opts}</select>
      <input type="number" class="input-control oc-qty" min="1" value="${preQty}" required />
      <input type="number" class="input-control oc-cost" min="0" step="100" value="${firstProd ? firstProd.costo : 0}" required />
      <strong class="text-right oc-sub">${formatCLP((firstProd ? firstProd.costo : 0) * preQty)}</strong>
      <button type="button" class="btn-icon oc-del"><i data-lucide="trash-2"></i></button>
    `;
    els.ocLinesWrap.appendChild(row);
    recalcOcModalTotals();
    refreshIcons();
  }

  function recalcOcModalTotals() {
    let neto = 0;
    els.ocLinesWrap.querySelectorAll('.bod-line-row').forEach((r) => {
      const q = Number(r.querySelector('.oc-qty').value) || 0;
      const c = Number(r.querySelector('.oc-cost').value) || 0;
      const sub = q * c;
      r.querySelector('.oc-sub').textContent = formatCLP(sub);
      neto += sub;
    });
    const iva = Math.round(neto * 0.19);
    els.ocTotalsBox.innerHTML = `
      <div class="cot-total-line"><span>Neto</span><span>${formatCLP(neto)}</span></div>
      <div class="cot-total-line"><span>IVA (19%)</span><span>${formatCLP(iva)}</span></div>
      <div class="cot-total-line grand-total"><span>Total</span><span>${formatCLP(neto + iva)}</span></div>
    `;
  }

  function openModalNuevaOc() {
    els.formNuevaOc.reset();
    document.getElementById('ocProveedor').innerHTML = proveedores.map((pr) => `<option value="${pr.id}">${pr.nombre}</option>`).join('');
    els.ocLinesWrap.innerHTML = '';
    addOcLine();
    els.modalNuevaOc.classList.remove('hidden');
  }

  function openModalDetalleOc(ocId) {
    const oc = ocs.find((o) => o.id === ocId);
    if (!oc) return;
    const prov = getProveedorById(oc.proveedorId);
    const canReceive = oc.estado === 'Enviada' || oc.estado === 'Recibida parcial';

    els.modalDetalleOcTitle.textContent = `${oc.id} — ${oc.estado}`;
    els.modalDetalleOcBody.innerHTML = `
      <div class="drawer-info-grid mb-4">
        <div class="meta-item"><span class="meta-label">Proveedor</span><span class="meta-value">${prov ? prov.nombre : oc.proveedorId}</span></div>
        <div class="meta-item"><span class="meta-label">Bodega destino</span><span class="meta-value">${SUCURSALES_MAP[oc.bodega]}</span></div>
        <div class="meta-item"><span class="meta-label">Fecha emisión</span><span class="meta-value">${oc.fecha}</span></div>
        <div class="meta-item"><span class="meta-label">Total (c/IVA)</span><span class="meta-value"><strong>${formatCLP(calcOcTotalConIva(oc))}</strong></span></div>
      </div>

      <form id="formRecepcionOc" data-oc-id="${oc.id}">
        <div class="table-responsive mb-4" style="border:1px solid var(--border-color); border-radius:var(--radius-md);">
          <table class="data-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th class="text-right">Pedido</th>
                <th class="text-right">Recibido</th>
                <th class="text-right">Pendiente</th>
                ${canReceive ? '<th class="text-right">Recibir ahora</th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${oc.items
                .map((it, idx) => {
                  const p = getProductoById(it.productoId);
                  const pend = Math.max(0, it.cantidad - (it.recibida || 0));
                  return `
                    <tr>
                      <td>${p ? `${p.sku} · ${p.nombre}` : it.productoId}</td>
                      <td class="text-right">${it.cantidad}</td>
                      <td class="text-right">${it.recibida || 0}</td>
                      <td class="text-right"><strong>${pend}</strong></td>
                      ${canReceive ? `<td class="text-right"><input type="number" class="input-control rec-now-input" data-idx="${idx}" min="0" max="${pend}" value="${pend}" style="width:85px; height:30px;" /></td>` : ''}
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>

        <div class="modal-footer" style="margin-top:0;">
          ${oc.estado === 'Borrador' ? `<button type="button" class="btn btn-accent" data-enviar-oc="${oc.id}">Marcar como Enviada</button>` : ''}
          ${canReceive ? '<button type="submit" class="btn btn-primary">Registrar recepción</button>' : ''}
          <button type="button" class="btn btn-secondary" data-close-modal="modalDetalleOc">Cerrar</button>
        </div>
      </form>
    `;
    els.modalDetalleOc.classList.remove('hidden');
    refreshIcons();
  }

  function generarOcsDesdeReposicion() {
    const selected = [...document.querySelectorAll('.chk-repo-item:checked')];
    if (selected.length === 0) {
      CotizacionesModule.showToast('Selecciona al menos un producto para generar orden de compra.');
      return;
    }

    const grouped = new Map(); // key = proveedorId__bodega
    selected.forEach((chk) => {
      const [prodId, bodega] = chk.value.split('__');
      const qty = Number(chk.dataset.qty) || 1;
      const prod = getProductoById(prodId);
      if (!prod) return;
      const gKey = `${prod.proveedorId}__${bodega}`;
      if (!grouped.has(gKey)) grouped.set(gKey, { proveedorId: prod.proveedorId, bodega, items: [] });
      grouped.get(gKey).items.push({ productoId: prod.id, cantidad: qty, recibida: 0, costoUnitario: prod.costo });
    });

    const createdIds = [];
    grouped.forEach((g) => {
      const ocId = `OC-${String(ocs.length + 1).padStart(4, '0')}`;
      ocs.unshift({ id: ocId, proveedorId: g.proveedorId, bodega: g.bodega, fecha: formatDateTodayCL(), estado: 'Borrador', items: g.items });
      createdIds.push(ocId);
    });

    CotizacionesModule.showToast(`Se generaron ${createdIds.length} OC en Borrador: <strong>${createdIds.join(', ')}</strong>.`);
    state.activeView = 'compras';
    state.comprasSubTab = 'oc';
    els.viewTabs.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.bodView === 'compras'));
    renderMainView();
  }

  /* -------------------------------------------------------
     8. EVENTOS E INICIALIZACIÓN
     ------------------------------------------------------- */
  function bindEvents() {
    GlobalFilters.subscribe((gf) => {
      if (gf.activeSection === 'bodega' && state.activeScreen === 'main') renderMainView();
    });

    // Cierre genérico de modales de Bodega
    document.addEventListener('click', (e) => {
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        document.getElementById(closeBtn.dataset.closeModal)?.classList.add('hidden');
      }
    });

    // Cambio de vista principal
    els.viewTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bod-view]');
      if (!btn) return;
      state.activeView = btn.dataset.bodView;
      els.viewTabs.querySelectorAll('.tab-btn').forEach((b) => {
        const act = b.dataset.bodView === state.activeView;
        b.classList.toggle('active', act);
        b.setAttribute('aria-selected', String(act));
      });
      renderMainView();
    });

    // Acciones contextuales
    els.contextActions.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bod-action]');
      if (!btn) return;
      const act = btn.dataset.bodAction;
      if (act === 'nuevo-producto') openModalNuevoProducto();
      else if (act === 'ajuste') openModalAjuste();
      else if (act === 'traspaso') openModalTraspaso();
      else if (act === 'nueva-oc') openModalNuevaOc();
      else if (act === 'nuevo-proveedor') { els.formNuevoProv.reset(); els.modalNuevoProv.classList.remove('hidden'); refreshIcons(); }
      else if (act === 'generar-oc-repo') generarOcsDesdeReposicion();
    });

    // Filtros propios
    [els.fCat, els.fEst, els.fProv].forEach((el) => el.addEventListener('change', renderStockView));
    [els.fMovTipo, els.fMovProd].forEach((el) => el.addEventListener('change', renderMovimientosView));

    // Stock: expandir bodegas o abrir ficha de producto
    els.stockBody.addEventListener('click', (e) => {
      const expBtn = e.target.closest('[data-expand-prod]');
      if (expBtn) {
        const pid = expBtn.dataset.expandProd;
        if (state.expandedStockIds.has(pid)) state.expandedStockIds.delete(pid);
        else state.expandedStockIds.add(pid);
        renderStockView();
        refreshIcons();
        return;
      }
      const row = e.target.closest('[data-open-prod]');
      if (row) openProductoDetail(row.dataset.openProd);
    });

    // Compras sub-tabs
    els.comprasSubTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-compras-tab]');
      if (!btn) return;
      state.comprasSubTab = btn.dataset.comprasTab;
      els.comprasSubTabs.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.comprasTab === state.comprasSubTab));
      renderContextActions();
      renderComprasView();
    });

    // Reposición: seleccionar todos
    els.chkRepoAll.addEventListener('change', (e) => {
      document.querySelectorAll('.chk-repo-item').forEach((c) => { c.checked = e.target.checked; });
    });

    // Volver desde fichas
    els.btnVolverBodega.addEventListener('click', backToMain);
    els.btnVolverProv.addEventListener('click', backToMain);

    // Delegación en toda la sección Bodega (enlaces a OT, OC, Cotización, Proveedor, Traspaso, Liberar reserva)
    document.getElementById('section-bodega').addEventListener('click', (e) => {
      const recTr = e.target.closest('[data-recibir-traspaso]');
      if (recTr) {
        const tr = traspasos.find((t) => t.id === recTr.dataset.recibirTraspaso);
        if (tr && tr.estado === 'En tránsito') {
          tr.items.forEach((it) => {
            applyStockOperation({ tipo: 'Traspaso entrada', productoId: it.productoId, bodega: tr.destino, cantidad: it.cantidad, documentoId: tr.id, documentoTipo: 'Traspaso', motivo: tr.motivo });
          });
          tr.estado = 'Recibido';
          CotizacionesModule.showToast(`Recepción de traspaso <strong>${tr.id}</strong> registrada en ${SUCURSALES_MAP[tr.destino]}.`);
          renderMovimientosView();
        }
        return;
      }

      const openOt = e.target.closest('[data-bod-open-ot]');
      if (openOt) { OrdenesModule.openOtFromExternal(openOt.dataset.bodOpenOt); return; }

      const openCot = e.target.closest('[data-bod-open-cot]');
      if (openCot) { CotizacionesModule.openDocFromExternal(openCot.dataset.bodOpenCot); return; }

      const openOc = e.target.closest('[data-bod-open-oc]');
      if (openOc) { openModalDetalleOc(openOc.dataset.bodOpenOc); return; }

      const openProv = e.target.closest('[data-open-prov]');
      if (openProv) { openProveedorDetail(openProv.dataset.openProv); return; }

      const openProd = e.target.closest('#bodegaProveedorDetailView [data-open-prod]');
      if (openProd) { openProductoDetail(openProd.dataset.openProd); return; }

      const prodTab = e.target.closest('[data-prod-tab]');
      if (prodTab) { state.productoTab = prodTab.dataset.prodTab; renderProductoDetail(); return; }

      const traspBtn = e.target.closest('[data-traspasar-prod]');
      if (traspBtn) { openModalTraspaso(traspBtn.dataset.traspasarProd, traspBtn.dataset.traspasarOrigen); return; }

      const libBtn = e.target.closest('[data-liberar-res]');
      if (libBtn) { liberarReservaManual(libBtn.dataset.liberarRes); return; }
    });

    // Editar stock mínimo en ficha de producto
    els.prodDetailContent.addEventListener('submit', (e) => {
      if (e.target.id !== 'formEditStockMin') return;
      e.preventDefault();
      const p = getProductoById(state.selectedProductoId);
      const val = Number(document.getElementById('inputEditStockMin').value) || 1;
      if (p) {
        p.stockMinimo = val;
        CotizacionesModule.showToast(`Stock mínimo actualizado a ${val}.`);
        renderProductoDetail();
      }
    });

    // Guardar nuevo producto
    els.formNuevoProd.addEventListener('submit', (e) => {
      e.preventDefault();
      const sku = document.getElementById('npSku').value.trim();
      const costo = Number(document.getElementById('npCosto').value) || 0;
      const precio = Number(document.getElementById('npPrecio').value) || 0;
      const provId = document.getElementById('npProveedor').value;
      const initQty = Number(document.getElementById('npStockInicial').value) || 0;
      const targetBod = GlobalFilters.getState().branch === 'todas' ? 'santiago' : GlobalFilters.getState().branch;

      const nuevo = {
        id: sku,
        sku,
        nombre: document.getElementById('npNombre').value.trim(),
        categoria: document.getElementById('npCategoria').value,
        unidad: document.getElementById('npUnidad').value,
        costo,
        precio,
        proveedorId: provId,
        stockMinimo: Number(document.getElementById('npMinimo').value) || 5,
        stockPorBodega: { santiago: { fisico: 0, reservado: 0 }, valparaiso: { fisico: 0, reservado: 0 }, concepcion: { fisico: 0, reservado: 0 }, laserena: { fisico: 0, reservado: 0 } },
        historialCostos: [{ fecha: formatDateTodayCL(), proveedorId: provId, costo }],
      };
      productos.unshift(nuevo);
      syncCotizacionesCatalog();
      if (initQty > 0) {
        applyStockOperation({ tipo: 'Ajuste', productoId: nuevo.id, bodega: targetBod, cantidad: initQty, documentoId: 'INIT', documentoTipo: 'Ajuste', motivo: 'Stock inicial' });
      }
      populateFilterOptions();
      els.modalNuevoProd.classList.add('hidden');
      CotizacionesModule.showToast(`Producto <strong>${nuevo.sku}</strong> creado.`);
      renderMainView();
    });

    // Guardar ajuste de inventario
    els.formAjuste.addEventListener('submit', (e) => {
      e.preventDefault();
      const cantidad = Number(document.getElementById('ajCantidad').value);
      if (!cantidad) return;
      applyStockOperation({
        tipo: 'Ajuste',
        productoId: document.getElementById('ajProducto').value,
        bodega: document.getElementById('ajBodega').value,
        cantidad,
        documentoId: `AJ-${String(movimientos.length + 1).padStart(3, '0')}`,
        documentoTipo: 'Ajuste',
        motivo: `${document.getElementById('ajMotivo').value}${document.getElementById('ajObs').value ? ': ' + document.getElementById('ajObs').value.trim() : ''}`,
      });
      els.modalAjuste.classList.add('hidden');
      CotizacionesModule.showToast('Ajuste de inventario registrado.');
      refreshCurrentScreen();
    });

    // Traspaso: eventos de líneas y envío
    document.getElementById('trOrigen').addEventListener('change', (e) => {
      els.traspasoLinesWrap.querySelectorAll('.bod-traspaso-row').forEach((r) => updateTraspasoRowDisp(r, e.target.value));
    });
    document.getElementById('btnAddTraspasoLine').addEventListener('click', () => addTraspasoLine());
    els.traspasoLinesWrap.addEventListener('change', (e) => {
      const row = e.target.closest('.bod-traspaso-row');
      if (row && e.target.classList.contains('tr-prod')) updateTraspasoRowDisp(row, document.getElementById('trOrigen').value);
    });
    els.traspasoLinesWrap.addEventListener('click', (e) => {
      if (e.target.closest('.tr-del') && els.traspasoLinesWrap.children.length > 1) e.target.closest('.bod-traspaso-row').remove();
    });
    els.formTraspaso.addEventListener('submit', (e) => {
      e.preventDefault();
      const origen = document.getElementById('trOrigen').value;
      const destino = document.getElementById('trDestino').value;
      if (origen === destino) { CotizacionesModule.showToast('Origen y destino deben ser bodegas distintas.'); return; }

      const items = [];
      for (const row of els.traspasoLinesWrap.querySelectorAll('.bod-traspaso-row')) {
        const pid = row.querySelector('.tr-prod').value;
        const qty = Number(row.querySelector('.tr-qty').value) || 0;
        const disp = getStockMetrics(getProductoById(pid), origen).disponible;
        if (qty <= 0 || qty > disp) {
          CotizacionesModule.showToast(`Cantidad inválida o superior al disponible (${disp}) en origen.`);
          return;
        }
        items.push({ productoId: pid, cantidad: qty });
      }

      const trId = `TRA-${String(traspasos.length + 1).padStart(4, '0')}`;
      const motivo = document.getElementById('trMotivo').value.trim();
      traspasos.unshift({ id: trId, fecha: formatDateTodayCL(), origen, destino, motivo, estado: 'En tránsito', usuario: 'Andrés Rojas', items });
      items.forEach((it) => {
        applyStockOperation({ tipo: 'Traspaso salida', productoId: it.productoId, bodega: origen, cantidad: -it.cantidad, documentoId: trId, documentoTipo: 'Traspaso', motivo });
      });

      els.modalTraspaso.classList.add('hidden');
      CotizacionesModule.showToast(`Traspaso <strong>${trId}</strong> despachado (En tránsito).`);
      refreshCurrentScreen();
    });

    // Nueva OC: líneas y envío
    document.getElementById('btnAddOcLine').addEventListener('click', () => addOcLine());
    els.ocLinesWrap.addEventListener('change', (e) => {
      const row = e.target.closest('.bod-line-row');
      if (row && e.target.classList.contains('oc-prod')) {
        const p = getProductoById(e.target.value);
        if (p) row.querySelector('.oc-cost').value = p.costo;
      }
      recalcOcModalTotals();
    });
    els.ocLinesWrap.addEventListener('input', recalcOcModalTotals);
    els.ocLinesWrap.addEventListener('click', (e) => {
      if (e.target.closest('.oc-del') && els.ocLinesWrap.children.length > 1) {
        e.target.closest('.bod-line-row').remove();
        recalcOcModalTotals();
      }
    });
    els.formNuevaOc.addEventListener('submit', (e) => {
      e.preventDefault();
      const items = [...els.ocLinesWrap.querySelectorAll('.bod-line-row')].map((r) => ({
        productoId: r.querySelector('.oc-prod').value,
        cantidad: Number(r.querySelector('.oc-qty').value) || 1,
        recibida: 0,
        costoUnitario: Number(r.querySelector('.oc-cost').value) || 0,
      }));
      const ocId = `OC-${String(ocs.length + 1).padStart(4, '0')}`;
      ocs.unshift({
        id: ocId,
        proveedorId: document.getElementById('ocProveedor').value,
        bodega: document.getElementById('ocBodega').value,
        fecha: formatDateTodayCL(),
        estado: document.getElementById('ocEstadoInicial').value,
        items,
      });
      els.modalNuevaOc.classList.add('hidden');
      CotizacionesModule.showToast(`Orden de compra <strong>${ocId}</strong> creada.`);
      renderMainView();
    });

    // Detalle OC: enviar o registrar recepción (parcial/total)
    els.modalDetalleOcBody.addEventListener('click', (e) => {
      const sendBtn = e.target.closest('[data-enviar-oc]');
      if (sendBtn) {
        const oc = ocs.find((o) => o.id === sendBtn.dataset.enviarOc);
        if (oc) { oc.estado = 'Enviada'; openModalDetalleOc(oc.id); renderMainView(); }
      }
    });
    els.modalDetalleOcBody.addEventListener('submit', (e) => {
      if (e.target.id !== 'formRecepcionOc') return;
      e.preventDefault();
      const oc = ocs.find((o) => o.id === e.target.dataset.ocId);
      if (!oc) return;
      let totalRecibidoAhora = 0;
      e.target.querySelectorAll('.rec-now-input').forEach((inp) => {
        const idx = Number(inp.dataset.idx);
        const qty = Number(inp.value) || 0;
        if (qty <= 0) return;
        const line = oc.items[idx];
        line.recibida = (line.recibida || 0) + qty;
        totalRecibidoAhora += qty;
        applyStockOperation({
          tipo: 'Entrada por compra',
          productoId: line.productoId,
          bodega: oc.bodega,
          cantidad: qty,
          documentoId: oc.id,
          documentoTipo: 'OC',
          motivo: `Recepción ${oc.id}`,
        });
        const prod = getProductoById(line.productoId);
        if (prod) {
          prod.costo = line.costoUnitario;
          prod.historialCostos.push({ fecha: formatDateTodayCL(), proveedorId: oc.proveedorId, costo: line.costoUnitario });
        }
      });

      if (totalRecibidoAhora > 0) {
        const allDone = oc.items.every((i) => (i.recibida || 0) >= i.cantidad);
        oc.estado = allDone ? 'Recibida' : 'Recibida parcial';
        els.modalDetalleOc.classList.add('hidden');
        CotizacionesModule.showToast(`Recepción registrada para <strong>${oc.id}</strong> (${oc.estado}).`);
        refreshCurrentScreen();
      }
    });

    // Guardar nuevo proveedor
    els.formNuevoProv.addEventListener('submit', (e) => {
      e.preventDefault();
      const pr = {
        id: `PRV-${String(proveedores.length + 1).padStart(2, '0')}`,
        nombre: document.getElementById('prvNombre').value.trim(),
        rut: document.getElementById('prvRut').value.trim(),
        contacto: document.getElementById('prvContacto').value.trim(),
        categorias: document.getElementById('prvCategorias').value.split(',').map((s) => s.trim()).filter(Boolean),
        plazo: document.getElementById('prvPlazo').value.trim(),
        condicionPago: document.getElementById('prvPago').value.trim(),
      };
      proveedores.unshift(pr);
      populateFilterOptions();
      els.modalNuevoProv.classList.add('hidden');
      CotizacionesModule.showToast(`Proveedor <strong>${pr.nombre}</strong> agregado.`);
      renderMainView();
    });

    // Forzar consumo en OT cuando el stock es insuficiente
    els.btnForzarConsumo.addEventListener('click', () => {
      const fn = state.pendingForceConsumoFn;
      state.pendingForceConsumoFn = null;
      els.modalStockInsuficiente.classList.add('hidden');
      if (fn) fn();
    });
  }

  function init() {
    syncCotizacionesCatalog();
    cacheDom();
    populateFilterOptions();
    bindEvents();
    renderMainView();
  }

  return {
    init,
    applyStockOperation,
    reservarPorCotizacion,
    liberarReservasPorDocumento,
    getItemStockBadge,
    registrarConsumoOT,
    registrarSalidaPorVenta,
    getProductosEnQuiebre,
    getValorInventario,
    getRotacionInventario,
    getProductosBajoMinimo,
    getComprasPendientes,
  };
})();

// Exponer funciones de agregación de Bodega en window para el Dashboard
window.getProductosEnQuiebre = BodegaModule.getProductosEnQuiebre;
window.getValorInventario = BodegaModule.getValorInventario;
window.getRotacionInventario = BodegaModule.getRotacionInventario;
window.getProductosBajoMinimo = BodegaModule.getProductosBajoMinimo;
window.getComprasPendientes = BodegaModule.getComprasPendientes;

export { BodegaModule };
