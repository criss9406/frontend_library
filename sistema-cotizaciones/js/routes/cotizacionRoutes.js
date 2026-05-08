// ============ TEMPLATE LOADER ============
const _templateCache = {};

async function fetchTemplate(url) {
    if (_templateCache[url]) return _templateCache[url];
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const html = await response.text();
        _templateCache[url] = html;
        return html;
    } catch (error) {
        console.error('Error fetching template:', error);
        mostrarToast('Error cargando vista', 'error');
        return '';
    }
}

async function cargarTemplates() {
    const mainContent = document.getElementById('mainContent');
    const [dashboard, cotizaciones, modalSimple, modalDetalle, modalVistaPrevia] = await Promise.all([
        fetchTemplate('templates/dashboard.html'),
        fetchTemplate('templates/cotizaciones.html'),
        fetchTemplate('templates/modals/modal-simple.html'),
        fetchTemplate('templates/modals/modal-detalle.html'),
        fetchTemplate('templates/modals/modal-vista-previa.html'),
    ]);
    mainContent.innerHTML = dashboard + cotizaciones;
    document.getElementById('modalSimpleContainer').innerHTML = modalSimple;
    document.getElementById('modalDetalleContainer').innerHTML = modalDetalle;
    document.getElementById('modalVistaPreviaContainer').innerHTML = modalVistaPrevia;
}

// ============ TEMA ============
function aplicarTema(tema) {
    state.tema = tema;
    document.documentElement.setAttribute('data-theme', tema);
    const icon = document.getElementById('themeIcon');
    if (icon) icon.className = tema === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    localStorage.setItem('tema', tema);
    setTimeout(() => { if (state.tabActivo === 'dashboard') { destruirCharts(); crearCharts(); } }, 100);
}

function configurarThemeToggle() {
    document.getElementById('themeToggle').addEventListener('click', () => aplicarTema(state.tema === 'light' ? 'dark' : 'light'));
}

// ============ TABS ============
function configurarTabs() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => cambiarTab(btn.dataset.tab));
    });
}

function cambiarTab(tab) {
    state.tabActivo = tab;
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelector(`.tab-btn[data-tab="${tab}"]`)?.classList.add('active');
    document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
    document.getElementById(`tab-${tab}`)?.classList.add('active');
    document.getElementById('globalSearchBox').style.display = tab === 'cotizaciones' ? 'flex' : 'none';
    if (tab === 'dashboard') { setTimeout(crearCharts, 200); actualizarDashboard(); }
    if (tab === 'cotizaciones') { actualizarTablaCotizaciones(); poblarSelects(); }
}

// ============ SELECTS ============
function poblarSelects() {
    ['filterClienteDash', 'filterClienteCot'].forEach(id => {
        const sel = document.getElementById(id);
        if (sel && sel.options.length <= 1) {
            CLIENTES.forEach(c => { const o = document.createElement('option'); o.value = c.id; o.textContent = c.nombre; sel.appendChild(o); });
        }
    });
    const selResp = document.getElementById('filterResponsable');
    if (selResp && selResp.options.length <= 1) {
        RESPONSABLES.forEach(r => { const o = document.createElement('option'); o.value = r.id; o.textContent = r.nombre; selResp.appendChild(o); });
    }
    ['formCliente', 'detalleCliente'].forEach(id => {
        const sel = document.getElementById(id);
        if (sel && sel.options.length <= 1) {
            CLIENTES.forEach(c => { const o = document.createElement('option'); o.value = c.id; o.textContent = c.nombre; sel.appendChild(o); });
        }
    });
    ['formResponsable', 'detalleResponsable'].forEach(id => {
        const sel = document.getElementById(id);
        if (sel && sel.options.length <= 1) {
            RESPONSABLES.forEach(r => { const o = document.createElement('option'); o.value = r.id; o.textContent = r.nombre; sel.appendChild(o); });
        }
    });
}

// ============ DASHBOARD ============
function configurarDashboard() {
    document.getElementById('filterPeriodo').addEventListener('change', e => { state.dashPeriodo = e.target.value; actualizarDashboard(); });
    document.getElementById('filterMes').addEventListener('change', e => { state.dashMes = e.target.value; actualizarDashboard(); });
    document.getElementById('filterEstadoDash').addEventListener('change', e => { state.dashEstado = e.target.value; actualizarDashboard(); });
    document.getElementById('filterClienteDash').addEventListener('change', e => { state.dashCliente = e.target.value; actualizarDashboard(); });
    document.getElementById('resetDashboardFilters').addEventListener('click', () => {
        ['filterPeriodo', 'filterMes', 'filterEstadoDash', 'filterClienteDash'].forEach(id =>
            document.getElementById(id).value = id.includes('Periodo') ? '2026' : 'todos'
        );
        state.dashPeriodo = '2026'; state.dashMes = 'todos'; state.dashEstado = 'todos'; state.dashCliente = 'todos';
        actualizarDashboard();
    });
    document.getElementById('goToCotizaciones')?.addEventListener('click', () => cambiarTab('cotizaciones'));
}

