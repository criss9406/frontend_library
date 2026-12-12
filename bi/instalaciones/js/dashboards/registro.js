/* =========================================================
   REGISTRO DE DASHBOARDS — una línea por dashboard
   ---------------------------------------------------------
   El orden de las líneas es el orden del menú lateral (antes de
   los módulos del CRM). El primero es la sección activa al cargar.
   Dashboard nuevo: crear js/dashboards/<id>.js (export default config)
   y agregar aquí una línea igual a las de abajo.
   (Los import se resuelven antes; cada push corre en el orden escrito.)
   ========================================================= */
export const DASHBOARDS = [];

import crecimiento from './crecimiento.js'; DASHBOARDS.push(crecimiento);
import ventas from './ventas.js'; DASHBOARDS.push(ventas);
import operaciones from './operaciones.js'; DASHBOARDS.push(operaciones);
