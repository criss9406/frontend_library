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
                                     En .dash-chart-card el encabezado tiene una altura mínima
                                     común (css/dashboards.css), así dos gráficos lado a lado
                                     empiezan a la misma altura aunque solo uno tenga controles.
     compacto:   true                una fila con solo widgets compactos usa mb-4 (KPIs)
     funciones?: ['pistaClic']       opciones que son callbacks propios del widget:
                                     el motor no las resuelve como opción-función

     estadoInicial?(opciones) → {}   estado de sus controles; persiste entre renders
     controles?(contenedor, opciones, estado, cambiar) → boolean
                                     dibuja controles en el encabezado (.dash-chart-actions);
                                     al cambiar, muta `estado` y llama cambiar() (re-render).
                                     Devuelve false si no dibujó nada. Recibe el config sin
                                     resolver (se llama una vez, al montar).

     render(tarjeta, datos, opciones, ctx) → { destruir() } | void
       tarjeta   elemento .card; el motor ya quitó el contenido anterior
                 (salvo el encabezado). El widget AGREGA su contenido.
       datos     lo que devolvió config.datos(f, { estado, una })
       opciones  el objeto del config con TODAS las opciones-función ya
                 resueltas: opcion(f, datos, { estado }) → valor (ver motor.js)
       ctx       { f, estado, indice (posición en la fila), clic(item) | null }
                 clic existe solo si el config declaró alClic.
       Si crea instancias (Chart.js), devuelve { destruir } y el motor
       la llama antes del siguiente render.
   }

   OPCIONES COMUNES (todos los tipos):
     titulo, ayuda      texto o (f, datos, { estado }) => texto
     ancho              1 | 2 columnas
     datos              (f, { estado, una }) => datos del tipo
     alClic             (item, nav) => …   (qué es item: ver cada widget)
     enlace             { texto, alClic(nav) }  (tipos con encabezado estándar)

   OPCIONES POR TIPO (detalle y ejemplo en la cabecera de cada archivo):
     kpi       formato, menorEsMejor; valor null → «—»
     meta      —
     linea     controles, etiquetaTotal, etiquetaAnioAnterior, formato, vacio;
               datos.referencia = { nombre, valores } (línea punteada con nombre)
     barras    orientacion, apilado, formato, colores ('uniforme'), estados, alto, vacio
     dona      lista, formato, estados, vacio, pistaClic
     embudo    unidad, etiquetaFlujo, etiquetaPendiente, formato, vacio
     ranking   estilo ('tabla' | 'lista'), columnas, subtitulo, formato, vacio
     alertas   —

   FORMATOS (formatear en ./comun.js; ejes con ticksDe):
     'clp' $1.234.567 (eje $1.5M) · 'numero' 1.234 · 'pct' 42% · 'dias' 3 días / 1 día
     · 'horas' 1.234 h · 'texto' tal cual (solo para textos, no para «—»: usa null)

   VACÍO (opción vacio en linea, barras, dona, embudo y ranking tabla):
     true → 'Sin datos para mostrar en este periodo.' · 'texto' → ese texto ·
     false/omitido → sin mensaje. Se muestra si no hay datos o todo vale 0
     (clases .empty-state-inline .dash-vacio). La lista de ranking ya
     muestra su propio texto (opción vacio) sin activarla.

   COLORES: los widgets no reciben colores: usan js/core/paleta.js
   (por categoría: línea, sucursal, estado; o por índice). Los estados
   tienen un mapa por fuente; la opción `estados` ('ots' | 'cotizaciones'
   | 'facturas' | 'inventario') elige el mapa cuando un nombre se repite.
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
