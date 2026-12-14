# Migración modular — bi/instalaciones

Maqueta sin backend (CRM + inventario + dashboards) de una empresa chilena del rubro aguas. Se prueba con Live Server. Comportamiento, diseño y datos se mantienen.

## Objetivo

La maqueta sirve como muestra de BI para empresas de servicios, en las áreas de operaciones y ventas. La meta es poder agregar dashboards y gráficos nuevos tocando la menor cantidad de archivos posible:

- **Gráfico nuevo en un dashboard existente:** 1 archivo, el `config` de ese dashboard.
- **Gráfico que necesita una métrica nueva:** 2 archivos, el `config` y, si la consulta no alcanza, un selector.
- **Dashboard nuevo:** 1 archivo nuevo y 1 línea en `registro.js`.
- **Tipo de gráfico nuevo:** 1 archivo en `widgets/` y 1 línea en el índice de widgets.

Se mantienen HTML, CSS y JS planos, sin frameworks ni build.

## Decisiones acordadas (2026-12-12)

| Tema | Decisión |
|---|---|
| Carga | Módulos ES (`<script type="module">`). Se sigue probando con Live Server. No hay `onclick` inline, así que no hay riesgo de romper handlers. |
| Alcance | Los dashboards se rediseñan por completo: datos, consulta, widgets, motor y registro. Clientes, Cotizaciones, OT y Bodega solo se mueven a su propio archivo, sin cambiar su lógica. |
| Datos | Una capa de datos común y simple de consultar (ver «Diseño»). Las decisiones de detalle las toma Claude. |
| Campos | No se agregan campos nuevos a los datos de prueba. Cada métrica sale de campos que ya existen o de valores que se calculan a partir de ellos en `hechos.js` (por ejemplo, días entre dos fechas o si una OT está atrasada). Si una métrica no se puede obtener así, no se incluye. |
| HTML | Sin plantillas. El menú, la sección, los filtros y la grilla de cada dashboard se generan desde su `config`. `index.html` queda con el layout, el CRM y los modales. |
| Filtros | Los filtros globales de la topbar (sucursal, período, búsqueda) aplican a todos los dashboards. Cada dashboard puede declarar filtros propios en su `config`. |
| Paleta | No cambia. Los widgets no reciben colores: los toman de las variables CSS existentes (`--color-primary`, `--color-accent`, etc.) y de `LINEAS_NEGOCIO_COLORS`, por orden o por categoría. Un `config` define qué datos se muestran, con qué tipo de gráfico y en qué orden. |
| Librerías | Chart.js y Lucide se copian a `vendor/` con una versión fija. Se deja de usar `lucide@latest`. |
| Forma de avanzar | Por etapas, verificando en el navegador al cierre de cada una. Los bugs existentes se anotan aquí y no se corrigen de paso. |

## Estructura destino

```
bi/instalaciones/
  index.html                 layout, secciones del CRM y modales; el menú de dashboards se genera
  vendor/                    chart.umd.js · lucide.min.js (versión fija)
  css/                       base · layout · componentes · crm · dashboards
  js/main.js                 arranque: core → datos → módulos CRM → dashboards del registro
  js/core/                   formato (CLP, fechas) · filtros-globales · navegacion · paleta · iconos
  js/data/                   datos de prueba por dominio: clientes · cotizaciones · ot · bodega · ventas-historico · metas
  js/datos/
    hechos.js                vistas normalizadas: ingresos, ots, cotizaciones, inventario
    consulta.js              API encadenable para filtrar, agrupar y sumar
    selectores/              métricas que no salen con una consulta simple (embudo, nuevos vs recurrentes…)
  js/modulos/                clientes · cotizaciones · ot · bodega (movidos tal cual)
  js/dashboards/
    registro.js              lista ordenada de dashboards
    motor.js                 crea menú, sección, filtros y grilla; re-renderiza al cambiar filtros
    widgets/                 kpi · meta · linea · barras · dona · embudo · ranking · alertas
    crecimiento.js           el dashboard actual, reconstruido desde config
    ventas.js
    operaciones.js
```

`app.js` y `styles.css` originales se conservan en disco hasta la Etapa 6.

## Diseño

### Capa de datos

`hechos.js` expone cada fuente como filas planas con campos comunes: `fecha` (Date), `sucursal`, `linea`, `clienteId` y `monto`, más los campos propios de cada fuente (por ejemplo `estado`, `responsable` o `vencida` en las OT). Los módulos del CRM siguen modificando los mismos arreglos, así que los dashboards ven los cambios en vivo.

