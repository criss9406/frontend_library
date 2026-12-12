/* =========================================================
   ARRANQUE DE LA APLICACIÓN
   Orden: core → datos → módulos CRM → dashboard.
   Los módulos de datos se cargan como dependencias de los
   módulos que los usan (import), antes de este arranque.
   ========================================================= */
import { initNavegacion } from './core/navegacion.js';
import { GlobalFilters } from './core/filtros-globales.js';
import { ClientesModule } from './modulos/clientes.js';
import { CotizacionesModule } from './modulos/cotizaciones.js';
import { OrdenesModule } from './modulos/ordenes.js';
import { DashboardModule } from './modulos/dashboard.js';
import { BodegaModule } from './modulos/bodega.js';

document.addEventListener('DOMContentLoaded', () => {
  // Íconos de Lucide, menú lateral, cambio de sección y window.AppNav
  initNavegacion();

  /* -------------------------------------------------------
     4. Navegación global e inicialización de módulos
     ------------------------------------------------------- */
  GlobalFilters.init();
  OrdenesModule.prepareData(); // Normaliza estados y enriquece las OT compartidas
  ClientesModule.init();
  CotizacionesModule.init();
  OrdenesModule.init();
  BodegaModule.init();
  DashboardModule.init();
});
