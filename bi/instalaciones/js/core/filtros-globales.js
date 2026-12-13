/* =========================================================
   GESTOR REUTILIZABLE DE FILTROS GLOBALES (TOPBAR)
   ========================================================= */
const GlobalFilters = (() => {
  const state = {
    search: '',
    branch: 'todas',
    period: 'mes-actual',
    activeSection: null, // la fija iniciarDashboards() (primer dashboard del registro) o el menú
  };

  const subscribers = [];

  function notify() {
    subscribers.forEach((cb) => cb({ ...state }));
  }

  function init() {
    const searchInput = document.getElementById('globalSearchInput');
    const branchSelect = document.getElementById('branchSelect');
    const periodSelect = document.getElementById('periodSelect');

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.search = e.target.value.trim();
        notify();
      });
    }

    if (branchSelect) {
      state.branch = branchSelect.value;
      branchSelect.addEventListener('change', (e) => {
        state.branch = e.target.value;
        notify();
      });
    }

    if (periodSelect) {
      state.period = periodSelect.value;
      periodSelect.addEventListener('change', (e) => {
        state.period = e.target.value;
        notify();
      });
    }
  }

  function subscribe(callback) {
    subscribers.push(callback);
  }

  function setActiveSection(sectionKey) {
    state.activeSection = sectionKey;
    notify();
  }

  function getState() {
    return { ...state };
  }

  return { init, subscribe, setActiveSection, getState };
})();

export { GlobalFilters };