function actualizarDashboard() {
    const filtradas = filtrarDashboard(COTIZACIONES_DATA, state);
    const { total, monto, versiones, tasaAprobacion } = calcularMetricas(filtradas);
    document.getElementById('metricTotal').textContent = total;
    document.getElementById('metricMonto').textContent = '$' + monto.toLocaleString('es-CL');
    document.getElementById('metricVersiones').textContent = versiones;
    document.getElementById('metricTasa').textContent = tasaAprobacion;
    const ultimas = [...filtradas].sort((a, b) => new Date(b.fecha_creacion) - new Date(a.fecha_creacion)).slice(0, 5);
    const tbody = document.getElementById('ultimasCotizacionesBody');
    if (tbody) {
        tbody.innerHTML = ultimas.map(c => `<tr>
            <td><strong>#${c.id}</strong></td>
            <td>${c.cliente_nombre}</td>
            <td>${c.descripcion}</td>
            <td><span class="version-num">v${c.version_num}</span> <span class="version-texto">- ${c.version_texto}</span></td>
            <td class="monto-cell">$${c.monto.toLocaleString('es-CL')}</td>
            <td><span class="badge-status ${c.estado}">${c.estado.charAt(0).toUpperCase() + c.estado.slice(1)}</span></td>
            <td>${formatearFecha(c.fecha_creacion)}</td>
        </tr>`).join('');
        if (!ultimas.length) tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:2rem;color:var(--text-tertiary);">Sin resultados</td></tr>';
    }
    destruirCharts();
    crearCharts();
}

function destruirCharts() { Object.values(state.charts).forEach(ch => ch?.destroy()); state.charts = {}; }

