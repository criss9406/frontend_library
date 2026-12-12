/* =========================================================
   ÍNDICE DE WIDGETS — tipo → módulo
   ---------------------------------------------------------
   Tipo de widget nuevo = 1 archivo en esta carpeta + 1 línea aquí.

   CONTRATO DE UN WIDGET (export default de su archivo):
   {
     tarjeta:    'dash-chart-card'   clase de la tarjeta, además de 'card'
                                     (dash-kpi-card | dash-meta-card | dash-chart-card | dash-panel-card)
     encabezado: true                el motor dibuja el encabezado estándar
                                     (.dash-card-header: título, ayuda (i), controles, enlace).
                                     false/omitido: el widget dibuja todo (kpi, meta).
     compacto:   true                una fila con solo widgets compactos usa mb-4 (KPIs)

     estadoInicial?(opciones) → {}   estado de sus controles; persiste entre renders
     controles?(contenedor, opciones, estado, cambiar) → boolean
                                     dibuja controles en el encabezado (.dash-chart-actions);
                                     al cambiar, muta `estado` y llama cambiar() (re-render).
                                     Devuelve false si no dibujó nada.

     render(tarjeta, datos, opciones, ctx) → { destruir() } | void
       tarjeta   elemento .card; el motor ya quitó el contenido anterior
                 (salvo el encabezado). El widget AGREGA su contenido.
       datos     lo que devolvió config.datos(f, { estado, una })
       opciones  el objeto del config (titulo/ayuda ya resueltos si eran funciones)
       ctx       { f, estado, indice (posición en la fila), clic(item) | null }
                 clic existe solo si el config declaró alClic.
       Si crea instancias (Chart.js), devuelve { destruir } y el motor
       la llama antes del siguiente render.
   }
   Los widgets no reciben colores: usan js/core/paleta.js.
   Utilidades compartidas en ./comun.js (no es un widget).
   ========================================================= */
// Una línea por tipo: el nombre exportado es el 'tipo' que usan los configs.
export { default as kpi } from './kpi.js';
export { default as meta } from './meta.js';
export { default as linea } from './linea.js';
export { default as barras } from './barras.js';
export { default as dona } from './dona.js';
export { default as embudo } from './embudo.js';
export { default as ranking } from './ranking.js';
export { default as alertas } from './alertas.js';
