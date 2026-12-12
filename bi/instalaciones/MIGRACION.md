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
- El tag `pre-migracion` apunta a `7d9b7a8`, antes del `.gitignore` y de este archivo.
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
| 2 | **Capa de datos.** `hechos.js`, `consulta.js` y `selectores/`. Se valida en la consola comparando cifras contra las funciones del Dashboard actual (`getIngresos`, `getEmbudoComercial`, etc.). | Pendiente |
| 3 | **Motor, widgets y registro.** Reconstruir «Crecimiento» desde su config, generar el menú desde el registro y comparar con capturas de antes. | Pendiente |
| 4 | Dashboard **Ventas**. | Pendiente |
| 5 | Dashboard **Operaciones**. | Pendiente |
| 6 | Retirar `app.js` y `styles.css` originales y escribir `GUIA_DASHBOARDS.md` (ver abajo). | Pendiente |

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

## Archivos tocados

- `frontend_library/.gitignore` (nuevo)
- `frontend_library/bi/instalaciones/MIGRACION.md` (nuevo)

## Pendiente

- Etapas 1 a 6. El plan quedó acordado el 2026-12-12; cada etapa parte cuando el usuario la pide.
- Al retomar en otro chat: leer este archivo y contrastar con `git status` y `git log`.

## Bugs detectados

Ninguno. No se revisó la lógica de la maqueta en esta etapa; un bug existente se anota aquí y no se corrige durante la migración.