function crearCharts() {
    const filtradas = filtrarDashboard(COTIZACIONES_DATA, state);
    const isDark = state.tema === 'dark';
    const textColor = isDark ? '#94a3b8' : '#64748b';
    const gridColor = isDark ? 'rgba(148,163,184,0.1)' : 'rgba(0,0,0,0.06)';
    const ctxB = document.getElementById('chartBarras')?.getContext('2d');
    if (ctxB) {
        const porMes = new Array(12).fill(0);
        filtradas.forEach(c => porMes[new Date(c.fecha_creacion).getMonth()]++);
        state.charts.barras = new Chart(ctxB, { type: 'bar', data: { labels: ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'], datasets: [{ label: 'Cotizaciones', data: porMes, backgroundColor: isDark ? 'rgba(129,140,248,0.7)' : 'rgba(79,70,229,0.7)', borderColor: isDark ? '#818CF8' : '#4F46E5', borderWidth: 1, borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: textColor }, grid: { color: gridColor } }, y: { ticks: { color: textColor, stepSize: 1 }, grid: { color: gridColor }, beginAtZero: true } } } });
    }
    const ctxP = document.getElementById('chartPastel')?.getContext('2d');
    if (ctxP) {
        const porEst = {};
        ESTADOS.forEach(e => porEst[e] = 0);
        filtradas.forEach(c => porEst[c.estado]++);
        const colores = { borrador: '#F59E0B', enviada: '#3B82F6', aprobada: '#10B981', rechazada: '#EF4444', vencida: '#6B7280' };
        const data = ESTADOS.filter(e => porEst[e] > 0);
        state.charts.pastel = new Chart(ctxP, { type: 'doughnut', data: { labels: data.map(e => e.charAt(0).toUpperCase() + e.slice(1)), datasets: [{ data: data.map(e => porEst[e]), backgroundColor: data.map(e => colores[e]), borderColor: isDark ? '#1e293b' : '#fff', borderWidth: 2 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: textColor, padding: 15 } } } } });
    }
    const ctxL = document.getElementById('chartLineas')?.getContext('2d');
    if (ctxL) {
        const montos = new Array(12).fill(0);
        filtradas.forEach(c => montos[new Date(c.fecha_creacion).getMonth()] += c.monto);
        state.charts.lineas = new Chart(ctxL, { type: 'line', data: { labels: ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'], datasets: [{ label: 'Monto', data: montos, borderColor: '#10B981', backgroundColor: isDark ? 'rgba(52,211,153,0.1)' : 'rgba(16,185,129,0.1)', fill: true, tension: 0.4, pointRadius: 4 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: textColor } }, y: { ticks: { color: textColor, callback: v => '$' + (v / 1e6).toFixed(1) + 'M' } } } } });
    }
}

// ============ COTIZACIONES ============
function configurarCotizaciones() {
    document.getElementById('filterEstadoCot').addEventListener('change', e => { state.cotEstado = e.target.value; state.paginaActual = 1; actualizarTablaCotizaciones(); });
    document.getElementById('filterClienteCot').addEventListener('change', e => { state.cotCliente = e.target.value; state.paginaActual = 1; actualizarTablaCotizaciones(); });
    document.getElementById('filterResponsable').addEventListener('change', e => { state.cotResponsable = e.target.value; state.paginaActual = 1; actualizarTablaCotizaciones(); });
    document.getElementById('filterFechaDesde').addEventListener('change', e => { state.cotFechaDesde = e.target.value; state.paginaActual = 1; actualizarTablaCotizaciones(); });
    document.getElementById('filterFechaHasta').addEventListener('change', e => { state.cotFechaHasta = e.target.value; state.paginaActual = 1; actualizarTablaCotizaciones(); });
    document.getElementById('resetCotFilters').addEventListener('click', () => {
        ['filterEstadoCot', 'filterClienteCot', 'filterResponsable'].forEach(id => document.getElementById(id).value = 'todos');
        document.getElementById('filterFechaDesde').value = '';
        document.getElementById('filterFechaHasta').value = '';
        state.cotEstado = 'todos'; state.cotCliente = 'todos'; state.cotResponsable = 'todos';
        state.cotFechaDesde = ''; state.cotFechaHasta = ''; state.paginaActual = 1;
        actualizarTablaCotizaciones();
    });
    document.getElementById('btnNuevaCotizacion').addEventListener('click', () => abrirModalSimple(null));
    document.getElementById('btnExportarTodo')?.addEventListener('click', () => mostrarToast('Exportación iniciada', 'info'));
}

function configurarGlobalSearch() {
    document.getElementById('globalSearch').addEventListener('input', debounce(e => {
        state.cotBusqueda = e.target.value.toLowerCase();
        state.paginaActual = 1;
        actualizarTablaCotizaciones();
    }, 300));
}

function actualizarTablaCotizaciones() {
    const filtradas = filtrarTabla(COTIZACIONES_DATA, state);
    filtradas.sort((a, b) => new Date(b.fecha_creacion) - new Date(a.fecha_creacion));
    const totalPag = Math.ceil(filtradas.length / state.itemsPorPagina) || 1;
    if (state.paginaActual > totalPag) state.paginaActual = totalPag;
    const pag = filtradas.slice((state.paginaActual - 1) * state.itemsPorPagina, state.paginaActual * state.itemsPorPagina);
    document.getElementById('cotizacionesCount').textContent = `${filtradas.length} registro${filtradas.length !== 1 ? 's' : ''}`;
    const tbody = document.getElementById('cotizacionesTableBody');
    if (tbody) {
        tbody.innerHTML = pag.map(c => `<tr>
            <td><strong>#${c.id}</strong></td>
            <td>${c.cliente_nombre}</td>
            <td>${c.descripcion}</td>
            <td><div class="version-cell"><span class="version-num">v${c.version_num}</span><span class="version-texto">${c.version_texto}</span></div></td>
            <td class="monto-cell">$${c.monto.toLocaleString('es-CL')}</td>
            <td>${c.responsable_nombre}</td>
            <td><span class="badge-status ${c.estado}">${c.estado.charAt(0).toUpperCase() + c.estado.slice(1)}</span></td>
            <td>${formatearFecha(c.fecha_creacion)}</td>
            <td><div class="acciones-cell">
                <button class="btn-icon" title="Editar rápido" onclick="abrirModalSimple(${c.id})"><i class="fas fa-edit"></i></button>
                <button class="btn-icon" title="Editor detallado" onclick="abrirEditorDetalle(${c.id})"><i class="fas fa-file-signature"></i></button>
                <button class="btn-icon pdf" title="PDF" onclick="exportarPDF(${c.id})"><i class="fas fa-file-pdf"></i></button>
                <button class="btn-icon excel" title="Excel" onclick="exportarExcel(${c.id})"><i class="fas fa-file-excel"></i></button>
            </div></td>
        </tr>`).join('');
        if (!pag.length) tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;padding:3rem;color:var(--text-tertiary);"><i class="fas fa-search" style="font-size:2rem;display:block;margin-bottom:0.5rem;"></i>Sin resultados</td></tr>';
    }
    actualizarPaginacion(totalPag);
}

function actualizarPaginacion(totalPag) {
    const prev = document.getElementById('prevPage');
    const next = document.getElementById('nextPage');
    const nums = document.getElementById('pageNumbers');
    const info = document.getElementById('pageInfo');
    prev.disabled = state.paginaActual <= 1;
    next.disabled = state.paginaActual >= totalPag;
    info.textContent = `Página ${state.paginaActual} de ${totalPag}`;
    let html = '';
    const mv = 5;
    let s = Math.max(1, state.paginaActual - Math.floor(mv / 2));
    let e = Math.min(totalPag, s + mv - 1);
    if (e - s < mv - 1) s = Math.max(1, e - mv + 1);
    if (s > 1) { html += `<button class="page-number" data-page="1">1</button>`; if (s > 2) html += '<span class="page-dots">...</span>'; }
    for (let i = s; i <= e; i++) html += `<button class="page-number ${i === state.paginaActual ? 'active' : ''}" data-page="${i}">${i}</button>`;
    if (e < totalPag) { if (e < totalPag - 1) html += '<span class="page-dots">...</span>'; html += `<button class="page-number" data-page="${totalPag}">${totalPag}</button>`; }
    nums.innerHTML = html;
    prev.onclick = () => { if (state.paginaActual > 1) { state.paginaActual--; actualizarTablaCotizaciones(); } };
    next.onclick = () => { if (state.paginaActual < totalPag) { state.paginaActual++; actualizarTablaCotizaciones(); } };
    nums.querySelectorAll('.page-number').forEach(b => b.addEventListener('click', () => { state.paginaActual = parseInt(b.dataset.page); actualizarTablaCotizaciones(); }));
}

// ============ MODAL SIMPLE ============
function configurarModalSimple() {
    document.getElementById('modalClose').addEventListener('click', cerrarModalSimple);
    document.getElementById('modalCancelar').addEventListener('click', cerrarModalSimple);
    document.getElementById('modalOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) cerrarModalSimple(); });
    document.getElementById('modalGuardar').addEventListener('click', guardarDesdeSimple);
    document.getElementById('btnAbrirEditorDetalle').addEventListener('click', () => {
        const id = state.editandoId;
        cerrarModalSimple();
        if (id) abrirEditorDetalle(id);
        else abrirEditorDetalleNuevo();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.getElementById('modalOverlay').classList.contains('active')) cerrarModalSimple(); });
}

function abrirModalSimple(id) {
    state.editandoId = id;
    const tit = document.getElementById('modalTitle');
    if (id) {
        const cot = COTIZACIONES_DATA.find(c => c.id === id);
        if (!cot) return;
        tit.innerHTML = '<i class="fas fa-edit"></i> Editar Cotización #' + id;
        document.getElementById('formId').value = id;
        document.getElementById('formCliente').value = cot.cliente_id;
        document.getElementById('formResponsable').value = cot.responsable_id;
        document.getElementById('formDescripcion').value = cot.descripcion;
        document.getElementById('formVersionNum').value = cot.version_num;
        document.getElementById('formVersionTexto').value = cot.version_texto;
        document.getElementById('formMonto').value = cot.monto;
        document.getElementById('formEstado').value = cot.estado;
        document.getElementById('formFecha').value = cot.fecha_creacion;
        document.getElementById('formNotas').value = cot.notas || '';
    } else {
        tit.innerHTML = '<i class="fas fa-plus-circle"></i> Nueva Cotización';
        document.getElementById('formId').value = '';
        document.getElementById('formCliente').value = '';
        document.getElementById('formResponsable').value = '';
        document.getElementById('formDescripcion').value = '';
        document.getElementById('formVersionNum').value = '1';
        document.getElementById('formVersionTexto').value = '';
        document.getElementById('formMonto').value = '0';
        document.getElementById('formEstado').value = 'borrador';
        document.getElementById('formFecha').value = new Date().toISOString().split('T')[0];
        document.getElementById('formNotas').value = '';
    }
    document.getElementById('modalOverlay').classList.add('active');
}

function cerrarModalSimple() {
    document.getElementById('modalOverlay').classList.remove('active');
    state.editandoId = null;
}

function guardarDesdeSimple() {
    const form = document.getElementById('cotizacionForm');
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const datos = {
        cliente_id: parseInt(document.getElementById('formCliente').value),
        responsable_id: parseInt(document.getElementById('formResponsable').value),
        descripcion: document.getElementById('formDescripcion').value.trim(),
        version_num: parseInt(document.getElementById('formVersionNum').value),
        version_texto: document.getElementById('formVersionTexto').value.trim(),
        monto: parseFloat(document.getElementById('formMonto').value) || 0,
        estado: document.getElementById('formEstado').value,
        fecha_creacion: document.getElementById('formFecha').value,
        notas: document.getElementById('formNotas').value.trim(),
    };
    if (state.editandoId) {
        actualizarCotizacion(state.editandoId, datos, COTIZACIONES_DATA, CLIENTES, RESPONSABLES);
        mostrarToast('Cotización actualizada', 'success');
    } else {
        crearCotizacion(datos, COTIZACIONES_DATA, CLIENTES, RESPONSABLES);
        mostrarToast('Cotización creada', 'success');
    }
    cerrarModalSimple();
    if (state.tabActivo === 'dashboard') actualizarDashboard();
    else actualizarTablaCotizaciones();
}

// ============ MODAL DETALLADO ============
function configurarModalDetalle() {
    document.getElementById('modalDetalleClose').addEventListener('click', cerrarEditorDetalle);
    document.getElementById('modalDetalleOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) cerrarEditorDetalle(); });
    document.getElementById('btnGuardarDetalle').addEventListener('click', guardarDetalle);
    document.getElementById('btnVistaPrevia').addEventListener('click', abrirVistaPrevia);
    document.querySelectorAll('.detalle-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.detalle-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            document.querySelectorAll('.detalle-tab-content').forEach(c => c.classList.remove('active'));
            document.getElementById('detalleTab' + (tab.dataset.detalleTab === 'costos' ? 'Costos' : 'Texto')).classList.add('active');
        });
    });
    document.getElementById('detalleTabCostos').addEventListener('input', e => {
        if (e.target.closest('.tabla-costos')) recalcularCostos();
    });
    document.getElementById('detalleTabCostos').addEventListener('click', e => {
        if (e.target.closest('.agregar-fila-btn')) agregarFilaCostos(e.target.closest('.agregar-fila-btn').dataset.tabla);
        if (e.target.closest('.btn-eliminar-fila')) eliminarFilaCostos(e.target.closest('.btn-eliminar-fila'));
    });
    document.getElementById('detalleMargen').addEventListener('input', recalcularCostos);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.getElementById('modalDetalleOverlay').classList.contains('active')) cerrarEditorDetalle(); });
}

