const ClientRoutes = (() => {
    const mainContent = document.getElementById('mainContent');
    const modalOverlay = document.getElementById('modalOverlay');
    const toastContainer = document.getElementById('toastContainer');
    
    // ============ ESTADO CENTRALIZADO ============
    const state = {
        currentView: 'search', 
        currentRut: '',
        currentClient: null,
        treatmentFilterFecha: 'all',
        treatmentFilterEstado: 'all',
        treatmentSearch: '',
        treatmentPage: 1,
        treatmentsPerPage: 6,
    };

    // Cache para templates HTML
    const templates = {};

    async function fetchTemplate(url) {
        if (templates[url]) return templates[url];
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            const html = await response.text();
            templates[url] = html;
            return html;
        } catch (error) {
            console.error('Error fetching template:', error);
            showToast('Error cargando la vista', 'error');
            return '<p>Error al cargar la vista.</p>';
        }
    }

    // ============ UTILIDADES UI ============
    function debounce(fn, delay = 300) {
        let timer;
        return function(...args) {
            clearTimeout(timer);
            timer = setTimeout(() => fn.apply(this, args), delay);
        };
    }

    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function showToast(message, type = 'info', duration = 3500) {
        const icons = { success: 'fa-circle-check', error: 'fa-circle-exclamation', info: 'fa-circle-info' };
        const toast = document.createElement('div');
        toast.className = `toast toast--${type}`;
        toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}"></i> ${escapeHtml(message)}`;
        toastContainer.appendChild(toast);

        const remove = () => {
            toast.classList.add('toast--removing');
            setTimeout(() => { if (toast.parentNode) toast.remove(); }, 300);
        };
        const timer = setTimeout(remove, duration);
        toast.addEventListener('click', () => { clearTimeout(timer); remove(); });
    }

    // ============ MODALES ============
    function openModal(htmlContent) {
        modalOverlay.innerHTML = `
            <div class="modal" role="dialog" aria-modal="true">
                ${htmlContent}
            </div>
        `;
        modalOverlay.style.display = 'flex';
        modalOverlay.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';

        const closeBtns = modalOverlay.querySelectorAll('.modal__close');
        closeBtns.forEach(btn => btn.addEventListener('click', closeModal));
        modalOverlay.addEventListener('click', (e) => {
            if (e.target === modalOverlay) closeModal();
        });
        document.addEventListener('keydown', handleModalEscape);
    }

    function closeModal() {
        modalOverlay.style.display = 'none';
        modalOverlay.setAttribute('aria-hidden', 'true');
        modalOverlay.innerHTML = '';
        document.body.style.overflow = '';
        document.removeEventListener('keydown', handleModalEscape);
    }

    function handleModalEscape(e) {
        if (e.key === 'Escape') closeModal();
    }

    // ============ VISTAS ============
    async function renderSearchView(prefillRut = '') {
        state.currentView = 'search';
        state.currentRut = '';
        state.currentClient = null;
        state.selectedPetFilter = 'all';
        state.treatmentSearch = '';
        state.treatmentPage = 1;

        const html = await fetchTemplate('templates/search.html');
        mainContent.innerHTML = html;

        const form = document.getElementById('rutSearchForm');
        const input = document.getElementById('rutInput');
        const msgDiv = document.getElementById('searchMessage');

        if (prefillRut) input.value = ClientService.formatRut(prefillRut);

        input.addEventListener('input', (e) => {
            const val = e.target.value;
            const formatted = ClientService.formatRut(val);
            if (val !== formatted) {
                const cursor = e.target.selectionStart;
                const diff = formatted.length - val.length;
                e.target.value = formatted;
                e.target.setSelectionRange(cursor + diff, cursor + diff);
            }
            msgDiv.innerHTML = '';
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            const rut = input.value.trim();
            if (!ClientService.validateRut(rut)) {
                msgDiv.innerHTML = '<span style="color:var(--color-danger);"><i class="fa-solid fa-triangle-exclamation"></i> Ingrese un RUT chileno válido.</span>';
                return;
            }
            const cliente = ClientService.searchClient(rut);
            if (cliente) {
                msgDiv.innerHTML = '';
                state.currentRut = cliente.rut;
                state.currentClient = cliente;
                state.selectedPetFilter = 'all';
                state.treatmentSearch = '';
                state.treatmentPage = 1;
                renderDashboardView();
            } else {
                msgDiv.innerHTML = `
                    <div style="color:var(--color-warning);margin-top:0.75rem;">
                        <i class="fa-solid fa-circle-exclamation"></i> No se encontró cliente con RUT <strong>${escapeHtml(ClientService.formatRut(rut))}</strong>.
                    </div>
                    <button type="button" class="btn btn--accent" id="btnCreateNew" style="margin-top:0.6rem;">
                        <i class="fa-solid fa-user-plus"></i> Crear nuevo cliente con este RUT
                    </button>
                `;
                document.getElementById('btnCreateNew').addEventListener('click', () => {
                    renderNewClientView(rut);
                });
            }
        });
    }

    async function renderNewClientView(prefillRut = '') {
        state.currentView = 'new-client';
        state.currentRut = prefillRut;
        state.currentClient = null;

        const html = await fetchTemplate('templates/new-client.html');
        mainContent.innerHTML = html;

        document.getElementById('ncRut').value = ClientService.formatRut(prefillRut);

        document.getElementById('btnBackToSearch').addEventListener('click', () => renderSearchView());
        document.getElementById('newClientForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const form = e.target;
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }
            const datos = {
                rut: document.getElementById('ncRut').value.trim(),
                nombre: document.getElementById('ncNombre').value.trim(),
                telefono: document.getElementById('ncTelefono').value.trim(),
                email: document.getElementById('ncEmail').value.trim(),
                direccion: document.getElementById('ncDireccion').value.trim(),
                notas: document.getElementById('ncNotas').value.trim(),
            };
            const nuevo = ClientService.createClient(datos);
            if (nuevo) {
                showToast('Cliente creado exitosamente.', 'success');
                state.currentRut = nuevo.rut;
                state.currentClient = nuevo;
                state.selectedPetFilter = 'all';
                state.treatmentSearch = '';
                state.treatmentPage = 1;
                renderDashboardView();
            } else {
                showToast('Ya existe un cliente con ese RUT.', 'error');
            }
        });
    }

    async function renderDashboardView() {
        state.currentView = 'dashboard';
        const cliente = state.currentClient || ClientService.searchClient(state.currentRut);
        if (!cliente) {
            renderSearchView();
            return;
        }
        state.currentClient = cliente;
        state.currentRut = cliente.rut;

        const html = await fetchTemplate('templates/dashboard.html');
        mainContent.innerHTML = html;

        // Llenar datos cabecera y detalles
        document.getElementById('dhNombre').textContent = cliente.nombre;
        document.getElementById('dhRut').textContent = 'RUT: ' + ClientService.formatRut(cliente.rut);
        document.getElementById('dhDireccion').textContent = cliente.direccion || 'No registrada';
        document.getElementById('dhTelefono').textContent = cliente.telefono || 'No registrado';
        document.getElementById('dhEmail').textContent = cliente.email || 'No registrado';
        document.getElementById('dhFechaRegistro').textContent = cliente.fechaRegistro || 'N/A';
        
        if (cliente.notas) {
            const notasContainer = document.getElementById('dhNotasContainer');
            notasContainer.style.display = 'block';
            document.getElementById('dhNotas').textContent = cliente.notas;
        }

        // Event listeners principales
        document.getElementById('btnBackToSearchDashboard').addEventListener('click', () => renderSearchView());
        document.getElementById('btnEditClient').addEventListener('click', () => openEditClientModal(cliente));

        // Mascotas
        const mascotas = cliente.mascotas || [];
        document.getElementById('dhMascotasCount').textContent = mascotas.length;
        
        const petChipsContainer = document.getElementById('petChips');
        if (mascotas.length === 0) {
            document.getElementById('dhMascotasEmpty').style.display = 'block';
        } else {
            let chipsHtml = `
                <span class="pet-chip ${state.selectedPetFilter === 'all' ? 'pet-chip--active' : ''}" data-pet-id="all">
                    <i class="fa-solid fa-list"></i> Todas
                </span>
            `;
            mascotas.forEach(m => {
                const isSelected = state.selectedPetFilter === m.id;
                const emoji = m.especie === 'Perro' ? '🐕' : m.especie === 'Gato' ? '🐈' : m.especie === 'Conejo' ? '🐰' : '🐾';
                chipsHtml += `
                    <span class="pet-chip ${isSelected ? 'pet-chip--active' : ''}" data-pet-id="${escapeHtml(m.id)}">
                        <span class="pet-chip__emoji">${emoji}</span>
                        ${escapeHtml(m.nombre)} (${escapeHtml(m.especie)})
                    </span>
                `;
            });
            petChipsContainer.innerHTML = chipsHtml;

            petChipsContainer.addEventListener('click', (e) => {
                const chip = e.target.closest('.pet-chip');
                if (!chip) return;
                state.selectedPetFilter = chip.dataset.petId;
                state.treatmentPage = 1;
                state.treatmentSearch = '';
                renderDashboardView();
            });
        }

        // Tratamientos
        document.getElementById('treatmentSearchInput').value = state.treatmentSearch;
        const searchInput = document.getElementById('treatmentSearchInput');
        const debouncedSearch = debounce((val) => {
            state.treatmentSearch = val;
            state.treatmentPage = 1;
            renderTratamientosTable();
        }, 350);
        searchInput.addEventListener('input', (e) => debouncedSearch(e.target.value));

        // Restaurar valores
        const filterFechaInput = document.getElementById('filterFecha');
        filterFechaInput.value = state.treatmentFilterFecha === 'all' ? '' : state.treatmentFilterFecha;
        
        const filterEstadoSelect = document.getElementById('filterEstado');
        filterEstadoSelect.value = state.treatmentFilterEstado;

        // Eventos
        filterFechaInput.addEventListener('change', (e) => {
            state.treatmentFilterFecha = e.target.value || 'all';
            state.treatmentPage = 1;
            renderTratamientosTable();
        });
        
        filterEstadoSelect.addEventListener('change', (e) => {
            state.treatmentFilterEstado = e.target.value;
            state.treatmentPage = 1;
            renderTratamientosTable();
        });

        // Limpiar Filtros
        document.getElementById('btnLimpiarFiltros').addEventListener('click', () => {
            state.treatmentFilterFecha = 'all';
            state.treatmentFilterEstado = 'all';
            state.treatmentSearch = '';
            document.getElementById('treatmentSearchInput').value = '';
            filterFechaInput.value = '';
            filterEstadoSelect.value = 'all';
            state.treatmentPage = 1;
            renderTratamientosTable();
        });

        renderTratamientosTable();
    }

    function renderTratamientosTable() {
        const tratamientosFiltrados = ClientService.getTreatments(
            state.currentRut, 
            state.selectedPetFilter, 
            state.treatmentSearch, 
            state.treatmentFilterFecha, 
            state.treatmentFilterEstado
        );

        document.getElementById('dhTratamientosCount').textContent = tratamientosFiltrados.length;
        const tableContainer = document.getElementById('dhTableContainer');
        const paginationContainer = document.getElementById('dhPaginationContainer');

        const total = tratamientosFiltrados.length;
        const pp = state.treatmentsPerPage;
        const totalPages = Math.ceil(total / pp);
        const page = Math.min(state.treatmentPage, totalPages || 1);
        const start = (page - 1) * pp;
        const paginados = tratamientosFiltrados.slice(start, start + pp);

        if (paginados.length === 0) {
            tableContainer.innerHTML = `
                <div class="no-results">
                    <i class="fa-solid fa-folder-open"></i>
                    <p>No se encontraron tratamientos.</p>
                </div>
            `;
            paginationContainer.innerHTML = '';
            return;
        }

        const rows = paginados.map(t => {
            const mascota = ClientService.getPet(state.currentRut, t.mascotaId);
            const mascotaNombre = mascota ? mascota.nombre : 'N/A';
            const mascotaEmoji = mascota ? (mascota.especie === 'Perro' ? '🐕' : mascota.especie === 'Gato' ? '🐈' : mascota.especie === 'Conejo' ? '🐰' : '🐾') : '🐾';
            return `
                <tr data-tratamiento-id="${escapeHtml(t.id)}" tabindex="0" role="button" aria-label="Ver detalles de tratamiento">
                    <td><strong>${escapeHtml(t.fecha)}</strong></td>
                    <td>${mascotaEmoji} ${escapeHtml(mascotaNombre)}</td>
                    <td>${escapeHtml(t.descripcion)}</td>
                    <td>${escapeHtml(t.profesional)}</td>
                    <td><span class="badge-status badge-status--${escapeHtml(t.estado)}">${escapeHtml(t.estado)}</span></td>
                    <td>${escapeHtml(t.costo || 'N/A')}</td>
                    <td><i class="fa-solid fa-circle-chevron-right" style="color:var(--text-muted);"></i></td>
                </tr>
            `;
        }).join('');

        tableContainer.innerHTML = `
            <table>
                <thead>
                    <tr>
                        <th>Fecha</th>
                        <th>Mascota</th>
                        <th>Descripción</th>
                        <th>Profesional</th>
                        <th>Estado</th>
                        <th>Costo</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>
        `;

        // Delegación de eventos tabla
        const tbody = tableContainer.querySelector('tbody');
        if (tbody) {
            tbody.addEventListener('click', (e) => {
                const row = e.target.closest('tr[data-tratamiento-id]');
                if (!row) return;
                const tid = row.dataset.tratamientoId;
                const tratamiento = tratamientosFiltrados.find(t => t.id === tid);
                if (tratamiento) openTreatmentDetailModal(tratamiento, state.currentClient);
            });
        }

        // Paginación
        if (totalPages > 1) {
            let html = '<nav class="pagination" aria-label="Paginación de tratamientos">';
            html += `<button class="pagination__btn" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}><i class="fa-solid fa-chevron-left"></i></button>`;
            for (let i = 1; i <= totalPages; i++) {
                html += `<button class="pagination__btn ${i === page ? 'pagination__btn--active' : ''}" data-page="${i}">${i}</button>`;
            }
            html += `<button class="pagination__btn" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}><i class="fa-solid fa-chevron-right"></i></button>`;
            html += `<span style="font-size:0.8rem;color:var(--text-muted);margin-left:0.5rem;">${total} resultados</span>`;
            html += '</nav>';
            paginationContainer.innerHTML = html;

            paginationContainer.querySelectorAll('.pagination__btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const btnPage = parseInt(btn.dataset.page);
                    if (!isNaN(btnPage)) {
                        state.treatmentPage = btnPage;
                        renderTratamientosTable();
                        document.querySelector('.table-container')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                });
            });
        }
    }

    // ============ MODALES ESPECÍFICOS ============
    async function openEditClientModal(cliente) {
        const html = await fetchTemplate('templates/modals/edit-client.html');
        openModal(html);

        document.getElementById('ecRut').value = ClientService.formatRut(cliente.rut);
        document.getElementById('ecNombre').value = cliente.nombre;
        document.getElementById('ecTelefono').value = cliente.telefono || '';
        document.getElementById('ecEmail').value = cliente.email || '';
        document.getElementById('ecDireccion').value = cliente.direccion || '';
        document.getElementById('ecNotas').value = cliente.notas || '';

        document.getElementById('btnSaveEditClient').addEventListener('click', () => {
            const form = document.getElementById('editClientForm');
            if (!form.checkValidity()) {
                form.reportValidity();
                return;
            }
            const nuevosDatos = {
                nombre: document.getElementById('ecNombre').value.trim(),
                telefono: document.getElementById('ecTelefono').value.trim(),
                email: document.getElementById('ecEmail').value.trim(),
                direccion: document.getElementById('ecDireccion').value.trim(),
                notas: document.getElementById('ecNotas').value.trim(),
            };
            ClientService.updateClient(cliente.rut, nuevosDatos);
            state.currentClient = ClientService.searchClient(cliente.rut);
            closeModal();
            showToast('Datos del cliente actualizados.', 'success');
            renderDashboardView();
        });
    }

    async function openTreatmentDetailModal(tratamiento, cliente) {
        const html = await fetchTemplate('templates/modals/treatment-detail.html');
        openModal(html);

        const mascota = ClientService.getPet(cliente.rut, tratamiento.mascotaId);
        
        document.getElementById('tdFecha').textContent = tratamiento.fecha;
        document.getElementById('tdEstado').textContent = tratamiento.estado;
        document.getElementById('tdEstado').className = `badge-status badge-status--${escapeHtml(tratamiento.estado)}`;
        document.getElementById('tdMascotaNombre').textContent = mascota ? mascota.nombre : 'Desconocida';
        document.getElementById('tdProfesional').textContent = tratamiento.profesional;
        document.getElementById('tdCosto').textContent = tratamiento.costo || 'No especificado';
        document.getElementById('tdDescripcion').textContent = tratamiento.descripcion;
        document.getElementById('tdDetalles').textContent = tratamiento.detalles;

        if (mascota) {
            document.getElementById('tdMascotaInfo').textContent = `${mascota.especie} - ${mascota.raza} (${mascota.edad})`;
        } else {
            document.getElementById('tdMascotaInfoContainer').style.display = 'none';
        }

        const viewMode = document.getElementById('viewTreatmentMode');
        const editMode = document.getElementById('editTreatmentForm');
        
        document.getElementById('btnEditTreatment').addEventListener('click', () => {
            viewMode.style.display = 'none';
            editMode.style.display = 'block';
            
            document.getElementById('etFecha').value = tratamiento.fecha;
            document.getElementById('etEstado').value = tratamiento.estado;
            document.getElementById('etProfesional').value = tratamiento.profesional;
            document.getElementById('etCosto').value = tratamiento.costo || '';
            document.getElementById('etDescripcion').value = tratamiento.descripcion;
            document.getElementById('etDetalles').value = tratamiento.detalles;
        });
        
        document.getElementById('btnCancelEditTreatment').addEventListener('click', () => {
            editMode.style.display = 'none';
            viewMode.style.display = 'block';
        });
        
        editMode.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!editMode.checkValidity()) {
                editMode.reportValidity();
                return;
            }
            
            const nuevosDatos = {
                fecha: document.getElementById('etFecha').value.trim(),
                estado: document.getElementById('etEstado').value,
                profesional: document.getElementById('etProfesional').value.trim(),
                costo: document.getElementById('etCosto').value.trim(),
                descripcion: document.getElementById('etDescripcion').value.trim(),
                detalles: document.getElementById('etDetalles').value.trim(),
            };
            
            ClientService.updateTreatment(cliente.rut, tratamiento.id, nuevosDatos);
            closeModal();
            showToast('Tratamiento actualizado.', 'success');
            
            renderDashboardView();
        });
    }

    return {
        renderSearchView
    };
})();
