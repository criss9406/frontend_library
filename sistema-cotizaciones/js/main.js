const state = {
    tema: localStorage.getItem('tema') || 'light',
    tabActivo: 'dashboard',
    dashPeriodo: '2026', dashMes: 'todos', dashEstado: 'todos', dashCliente: 'todos',
    cotEstado: 'todos', cotCliente: 'todos', cotResponsable: 'todos', cotFechaDesde: '', cotFechaHasta: '', cotBusqueda: '',
    paginaActual: 1, itemsPorPagina: 12,
    editandoId: null,
    detalleActual: null,
    charts: {},
};

document.addEventListener('DOMContentLoaded', async () => {
    await cargarTemplates();
    aplicarTema(state.tema);
    poblarSelects();
    configurarTabs();
    configurarThemeToggle();
    configurarDashboard();
    configurarCotizaciones();
    configurarModalSimple();
    configurarModalDetalle();
    configurarVistaPrevia();
    configurarToast();
    actualizarDashboard();
    actualizarTablaCotizaciones();
    configurarGlobalSearch();
});