function abrirEditorDetalle(id) {
    const cot = COTIZACIONES_DATA.find(c => c.id === id);
    if (!cot) return;
    state.editandoId = id;
    if (!cot.detalle) cot.detalle = generarDatosDetalle();
    state.detalleActual = JSON.parse(JSON.stringify(cot.detalle));
    cargarDatosDetalle(cot);
    document.getElementById('modalDetalleOverlay').classList.add('active');
}

function abrirEditorDetalleNuevo() {
    state.editandoId = null;
    state.detalleActual = generarDatosDetalle();
    document.getElementById('detalleFormId').value = '';
    document.getElementById('detalleCliente').value = '';
    document.getElementById('detalleResponsable').value = '';
    document.getElementById('detalleDescripcion').value = '';
    document.getElementById('detalleVersionNum').value = '1';
    document.getElementById('detalleVersionTexto').value = '';
    document.getElementById('detalleEstado').value = 'borrador';
    document.getElementById('detalleFecha').value = new Date().toISOString().split('T')[0];
    document.getElementById('detalleMargen').value = state.detalleActual.margen;
    cargarTablasCostos(state.detalleActual);
    cargarTextos(state.detalleActual);
    document.getElementById('modalDetalleOverlay').classList.add('active');
}

function cargarDatosDetalle(cot) {
    document.getElementById('detalleFormId').value = cot.id;
    document.getElementById('detalleCliente').value = cot.cliente_id;
    document.getElementById('detalleResponsable').value = cot.responsable_id;
    document.getElementById('detalleDescripcion').value = cot.descripcion;
    document.getElementById('detalleVersionNum').value = cot.version_num;
    document.getElementById('detalleVersionTexto').value = cot.version_texto;
    document.getElementById('detalleEstado').value = cot.estado;
    document.getElementById('detalleFecha').value = cot.fecha_creacion;
    document.getElementById('detalleMargen').value = state.detalleActual.margen;
    cargarTablasCostos(state.detalleActual);
    cargarTextos(state.detalleActual);
}