`consulta.js` aplica solo los filtros globales y los del dashboard:

```js
consulta('ingresos', f).agruparPor('mes').sumar('monto')        // → { etiquetas, series } listo para un widget
consulta('ots', f).donde('estado', 'Completada').contar()      // → número para un KPI
consulta('ingresos', f).agruparPor('cliente').sumar('monto').top(5)
```

### Config de un dashboard

```js
export default {
  id: 'operaciones', titulo: 'Operaciones', icono: 'wrench',
  filtros: [{ campo: 'responsable', etiqueta: 'Técnico', opciones: 'auto' }],
  filas: [
    [ { tipo: 'kpi', titulo: 'OT atrasadas', datos: (f) => consulta('ots', f).donde('vencida', true).contar() }, … ],
    [ { tipo: 'barras', ancho: 2, titulo: 'OT por estado', datos: (f) => consulta('ots', f).agruparPor('estado').contar() } ],
  ],
};
```

Un widget puede llevar `alClic` para navegar a otro módulo con filtros aplicados, como hace hoy el Dashboard con OT y Clientes.

### Dashboards de muestra

- **Crecimiento** (el actual): debe verse y comportarse igual que hoy.
Todas las métricas se revisaron contra los campos existentes (2026-12-12). Entre paréntesis va de dónde sale cada una.

- **Ventas:**
  - Ingresos vs. meta (facturación histórica, `METAS_MENSUALES_SUCURSAL`).
  - Ticket promedio (`monto` de facturas y ventas).
  - Tasa de conversión (`estado` de cotizaciones).
  - Ciclo de venta: días entre emisión y aprobación (`fechaEmision`, `historialEstados`).
  - Embudo comercial (`estado`).
  - Cotizaciones por vencer (`fechaEmision` + `vigenciaDias`).
  - Ventas por vendedor (`vendedor`).
  - Motivos de rechazo (`motivoRechazo`).
  - Top clientes y clientes nuevos vs. recurrentes (facturación por `clienteId`).
  - Cartera por cobrar por estado (`estado` de facturas: Pagada, Parcial, Pendiente o Vencida).
- **Operaciones:**
  - OT por estado (`estado`).
  - OT atrasadas (`fechaTermino` vs. hoy, misma regla que `isOtOverdue`).
  - Duración promedio programada (`fecha` → `fechaTermino`).
  - Backlog por semana (OT no completadas por `fecha`).
  - Carga por responsable (`responsable`, `horas`).
  - OT por tipo de servicio (`tipoServicioCanon`).
  - OT por prioridad y origen (`prioridad`, `origen`).
  - OT con incidencias o conflicto (`incidencias`, `tieneConflicto`).
  - Margen por línea (el mismo cálculo del Dashboard actual).
  - Productos bajo mínimo o en quiebre (funciones de `BodegaModule`).
- **Descartada:** «cumplimiento de plazos» (término real vs. programado). Hoy `fechaTerminoReal` se copia de `fechaTermino`, así que siempre daría 100% y mostrarla sería engañoso.

## Decisiones de esta etapa

- El repositorio es `frontend_library`. No hay un git aparte dentro de `bi/instalaciones`.
- Se permanece en `master`. No se crea la rama `migracion-modular` (indicación del 2026-12-11).
- El respaldo lo hizo el usuario: commit `7d9b7a8`, mensaje `creación carpeta BI`. Incluye `bi/instalaciones` y también otros caminos del repo (importaciones, calendario, login, sistema-cotizaciones, historialClientes, README y el renombre de la arquitectura).
- El tag `pre-migracion` apunta a `7d9b7a8`, antes del `.gitignore` y de este archivo. En la Etapa 0 no llegó a crearse: se creó el 2026-12-13 y se subió a GitHub.
- `.claude/` (configuración local del servidor de prueba) está en `.gitignore` desde el 2026-12-13.
- `origin` es `github.com/criss9406/frontend_library` (público). La cuenta `rmartinezramc-create` es colaboradora con permiso de escritura desde el 2026-12-13.
- `.gitignore` quedó en la raíz de `frontend_library`. No ignora código fuente.

## Tamaño de partida

