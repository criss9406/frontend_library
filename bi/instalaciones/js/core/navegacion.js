import { GlobalFilters } from './filtros-globales.js';

/* =========================================================
   ETAPA 1 — LÓGICA BASE DE NAVEGACIÓN Y LAYOUT
   ========================================================= */
export function initNavegacion() {
  // Inicializar íconos de Lucide
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // Referencias del DOM
  const sidebar = document.getElementById('sidebar');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const btnCollapseSidebar = document.getElementById('btnCollapseSidebar');
  const btnMobileMenu = document.getElementById('btnMobileMenu');
  const topbarTitle = document.getElementById('topbarTitle');
 const navItems = document.querySelectorAll('.nav-item[data-section]');
  const sections = document.querySelectorAll('.module-section');

  /* -------------------------------------------------------
     1. Cambio de sección desde el menú lateral
     ------------------------------------------------------- */
  function activateSection(sectionKey, title) {
    // Actualizar estado activo en el menú
    navItems.forEach((item) => {
      item.classList.toggle('active', item.dataset.section === sectionKey);
    });

    // Mostrar solo la sección correspondiente
    sections.forEach((section) => {
      section.classList.toggle('active', section.id === `section-${sectionKey}`);
    });

    // Actualizar título en la barra superior
    if (topbarTitle && title) {
      topbarTitle.textContent = title;
    }

    // Notificar cambio de sección al gestor de filtros globales
    GlobalFilters.setActiveSection(sectionKey);

    // Cerrar menú deslizable si está abierto en móvil
    closeMobileMenu();
  }

  navItems.forEach((item) => {
    item.addEventListener('click', () => {
      const sectionKey = item.dataset.section;
      const title = item.dataset.title;
      activateSection(sectionKey, title);
    });
  });

  /* -------------------------------------------------------
     2. Colapsar / expandir barra lateral (Desktop)
     ------------------------------------------------------- */
  if (btnCollapseSidebar) {
    btnCollapseSidebar.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
    });
  }

  /* -------------------------------------------------------
     3. Abrir / cerrar menú deslizable (Móvil)
     ------------------------------------------------------- */
  function openMobileMenu() {
    sidebar.classList.add('mobile-open');
    sidebarOverlay.classList.add('active');
  }

  function closeMobileMenu() {
    sidebar.classList.remove('mobile-open');
    sidebarOverlay.classList.remove('active');
  }

  if (btnMobileMenu) {
    btnMobileMenu.addEventListener('click', () => {
      if (sidebar.classList.contains('mobile-open')) {
        closeMobileMenu();
      } else {
        openMobileMenu();
      }
    });
  }

  if (sidebarOverlay) {
    sidebarOverlay.addEventListener('click', closeMobileMenu);
  }

  // Navegación global usada por los módulos (navegación cruzada)
  window.AppNav = { activateSection };
}