function cargarTablasCostos(detalle) {
    ['insumos', 'personal', 'otros'].forEach(tabla => {
        const tbody = document.getElementById('tabla' + tabla.charAt(0).toUpperCase() + tabla.slice(1)).querySelector('tbody');
        tbody.innerHTML = '';
        detalle[tabla].forEach((fila, idx) => tbody.appendChild(crearFilaCostos(tabla, fila, idx)));
    });
    recalcularCostos();
}

function crearFilaCostos(tabla, datos, idx) {
    const tr = document.createElement('tr');
    if (tabla === 'personal') {
        tr.innerHTML = `
            <td><input type="text" class="desc-input" value="${datos.descripcion || ''}" placeholder="Descripción"></td>
            <td><input type="number" value="${datos.costoHH || 0}" step="0.01" min="0" class="costo-input"></td>
            <td><input type="number" value="${datos.cantidadHH || 0}" step="0.1" min="0" class="cant-input"></td>
            <td><span class="total-cell">$0</span></td>
            <td><button class="btn-eliminar-fila"><i class="fas fa-trash-alt"></i></button></td>`;
    } else {
        tr.innerHTML = `
            <td><input type="text" class="desc-input" value="${datos.descripcion || ''}" placeholder="Descripción"></td>
            <td><input type="number" value="${datos.costoUnit || 0}" step="0.01" min="0" class="costo-input"></td>
            <td><input type="number" value="${datos.cantidad || 0}" step="0.01" min="0" class="cant-input"></td>
            <td><input type="number" value="${datos.recargo || 0}" step="0.1" min="0" max="100" class="recargo-input"></td>
            <td><span class="total-cell">$0</span></td>
            <td><button class="btn-eliminar-fila"><i class="fas fa-trash-alt"></i></button></td>`;
    }
    return tr;
}