| Archivo | Líneas | Bytes |
|---|---:|---:|
| `index.html` | 1.917 | 95.946 |
| `styles.css` | 3.315 | 68.080 |
| `app.js` | 9.250 | 406.107 |

Corregido el 2026-12-12: los bytes coinciden con los de la Etapa 0, así que los archivos no cambiaron. Lo que estaba mal era el conteo de líneas de la Etapa 0. El valor correcto sale de `wc -l`.

No hay más archivos en `bi/instalaciones` aparte de estos tres y este registro.

## Etapas

| Etapa | Qué es | Estado |
|---|---|---|
| 0 | Respaldo y seguridad (git, `.gitignore`, este archivo). Sin cambios de código. | Hecha |
| 1 | **Base modular.** Librerías en `vendor/`, CSS partido, `js/core/`, datos de prueba en `js/data/`, módulos CRM movidos tal cual a `js/modulos/`, `main.js`. El Dashboard actual se mueve sin rediseñar. La app debe verse igual. | Hecha (2026-12-12), sin `vendor/` |
| 2 | **Capa de datos.** `hechos.js`, `consulta.js` y `selectores/`. Se valida en la consola comparando cifras contra las funciones del Dashboard actual (`getIngresos`, `getEmbudoComercial`, etc.). | Hecha (2026-12-12) |
| 3 | **Motor, widgets y registro.** Reconstruir «Crecimiento» desde su config, generar el menú desde el registro y comparar con capturas de antes. | Hecha (2026-12-12) |
| 4 | Dashboard **Ventas**. | Hecha (2026-12-12) |
| 5 | Dashboard **Operaciones**. | Hecha (2026-12-12) |
| 6 | Retirar `app.js` y `styles.css` originales y escribir `GUIA_DASHBOARDS.md` (ver abajo). | Hecha (2026-12-13), con prueba ciega de la guía |

### Entregable final: `GUIA_DASHBOARDS.md`

Es un archivo pensado para entregárselo a un modelo de IA (o a una persona) para que entienda el proyecto y pueda agregar dashboards sin leer el código en detalle. Debe bastar por sí solo, sin explicaciones extra. Contenido:

1. Qué es la maqueta y cómo se prueba (Live Server).
2. Mapa de carpetas: qué hay en cada una y qué no se toca.
3. Catálogo de fuentes de datos: nombre, campos disponibles, tipo y ejemplo de cada campo.
4. API de `consulta`: cada método con un ejemplo y la forma del resultado.
5. Catálogo de widgets: tipo, qué datos espera y opciones (`ancho`, `alClic`, etc.).
6. Filtros: cuáles son globales y cómo declarar los de un dashboard.
7. Reglas: no agregar campos a los datos, no definir colores, no editar `index.html` ni el motor para sumar un dashboard.
8. Recetas paso a paso para: agregar un gráfico, crear un dashboard y crear un tipo de widget.
9. Un dashboard de ejemplo completo y comentado.
10. Cómo verificar el resultado en el navegador.

Se valida al final: con solo esa guía, un modelo arma un dashboard de prueba sin abrir el código.

## Cómo volver atrás

El tag `pre-migracion` es el commit `7d9b7a8`.

Ver ese estado sin mover la rama:

```
git checkout pre-migracion
```

Volver `master` a ese commit y descartar lo posterior:

```
git reset --hard pre-migracion
```

Ese reset también deshace, en este repo, lo que ese commit ya contenía de otras carpetas si se hiciera desde un commit anterior. No borra el tag.

## Hecho en la Etapa 0

- Árbol de `bi/instalaciones` revisado: solo `index.html`, `styles.css`, `app.js`.
- Repo existente en `frontend_library`, rama `master`. No se ejecutó `git init`.
- `.gitignore` creado en la raíz.
- Tag `pre-migracion` en `7d9b7a8`.
- Este archivo creado.
- No se modificó HTML, CSS ni JS de la maqueta.

## Hecho en la Etapa 1 (2026-12-12)

La ejecutaron subagentes. Se verificó contra el original servido desde git, en paralelo y en el mismo navegador.

**CSS.** `styles.css` quedó partido en `css/base.css` (líneas 1–101), `layout.css` (102–419), `componentes.css` (420–822), `crm.css` (823–2328) y `dashboards.css` (2329–final). Al concatenarlos en ese orden, el resultado es idéntico byte a byte al original. No se reordenó nada, así que algunos bloques quedaron fuera de su tema y se revisan en la Etapa 6:
- Bodega quedó en `dashboards.css`.
- Las utilidades de grilla (`.grid-*`) y de espaciado (`mb-*`) quedaron en `componentes.css`.
- La sección 7 (`.module-section` y los encabezados de sección) y el bloque responsive también quedaron en `componentes.css`.

**JS.** `app.js` quedó repartido en 14 módulos ES:
- `js/main.js`, el arranque.
- `js/core/`: `formato`, `filtros-globales` y `navegacion` (exporta `initNavegacion()`).
- `js/data/`: `clientes`, `cotizaciones` (incluye `PRODUCTOS_CATALOGO`), `ot`, `dashboard` y `bodega` (incluye las colecciones generadas).
- `js/modulos/`: `clientes`, `cotizaciones`, `ordenes`, `dashboard` (tal cual) y `bodega`.

Las 42 declaraciones de nivel superior quedaron cada una en un solo archivo. No hizo falta ningún ajuste por modo estricto.

**Puntos de diseño:**
- Hay ciclos de imports entre los módulos del CRM. No causan problemas porque al cargar cada módulo solo se leen datos de `js/data/`, y esos archivos no importan módulos.
- Se mantienen `window.AppNav` y los `window.get*` de Bodega, porque `callBodegaFn` del Dashboard usa `window[fnName]`. Se retiran en la Etapa 3.

**index.html.** Solo cambió la carga: 5 `<link>` en vez de 1, y `<script type="module" src="js/main.js">`. Lucide y Chart.js siguen cargándose desde el CDN.

**Verificación: sin diferencias.** Se compararon en ambas versiones:
- El texto de 13 vistas y capturas píxel a píxel.
- Los estilos computados de los 5.675 elementos.
- Los datos de los gráficos y las 20 combinaciones de sucursal × período.
- El filtro de línea, las alertas del Dashboard, el drawer de OT, los modales y la búsqueda global.
- El sidebar colapsado y la vista móvil.

No hubo errores en consola ni respuestas 404.

**Notas de entorno:**
- Node no está instalado. La sintaxis se valida cargando los módulos en el navegador.
- Para la vista previa se usa `python -m http.server 5500`. La configuración `static-5500` está en `frontend_library/.claude/launch.json` (sin rastrear en git) y en `frontendLibrary/.claude/launch.json`, fuera del repo.
- `git show HEAD:…app.js` difiere del archivo en disco solo por los finales de línea (`core.autocrlf=true`). `git status` no lo marca como modificado.

**Pendiente de la Etapa 1:** copiar Chart.js y Lucide a `vendor/`. Requiere descargar archivos y espera la aprobación del usuario.

## Hecho en la Etapa 2 (2026-12-12)

Lo ejecutó un subagente. No se modificó ningún archivo existente y la app no cambia a la vista.

**Archivos:** todos en `js/datos/`.
- `hechos.js`: el encabezado documenta cada fuente con sus campos, tipos y ejemplos.
- `consulta.js` y `periodos.js`.
- `selectores/`: `crecimiento.js`, `ventas.js` y `operaciones.js`.

**Fuentes:** `ingresos`, `ots`, `cotizaciones`, `facturas` e `inventario`. Las filas se construyen al consultar, así que reflejan lo que el CRM cambie. Se guardan en caché solo durante la tarea en curso, y `invalidar()` la limpia a mano si hace falta.

**API:**
- `consulta(fuente, f)` aplica sola los filtros de sucursal, período, búsqueda y cualquier clave de `f` que coincida con un campo de la fuente. Luego se encadena:
  - `.donde()` y `.periodo('actual' | 'anterior' | 'anioAnterior' | 'todo' | {meses:n})`.
  - `.agruparPor(campo | 'mes' | 'semana' | 'dia')` y `.separarPor(campo)`.
  - Un resultado: `.sumar`, `.contar`, `.promedio`, `.contarDistintos`, `.agregar(fn)` o `.filas()`.
  - `.ordenar()` y `.top(n)`.
- **Resultados:** un número, `{etiquetas, valores, claves}` o `{etiquetas, claves, series}`. Las `claves` guardan el valor crudo para usarlo en `alClic`.
- **Orden de las dimensiones:** meses cronológicos y completos; línea, sucursal y estado en orden de negocio; el resto alfabético; los vacíos salen como «Sin dato».
- `desdeFiltrosGlobales(GlobalFilters.getState(), extra)` arma `f` a partir de la barra superior.