function agregarFilaCostos(tabla) {
    const tbody = document.getElementById('tabla' + tabla.charAt(0).toUpperCase() + tabla.slice(1)).querySelector('tbody');
    const nueva = tabla === 'personal'
        ? { descripcion: '', costoHH: 0, cantidadHH: 0 }
        : { descripcion: '', costoUnit: 0, cantidad: 0, recargo: 0 };
    tbody.appendChild(crearFilaCostos(tabla, nueva, tbody.children.length));
    recalcularCostos();
}

function eliminarFilaCostos(btn) {
    btn.closest('tr').remove();
    recalcularCostos();
}

function recolectarDatosCostos() {
    const recolectar = (tabla, tipo) => {
        const filas = document.getElementById('tabla' + tabla).querySelectorAll('tbody tr');
        const datos = [];
        filas.forEach(tr => {
            const inputs = tr.querySelectorAll('input');
            if (tipo === 'personal') {
                datos.push({ descripcion: inputs[0]?.value || '', costoHH: parseFloat(inputs[1]?.value) || 0, cantidadHH: parseFloat(inputs[2]?.value) || 0 });
            } else {
                datos.push({ descripcion: inputs[0]?.value || '', costoUnit: parseFloat(inputs[1]?.value) || 0, cantidad: parseFloat(inputs[2]?.value) || 0, recargo: parseFloat(inputs[3]?.value) || 0 });
            }
        });
        return datos;
    };
    return {
        insumos: recolectar('Insumos', 'insumos'),
        personal: recolectar('Personal', 'personal'),
        otros: recolectar('Otros', 'otros'),
        margen: parseFloat(document.getElementById('detalleMargen').value) || 0,
    };
}

function recalcularCostos() {
    const costos = recolectarDatosCostos();
    ['Insumos', 'Personal', 'Otros'].forEach(tablaId => {
        document.getElementById('tabla' + tablaId).querySelector('tbody').querySelectorAll('tr').forEach(tr => {
            const inputs = tr.querySelectorAll('input');
            const totalCell = tr.querySelector('.total-cell');
            if (!totalCell) return;
            let total = 0;
            if (tablaId === 'Personal') total = (parseFloat(inputs[1]?.value) || 0) * (parseFloat(inputs[2]?.value) || 0);
            else total = (parseFloat(inputs[1]?.value) || 0) * (parseFloat(inputs[2]?.value) || 0) * (1 + (parseFloat(inputs[3]?.value) || 0) / 100);
            totalCell.textContent = '$' + total.toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
        });
    });
    const subInsumos = calcularSubtotal(costos.insumos, 'insumos');
    const subPersonal = calcularSubtotal(costos.personal, 'personal');
    const subOtros = calcularSubtotal(costos.otros, 'otros');
    const totalCostos = subInsumos + subPersonal + subOtros;
    const precioCliente = calcularPrecioCliente(totalCostos, costos.margen);
    const fmt = v => '$' + v.toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    document.getElementById('subtotalInsumos').textContent = fmt(subInsumos);
    document.getElementById('subtotalPersonal').textContent = fmt(subPersonal);
    document.getElementById('subtotalOtros').textContent = fmt(subOtros);
    document.getElementById('totalCostos').textContent = fmt(totalCostos);
    document.getElementById('resumenMargen').textContent = costos.margen + '%';
    document.getElementById('resumenPrecioCliente').textContent = fmt(precioCliente);
    document.getElementById('detallePrecioCliente').textContent = fmt(precioCliente);
}