**Lógica copiada del Dashboard antiguo** (se retira en la Etapa 3):
- `getPeriodRanges` e `inRange`, a `periodos.js`.
- `mapOtToLineaNegocio`, `getAllRevenueEntries`, `mapDocLine`, `calcItemsTotal` y la regla de «por vencer», a `hechos.js`.
- Las agregaciones de KPI, serie, mezcla, ranking, nuevos/recurrentes, embudo y alertas, a `selectores/crecimiento.js`.
- Desde Bodega, no desde el Dashboard: los umbrales de `getStockEstado`.

**Validación:** se comparó contra una copia literal de las funciones del Dashboard.
- KPI, serie mensual y acumulada, mezcla, ranking, nuevos/recurrentes y embudo: 100 combinaciones cada uno (sucursal × período × línea), sin diferencias.
- Alertas: 20 combinaciones, sin diferencias.
- Fuente `ingresos` contra `getAllRevenueEntries`: idéntica fila a fila.
- 4 cifras de Ventas y Operaciones revisadas a mano contra los datos crudos: coinciden.

El archivo temporal de validación ya se borró.

**Métricas sin calcular:** ninguna, todas salen de campos existentes. «Ventas por vendedor» usa el monto de las cotizaciones aprobadas.

## Hecho en la Etapa 3 (2026-12-12)

Lo ejecutó un subagente.

**Archivos nuevos:**
- `js/core/paleta.js`
- `js/dashboards/registro.js`, `motor.js` y `crecimiento.js`
- `js/dashboards/widgets/`: `index.js` (documenta el contrato de un widget), `comun.js` (utilidades compartidas) y los widgets `kpi`, `meta`, `linea`, `barras`, `dona`, `embudo`, `ranking` y `alertas`

**Archivo borrado:** `js/modulos/dashboard.js`.

**Archivos modificados:**
- `index.html`: se quitaron el botón del menú y `section-dashboard`, porque ahora se generan.
- `main.js`: llama a `iniciarDashboards()`.
- `navegacion.js`: maneja los clics del menú por delegación.
- `css/dashboards.css`: se agregaron `.dash-cuerpo.is-loading` y `.dash-embudo-cuerpo`, equivalentes a dos reglas antiguas escritas por id.

**Cómo se arma un dashboard.** Cada dashboard es un objeto con estos campos:
- `id`, `menu` (texto del menú y de la topbar), `titulo` (el `h2`), `icono` y `usaBusqueda`.
- `filtros: [{ campo, etiqueta, opciones | 'auto' }]`. El motor crea el select, el botón «Quitar filtro» y el texto del subtítulo, y pone el valor en `f[campo]`.
- `acciones` (botones del encabezado) y `vacio` (cuándo mostrar el estado vacío).
- `filas`. Cada widget lleva `tipo`, `titulo`, `ayuda`, `ancho`, `datos: (f, { estado, una })`, `alClic: (item, nav)` y `enlace`. Los widgets propios de cada tipo se describen en `widgets/index.js` y en el informe de la etapa.

**Grilla.** Se calcula sola a partir de la suma de los anchos de cada fila: 4 → `grid-4`; 2+1 → `grid-charts`; 2 → `dash-panels-grid`. Otras sumas usan una grilla en línea.

**Navegación desde un widget.** `nav` trae `ir(seccion, { idControl: valor })`, `filtrar` y `filtrarGlobal`.

**Registro.** Cada dashboard es una línea `import x from './x.js'; DASHBOARDS.push(x);`, y el orden de las líneas es el del menú. El primero es la sección activa al cargar.

**Verificación contra `c0c7090`: idéntico.** Se compararon:
- Las 100 combinaciones de sucursal × período × línea: texto, datos de los gráficos y estilos con posición de 475 elementos.
- Píxeles de los gráficos y capturas.
- Controles, `alClic` y las 6 alertas.
- Estado vacío, sidebar colapsado y vista móvil.
- Las secciones del CRM.

No hubo errores en consola.

**Prueba de extensibilidad.** Un dashboard de prueba con un filtro propio y 2 widgets funcionó tocando solo 1 archivo nuevo y 1 línea del registro, y después se quitó. Esa prueba destapó un error de la grilla con filas 1+2, que quedó corregido.

**Notas:**
- `GlobalFilters` sigue arrancando con `activeSection: 'dashboard'`, aunque ya no existe una sección con ese id. El motor activa el primer dashboard del registro.
- Los colores por estado (de OT y de cotización) los definió el subagente. Se revisan en las Etapas 4 y 5.
- Los `window.get*` de Bodega ya no tienen consumidores. Se pueden retirar en la Etapa 6.

**Bugs heredados que se replicaron:**
- La meta por sucursal dice en su ayuda que al hacer clic se filtra, pero no tiene acción de clic.
- Si se sale de la sección dentro de los 110 ms del render, al volver puede mostrar datos viejos.
- En el gráfico de evolución, cualquier clic filtra por la primera línea visible, porque usa `mode: 'index'`.

## Hecho en las Etapas 4 y 5 (2026-12-12)

Dos subagentes trabajaron en paralelo. Cada uno tocó solo su archivo y una línea de `registro.js` (git muestra exactamente esos 3 cambios). Con eso queda demostrada la meta de «1 archivo + 1 línea». El menú queda en este orden: Dashboard, Ventas, Operaciones y luego el CRM.

**Ventas** (`js/dashboards/ventas.js`, título «Desempeño Comercial»):
- **KPI:** ingresos vs. meta, ticket promedio, conversión y ciclo de venta.
- **Tendencia:** ingresos vs. meta mensual e ingresos por línea apilados.
- **Pipeline:** embudo y cotizaciones por vencer.
- **Equipo:** ventas por vendedor y motivos de rechazo.
- **Clientes y cobranza:** top clientes, clientes nuevos vs. recurrentes y cartera por cobrar.
- **Filtros propios:** Vendedor y Línea.
- **Casos especiales:**
  - Con un filtro propio activo se oculta la meta, porque está definida por sucursal.
  - La cartera aplica el vendedor a través del vendedor del cliente.
  - La línea no se aplica a la cartera, y el título lo indica.

**Operaciones** (`js/dashboards/operaciones.js`):
- **KPI:** OT abiertas, atrasadas, duración promedio y horas.
- **Flujo:** backlog por semana y OT por estado.
- **Carga:** tabla de carga por responsable.
- **Mezcla y detalle:** OT por tipo, por origen y prioridad, margen por línea y «Atención requerida» (incidencias, conflictos, pausas y stock).
- **Filtros propios:** Responsable y Tipo de servicio.
- **Período:** algunas cifras son una foto de hoy y otras dependen del período elegido. La ayuda (i) de cada widget indica cuál es cuál.

**Verificación:**
- Ventas: 200 combinaciones de filtros.
- Operaciones: todas las combinaciones de sucursal, período y filtros propios.
- Cifras contrastadas a mano contra los datos crudos.
- Todos los `alClic` probados.
- Crecimiento y el CRM, sin regresiones contra `98dff56`.

### Mejoras del kit propuestas por los subagentes

Son cambios en archivos compartidos que las Etapas 4 y 5 no aplicaron, a propósito. Muestran dónde el sistema todavía obliga a usar trucos dentro del config.

| # | Archivo | Cambio |
|---|---|---|
| K1 | `core/paleta.js` | Mapa de colores propio para los estados de OT, igual a los badges `.badge-ot-*`: Programada → primario, En ejecución → acento, En pausa → advertencia, Completada → verde, Cerrada/Facturada → texto secundario. Hoy Programada sale gris, y Completada y Cerrada salen del mismo verde. |
| K2 | `widgets/barras.js` | Opción para usar un solo color, y que el eje lleve «%» cuando `formato: 'pct'`. Hoy se fuerza con `claves: null`. |
| K3 | `motor.js` | Resolver como función cualquier opción del widget, por ejemplo `subtitulo`, no solo `titulo` y `ayuda`. |
| K4 | `widgets/kpi.js` | Opción `menorEsMejor` para invertir el color del chip, y valor «sin dato» (—) sin pasar a `formato: 'texto'`. |
| K5 | `widgets/embudo.js` y `dona.js` | Opción `vacio`: mostrar un mensaje cuando todo vale 0. |
| K6 | `widgets/linea.js` | Serie de referencia con nombre propio, como la meta, en vez de reutilizar el espacio de `anioAnterior`. |
| K7 | `selectores/ventas.js` y `crecimiento.js` | `getClientesNuevosVsRecurrentes` no aplica los filtros propios salvo `linea`. `getCicloVenta` no admite el período anterior. |
| K8 | Encabezado de widgets | Dos gráficos lado a lado quedan con el eje X desalineado unos 12 px cuando solo uno tiene controles. |