function cargarTextos(detalle) {
    const textos = detalle.textos || {};
    document.getElementById('textoAntecedentes').value = textos.antecedentes || '';
    document.getElementById('textoObjetivo').value = textos.objetivo || '';
    document.getElementById('textoPlanActividades').value = textos.planActividades || '';
    document.getElementById('textoEntregables').value = textos.entregables || '';
    document.getElementById('textoPlazo').value = textos.plazo || '';
    document.getElementById('textoFormaPago').value = textos.formaPago || '';
    document.getElementById('textoCondiciones').value = textos.condiciones || '';
    document.getElementById('textoExclusiones').value = textos.exclusiones || '';
    document.getElementById('textoAceptacion').value = textos.aceptacion || '';
}

function recolectarTextos() {
    return {
        antecedentes: document.getElementById('textoAntecedentes').value,
        objetivo: document.getElementById('textoObjetivo').value,
        planActividades: document.getElementById('textoPlanActividades').value,
        entregables: document.getElementById('textoEntregables').value,
        plazo: document.getElementById('textoPlazo').value,
        formaPago: document.getElementById('textoFormaPago').value,
        condiciones: document.getElementById('textoCondiciones').value,
        exclusiones: document.getElementById('textoExclusiones').value,
        aceptacion: document.getElementById('textoAceptacion').value,
    };
}

function guardarDetalle() {
    const costos = recolectarDatosCostos();
    const textos = recolectarTextos();
    const detalle = { ...costos, textos };
    const id = state.editandoId;
    const datosGral = {
        cliente_id: parseInt(document.getElementById('detalleCliente').value) || 0,
        responsable_id: parseInt(document.getElementById('detalleResponsable').value) || 0,
        descripcion: document.getElementById('detalleDescripcion').value.trim(),
        version_num: parseInt(document.getElementById('detalleVersionNum').value) || 1,
        version_texto: document.getElementById('detalleVersionTexto').value.trim(),
        estado: document.getElementById('detalleEstado').value,
        fecha_creacion: document.getElementById('detalleFecha').value,
    };
    const totalCostos = calcularCostoTotal(costos);
    const precioCliente = calcularPrecioCliente(totalCostos, costos.margen);
    const datos = { ...datosGral, monto: Math.round(precioCliente), detalle };
    if (id) {
        actualizarCotizacion(id, datos, COTIZACIONES_DATA, CLIENTES, RESPONSABLES);
        mostrarToast('Cotización detallada actualizada', 'success');
    } else {
        const nueva = crearCotizacion(datos, COTIZACIONES_DATA, CLIENTES, RESPONSABLES);
        state.editandoId = nueva.id;
        document.getElementById('detalleFormId').value = nueva.id;
        mostrarToast('Cotización creada exitosamente', 'success');
    }
    if (state.tabActivo === 'dashboard') actualizarDashboard();
    else actualizarTablaCotizaciones();
}

function cerrarEditorDetalle() {
    document.getElementById('modalDetalleOverlay').classList.remove('active');
    state.editandoId = null;
    state.detalleActual = null;
}