### K1–K8 aplicadas (2026-12-13)

El usuario las aprobó y las aplicó un subagente.

| # | Cambio |
|---|---|
| K1 | `colorDeEstado(estado, fuente)` en `paleta.js`: cada fuente (ots, cotizaciones, facturas, inventario) tiene su mapa de estados, alineado con sus badges. El widget elige el mapa con `estados: 'ots'`. |
| K2 | `barras`: `colores: 'uniforme'`. Los ejes de `barras` y `linea` usan el formato del widget (`pct`, `clp`, `numero`, `dias`, `horas`). |
| K3 | Cualquier opción de un widget puede ser una función `(f, datos, { estado }) => valor`. Se exceptúan `tipo`, `datos`, `alClic`, `enlace`, `ancho` y `controles`. |
| K4 | `kpi`: `menorEsMejor: true`. Con valor `null` muestra «—». Formatos nuevos: `horas` y `dias` en es-CL. |
| K5 | Opción `vacio: true | 'texto'` en `embudo`, `dona`, `barras`, `linea` y en `ranking` estilo tabla. Viene desactivada por defecto. |
| K6 | `linea`: los datos aceptan `referencia: { nombre, valores }`, que se dibuja como línea punteada. |
| K7 | `getClientesNuevosVsRecurrentes` aplica todos los filtros. `getCicloVenta(f, cual)`. Selectores nuevos en `ventas.js`: ticket, conversión y ciclo mensual, desempeño por vendedor y monto por motivo de rechazo. |
| K8 | El motor iguala la altura de los encabezados de los gráficos que quedan en la misma fila visual y la recalcula al cambiar el ancho. |

Ventas y Operaciones ya no usan trucos: los reemplazaron las opciones nuevas y los selectores.

**Verificación:**
- **Crecimiento:** idéntico en 100 combinaciones. La única diferencia es la que causa K8 a 1440 px: la fila 3 queda alineada y es 53 px más alta.
- **Ventas y Operaciones:** mismas cifras. Solo cambian a propósito los colores de estado, los mensajes de vacío, los subtítulos y los ejes con unidad.
- **CRM:** sin cambios.

**Bug de la Etapa 4, que es código nuevo y no heredado del original:** en Ventas, los dos gráficos de la fila 2 crecen unos 51 px en cada re-render. La causa es `.dash-canvas-lg { flex: 1 }` con leyendas de distinta altura. Se corrige en la Etapa 6.

## Hecho en la Etapa 6 (2026-12-13)

La ejecutó un subagente. Se comparó contra `8951ab4`.

**Bug de crecimiento de los gráficos, corregido en el kit:**
- **Causa:** el `<canvas>` de Chart.js aportaba al contenedor `.dash-canvas-lg` la altura del render anterior.
- **Alcance:** Ventas crecía unos 51 px por render. Operaciones también crecía, y Crecimiento saltaba 37 px una vez.
- **Solución:** `.dash-canvas-lg canvas { position: absolute; top: 0; left: 0; }` en `css/dashboards.css`. Ahora la altura queda estable después de 5 renders, en 1.440, 1.100 y 375 px.
- **Ajuste adicional:** `alinearEjes()`, en `motor.js`, alinea el eje X de los gráficos que quedan en la misma fila.

**Retiro:** se borraron `app.js` y `styles.css`. Ningún archivo los referencia.

**Limpiezas:**
- Se quitaron los 5 `window.get*` de Bodega, que no tenían consumidores.
- `GlobalFilters.activeSection` arranca en `null`.
- Los estilos de Bodega (sección 13) pasaron de `dashboards.css` al final de `crm.css`. Los estilos computados de 18 estados del CRM no cambiaron.

**Entregable:** `GUIA_DASHBOARDS.md` (1.424 líneas, 14 secciones). Sus ejemplos de código se probaron de verdad: el dashboard «Cobranza» completo, un ejemplo de cada widget y el esqueleto de widget nuevo. Después se borraron.

**Verificación:**
- Texto y datos idénticos en Crecimiento, Ventas, Operaciones y el CRM.
- La única diferencia de alturas es la que corrige el bug.
- Sin errores en consola.