// ============ VISTA PREVIA ============
function configurarVistaPrevia() {
    document.getElementById('btnCerrarVistaPrevia').addEventListener('click', () => document.getElementById('modalVistaPreviaOverlay').classList.remove('active'));
    document.getElementById('modalVistaPreviaOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) document.getElementById('modalVistaPreviaOverlay').classList.remove('active'); });
}

function abrirVistaPrevia() {
    const costos = recolectarDatosCostos();
    const textos = recolectarTextos();
    const clienteId = parseInt(document.getElementById('detalleCliente').value) || 0;
    const descripcion = document.getElementById('detalleDescripcion').value.trim();
    const cl = CLIENTES.find(c => c.id === clienteId);
    const totalCostos = calcularCostoTotal(costos);
    const precioCliente = calcularPrecioCliente(totalCostos, costos.margen);
    const iva = precioCliente * 0.19;
    const totalConIVA = precioCliente + iva;
    const hoy = new Date().toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
    let itemsTable = '';
    let itemNum = 1;
    costos.insumos.forEach(i => { itemsTable += `<tr><td>${itemNum++}</td><td>${i.descripcion}</td><td>insumo</td><td>${i.cantidad}</td><td style="text-align:right">$${Math.round(i.costoUnit * i.cantidad * (1 + i.recargo / 100)).toLocaleString('es-CL')}</td></tr>`; });
    costos.personal.forEach(i => { itemsTable += `<tr><td>${itemNum++}</td><td>${i.descripcion}</td><td>HH</td><td>${i.cantidadHH}</td><td style="text-align:right">$${Math.round(i.costoHH * i.cantidadHH).toLocaleString('es-CL')}</td></tr>`; });
    costos.otros.forEach(i => { itemsTable += `<tr><td>${itemNum++}</td><td>${i.descripcion}</td><td>otro</td><td>${i.cantidad}</td><td style="text-align:right">$${Math.round(i.costoUnit * i.cantidad * (1 + i.recargo / 100)).toLocaleString('es-CL')}</td></tr>`; });
    const nl = s => (s || '').replace(/\n/g, '<br>');
    document.getElementById('hojaCarta').innerHTML = `
        <div class="fecha-ref">
            <p>Santiago, ${hoy}</p>
            <p><strong>${cl?.nombre || '[Cliente]'}</strong><br>Presente</p>
            <p><strong>REFERENCIA:</strong> ${descripcion || 'Cotización de servicios'}</p>
        </div>
        <h3>1. ANTECEDENTES</h3><p>${nl(textos.antecedentes) || 'Sin antecedentes descritos.'}</p>
        <h3>2. OBJETIVO</h3><p>${nl(textos.objetivo) || 'Sin objetivo descrito.'}</p>
        <h3>3. PLAN DE ACTIVIDADES</h3><p>${nl(textos.planActividades) || 'Sin plan descrito.'}</p>
        <h3>4. ENTREGABLES</h3><p>${nl(textos.entregables) || 'Sin entregables descritos.'}</p>
        <h3>5. VALORIZACIÓN ECONÓMICA</h3>
        <table><thead><tr><th>#</th><th>Descripción</th><th>Tipo</th><th>Cant.</th><th>Valor Neto</th></tr></thead><tbody>${itemsTable}</tbody></table>
        <p style="text-align:right;margin-top:0.5rem;"><strong>TOTAL NETO: $${Math.round(precioCliente).toLocaleString('es-CL')}</strong></p>
        <p style="font-size:0.85rem;color:#555;">Valores en pesos chilenos (CLP), netos de IVA. IVA 19%: $${Math.round(iva).toLocaleString('es-CL')} · Total con IVA: $${Math.round(totalConIVA).toLocaleString('es-CL')}</p>
        <p class="total-destacado" style="text-align:center;">VALOR DEL PROYECTO: <strong>$${Math.round(totalConIVA).toLocaleString('es-CL')}</strong> CLP · IVA incluido</p>
        <h3>6. PLAZO DE EJECUCIÓN</h3><p>${nl(textos.plazo) || 'A coordinar.'}</p>
        <h3>7. FORMA DE PAGO Y VIGENCIA</h3><p>${nl(textos.formaPago) || 'A convenir.'}</p>
        <h3>8. CONDICIONES Y APORTES DEL CLIENTE</h3><p>${nl(textos.condiciones) || 'No especificadas.'}</p>
        <h3>9. EXCLUSIONES</h3><p>${nl(textos.exclusiones) || 'Ninguna.'}</p>
        <h3>10. ACEPTACIÓN DEL PRESUPUESTO</h3><p>${nl(textos.aceptacion)}</p>
        <div class="firma-seccion">
            <div><div class="firma-linea">[Nombre Representante]<br>[Cargo]</div></div>
            <div><div class="firma-linea">Firma y timbre cliente<br>Aceptación conforme</div></div>
        </div>`;
    document.getElementById('modalVistaPreviaOverlay').classList.add('active');
}

// ============ EXPORTACIONES ============
function exportarPDF(id) {
    if (!COTIZACIONES_DATA.find(c => c.id === id)) return;
    mostrarToast(`Generando PDF para cotización #${id}...`, 'info');
}

function exportarExcel(id) {
    if (!COTIZACIONES_DATA.find(c => c.id === id)) return;
    mostrarToast(`Generando Excel para cotización #${id}...`, 'info');
}

// ============ TOAST ============
function configurarToast() {}

function mostrarToast(mensaje, tipo = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const iconos = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle' };
    const toast = document.createElement('div');
    toast.className = `toast ${tipo}`;
    toast.innerHTML = `<i class="fas ${iconos[tipo]}"></i> ${mensaje}`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(120%)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// Exponer funciones invocadas desde HTML inline
window.abrirModalSimple = abrirModalSimple;
window.abrirEditorDetalle = abrirEditorDetalle;
window.exportarPDF = exportarPDF;
window.exportarExcel = exportarExcel;