**Sin probar:**
- Ir de un dashboard a otro con `nav.ir`.
- Algunas limitaciones de la sección 14 de la guía. Salen de leer el código y no se reprodujeron.

**Prueba ciega de la guía (2026-12-13).** Un subagente leyó solo `GUIA_DASHBOARDS.md` y con eso:
- construyó un dashboard «Inventario y abastecimiento» completo, tocando 2 archivos;
- agregó un gráfico a Operaciones, tocando 1 archivo;
- terminó sin errores y revirtió todo después.

Encontró 12 vacíos en la guía. Otro subagente los corrigió verificando contra el código, y la guía quedó en 1.569 líneas.

**Defectos del motor que destapó la prueba** (código nuevo, no heredado):
- **`nav.ir` hacia un dashboard aplicaba solo el último control.** Corregido el 2026-12-13 en `motor.js`:
  - Cada filtro de dashboard que se pasa en `controles` se aplica de una vez a su select y a su filtro, sin disparar eventos.
  - El dashboard de destino se dibuja una sola vez. Si el filtro es de otro dashboard, ese dashboard queda listo para dibujarse cuando se abra.
  - Un valor fuera de las opciones se aplica como `'todas'`.
  - Los controles del CRM siguen igual que antes. Un recorrido de 42 pasos da el mismo resultado que en `f290ef6`.
  - La guía se actualizó en §7.4 y §14.
- **Desborde en móvil.** Una tabla de 5 columnas en una fila de 2 columnas se sale de la pantalla de 375 px. Viene del CSS heredado (`1fr` en lugar de `minmax(0, 1fr)`).

**Pendiente:** pasar Chart.js y Lucide a `vendor/`. Se hará cuando el usuario apruebe la descarga.

### Bugs heredados que vieron las Etapas 4 y 5 (no corregidos)

- En móvil, `.grid-charts` y `.dash-panels-grid` usan `1fr` en lugar de `minmax(0, 1fr)`. Una tabla ancha desborda la pantalla de 375 px, y ya le pasa al ranking de Crecimiento.
- Órdenes no tiene filtros por incidencias, conflicto, prioridad ni origen, así que algunos `alClic` llevan a la lista sin poder filtrar exacto.
- Al llegar a Bodega con `filterBodEstado` no se activa la pestaña «Stock».
- Órdenes aplica el período global, así que al llegar desde una «foto de hoy» (backlog, atrasadas) se ocultan las OT abiertas que empezaron fuera del período.
- Los datos de prueba asignan horas también a las OT programadas.
- `duracionDias` da 0 para una OT de un solo día.
- Al navegar a Cotizaciones, el filtro de estado queda puesto hasta que el usuario lo cambie.

## Bugs detectados en el código existente (no corregidos)

1. `getRotacionInventario` (Bodega) tiene un mínimo de 0,8 (`Math.max(0.8, …)`), así que hoy muestra «0,8x» aunque el valor real sea menor. Además ignora la sucursal.
2. «OT completadas a tiempo» siempre da 100%, porque `fechaTerminoReal` es una copia de `fechaTermino`.
3. El estado de las facturas está fijo en los datos: registrar un pago no lo cambia. Tampoco hay fecha de vencimiento, así que «Vencida» no depende de la fecha.
4. La vigencia no se calcula igual en dos lugares: el Dashboard usa `vigenciaDias || 15` y `CotizacionesModule.getVigenciaInfo` no usa ese valor por defecto.
5. Las alertas filtran las OT por `ot.sucursal` y las facturas por la sucursal del cliente. Hoy no cambia nada, porque todas las OT tienen sucursal.
6. `aggregateRange` usa `Math.max(0, …)` en la utilidad, así que un margen negativo se muestra como 0.
7. El embudo cuenta las cotizaciones «Vencida» como emitidas pero no como pendientes. Puede ser intencional.

## Archivos tocados

- `frontend_library/.gitignore` (nuevo)
- `frontend_library/bi/instalaciones/MIGRACION.md` (nuevo)

## Pendiente

- Etapas 1 a 6. El plan quedó acordado el 2026-12-12; cada etapa parte cuando el usuario la pide.
- Al retomar en otro chat: leer este archivo y contrastar con `git status` y `git log`.

## Bugs detectados

Ver «Bugs detectados en el código existente», más arriba. Un bug existente se anota y no se corrige durante la migración.
