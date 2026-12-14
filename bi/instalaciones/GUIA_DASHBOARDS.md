# Guía para agregar gráficos y dashboards

Esta guía basta para agregar gráficos y dashboards a la maqueta sin leer el código. Está verificada contra el código actual de `bi/instalaciones`. Si algo de aquí no coincide con el código, manda el código: avisa la diferencia.

## Índice

1. [Qué es la maqueta y cómo se prueba](#1-qué-es-la-maqueta-y-cómo-se-prueba)
2. [Mapa de carpetas](#2-mapa-de-carpetas)
3. [Fuentes de datos](#3-fuentes-de-datos) (3.5 inventario y estado de stock · [3.6 lo que no hay: compras y movimientos](#36-lo-que-no-hay-compras-y-movimientos-de-bodega))
4. [Filtros](#4-filtros) (4.2 incluye los campos con el mismo nombre en varias fuentes)
5. [API de `consulta`](#5-api-de-consulta)
6. [Selectores disponibles](#6-selectores-disponibles)
7. [Config de un dashboard](#7-config-de-un-dashboard) (7.4 incluye los controles del CRM y los filtros de los dashboards que fija `nav.ir`, varios en una sola llamada)
8. [Catálogo de widgets](#8-catálogo-de-widgets)
9. [Colores](#9-colores)
10. [Reglas](#10-reglas)
11. [Recetas paso a paso](#11-recetas-paso-a-paso)
12. [Dashboard de ejemplo completo](#12-dashboard-de-ejemplo-completo)
13. [Cómo verificar](#13-cómo-verificar)
14. [Limitaciones conocidas](#14-limitaciones-conocidas)

---

## 1. Qué es la maqueta y cómo se prueba

Es una maqueta de sistema interno para una empresa chilena de servicios de agua (pozos, bombas, instalación y mantención de equipos, venta de productos). Tiene:

- **CRM:** Clientes, Cotizaciones/Proyectos, Órdenes de Trabajo (OT) y Bodega/Inventario.
- **Dashboards de BI:** hoy son tres: «Dashboard» (crecimiento por línea de negocio), «Ventas» y «Operaciones». Se generan desde archivos de configuración.

No hay backend. Los datos de prueba viven en memoria (`js/data/`). Los módulos del CRM los modifican (por ejemplo, al crear una OT o registrar un pago) y los dashboards leen esos mismos arreglos, así que ven los cambios hasta que se recarga la página. Al recargar todo vuelve a los datos de prueba.

Es HTML, CSS y JavaScript plano, con módulos ES (`<script type="module">`). No hay build, frameworks ni `npm`.

**Cómo se prueba.** Hace falta un servidor HTTP, porque los módulos ES no cargan si se abre `index.html` con doble clic (`file://`). Cualquiera de estas dos sirve:

- **Live Server** (VS Code), abierto sobre la carpeta `frontend_library`.
- **Python**, desde la carpeta `frontend_library`:

  ```
  python -m http.server 5500
  ```

Luego abre `http://localhost:5500/bi/instalaciones/`.

Chart.js, Lucide (íconos) y la fuente Inter se cargan desde CDN, así que hace falta internet.

La fecha de referencia es la del equipo: los períodos («Este mes», etc.), los atrasos y los vencimientos se calculan contra el día de hoy.

Qué se puede medir en el tiempo: ingresos, OT, cotizaciones y facturas tienen fecha. El inventario es solo una foto de hoy: no hay tendencias ni variaciones de stock, y no hay fuente de compras ni de movimientos de bodega (ver 3.6).

---

## 2. Mapa de carpetas

```
bi/instalaciones/
  index.html               layout, secciones del CRM y modales. El menú y las secciones de los dashboards se generan solos.
  GUIA_DASHBOARDS.md       esta guía
  MIGRACION.md             registro de la migración (lo mantiene el coordinador)
  css/
    base.css               variables de color (:root), tipografía
    layout.css             sidebar, topbar
    componentes.css        tarjetas, botones, badges, grillas (.grid-4, .grid-3, .grid-charts)
    crm.css                estilos del CRM (incluye Bodega)
    dashboards.css         estilos de los dashboards y sus widgets
  js/
    main.js                arranque
    core/                  formato (CLP, fechas, formatVariacion), filtros globales, navegación, paleta de colores
    data/                  datos de prueba (clientes, cotizaciones, OT, bodega, históricos, metas)
    datos/
      hechos.js            las 5 fuentes como filas planas
      consulta.js          API para filtrar, agrupar y sumar
      periodos.js          rangos de fechas de cada período
      selectores/          métricas ya armadas: crecimiento.js, ventas.js, operaciones.js
    modulos/               CRM: clientes, cotizaciones, ordenes, bodega
    dashboards/
      registro.js          lista ordenada de dashboards (1 línea por dashboard)
      motor.js             crea menú, sección, filtros y grilla, y re-renderiza
      crecimiento.js       config del dashboard «Dashboard»
      ventas.js            config del dashboard «Ventas»
      operaciones.js       config del dashboard «Operaciones»
      widgets/             un archivo por tipo de widget + index.js + comun.js
```

| Qué quieres hacer | Archivos que tocas |
|---|---|
| Agregar un gráfico a un dashboard | solo el config del dashboard (`js/dashboards/<id>.js`) |
| Crear un dashboard | 1 archivo nuevo `js/dashboards/<id>.js` y 1 línea en `js/dashboards/registro.js` |
| Métrica que no sale con `consulta` | el config y un selector en `js/datos/selectores/` |
| Tipo de gráfico nuevo | 1 archivo en `js/dashboards/widgets/` y 1 línea en `js/dashboards/widgets/index.js` |

**No se tocan** para sumar dashboards: `index.html`, `js/data/*`, `js/datos/hechos.js`, `js/datos/consulta.js`, `js/dashboards/motor.js`, los widgets existentes, `js/core/*`, `js/modulos/*` y los CSS.

---

## 3. Fuentes de datos

Hay 5 fuentes: `ingresos`, `ots`, `cotizaciones`, `facturas` e `inventario`. Cada una es una lista de filas planas (objetos). Se leen siempre con `consulta(fuente, f)` (sección 5). Las filas se arman al consultar, a partir de los datos vivos del CRM.

Convenciones:

- **Fechas:** objetos `Date` de JavaScript. En los ejemplos se escriben como `2026-12-08`.
- **Montos:** números enteros en pesos chilenos (CLP), sin decimales.
- **Sucursal:** siempre la clave: `'santiago'`, `'valparaiso'`, `'concepcion'` o `'laserena'`.
- **Línea de negocio** (`linea`): `'Excavación de pozos'`, `'Instalación de equipos'`, `'Mantención y reparación'` o `'Venta de productos'`.
- **Clientes** (`clienteId`): `'CLI-001'` a `'CLI-012'`. En `ingresos` también aparece `'MOSTRADOR'` (venta de mesón, sin cliente).
- **Vendedores:** `'Camila Fuentes'`, `'Marcelo Díaz'`, `'Ignacio Vera'`, `'Paula Araya'`.

**«Foto de hoy» vs. «del período».** El filtro de período se aplica solo, sobre el campo `fecha` de cada fila. Una cifra «del período» usa ese filtro, por ejemplo las OT que inician este mes. Una cifra que es una «foto de hoy» (OT abiertas, atrasadas, cotizaciones por vencer, saldo por cobrar, stock) debe ignorarlo con `.periodo('todo')`. `inventario` no tiene fecha: siempre es foto de hoy.

Fuentes con fecha (rango de los datos de prueba):

| Fuente | Campo `fecha` | Desde – hasta |
|---|---|---|
| `ingresos` | emisión del documento | enero 2025 – diciembre 2026 (24 meses) |
| `ots` | inicio programado | marzo – diciembre 2026 |
| `cotizaciones` | emisión | mayo – diciembre 2026 |
| `facturas` | emisión | marzo – diciembre 2026 |
| `inventario` | **no tiene** | foto de hoy |

Solo `ingresos` sirve para comparar con el año anterior: las otras fuentes empiezan en 2026 y sus variaciones «vs. año ant.» salen «Sin base».

### 3.1 `ingresos`

Lo mismo que suma el dashboard «Dashboard»: facturas de clientes (prorrateadas por OT), facturación histórica de servicios (24 meses) y ventas históricas de productos (24 meses). Hay unas 500 filas, desde enero de 2025 hasta diciembre de 2026.

| Campo | Tipo | Significado | Ejemplo |
|---|---|---|---|
| `fecha` | Date | fecha de emisión del documento | 2026-10-25 |
| `fechaTexto` | string | la misma fecha en texto | `'25-10-2026'` |
| `sucursal` | string | sucursal | `'santiago'` |
| `linea` | string | línea de negocio | `'Excavación de pozos'` |
| `clienteId` | string | cliente o `'MOSTRADOR'` | `'CLI-001'` |
| `clienteNombre` | string | nombre del cliente (`'Cliente mostrador'` para mesón) | `'Agrícola Valle del Maipo SpA'` |
| `vendedor` | string o null | vendedor asignado al cliente; `null` en mostrador | `'Camila Fuentes'` |
| `monto` | number | ingreso en CLP (si la factura cubre varias OT, la parte de esta OT) | 6800000 |
| `costo` | number | costo estimado | 4352000 |
| `utilidad` | number | `monto − costo` (puede ser negativa) | 2448000 |
| `historico` | boolean | `true` si viene de los históricos generados | false |
| `origen` | string | `'Factura'`, `'Facturación histórica'` o `'Venta histórica'` | `'Factura'` |
| `documentoId` | string | id del documento. Una factura con varias OT da varias filas con el mismo id | `'FAC-1042'` |
| `otId` | string o null | OT asociada (solo facturas con OT) | `'OT-2026-0288'` |

Filtros que aplica: sucursal, período (por `fecha`), búsqueda (en `clienteNombre`, `documentoId` y `vendedor`) y cualquier filtro propio cuyo nombre sea un campo de esta tabla (`linea`, `vendedor`, `clienteId`, `origen`…).

### 3.2 `ots`

Todas las órdenes de trabajo de todos los clientes (unas 50, de marzo a diciembre de 2026).

| Campo | Tipo | Significado | Ejemplo |
|---|---|---|---|
| `id` | string | número de OT | `'OT-2026-0412'` |
| `fecha` | Date | inicio programado | 2026-12-08 |
| `fechaTermino` | Date | término programado (si falta, igual a `fecha`) | 2026-12-09 |
| `sucursal` | string | sucursal | `'santiago'` |
| `linea` | string | línea de negocio | `'Mantención y reparación'` |
| `clienteId` | string | cliente | `'CLI-001'` |
| `clienteNombre` | string | nombre del cliente | `'Agrícola Valle del Maipo SpA'` |
| `monto` | number | monto de la OT | 480000 |
| `estado` | string | `'Programada'`, `'En ejecución'`, `'En pausa'`, `'Completada'` o `'Cerrada/Facturada'` | `'Completada'` |
| `abierta` | boolean | no está Completada ni Cerrada/Facturada | false |
| `tipo` | string | texto libre del tipo de trabajo (17 valores distintos) | `'Mantención preventiva'` |
| `tipoServicio` | string | `'Excavación de pozos'`, `'Instalación de equipos'`, `'Mantención'`, `'Reparación'` o `'Venta de productos'` | `'Mantención'` |
| `categoria` | string | `'servicios'` o `'productos'` | `'servicios'` |
| `responsable` | string | técnico o persona a cargo (12 nombres) | `'Andrés Rojas'` |
| `prioridad` | string | `'Normal'` o `'Urgente'` | `'Normal'` |
| `origen` | string | `'Directa'`, `'Cotización'` o `'Proyecto'` | `'Directa'` |
| `atrasada` | boolean | abierta y con término programado anterior a hoy | false |
| `duracionDias` | number | días entre `fecha` y `fechaTermino` (0 si es el mismo día) | 1 |
| `horasTotales` | number | horas registradas en la OT | 8 |
| `numIncidencias` | number | cantidad de incidencias | 0 |
| `conIncidencias` | boolean | `numIncidencias > 0` | false |
| `tieneConflicto` | boolean | conflicto de recursos | false |
| `conIncidenciaOConflicto` | boolean | cualquiera de los dos | false |
| `fechaTerminoReal` | Date o null | término real. Es una copia de `fechaTermino`: no sirve para medir plazos | 2026-12-09 |
| `cotizacionId` | string o null | cotización o proyecto de origen | `'PRY-0001'` |
| `ubicacion` | string | lugar del trabajo | `'Fundo Santa Rosa - Pozo 1'` |

Responsables: Andrés Rojas, Camila Fuentes, Cristian Soto, Daniel Ruiz, Felipe Navarro, Héctor Gómez, Ignacio Vera, Luis Morales, Marcelo Díaz, Paula Araya, Pedro Alarcón, Rodrigo Pérez.

Filtros que aplica: sucursal, período (por `fecha`, el inicio programado), búsqueda (en `id`, `clienteNombre`, `tipo`, `responsable` y `ubicacion`) y los filtros propios con nombre de campo (`linea`, `responsable`, `tipoServicio`, `estado`, `prioridad`…).

Foto de hoy: `abierta`, `atrasada`, `estado` actual. Para contar «OT abiertas hoy» usa `.periodo('todo').donde('abierta', true)`.

### 3.3 `cotizaciones`

Cotizaciones y proyectos (14 documentos, de mayo a diciembre de 2026).

| Campo | Tipo | Significado | Ejemplo |
|---|---|---|---|
| `id` | string | `'COT-0001'` a `'COT-0010'`, `'PRY-0001'` a `'PRY-0004'` | `'COT-0001'` |
| `tipoDoc` | string | `'Cotización'` o `'Proyecto'` | `'Cotización'` |
| `fecha` | Date | igual a `fechaEmision` (la usa el filtro de período) | 2026-11-10 |
| `fechaEmision` | Date | fecha de emisión | 2026-11-10 |
| `sucursal` | string | sucursal | `'santiago'` |
| `linea` | string | línea de negocio | `'Instalación de equipos'` |
| `clienteId` | string | cliente | `'CLI-001'` |
| `clienteNombre` | string | nombre del cliente | `'Agrícola Valle del Maipo SpA'` |
| `vendedor` | string | vendedor | `'Camila Fuentes'` |
| `tipoServicio` | string | mismos 5 valores que en `ots` | `'Instalación de equipos'` |
| `estado` | string | `'Borrador'`, `'Enviada'`, `'En negociación'`, `'Aprobada'`, `'Rechazada'` o `'Vencida'` | `'Aprobada'` |
| `emitida` | boolean | estado distinto de Borrador | true |
| `monto` | number | total con descuentos e IVA (19 %) | 2890510 |
| `vigenciaDias` | number | 15, 20 o 30 | 15 |
| `fechaVencimiento` | Date | fin de la vigencia | 2026-11-25 |
| `diasParaVencer` | number | días desde hoy hasta el vencimiento (negativo = ya pasó) | -18 |
| `porVencer` | boolean | vence en menos de 7 días y no está Aprobada, Rechazada ni Vencida | false |
| `vencida` | boolean | estado Vencida, o vigencia pasada sin estar Aprobada ni Rechazada | false |
| `motivoRechazo` | string | texto libre; `''` si no hay | `'Cliente postergó reactivación de faena indefinidamente.'` |
| `fechaAprobacion` | Date o null | fecha en que pasó a Aprobada | 2026-11-15 |
| `diasHastaAprobacion` | number o null | días entre emisión y aprobación (mínimo 1) | 5 |

Filtros que aplica: sucursal, período (por fecha de emisión), búsqueda (en `id`, `clienteNombre`, `vendedor` y `tipoServicio`) y los filtros propios con nombre de campo (`linea`, `vendedor`, `tipoDoc`, `estado`, `tipoServicio`…).

Foto de hoy: `porVencer`, `vencida`, `diasParaVencer`.

### 3.4 `facturas`

Facturas de clientes (20).

| Campo | Tipo | Significado | Ejemplo |
|---|---|---|---|
| `id` | string | número de factura | `'FAC-1042'` |
| `fecha` | Date | fecha de emisión | 2026-10-25 |
| `sucursal` | string | sucursal del cliente | `'santiago'` |
| `clienteId` | string | cliente | `'CLI-001'` |
| `clienteNombre` | string | nombre del cliente | `'Agrícola Valle del Maipo SpA'` |
| `estado` | string | `'Pagada'`, `'Parcial'`, `'Pendiente'` o `'Vencida'` | `'Pagada'` |
| `monto` | number | total facturado | 6800000 |
| `pagado` | number | pagos registrados | 6800000 |
| `saldo` | number | `monto − pagado` (mínimo 0) | 0 |
| `numOts` | number | OT que cubre (1 o 2) | 1 |

No tiene `linea` ni `vendedor`: los filtros con esos nombres no la afectan. Filtros que aplica: sucursal, período (por emisión), búsqueda (en `id` y `clienteNombre`) y filtros propios con nombre de campo (`estado`, `clienteId`…).

Foto de hoy: `saldo` (cartera por cobrar). Usa `.periodo('todo')`.

### 3.5 `inventario`

Un registro por producto (45), visto desde la sucursal del filtro. Con `'todas'` se suma el stock de las 4 bodegas y el mínimo se multiplica por 4. La sucursal cambia los números, no qué productos aparecen. No tiene fecha: el período no la afecta.

| Campo | Tipo | Significado | Ejemplo |
|---|---|---|---|
| `id` | string | código | `'PROD-01'` |
| `nombre` | string | nombre | `'Bomba sumergible Pedrollo 7.5 HP'` |
| `categoria` | string | ver lista abajo | `'Bombas'` |
| `unidad` | string | `'un'`, `'m'` o `'saco'` | `'un'` |
| `proveedorId` | string | `'PRV-01'` a `'PRV-08'` (solo el código: la fuente no trae el nombre del proveedor) | `'PRV-01'` |
| `bodega` | string | vista usada: `'todas'` o la sucursal | `'todas'` |
| `fisico` | number | stock físico, en la `unidad` del producto | 12 |
| `reservado` | number | reservado para cotizaciones, proyectos y OT | 0 |
| `disponible` | number | `fisico − reservado` | 12 |
| `minimo` | number | stock mínimo (× 4 con `'todas'`) | 12 |
| `costo` | number | costo unitario | 810000 |
| `precio` | number | precio de venta unitario | 1180000 |
| `valorInventario` | number | `fisico × costo` | 9720000 |
| `estadoStock` | string | `'Sin stock'`, `'Crítico'`, `'Bajo'` u `'OK'` (reglas abajo) | `'OK'` |
| `enQuiebre` | boolean | `disponible <= 0` (= `estadoStock === 'Sin stock'`) | false |
| `bajoMinimo` | boolean | `0 < disponible < minimo` (= `'Crítico'` o `'Bajo'`) | false |

Categorías: Bombas, Cables sumergibles, Cañerías y fittings, Consumibles de perforación, Estanques y acumuladores, Filtros y tratamiento, Tableros y eléctrico, Tuberías de ademe/entubado, Válvulas. (Ojo: `categoria` de `ots` es otra cosa, ver 4.2.)

**Estado de stock.** Se calcula con `disponible` y `minimo`, igual que Bodega:

| `estadoStock` | Regla | `enQuiebre` | `bajoMinimo` |
|---|---|---|---|
| `'Sin stock'` | `disponible <= 0` | true | false |
| `'Crítico'` | `disponible < minimo × 0,5` | false | true |
| `'Bajo'` | `disponible < minimo` | false | true |
| `'OK'` | el resto | false | false |

Los tres campos son coherentes siempre (comprobado en las 5 vistas de sucursal). «Bajo el mínimo» de Bodega (`bajoMinimo`) incluye los críticos; si quieres solo los «Bajo», filtra por `estadoStock`. Con `'todas'`, los datos de prueba dan 2 sin stock, 7 críticos, 6 bajos y 30 OK.

**Unidades.** `fisico`, `reservado`, `disponible` y `minimo` están en la unidad de cada producto: `'un'` (40 productos), `'m'` (2 cables) o `'saco'` (3). No los sumes entre productos («3 bombas + 260 m de cable» no significa nada). Para totales usa montos: `valorInventario` (ya es `fisico × costo`) o calcula con `.agregar((filas) => filas.reduce((s, p) => s + Math.max(0, p.disponible) * p.costo, 0))` (o `× precio` para valor de venta). Contar productos (`.contar()`) sí se puede.

**Proveedores.** Solo existe `proveedorId` (`'PRV-01'` a `'PRV-08'`, todos con productos). El nombre vive en el módulo Bodega y no está en la fuente: muestra el código o propón el campo (regla 10.1). El filtro `filterBodProveedor` de Bodega usa esos mismos códigos.

Filtros que aplica: sucursal (de la forma descrita), búsqueda (en `id`, `nombre` y `categoria`) y filtros propios con nombre de campo (`categoria`, `estadoStock`, `proveedorId`…). El período no la afecta.

### 3.6 Lo que no hay: compras y movimientos de bodega

No hay fuente de compras, órdenes de compra, movimientos, traspasos ni reservas. Con las 5 fuentes no se puede medir consumo, entradas, rotación por producto ni la evolución del stock.

Los datos existen en `js/data/bodega.js` (los usa el módulo Bodega), con fecha:

| Arreglo | Qué tiene |
|---|---|
| `BODEGA_MOVIMIENTOS` | ~80 movimientos de los últimos ~85 días: `fecha` (texto `dd-mm-aaaa`), `tipo` (`'Entrada por compra'`, `'Salida por OT'`, `'Salida por venta'`, `'Ajuste'`, `'Devolución'`, `'Traspaso salida'`, `'Traspaso entrada'`), `productoId`, `bodega`, `cantidad` (negativa en salidas), `documentoId`, `usuario` |
| `BODEGA_OCS` | 10 órdenes de compra: `fecha`, `proveedorId`, `bodega`, `estado` (`'Borrador'`, `'Enviada'`, `'Recibida parcial'`, `'Recibida'`) e `items` con `cantidad`, `recibida` y `costoUnitario` |
| `BODEGA_TRASPASOS`, `BODEGA_RESERVAS` | 2 traspasos y 6 reservas |
| `BODEGA_PROVEEDORES` | los 8 proveedores con su `nombre` |

Un config o un selector no puede leerlos (regla 10.1 y receta 11.3). Si el dashboard lo necesita, **propón** una fuente nueva en `js/datos/hechos.js` (por ejemplo `'movimientos'` o `'compras'`) que solo lea y aplane esos arreglos, sin agregar campos a `js/data/*`: una fila por movimiento o por línea de OC, con `fecha` como `Date`, `sucursal` = `bodega` y montos `cantidad × costo`. Explica qué métrica habilita y no la crees sin que te lo pidan: `hechos.js` está entre los archivos que no se tocan para sumar un dashboard.

---

## 4. Filtros

Todo widget recibe un objeto `f` con los filtros vigentes:

```js
f = {
  sucursal: 'todas',      // 'todas' | 'santiago' | 'valparaiso' | 'concepcion' | 'laserena'
  periodo: 'mes-actual',  // 'mes-actual' | 'mes-anterior' | 'trimestre' | 'anio'
  busqueda: '',           // texto del buscador de la barra superior ('' si el dashboard no lo usa)
  // ...un campo por cada filtro propio del dashboard, p. ej. vendedor: 'todas'
}
```

Basta con pasar `f` a `consulta(fuente, f)`: aplica todo sola.

### 4.1 Filtros globales (barra superior)

| Clave en `f` | Valores | Qué hace |
|---|---|---|
| `sucursal` | `'todas'`, `'santiago'`, `'valparaiso'`, `'concepcion'`, `'laserena'` | filtra filas por `sucursal` (en `inventario`, cambia el stock que se ve) |
| `periodo` | `'mes-actual'` (Este mes), `'mes-anterior'` (Mes anterior), `'trimestre'` (los últimos 3 meses, incluido el actual), `'anio'` (enero hasta el mes actual) | filtra por `fecha` |
| `busqueda` | texto | busca sin distinguir mayúsculas ni tildes en los campos de texto de cada fuente (ver sección 3) |

`busqueda` solo llega con texto si el dashboard tiene `usaBusqueda: true` (es el valor por defecto). Los tres dashboards actuales usan `usaBusqueda: false`: con `false`, `f.busqueda` siempre vale `''` y escribir en el buscador no re-renderiza el dashboard. Úsalo en `false` si las cifras dejarían de ser comparables (cada fuente busca en campos distintos).

Cada período tiene tres rangos. `consulta` elige cuál con `.periodo()`:

| Período | `'actual'` | `'anterior'` | `'anioAnterior'` |
|---|---|---|---|
| `mes-actual` | mes en curso | mes pasado | mismo mes, un año antes |
| `mes-anterior` | mes pasado | el mes previo a ese | mes pasado, un año antes |
| `trimestre` | últimos 3 meses (incluye el actual) | los 3 meses previos | mismos 3 meses, un año antes |
| `anio` | enero a mes actual | enero a mes actual del año pasado | igual que `'anterior'` |

### 4.2 Filtros propios de un dashboard

Se declaran en el config, en `filtros`. El motor crea un `<select>` en el encabezado, el botón «Quitar filtro» y el texto del subtítulo («Mostrando: Este mes · Todas las sucursales · Vendedor: Camila Fuentes»).

```js
filtros: [
  // Opciones fijas (texto = valor)
  { campo: 'linea', etiqueta: 'Línea de negocio', etiquetaCorta: 'Línea',
    opciones: ['Excavación de pozos', 'Instalación de equipos', 'Mantención y reparación', 'Venta de productos'] },
  // Opciones con valor y etiqueta distintos
  { campo: 'tipoDoc', etiqueta: 'Documento', opciones: [{ valor: 'Cotización', etiqueta: 'Cotizaciones' }, { valor: 'Proyecto', etiqueta: 'Proyectos' }] },
  // Opciones automáticas: los valores del campo en esa fuente (todas las fechas)
  { campo: 'responsable', etiqueta: 'Responsable', opciones: 'auto', fuente: 'ots', todas: 'Todos' },
],
```

| Propiedad | Obligatoria | Qué es |
|---|---|---|
| `campo` | sí | clave que tendrá en `f`. Si coincide con un campo de una fuente, `consulta` filtra esa fuente sola |
| `etiqueta` | sí | texto junto al select |
| `etiquetaCorta` | no | texto en el subtítulo (por defecto `etiqueta`) |
| `opciones` | sí | arreglo de textos, arreglo de `{ valor, etiqueta }` o `'auto'` |
| `fuente` | con `'auto'` | fuente de donde salen los valores. Sin ella, el arranque de todos los dashboards falla |
| `todas` | no | texto de la opción «sin filtro» (por defecto `'Todas'`) |

Cómo llega en `f`: `f[campo]` vale `'todas'` cuando no hay filtro (aunque el texto diga «Todos») o el valor elegido, siempre como **texto**. `consulta` ignora `'todas'`, `'todos'`, `''`, `null` y `undefined`.

Con `opciones: 'auto'` las opciones son los valores distintos del campo en toda la fuente, en el mismo orden que usa `agruparPor` (sección 5.4). Si hay filas sin valor aparece la opción «Sin dato».

Cuidados:

- El filtro se aplica a **todas** las fuentes que tengan un campo con ese nombre, aunque signifique otra cosa (tabla de abajo).
- Si una fuente no tiene el campo, el filtro no la afecta. Avísalo en el título o la ayuda del widget (como hace Operaciones con el margen).
- Solo funciona con campos de texto. El select entrega texto, así que un campo booleano o numérico (`atrasada`, `vigenciaDias`) nunca coincide.

**Campos con el mismo nombre en varias fuentes.** Un filtro propio con uno de estos nombres filtra todas las fuentes de la fila:

| Campo | Fuentes y significado | Riesgo con un filtro propio |
|---|---|---|
| `categoria` | `ots`: `'servicios'` o `'productos'`. `inventario`: categoría de producto (`'Bombas'`…) | **significado distinto**: con `categoria: 'Bombas'`, `ots` queda en 0; con `'servicios'`, `inventario` queda vacío |
| `estado` | `ots`: 5 estados de OT. `cotizaciones`: 6 estados. `facturas`: 4 estados. `'Vencida'` existe en cotizaciones y facturas | **significado distinto**: un filtro de estado de OT deja en 0 cotizaciones y facturas |
| `origen` | `ingresos`: `'Factura'`, `'Facturación histórica'`, `'Venta histórica'`. `ots`: `'Directa'`, `'Cotización'`, `'Proyecto'` | **significado distinto**: deja la otra fuente en 0 |
| `costo` | `ingresos`: costo estimado de la fila (CLP). `inventario`: costo unitario del producto | no se filtra (numérico), pero no son comparables |
| `monto` | `ingresos`: parte de la factura; `ots`: monto de la OT; `cotizaciones`: total con IVA; `facturas`: total facturado | no se filtra; no sumes montos de fuentes distintas como si fueran lo mismo |
| `id` | `ots`, `cotizaciones`, `facturas`, `inventario`: el código propio de cada una | cada fuente tiene sus códigos: un filtro por `id` deja las demás en 0 |
| `fecha` | `ingresos`, `facturas`, `cotizaciones`: emisión. `ots`: inicio programado | no se filtra con un select (es `Date`) |
| `tipoServicio` | `ots` y `cotizaciones`: los mismos 5 valores | mismo significado: filtra las dos (es lo que suele quererse) |
| `linea` | `ingresos`, `ots`, `cotizaciones`: las mismas 4 líneas, derivadas de la OT o del tipo de servicio | mismo significado. `facturas` no la tiene |
| `vendedor` | `ingresos`: vendedor **del cliente** (`null` en mostrador). `cotizaciones`: vendedor **de la cotización** | hoy coinciden en los datos de prueba, pero son conceptos distintos. `facturas` no lo tiene |
| `sucursal` | `ingresos` y `ots`: la de la OT (o del cliente). `cotizaciones`: la del documento. `facturas`: **la del cliente**. `inventario`: la bodega vista | es el filtro global; hoy coinciden en los datos de prueba |
| `clienteId`, `clienteNombre` | `ingresos`, `ots`, `cotizaciones`, `facturas` | mismo significado |

**Neutralizar un filtro propio en una consulta.** Si un widget no debe responder a un filtro propio, pásale `f` con esa clave en `'todas'`:

```js
// Dashboard con filtro propio 'categoria' (de inventario): el widget de OT no debe filtrarse
datos: (f) => consulta('ots', { ...f, categoria: 'todas' }).agruparPor('estado').contar(),

// Filtro 'estado' pensado para facturas, en un widget de OT
datos: (f) => consulta('ots', { ...f, estado: 'todas' }).periodo('todo').donde('abierta', true).contar(),
```

Avisa en la ayuda o el título que ese widget no usa el filtro (regla 10.6).

---

## 5. API de `consulta`

```js
import { consulta } from '../datos/consulta.js';   // desde js/dashboards/<id>.js
```

`consulta(fuente, f)` devuelve una consulta encadenable. Se agregan condiciones y al final se llama a un **terminal** que devuelve el resultado. Una fuente desconocida lanza un error.

### 5.1 Métodos encadenables

| Método | Qué hace |
|---|---|
| `.donde(campo, valor)` | filas con `fila[campo] === valor` (comparación exacta: no sirve para fechas) |
| `.donde(campo, [v1, v2])` | `fila[campo]` es cualquiera de los valores |
| `.donde(campo, (v, fila) => boolean)` | función sobre el valor del campo |
| `.donde((fila) => boolean)` | función sobre la fila completa |
| `.periodo(cual)` | qué rango de fechas usar (tabla abajo). Por defecto `'actual'` |
| `.agruparPor(campo)` | agrupa por un campo, o por tiempo: `'mes'`, `'semana'` o `'dia'` (derivados de `fecha`) |
| `.separarPor(campo)` | segunda dimensión: una serie por valor. Solo tiene efecto junto con `agruparPor` |
| `.ordenar('desc' \| 'asc')` | ordena los grupos por valor (por defecto `'desc'`) |
| `.top(n)` | primeros `n` grupos. Si no hubo `.ordenar()`, ordena `'desc'` |

Las condiciones se suman (todas deben cumplirse). Los `.donde()` se aplican después de los filtros de `f`.

Valores de `.periodo(cual)`:

| `cual` | Rango |
|---|---|
| `'actual'` | el período elegido en la barra superior |
| `'anterior'` | el período inmediatamente anterior (ver tabla de la sección 4.1) |
| `'anioAnterior'` | el mismo período, un año antes |
| `'todo'` | sin filtro de fecha |
| `{ meses: 12 }` | los 12 meses completos que terminan en el último mes del período elegido |
| `{ meses: 12, anioAnterior: true }` | esos mismos 12 meses, un año antes |
| `{ inicio: 'dd-mm-aaaa', fin: 'dd-mm-aaaa' }` | rango fijo (ambos días incluidos) |

Si `f` no trae `periodo`, se usa `'mes-actual'`. En fuentes sin fecha (`inventario`) el período no hace nada.

### 5.2 Terminales

| Terminal | Sin agrupar devuelve | Agrupado: valor de cada grupo |
|---|---|---|
| `.contar()` | número de filas | número de filas |
| `.sumar(campo)` | suma del campo | suma |
| `.promedio(campo)` | promedio, ignora `null`; 0 si no hay datos | promedio |
| `.contarDistintos(campo)` | cantidad de valores distintos (sin `null`) | ídem |
| `.agregar((filas) => número)` | lo que devuelva tu función | tu función aplicada a las filas de cada grupo |
| `.filas()` | arreglo de filas filtradas | — (ignora la agrupación) |

`.filas()` devuelve las filas compartidas del caché: **no las modifiques**. Para ordenar, copia primero: `.filas().slice().sort(...)`.

`.rango()` devuelve `{ start, end }` (dos `Date`) del rango que usaría la consulta, o `null` con `'todo'`.

### 5.3 Forma del resultado

```js
consulta('ots', f).contar()
// → 34

consulta('ingresos', f).agruparPor('sucursal').sumar('monto')
// → { etiquetas: ['Santiago', 'Valparaíso', 'Concepción', 'La Serena'],
//     valores:   [50400000, 29780000, 38615000, 20300000],
//     claves:    ['santiago', 'valparaiso', 'concepcion', 'laserena'] }

consulta('ots', f).agruparPor('origen').separarPor('prioridad').contar()
// → { etiquetas: ['Cotización', 'Directa', 'Proyecto'],
//     claves:    ['Cotización', 'Directa', 'Proyecto'],
//     series: [ { nombre: 'Normal',  clave: 'Normal',  valores: [6, 21, 3] },
//               { nombre: 'Urgente', clave: 'Urgente', valores: [0, 1, 3] } ] }
```

- `claves`: el valor crudo de cada grupo. Úsalas en `alClic` y para buscar un valor: `r.valores[r.claves.indexOf('santiago')]`.
- `etiquetas`: el texto para mostrar. Para `sucursal` es el nombre corto (`'Santiago'`); para `clienteId`, el nombre del cliente; para booleanos, `'Sí'`/`'No'`; para tiempo, `'Dic 26'` (mes), `'Sem 07-12'` (semana que empieza ese lunes) o `'07-12'` (día). Las claves de tiempo son `'2026-12'`, `'2026-12-07'` y `'2026-12-07'`.
- Los resultados agrupados también aceptan `.ordenar()` y `.top(n)` después del terminal: `consulta('ingresos', f).agruparPor('clienteId').sumar('monto').top(5)`.
- Grupos y `series` de los campos de orden de negocio (`linea`, `sucursal`, estados, `tipoServicio` de `ots`) vienen **completos**, con 0, aunque un `.donde()` los haya excluido. Cómo quitarlos: 5.4.

Estas formas son las que esperan los widgets `barras` y `linea` (sección 8).

### 5.4 Orden de los grupos y «Sin dato»

- **Tiempo** (`'mes'`, `'semana'`, `'dia'`): cronológico y completo, con 0 en los huecos. El tramo es el del período; con `.periodo('todo')` va de la fecha mínima a la máxima de las filas filtradas.
- **Orden de negocio**, con todos los valores aunque valgan 0:
  - `linea`: Excavación de pozos, Instalación de equipos, Mantención y reparación, Venta de productos.
  - `sucursal`: santiago, valparaiso, concepcion, laserena.
  - `estado` de `ots`: Programada, En ejecución, En pausa, Completada, Cerrada/Facturada.
  - `tipoServicio` de `ots`: Excavación de pozos, Instalación de equipos, Mantención, Reparación, Venta de productos. (En `cotizaciones`, `tipoServicio` va en el grupo «el resto».)
  - `estado` de `cotizaciones`: Borrador, Enviada, En negociación, Aprobada, Rechazada, Vencida.
  - `estado` de `facturas`: Pagada, Parcial, Pendiente, Vencida.
  - `estadoStock` de `inventario`: Sin stock, Crítico, Bajo, OK.
- **El resto**: solo los valores presentes, en orden alfabético de la etiqueta (números de menor a mayor; `'No'` antes que `'Sí'`).
- Valores vacíos (`null`, `undefined`, `''`) forman el grupo con clave y etiqueta `'Sin dato'`, siempre al final.

**Los campos de orden de negocio salen completos siempre**, también como `series` de `separarPor`, aunque un `.donde()` o un filtro (de `f`) los haya excluido: esas series llegan con todos sus valores en 0. Por ejemplo:

```js
consulta('ots', f).periodo('todo').donde('abierta', true).agruparPor('semana').separarPor('estado').contar()
// series: Programada, En ejecución, En pausa, Completada (todo 0), Cerrada/Facturada (todo 0)

consulta('ingresos', { ...f, linea: 'Venta de productos' }).agruparPor('mes').separarPor('linea').sumar('monto')
// series: las 4 líneas; solo 'Venta de productos' tiene valores
```

En un gráfico eso deja series vacías en la leyenda. Fíltralas por clave al devolver los datos:

```js
// Quitar las series que valen 0 en todo el tramo (Operaciones, backlog)
datos: (f) => {
  const r = consulta('ots', f).periodo('todo').donde('abierta', true).agruparPor('semana').separarPor('estado').contar();
  return { ...r, series: r.series.filter((s) => s.valores.some((v) => v > 0)) };
},

// Dejar solo series con ciertas claves (Ventas, con filtro de línea)
datos: (f) => {
  const r = consulta('ingresos', f).periodo({ meses: 12 }).agruparPor('mes').separarPor('linea').sumar('monto');
  return f.linea === 'todas' ? r : { ...r, series: r.series.filter((s) => s.clave === f.linea) };
},
```

Lo mismo con un agrupado simple (`claves`/`valores`): para quitar categorías, filtra los índices, como en el ejemplo de `dona` de 8.5 (`.filter((it) => it.valor > 0)`).

### 5.5 Otras utilidades

```js
import { formatVariacion } from '../core/formato.js';
formatVariacion(120, 100)
// → { pct: 20, label: '+20%', cls: 'delta-up', arrow: '▲' }
// base 0, null o undefined → { pct: null, label: 'Sin base', cls: 'delta-flat', arrow: '—' }
```

Es el formato que esperan las comparaciones de `kpi`, la variación de `dona` y de `embudo`, y la columna `'variacion'` de `ranking`.

```js
import { LINEAS_NEGOCIO_LIST } from '../datos/hechos.js';      // las 4 líneas, en orden
import { getPeriodRanges } from '../datos/periodos.js';
getPeriodRanges('trimestre').label        // 'Último trimestre' (texto del período)
getPeriodRanges('trimestre').monthsCount  // 3
```

---

## 6. Selectores disponibles

Un selector es una función `(f) => resultado` para métricas que no salen con una sola consulta. Están en `js/datos/selectores/`. Se importan desde el config:

```js
import { getTasaConversion } from '../datos/selectores/ventas.js';
```

Convenciones de las tablas:

- «Agrupado» = `{ etiquetas, valores, claves }` (sección 5.3). «Series» = `{ etiquetas, series: [{ nombre, valores }] }`.
- Todo campo es un **número** salvo que se diga otra cosa. «Arreglo» = lista de filas u objetos; «texto» = string.
- «variación» = un objeto de `formatVariacion` (`{ pct, label, cls, arrow }`, sección 5.5), no un número.
- «%» = número entero de 0 a 100 (o más), salvo que diga «1 decimal».
- Qué filtros de `f` usa cada selector va en la columna «Filtros». «Todos» = sucursal, período y cualquier filtro propio con nombre de campo de la fuente (sección 4.2).

### `selectores/ventas.js`

| Selector | Devuelve | Filtros | Sirve para |
|---|---|---|---|
| `getIngresosVsMeta(f)` | `{ ingresos, meta, pct, faltante }`: CLP, CLP, %, CLP. Meta = meta mensual de la sucursal × meses del período | todos | `kpi` |
| `getIngresosVsMetaMensual(f)` | series de 12 meses: `[{ nombre: 'Ingresos', valores }, { nombre: 'Meta', valores }]` (sin `clave`; la meta es la misma cada mes) | todos (la meta, solo sucursal) | `linea` (la meta como `referencia`) |
| `getTicketPromedio(f)` | `{ valor, anterior, variacion }`: CLP por documento (entero), CLP, variación | todos | `kpi` |
| `getTicketMensual(f, meses = 6)` | agrupado por mes (CLP sin redondear) | todos | tendencia de `kpi`, `linea`, `barras` |
| `getTasaConversion(f)` | `{ pct, aprobadas, emitidas, variacion }`: %, cantidad, cantidad, variación. `pct` es 0 sin emitidas | todos | `kpi` |
| `getConversionMensual(f, meses = 6)` | agrupado por mes (%) | todos | tendencia de `kpi` |
| `getCicloVenta(f, cual = 'actual')` | `{ dias, cotizaciones }`: días promedio hasta la aprobación (entero; 0 sin aprobadas) y cantidad. `cual` acepta cualquier valor de `.periodo()` | todos | `kpi` |
| `getCicloMensual(f, meses = 6)` | agrupado por mes (días, con decimales) | todos | tendencia de `kpi` |
| `getEmbudo(f)` | `{ countEmitidas, countNegociacion, countAprobadas, montoCotizado, montoNegociacion, montoAprobado, montoPendiente, conversionPct, pasoNegociacionPct, pasoAprobacionPct, diasPromedioCierre }`: cantidades, CLP, % y días (todos números) | todos | `embudo` |
| `getCotizacionesPorVencer(f)` | arreglo de filas de `cotizaciones` con `porVencer`, ordenadas por `diasParaVencer` (foto de hoy) | todos menos período | `ranking` |
| `getVentasPorVendedor(f)` | agrupado: monto aprobado por vendedor, ordenado | todos | `barras` |
| `getMotivosRechazo(f)` | agrupado: cantidad de rechazadas por motivo, ordenado (sin motivo → `'Sin dato'`) | todos | `barras`, `ranking` |
| `getMontoPorMotivoRechazo(f)` | agrupado: monto rechazado por motivo (orden alfabético) | todos | `barras` |
| `getVendedores()` | arreglo de textos: los vendedores de `cotizaciones` | ninguno | opciones de un filtro |
| `getDesempenoPorVendedor(f)` | arreglo `[{ vendedor, aprobado, aprobadas, emitidas, conversionPct, cicloDias, proporcion }]`: texto, CLP, cantidad, cantidad, % o `null`, días enteros o `null`, 0–100 respecto del primero. Con `f.vendedor`, solo ese | todos | `ranking` tabla |
| `getTopClientes(f, n = 5)` | agrupado por `clienteId`, los `n` con más ingresos (sin `'MOSTRADOR'`) | todos | `ranking`, `barras` |
| `vendedorDeCliente(id)` | texto (vendedor del cliente) o `null` | — | — |
| `getCarteraPorEstado(f)` | agrupado: saldo por estado de factura, con los 4 estados (`'Pagada'` siempre 0). Foto de hoy | todos menos período; `f.vendedor` se aplica por el vendedor del cliente (`facturas` no tiene vendedor) | `dona`, `barras` |
| `getClientesNuevosVsRecurrentes(f)` | el mismo de `crecimiento.js` (ver su tabla) | todos | `dona`, `ranking` |

### `selectores/operaciones.js`

| Selector | Devuelve | Filtros | Sirve para |
|---|---|---|---|
| `getOtPorEstado(f)` | agrupado por estado | todos | `barras`, `dona` |
| `getOtAtrasadas(f)` | `{ cantidad, filas }`: número y arreglo de filas de `ots` (foto de hoy) | todos menos período | `kpi`, `ranking` |
| `getDuracionPromedio(f)` | número: días con 1 decimal (0 sin OT) | todos | `kpi` |
| `getBacklogPorSemana(f)` | agrupado por semana: OT abiertas (foto de hoy) | todos menos período | `barras` |
| `getCargaPorResponsable(f)` | `{ etiquetas, claves, series: [{ nombre: 'Horas', valores }, { nombre: 'OT', valores }] }` (series sin `clave`), ordenado por horas | todos | `barras` |
| `getOtPorTipo(f)` / `getOtPorPrioridad(f)` / `getOtPorOrigen(f)` | agrupado | todos | `barras`, `dona` |
| `getOtConIncidencias(f)` | `{ cantidad, conIncidencias, conConflicto, filas }`: tres números (OT con incidencia o conflicto, con incidencias, con conflicto) y arreglo de filas de `ots` (foto de hoy) | todos menos período | `alertas`, `kpi` |
| `getMargenPorLinea(f)` | `{ items, etiquetas, valores }`: `items` = arreglo `[{ linea, ingresos, costo, utilidad, margenPct }]`; `valores` = % de margen con 1 decimal. **No trae `claves`**: agrégalas (`claves: m.etiquetas`) | todos salvo `linea` (calcula las 4) | `barras` con `formato: 'pct'` |
| `getStockCritico(f)` | `{ quiebre, bajoMinimo, filas }`: `quiebre` y `bajoMinimo` son **cantidades** (número de productos sin stock y de productos `'Crítico'` + `'Bajo'`); `filas` es el **arreglo** de filas de `inventario` en quiebre o bajo mínimo. No confundir con el campo booleano `bajoMinimo` de cada fila | solo sucursal | `alertas`, `kpi`, `ranking` |

### `selectores/crecimiento.js`

| Selector | Devuelve | Filtros | Sirve para |
|---|---|---|---|
| `resumenIngresos(f, cual)` | `{ total, servicios, productos, costoTotal, utilidad, margenPct }`: CLP y % con 1 decimal, para el rango `cual` (valor de `.periodo()`) | todos | `kpi` |
| `getIngresos(f)` | `{ actual, anterior, anioAnt }` (cada uno como `resumenIngresos`); `variaciones.<total\|servicios\|productos\|utilidad>.{ vsAnterior, vsAnioAnterior }` (variaciones); `spark.<total\|servicios\|productos\|utilidad>` (arreglo de 6 números); lo de `getMetas`; `sucursalActiva` (texto), `ranges` (rangos del período) y `lineaFiltrada` (booleano) | sucursal, período, `linea` | `kpi`, `meta` |
| `getMetas(f)` | `{ metaPeriodo, metaGlobal: { ingresos, meta, pct }, metaSucursales }`: `metaSucursales` = arreglo `[{ sucursal, nombre, ingresos, meta, pct }]` de las 4 sucursales, ordenado por `pct` descendente. `metaGlobal` ignora `f.sucursal` | sucursal, período, `linea` | `meta` |
| `getSerieMensual(f)` | `{ etiquetas, series, total, totalAnioAnterior }` (12 meses): `series` = una por línea `[{ nombre, valores }]` (sin `clave`; `nombre` es la línea); `total` y `totalAnioAnterior` = arreglos de números | sucursal, período, `linea` | `linea` |
| `getMezclaIngresos(f)` | `{ total, items, sortedByGrowth }`: `items` = las 4 líneas `[{ linea, monto, prev, variacion, estadoCrec, pct, selected, dimmed, color }]` (`variacion` es variación; `estadoCrec` texto; `selected`/`dimmed` booleanos). Los montos ignoran `f.linea`: el filtro solo marca `selected`/`dimmed` | sucursal, período | `dona` |
| `getRankingSucursales(f)` | arreglo `[{ sucursal, nombre, ingresos, variacion, cumplimiento, lineaLider, proporcion }]`: `nombre` es el nombre largo (`'Sucursal …'`), `variacion` es variación, `cumplimiento` %, `lineaLider` texto (ignora `f.linea`), `proporcion` 0–100 | período, `linea` (ignora `f.sucursal`) | `ranking` |
| `getClientesNuevosVsRecurrentes(f)` | `{ nuevos, recurrentes, totalActivos, crossSell, crossPct, top5, crossVariacion, anterior }`: números; `top5` = arreglo `[{ clienteId, nombre, monto, lineaPrincipal }]`; `crossVariacion` variación; `anterior` = lo mismo del período anterior (sin `crossVariacion`) | todos | `dona`, `ranking` |
| `resumenEmbudo(f, cual)` | igual que `getEmbudo`, para el rango `cual` | todos | `embudo` |
| `getEmbudoComercial(f)` | `resumenEmbudo` actual + `conversionVar` (variación) | sucursal, período, `linea` | `embudo` |
| `getAlertasOperativas(f)` | `{ otAtrasadas, otEnPausa, productosQuiebre, productosBajoMin, comprasPendientes, cotPorVencer, facVencidasCount, facVencidasMonto, cumplimientoPlazosPct, rotacionLabel }`: todos números (cantidades, CLP y %) salvo `rotacionLabel`, que es **texto** (`'4,2x'`) | sucursal y período (ignora `linea` y demás filtros propios) | `alertas` |

---

## 7. Config de un dashboard

Un dashboard es un archivo `js/dashboards/<id>.js` que exporta un objeto:

```js
export default {
  id: 'cobranza',                 // obligatorio. Único, sin espacios. Crea la sección section-<id>
  menu: 'Cobranza',               // texto del menú lateral y de la barra superior (por defecto: titulo)
  titulo: 'Cobranza y Cartera',   // título grande de la sección (por defecto: menu)
  icono: 'wallet',                // ícono Lucide del menú (por defecto 'layout-dashboard')
  usaBusqueda: false,             // true por defecto: el buscador global llega en f.busqueda
  filtros: [ /* sección 4.2 */ ],
  acciones: [ /* botones del encabezado, ver 7.6 */ ],
  vacio: { /* estado vacío general, ver 7.7 */ },
  filas: [ /* filas de widgets, ver 7.1 */ ],
};
```

`icono` acepta cualquier nombre de [lucide.dev/icons](https://lucide.dev/icons) en minúsculas con guiones (`'trending-up'`, `'hard-hat'`, `'wallet'`). Un nombre que no existe deja el ícono vacío, sin error.

Los textos (`titulo`, `menu`, `ayuda`, etiquetas) se insertan como HTML: no uses comillas dobles (`"`) ni `<` en ellos. Para citar usa «».

### 7.1 Filas y grilla

`filas` es un arreglo. Cada fila es una de estas dos formas:

```js
[ widget, widget, ... ]                        // fila simple: la grilla sale de los anchos
{ columnas: 2, widgets: [ w1, w2, w3, w4 ] }   // fila con columnas fijas (los widgets bajan de a 2)
```

Cada widget puede llevar `ancho: 1` (defecto) o `ancho: 2`. Grilla de una **fila simple** según los anchos:

| Anchos | Grilla | En pantallas angostas |
|---|---|---|
| un solo widget | ancho completo | — |
| `[1, 1]` | 2 columnas iguales | 1 columna con 1.100 px de ancho o menos |
| `[1, 1, 1]` | 3 columnas | 2 con 1.200 px o menos; 1 con 768 px o menos |
| `[2, 1]` | 2/3 + 1/3 | 1 columna con 1.200 px o menos |
| `[1, 1, 1, 1]` | 4 columnas | 2 con 1.200 px o menos; 1 con 768 px o menos |
| cualquier otra | columnas proporcionales a los anchos (por ejemplo `[1, 2]` → 1/3 + 2/3) | **no se adapta**: mantiene las columnas |

Cuidado: si los anchos suman 4 (por ejemplo `[2, 2]` o `[2, 1, 1]`), se usa la grilla de 4 columnas y cada widget ocupa **una** columna, ignorando `ancho`. Para dos mitades usa `[1, 1]`.

Con `{ columnas: n, widgets }`: con `n` = 2, 3 o 4 se usan las grillas de arriba y cada widget ocupa una columna (`ancho` se ignora). Con otro `n`, la grilla es de `n` columnas iguales, `ancho` sí abarca columnas y no se adapta en móvil.

Márgenes: el motor separa las filas solo. Una fila con solo KPIs usa un margen menor.

Alineación automática: los gráficos que quedan lado a lado en la misma fila igualan la altura de su encabezado, y los gráficos de líneas y barras (los que usan el alto grande) alinean además su eje X aunque sus leyendas midan distinto. No hay que hacer nada.

Orden recomendado: una fila de 4 KPIs arriba, luego gráficos (`[2, 1]` o `[1, 1]`), luego tablas y paneles.

### 7.2 Campos comunes de un widget

```js
{
  tipo: 'barras',                  // obligatorio: kpi | meta | linea | barras | dona | embudo | ranking | alertas
  titulo: 'OT por estado',         // texto o función (7.3)
  ayuda: 'Qué muestra y de dónde sale.',   // texto del ícono (i); texto o función
  ancho: 1,                        // 1 | 2 (7.1)
  datos: (f, { estado, una }) => …,        // devuelve los datos con la forma del tipo (sección 8)
  alClic: (item, nav) => …,        // opcional: clic en un elemento (7.5)
  enlace: { texto: 'Ver todas', alClic: (nav) => … },  // opcional: botón en el encabezado (no en kpi ni meta)
  // ...opciones propias del tipo (sección 8)
}
```

`datos` recibe:

- `f`: los filtros (sección 4).
- `estado`: el estado de los controles del widget. Solo `linea` tiene controles: `{ modo: 'mensual' | 'acumulado', anioAnterior: boolean }`.
- `una(fn)`: ejecuta `fn(f)` una sola vez por render y reutiliza el resultado. Úsalo cuando varios widgets del mismo dashboard llaman al mismo selector caro:

  ```js
  datos: (f, { una }) => una(getIngresos).actual.total,
  ```

  `una` recuerda por la identidad de la función: pasa siempre la misma función (un selector importado), no una flecha nueva en cada llamada.

Si `datos` lanza un error, ese widget queda vacío y la consola muestra `[dashboards] error en widget '<tipo>' («<título>») de '<id>'`. El resto del dashboard sigue funcionando.

### 7.3 Opciones dinámicas (opciones-función)

Cualquier opción del widget puede ser una función que se evalúa en cada render, **después** de `datos`:

```js
titulo: (f) => (f.linea === 'todas' ? 'Ingresos' : `Ingresos · ${f.linea}`),
subtitulo: (f, d) => `${d.total} cotizaciones`,    // d = lo que devolvió datos()
vacio: (f) => (f.periodo === 'anio' ? 'Sin datos en el año.' : true),
```

Firma: `(f, datos, { estado }) => valor`.

No se evalúan como función (son callbacks o se leen al montar): `tipo`, `datos`, `alClic`, `enlace`, `ancho`, `controles` y `pistaClic` (de `dona`).

### 7.4 Navegación: `nav`

`alClic`, `enlace.alClic` y `acciones[].alClic` reciben `nav`:

| Miembro | Qué hace |
|---|---|
| `nav.f` | los filtros vigentes |
| `nav.filtrar(campo, valor)` | fija un filtro propio de este dashboard (actualiza el select y re-renderiza). `'todas'` lo quita |
| `nav.filtrarGlobal(campo, valor)` | fija un filtro global: `'sucursal'`, `'periodo'` o `'busqueda'`, con los valores de la sección 4.1 |
| `nav.ir(seccion, controles)` | va a otra sección y fija sus controles. `controles` es `{ idDelControl: valor }` (opcional) |

`nav.ir`:

- `seccion`: `'clientes'`, `'cotizaciones'`, `'ordenes'`, `'bodega'`, `'configuracion'` o el `id` de un dashboard.
- Controles del CRM: los fija **en el orden escrito** y solo el último dispara el evento que re-renderiza. Basta, porque cada módulo lee todos sus controles al re-renderizar; el último debe ser un control que el módulo escucha.
- Filtros propios de un dashboard (`dash-<id>-<campo>`): se aplican **todos**, en cualquier orden, y el dashboard de destino se renderiza una sola vez (abajo).
- Un checkbox del CRM recibe `true`/`false`. Un id que no existe se ignora sin error. En un select del CRM, un valor que no está entre sus opciones deja el select vacío.
- Los controles que no menciones conservan lo que tenían. Para llegar con la lista limpia, pon también los demás en su valor «todos».
- No vuelve arriba: la sección de destino se abre en la misma posición de scroll que tenía la página (si el destino es más corto, queda en su final). Si lo que importa está arriba, avísalo en la ayuda o lleva a una ficha concreta (abajo).

**Hacia un dashboard** el control es el select de su filtro propio, con id `dash-<id>-<campo>`. Pon en un solo `nav.ir` todos los filtros que quieras fijar: se aplican juntos (select, subtítulo, botón «Quitar filtro» y cifras) y el dashboard se renderiza una vez. Funciona también si el destino es el dashboard que ya está abierto. El filtro de otro dashboard (no el destino) también queda aplicado y se ve al abrirlo. Los filtros que no menciones conservan su valor; para llegar sin ellos, ponlos en `'todas'`:

```js
alClic: (fila, nav) => nav.ir('ventas', {
  'dash-ventas-vendedor': fila.clave,
  'dash-ventas-linea': 'Venta de productos',
}),
```

Filtros propios de los dashboards actuales. «Sin filtro» es siempre `'todas'`, aunque el texto diga «Todos». `'todos'`, `null` u otro valor que no esté entre las opciones del select se aplica como `'todas'` (el select muestra «Todas»/«Todos» y el dashboard queda sin ese filtro), sin error:

| Dashboard (`id`) | Id del control | Campo | Valores válidos |
|---|---|---|---|
| «Dashboard» (`crecimiento`) | `dash-crecimiento-linea` | `linea` | `'todas'`, `'Excavación de pozos'`, `'Instalación de equipos'`, `'Mantención y reparación'`, `'Venta de productos'` |
| «Ventas» (`ventas`) | `dash-ventas-vendedor` | `vendedor` | `'todas'`, `'Camila Fuentes'`, `'Ignacio Vera'`, `'Marcelo Díaz'`, `'Paula Araya'` |
| | `dash-ventas-linea` | `linea` | `'todas'` o una de las 4 líneas |
| «Operaciones» (`operaciones`) | `dash-operaciones-responsable` | `responsable` | `'todas'` o uno de los 12 responsables de la sección 3.2 |
| | `dash-operaciones-tipoServicio` | `tipoServicio` | `'todas'`, `'Excavación de pozos'`, `'Instalación de equipos'`, `'Mantención'`, `'Reparación'`, `'Venta de productos'` |

Los filtros globales (sucursal, período) son comunes a todas las secciones: el destino los conserva. Para cambiarlos usa `nav.filtrarGlobal` antes de `nav.ir`.

Controles del CRM que se pueden fijar:

| Sección | Id del control | Valores válidos |
|---|---|---|
| `clientes` | `filterClienteTipo` | `'todos'`, `'Particular'`, `'Agrícola'`, `'Empresa/Industria'`, `'Constructora'`, `'Institución/Comunidad'` |
| | `filterClienteEstado` | `'todos'`, `'Activo'`, `'Con deuda'`, `'Inactivo'` |
| | `filterClienteComuna` | `'todas'` o el nombre de una comuna (`'Colina'`, `'La Serena'`…) |
| | `filterClienteLinea` | `'todas'`, `'Servicios'`, `'Productos'`, `'Ambos'` |
| `cotizaciones` | `filterCotEstado` | `'todos'`, `'Borrador'`, `'Enviada'`, `'En negociación'`, `'Aprobada'`, `'Rechazada'`, `'Vencida'` |
| | `filterCotServicio` | `'todos'`, `'Excavación de pozos'`, `'Instalación de equipos'`, `'Mantención'`, `'Reparación'`, `'Venta de productos'` |
| | `filterCotVendedor` | `'todos'` o el nombre de un vendedor |
| | `filterCotTipoDoc` | `'todos'`, `'Cotización'`, `'Proyecto'` |
| `ordenes` | `filterOtEstado` | `'todos'` o uno de los 5 estados de OT |
| | `filterOtServicio` | `'todos'` o uno de los 5 valores de `tipoServicio` |
| | `filterOtResponsable` | `'todos'` o el nombre de un responsable |
| | `filterOtRecurso` | `'todos'` o el id de un recurso (`'PER-01'`…) |
| | `filterOtAtrasadas` | checkbox: `true` / `false` |
| `bodega` | `filterBodCategoria` | `'todas'` o una categoría de producto |
| | `filterBodEstado` | `'todos'`, `'OK'`, `'Bajo'`, `'Crítico'`, `'Sin stock'` |
| | `filterBodProveedor` | `'todos'` o `'PRV-01'` a `'PRV-08'` |
| | `filterMovTipo` (vista Movimientos) | `'todos'`, `'Entrada por compra'`, `'Salida por OT'`, `'Salida por venta'`, `'Traspaso'`, `'Ajuste'`, `'Devolución'` |
| | `filterMovProducto` (vista Movimientos) | `'todos'` o un id de producto (`'PROD-01'`…) |
| un dashboard | `dash-<id>-<campo>` | `'todas'` o un valor de ese filtro propio (tabla anterior), por ejemplo `{ 'dash-ventas-vendedor': 'Camila Fuentes' }` |

Ejemplo (como Operaciones): ir a Órdenes con la lista limpia y solo las OT en pausa.

```js
alClic: (it, nav) => nav.ir('ordenes', {
  filterOtRecurso: 'todos',
  filterOtServicio: 'todos',
  filterOtResponsable: 'todos',
  filterOtAtrasadas: false,
  filterOtEstado: 'En pausa',     // el último dispara el re-render
}),
```

Además de `nav`, se pueden abrir fichas concretas con funciones de los módulos:

```js
import { ClientesModule } from '../modulos/clientes.js';
import { CotizacionesModule } from '../modulos/cotizaciones.js';
import { OrdenesModule } from '../modulos/ordenes.js';

ClientesModule.openClienteFromExternal('CLI-001');     // ficha del cliente
CotizacionesModule.openDocFromExternal('COT-0001');    // detalle de la cotización o proyecto
OrdenesModule.openOtFromExternal('OT-2026-0412');      // panel de la OT en Órdenes
```

### 7.5 `alClic`: qué recibe

`alClic: (item, nav) => …`. Qué es `item` depende del tipo:

| Tipo | `item` |
|---|---|
| `barras` | `{ clave, etiqueta, indice, valor, serie }` (`serie` = clave de la serie, solo con varias series) |
| `linea` | `{ serie, etiqueta, indice, valor }` (solo puntos de las series; no del total, año anterior ni referencia) |
| `dona` | el ítem de `datos.items` (con `clave`, `etiqueta`, `valor`, `pct`, `color`…), en el segmento o en la fila de la lista |
| `ranking` | la fila de datos tal como la devolviste |
| `alertas` | el ítem de `datos.items` (puedes agregarle campos propios, como `ids`) |
| `meta` | el bloque (`{ clave, nombre, valor, meta, pct }`) |
| `kpi`, `embudo` | no tienen clic (usa `enlace` en `embudo`) |

### 7.6 `acciones` y `enlace`

```js
acciones: [
  { texto: 'Exportar resumen', icono: 'download', principal: true, alClic: (nav) => … },
],
```

Botones en el encabezado de la sección. `principal: true` usa el botón azul. `enlace` es un botón de texto en el encabezado de un widget (`linea`, `barras`, `dona`, `embudo`, `ranking`, `alertas`):

```js
enlace: { texto: 'Ver cotizaciones', alClic: (nav) => nav.ir('cotizaciones') },
```

### 7.7 Estado vacío general

```js
vacio: {
  si: (f) => consulta('ots', f).periodo('todo').contar() === 0,   // true → muestra el estado vacío
  titulo: 'Sin órdenes de trabajo para esta combinación de filtros',
  texto: 'Prueba con otra sucursal.',
  icono: 'bar-chart-2',     // opcional
},
```

Si `si(f)` devuelve `true`, se oculta toda la grilla y se muestra el mensaje. Sin `vacio`, la grilla se muestra siempre. Cada widget puede además mostrar su propio mensaje con la opción `vacio` (sección 8).

---

## 8. Catálogo de widgets

Los ejemplos de esta sección son widgets listos para pegar dentro de `filas`. Suponen estos imports al inicio del archivo del dashboard:

```js
import { consulta } from '../datos/consulta.js';
import { formatVariacion } from '../core/formato.js';
import { getMetas } from '../datos/selectores/crecimiento.js';
import { getEmbudo } from '../datos/selectores/ventas.js';
```

**Formatos** (opción `formato` y columnas de `ranking`):

| Formato | Muestra | Eje del gráfico |
|---|---|---|
| `'clp'` | `$1.234.567` | `$850K`, `$1.5M` |
| `'numero'` | `1.234` | `1.234` |
| `'pct'` | `42%` (el valor ya debe venir en porcentaje: 42, no 0,42) | `42%` |
| `'dias'` | `3 días` / `1 día` | `3 d` |
| `'horas'` | `1.234 h` | `12 h` |
| `'texto'` | el valor tal cual | — |

**Opción `vacio`** (en `linea`, `barras`, `dona`, `embudo` y `ranking` tabla): `true` muestra «Sin datos para mostrar en este periodo.»; un texto muestra ese texto; sin la opción no se muestra mensaje. El mensaje aparece si no hay datos o todos valen 0.

### 8.1 `kpi`: cifra con variaciones y minigráfico

`datos` devuelve un número, `null` (se muestra «—») o:

```js
{
  valor: 1234567,                 // número o null («—»)
  sub: 'Margen 42%',              // opcional: texto pequeño junto a la cifra
  comparaciones: [                // opcional: chips de variación
    { variacion: formatVariacion(actual, anterior), texto: 'vs. per. ant.' },
  ],
  tendencia: [5, 8, 6, 9, 12, 10] // opcional: minigráfico (2 valores o más)
}
```

| Opción | Defecto | Qué hace |
|---|---|---|
| `formato` | `'clp'` | formato de la cifra |
| `menorEsMejor` | `false` | `true`: subir se pinta rojo y bajar verde (la flecha no cambia) |

No tiene `enlace` ni `alClic`. Va normalmente en una fila de 4.

```js
{
  tipo: 'kpi',
  titulo: 'OT del período',
  formato: 'numero',
  ayuda: 'OT cuyo inicio programado cae en el período.',
  datos: (f) => {
    const actual = consulta('ots', f).contar();
    const anterior = consulta('ots', f).periodo('anterior').contar();
    return {
      valor: actual,
      sub: `${consulta('ots', f).donde('prioridad', 'Urgente').contar()} urgentes`,
      comparaciones: [{ variacion: formatVariacion(actual, anterior), texto: 'vs. per. ant.' }],
      tendencia: consulta('ots', f).periodo({ meses: 6 }).agruparPor('mes').contar().valores,
    };
  },
},
```

### 8.2 `meta`: cumplimiento de meta por categoría

`datos`:

```js
{
  total: { clave: 'todas', nombre: 'Total empresa', valor, meta, pct },   // opcional: bloque destacado
  items: [ { clave, nombre, valor, meta, pct } ],                         // un bloque por categoría
  activa: 'santiago',     // clave resaltada; 'todas' o sin valor = ninguna
}
```

`valor` y `meta` en CLP; `pct` es el % entero. La barra se llena hasta 100 %. Opciones: solo las comunes (`titulo`, `ayuda`, `alClic`). Va sola en su fila.

```js
{
  tipo: 'meta',
  titulo: 'Cumplimiento de meta por sucursal',
  ayuda: 'Ingresos del período frente a la meta de cada sucursal. Clic para filtrar.',
  datos: (f) => {
    const m = getMetas(f);
    return {
      total: { clave: 'todas', nombre: 'Total empresa', valor: m.metaGlobal.ingresos, meta: m.metaGlobal.meta, pct: m.metaGlobal.pct },
      items: m.metaSucursales.map((s) => ({ clave: s.sucursal, nombre: s.nombre, valor: s.ingresos, meta: s.meta, pct: s.pct })),
      activa: f.sucursal,
    };
  },
  alClic: (item, nav) => nav.filtrarGlobal('sucursal', item.clave),
},
```

### 8.3 `linea`: serie temporal

`datos`:

```js
{
  etiquetas: ['Ene 26', 'Feb 26', ...],
  series: [ { nombre: 'Ingresos', clave: 'Ingresos', valores: [...] } ],  // una línea por serie
  total: [...],            // opcional: línea gruesa con la suma (null = no se dibuja)
  anioAnterior: [...],     // opcional: línea punteada «Total año anterior»
  referencia: { nombre: 'Meta mensual', valores: [...] },   // opcional: línea punteada con nombre
}
```

El resultado de `.agruparPor('mes').separarPor(campo)` ya tiene la forma `{ etiquetas, series }`. Con un agrupado simple, arma la serie: `{ etiquetas: r.etiquetas, series: [{ nombre: 'OT', valores: r.valores }] }`. Los datos se entregan siempre mensuales: el widget acumula solo si el usuario elige «Acumulado».

| Opción | Defecto | Qué hace |
|---|---|---|
| `controles` | sin controles | `['modo']` agrega Mensual/Acumulado; `['modo', 'anioAnterior']` agrega también la casilla «Comparar año anterior». No puede ser función |
| `formato` | `'clp'` | tooltip y eje |
| `etiquetaTotal` | `'Total'` | nombre de la línea `total` |
| `etiquetaAnioAnterior` | `'Total año anterior'` | nombre de la línea `anioAnterior` |
| `vacio` | sin mensaje | ver arriba |

Lleva leyenda clicable (oculta y muestra líneas). Úsalo con `ancho: 2` o en una fila `[1, 1]`. Ojo con `alClic` en `linea`: hoy entrega siempre la primera serie visible de ese mes (sección 14); úsalo solo si hay una serie.

**Gráficos por tiempo (`linea`, o `barras` agrupadas por `'mes'`, `'semana'` o `'dia'`): no uses `alClic` hacia Órdenes de Trabajo** (ni hacia otra sección del CRM). Órdenes aplica el período global de la barra superior y no tiene control de mes ni de semana: el usuario hace clic en «Mar 26» y ve las OT de «Este mes». En su lugar:

- usa `enlace` («Ver órdenes») para ir a la lista sin prometer un mes, o
- usa `alClic` para filtrar el propio dashboard por la serie (`nav.filtrar(campo, p.serie)`), como hace «Ingresos por línea de negocio» en Ventas.

Si igual necesitas ir a Órdenes (como el backlog de Operaciones, que lleva por estado), deja claro en la ayuda que la lista usa el período global y no la semana o el mes del clic.

```js
{
  tipo: 'linea',
  ancho: 2,
  titulo: 'Ingresos por sucursal (12 meses)',
  controles: ['modo'],
  ayuda: 'Ingresos mensuales de cada sucursal. Haz clic en la leyenda para ocultar o mostrar una sucursal.',
  datos: (f) => consulta('ingresos', f).periodo({ meses: 12 }).agruparPor('mes').separarPor('sucursal').sumar('monto'),
},
```

### 8.4 `barras`: barras verticales, horizontales o apiladas

`datos`: un agrupado `{ etiquetas, valores, claves }` (una serie) o `{ etiquetas, claves, series }` (varias series, con leyenda). Es exactamente lo que devuelve `consulta(...).agruparPor(...)`.

| Opción | Defecto | Qué hace |
|---|---|---|
| `orientacion` | `'vertical'` | `'horizontal'` para barras acostadas (mejor con etiquetas largas) |
| `apilado` | `false` | `true` apila las series |
| `formato` | `'clp'` | tooltip y eje |
| `colores` | por categoría | `'uniforme'`: con una serie, todas las barras en el color primario |
| `estados` | — | `'ots'`, `'cotizaciones'`, `'facturas'` o `'inventario'`: elige los colores de estado de esa fuente (sección 9) |
| `alto` | `'lg'` | `'lg'` (340 px mínimo, crece con la fila) o `'sm'` (190 px) |
| `vacio` | sin mensaje | ver arriba |

```js
{
  tipo: 'barras',
  titulo: 'Cotizaciones por estado',
  formato: 'numero',
  estados: 'cotizaciones',
  vacio: 'Sin cotizaciones emitidas en el período.',
  ayuda: 'Cotizaciones y proyectos emitidos en el período. Clic para verlos en Cotizaciones.',
  datos: (f) => consulta('cotizaciones', f).agruparPor('estado').contar(),
  alClic: (p, nav) => nav.ir('cotizaciones', {
    filterCotServicio: 'todos', filterCotTipoDoc: 'todos', filterCotVendedor: 'todos', filterCotEstado: p.clave,
  }),
},
```

Barras horizontales de una serie, sin colores por categoría:

```js
{
  tipo: 'barras',
  orientacion: 'horizontal',
  colores: 'uniforme',
  formato: 'horas',
  titulo: 'Horas por responsable',
  datos: (f) => consulta('ots', f).agruparPor('responsable').sumar('horasTotales').top(8),
},
```

### 8.5 `dona`: participación por categoría

`datos`:

```js
{
  items: [{
    clave: 'Pagada', etiqueta: 'Pagada', valor: 1200000,
    pct: 40,                 // opcional: si falta se calcula (1 decimal)
    variacion: formatVariacion(a, b),   // opcional: chip en la lista
    tendencia: 'En crecimiento',        // opcional: 'En crecimiento' | 'Estancada' | 'En caída'
    seleccionado: true,      // opcional: fila resaltada
    atenuado: true,          // opcional: segmento y fila atenuados
  }],
  lista: [...],              // opcional: los mismos ítems en el orden de la lista
}
```

Un agrupado se convierte así: `r.claves.map((clave, i) => ({ clave, etiqueta: r.etiquetas[i], valor: r.valores[i] }))`.

| Opción | Defecto | Qué hace |
|---|---|---|
| `lista` | `true` | `false` oculta la lista de detalle bajo la dona |
| `formato` | `'clp'` | valores de la lista y del tooltip |
| `estados` | — | fuente de los colores de estado |
| `vacio` | sin mensaje | ver arriba |
| `pistaClic` | `'Filtrar por <etiqueta>'` | `(item) => texto` del tooltip de cada fila (solo con `alClic`) |

```js
{
  tipo: 'dona',
  titulo: 'Cartera por cobrar',
  estados: 'facturas',
  vacio: 'Sin saldo por cobrar.',
  ayuda: 'Saldo pendiente por estado de factura (foto de hoy).',
  pistaClic: () => 'Ver clientes con deuda',
  datos: (f) => {
    const r = consulta('facturas', f).periodo('todo').agruparPor('estado').sumar('saldo');
    return { items: r.claves.map((clave, i) => ({ clave, etiqueta: r.etiquetas[i], valor: r.valores[i] })).filter((it) => it.valor > 0) };
  },
  alClic: (_it, nav) => nav.ir('clientes', {
    filterClienteTipo: 'todos', filterClienteComuna: 'todas', filterClienteLinea: 'todas', filterClienteEstado: 'Con deuda',
  }),
},
```

### 8.6 `embudo`: etapas con conversión

`datos`:

```js
{
  etapas: [
    { nombre: 'Emitidas', cantidad: 10, monto: 25000000 },
    { nombre: 'Aprobadas', cantidad: 4, monto: 9000000, paso: 'aprueba' },  // paso: texto del conector
  ],
  pendiente: 7000000,     // opcional: franja «Pendiente de respuesta»
  indicadores: [          // opcional: columna derecha
    { etiqueta: 'Conversión', valor: 40, formato: 'pct', destacado: true, variacion: formatVariacion(40, 35) },
  ],
}
```

El % de cada conector se calcula solo (cantidad de la etapa / la anterior).

| Opción | Defecto | Qué hace |
|---|---|---|
| `unidad` | `['doc', 'docs']` | singular y plural de la cantidad |
| `etiquetaFlujo` | `'Flujo de conversión'` | título de la columna izquierda |
| `etiquetaPendiente` | `'Pendiente de respuesta:'` | texto de la franja |
| `formato` | `'clp'` | montos e indicadores sin formato propio |
| `vacio` | sin mensaje | ver arriba |

```js
{
  tipo: 'embudo',
  titulo: 'Embudo comercial',
  vacio: 'Sin cotizaciones emitidas en este período.',
  ayuda: 'Cotizaciones emitidas en el período y cuántas avanzan.',
  enlace: { texto: 'Ver cotizaciones', alClic: (nav) => nav.ir('cotizaciones') },
  datos: (f) => {
    const e = getEmbudo(f);
    return {
      etapas: [
        { nombre: 'Emitidas', cantidad: e.countEmitidas, monto: e.montoCotizado },
        { nombre: 'En negociación', cantidad: e.countNegociacion, monto: e.montoNegociacion, paso: 'avanza a negociación' },
        { nombre: 'Aprobadas', cantidad: e.countAprobadas, monto: e.montoAprobado, paso: 'aprueba' },
      ],
      pendiente: e.montoPendiente,
      indicadores: [
        { etiqueta: 'Aprobado', valor: e.montoAprobado, destacado: true },
        { etiqueta: 'Conversión', valor: e.conversionPct, formato: 'pct' },
      ],
    };
  },
},
```

### 8.7 `ranking`: tabla o lista

**Estilo `'tabla'`** (defecto). `datos` es un arreglo de filas `[{ clave, ...campos }]` en el orden a mostrar, o `{ filas: [...], ...extra }` (lo extra sirve a las opciones-función).

| Opción | Qué hace |
|---|---|
| `columnas` | `[{ titulo, campo, formato?, destacar?, derecha?, barra? }]` |
| `subtitulo` | texto sobre la tabla |
| `vacio` | mensaje si no hay filas (sin la opción: tabla con solo encabezados) |

Columnas: `formato` acepta los formatos de arriba (por defecto `'texto'`) y además `'variacion'` (chip de `formatVariacion`) y `'etiqueta'` (badge). `destacar: true` pone negrita, `derecha: true` alinea a la derecha y `barra: 'campo'` dibuja bajo el valor una barra con ese campo (0–100). Un valor `null` se muestra «—».

Tamaño de la tabla:

- **Alto máximo 520 px**: con más filas aparece un scroll vertical **dentro** de la tarjeta (el encabezado queda fijo). Para un panel conviene limitar las filas (`slice(0, 8)`, `.top(8)`) y decir «Top 8 de N» en `subtitulo`.
- **Ancho**: si las columnas no caben, aparece un scroll horizontal dentro de la tabla. En móvil (375 px) caben unas 4 columnas cortas; con 5, como «Carga por responsable» de Operaciones, ya hay scroll horizontal interno.
- Recomendado: **4 columnas como máximo** (5 si son cifras cortas), textos breves y la tabla **sola en su fila** si tiene más de 3 columnas. Dentro de una fila de 2 columnas, una tabla ancha agranda toda la fila en móvil y corta los widgets (sección 14).

```js
{
  tipo: 'ranking',
  titulo: 'Clientes con saldo por cobrar',
  vacio: 'Ningún cliente tiene saldo pendiente.',
  ayuda: 'Saldo pendiente por cliente (foto de hoy). Clic para ver los clientes con deuda.',
  columnas: [
    { titulo: 'Cliente', campo: 'nombre', destacar: true, barra: 'proporcion' },
    { titulo: 'Facturas', campo: 'facturas', formato: 'numero', derecha: true },
    { titulo: 'Saldo', campo: 'saldo', formato: 'clp', destacar: true, derecha: true },
  ],
  datos: (f) => {
    const q = () => consulta('facturas', f).periodo('todo').donde('saldo', (s) => s > 0);
    const saldo = q().agruparPor('clienteId').sumar('saldo').top(6);
    const cuantas = q().agruparPor('clienteId').contar();
    const max = Math.max(1, ...saldo.valores);
    return saldo.claves.map((id, i) => ({
      clave: id,
      nombre: saldo.etiquetas[i],
      facturas: cuantas.valores[cuantas.claves.indexOf(id)],
      saldo: saldo.valores[i],
      proporcion: Math.round((saldo.valores[i] / max) * 100),
    }));
  },
  alClic: (_fila, nav) => nav.ir('clientes', {
    filterClienteTipo: 'todos', filterClienteComuna: 'todas', filterClienteLinea: 'todas', filterClienteEstado: 'Con deuda',
  }),
},
```

**Estilo `'lista'`**. `datos` es `[{ clave, nombre, detalle?, valor }]` o `{ filas: [...], ...extra }`.

| Opción | Defecto | Qué hace |
|---|---|---|
| `subtitulo` | — | texto sobre la lista |
| `vacio` | `'Sin datos en este periodo.'` | texto cuando no hay filas (aparece siempre, sin activarlo) |
| `formato` | `'clp'` | formato de `valor` |

```js
{
  tipo: 'ranking',
  estilo: 'lista',
  titulo: 'OT atrasadas',
  subtitulo: (f, d) => (d.filas.length ? `${d.filas.length} de ${d.total} OT abiertas` : ''),
  vacio: 'No hay OT atrasadas.',
  formato: 'clp',
  ayuda: 'Foto de hoy: OT abiertas con término programado vencido.',
  datos: (f) => {
    const atrasadas = consulta('ots', f).periodo('todo').donde('atrasada', true).filas();
    return {
      total: consulta('ots', f).periodo('todo').donde('abierta', true).contar(),
      filas: atrasadas.slice(0, 6).map((o) => ({ clave: o.id, nombre: `${o.id} · ${o.clienteNombre}`, detalle: `${o.estado} · ${o.responsable}`, valor: o.monto })),
    };
  },
},
```

### 8.8 `alertas`: lista de alertas e indicadores

`datos`:

```js
{
  items: [{
    clave: 'ot-atrasadas',     // se entrega a alClic
    icono: 'alert-triangle',   // nombre Lucide
    texto: 'OT atrasadas',
    valor: '3',                // se muestra tal cual (número o texto)
    activa: true,              // opcional; por defecto Number(valor) > 0
    gravedad: 'media',         // opcional: 'alta' (defecto, rojo) | 'media' (naranja)
  }],
  indicadores: [ { etiqueta: 'Rotación', valor: '4,2x' } ],   // opcional: franja inferior
}
```

Una alerta inactiva se muestra en verde. No tiene opción `vacio`. Opciones: solo las comunes.

```js
{
  tipo: 'alertas',
  titulo: 'Atención requerida',
  ayuda: 'Foto de hoy.',
  datos: (f) => {
    const ots = () => consulta('ots', f).periodo('todo');
    const stock = consulta('inventario', f).donde('estadoStock', 'Sin stock').contar();
    return {
      items: [
        { clave: 'atrasadas', icono: 'alert-triangle', texto: 'OT atrasadas', valor: `${ots().donde('atrasada', true).contar()}` },
        { clave: 'pausa', icono: 'pause-circle', texto: 'OT en pausa', valor: `${ots().donde('estado', 'En pausa').contar()}`, gravedad: 'media' },
        { clave: 'stock', icono: 'package-x', texto: 'Productos sin stock', valor: `${stock}` },
      ],
      indicadores: [{ etiqueta: 'OT abiertas', valor: `${ots().donde('abierta', true).contar()}` }],
    };
  },
  alClic: (it, nav) => {
    if (it.clave === 'atrasadas') nav.ir('ordenes', { filterOtEstado: 'todos', filterOtAtrasadas: true });
    else if (it.clave === 'pausa') nav.ir('ordenes', { filterOtAtrasadas: false, filterOtEstado: 'En pausa' });
    else nav.ir('bodega', { filterBodCategoria: 'todas', filterBodProveedor: 'todos', filterBodEstado: 'Sin stock' });
  },
},
```

---

## 9. Colores

- **Nunca definas colores** en un config ni en un selector. No hay opción para pasar colores a un widget.
- Los widgets los toman de `js/core/paleta.js`, que lee las variables CSS de `css/base.css` y los colores de las líneas de negocio.
- Cómo se asigna el color de cada barra, segmento o línea, según su `clave` (o `nombre` en series):
  1. Si es una **línea de negocio**: su color fijo.
  2. Si es una **sucursal** (`'santiago'`…): un color fijo por sucursal.
  3. Si es un **estado** conocido: el color del badge de ese estado (por ejemplo, OT `'En pausa'` en naranja, factura `'Vencida'` en rojo).
  4. Si no: por posición (primario, acento y luego una secuencia fija).
- En `barras` de una sola serie, las barras cuya clave no es una categoría conocida salen en el color primario. Con `colores: 'uniforme'`, todas salen en el primario.
- **Opción `estados`**: un mismo nombre de estado puede tener colores distintos según la fuente. «Vencida» es advertencia en cotizaciones y peligro en facturas. Indica la fuente con `estados: 'ots' | 'cotizaciones' | 'facturas' | 'inventario'` en `barras` y `dona` cuando grafiques estados.
- Por eso conviene que las `claves` sean los valores crudos (`'santiago'`, `'En pausa'`), como los entrega `consulta`. Si renombras etiquetas, deja la clave original.
- El `kpi` colorea su minigráfico según su posición en la fila; los chips de variación son verdes al subir y rojos al bajar (al revés con `menorEsMejor`).

---

## 10. Reglas

1. **No agregues campos a los datos** (`js/data/*`) ni a las fuentes (`hechos.js`). Toda métrica sale de los campos de la sección 3 o de cálculos sobre ellos. Si una métrica no se puede obtener así, no se incluye; si los datos existen en `js/data/*` pero no en una fuente (como los movimientos de bodega), propón una fuente nueva derivada de ellos (3.6) y no la crees sin que te lo pidan.
2. **No definas colores** (sección 9).
3. **Para sumar un dashboard no edites** `index.html`, `motor.js`, los widgets existentes, `consulta.js`, `hechos.js`, `js/core/*`, los módulos del CRM ni los CSS. Solo: el archivo del dashboard y su línea en `registro.js`.
4. **Si algo no existe**, no hagas trucos en el config (HTML dentro de textos, manipular el DOM, estilos en línea, valores falsos para forzar un color o un eje). En su lugar:
   - Si la métrica combina varias consultas, crea un **selector** (receta 11.3).
   - Si falta una opción de un widget o un tipo de gráfico, **propón** la opción o el widget nuevo (receta 11.4) y explica por qué. Cambiar un widget existente afecta a todos los dashboards: hazlo solo si te lo piden.
5. Indica en la `ayuda` de cada widget de dónde sale la cifra y si es «foto de hoy» o «del período».
6. Si un filtro propio no aplica a la fuente de un widget, avísalo en su título o su ayuda.
7. No muestres una cifra engañosa: si no hay base, usa `null` («—») en vez de 0 %. No uses `fechaTerminoReal` para medir cumplimiento de plazos (siempre daría 100 %).

---

## 11. Recetas paso a paso

### 11.1 Agregar un gráfico a un dashboard existente

1. Abre el config, por ejemplo `js/dashboards/operaciones.js`.
2. Elige el tipo en la sección 8 y copia su ejemplo.
3. Escribe `datos` con `consulta` (sección 5) o un selector (sección 6). Comprueba en la tabla de la sección 3 que los campos existen en esa fuente.
4. Ponlo en una fila: agrégalo a una fila existente cuidando la grilla (7.1) o crea una fila nueva en el lugar que corresponda de `filas`.
5. Si usas `consulta` o un selector que el archivo no importaba, agrega el `import` al inicio.
6. Escribe `ayuda` y, si corresponde, `alClic`.
7. Verifica (sección 13).

### 11.2 Crear un dashboard nuevo

1. Crea `js/dashboards/<id>.js` con `export default { id: '<id>', ... }` (sección 7). Por orden, usa el mismo nombre para el archivo y el `id`. Lo que cuenta es el `id` del config, que no debe repetirse ni coincidir con una sección del CRM.
2. Agrega una línea en `js/dashboards/registro.js`, siguiendo el patrón de las existentes:

   ```js
   import cobranza from './cobranza.js'; DASHBOARDS.push(cobranza);
   ```

3. El **orden de las líneas es el orden del menú**. Los dashboards van antes de los módulos del CRM. El **primero** es la sección que se abre al cargar: agrega el tuyo al final si no debe cambiar eso.
4. Recarga y verifica (sección 13).

### 11.3 Agregar un selector

1. Elige el archivo de `js/datos/selectores/` según el tema (o crea uno nuevo en esa carpeta).
2. Escribe una función `(f) => resultado` que use solo `consulta` y otros selectores. No leas `js/data/*` ni el DOM.
3. Devuelve una forma que ya acepte un widget (agrupado, número u objeto simple). Documenta la forma en un comentario sobre la función.
4. Agrégala al `export { ... }` del final del archivo.
5. Impórtala en el config.

```js
/* Saldo vencido por sucursal (foto de hoy): { etiquetas, valores, claves } */
function getSaldoVencidoPorSucursal(f = {}) {
  return consulta('facturas', f).periodo('todo').donde('estado', 'Vencida').agruparPor('sucursal').sumar('saldo');
}
```

### 11.4 Crear un tipo de widget nuevo

1. Crea `js/dashboards/widgets/<tipo>.js` con un `export default` que cumpla este contrato:

   | Propiedad | Obligatoria | Qué es |
   |---|---|---|
   | `tarjeta` | no | clase extra de la tarjeta: `'dash-chart-card'` (gráficos), `'dash-panel-card'` (paneles y tablas), `'dash-kpi-card'`, `'dash-meta-card'` |
   | `encabezado` | no | `true`: el motor dibuja título, ayuda, controles y enlace. Sin él, el widget dibuja su propio título |
   | `compacto` | no | `true`: una fila con solo widgets compactos usa margen menor (como `kpi`) |
   | `funciones` | no | nombres de opciones que son callbacks del widget y no deben evaluarse como opción-función |
   | `estadoInicial(opciones)` | no | devuelve el estado inicial de sus controles; se conserva entre renders |
   | `controles(contenedor, opciones, estado, cambiar)` | no | dibuja controles en el encabezado; al cambiar, modifica `estado` y llama `cambiar()`. Devuelve `false` si no dibujó nada. Se llama una vez al montar, con las opciones sin evaluar |
   | `render(tarjeta, datos, opciones, ctx)` | sí | dibuja el contenido |

   `render` recibe:
   - `tarjeta`: el elemento de la tarjeta. El motor ya quitó el contenido anterior salvo el encabezado. El widget **agrega** su contenido al final.
   - `datos`: lo que devolvió `config.datos`.
   - `opciones`: el objeto del config con las opciones-función ya evaluadas.
   - `ctx`: `{ f, estado, indice, clic }`. `indice` es la posición en la fila; `clic(item)` existe solo si el config tiene `alClic`.
   - Si crea un gráfico de Chart.js, debe devolver `{ destruir: () => chart.destroy() }`. El motor lo llama antes del siguiente render.

2. Agrega una línea en `js/dashboards/widgets/index.js`. El nombre exportado es el `tipo`:

   ```js
   export { default as medidor } from './medidor.js';
   ```

3. Reglas del widget: colores solo desde `js/core/paleta.js` (`paleta`, `colorDe`, `colorPorIndice`); formatos desde `./comun.js` (`formatear`, `ticksDe`, `textoVacio`, `vacioHtml`, `agregar`, `leyendaHtml`, `enlazarLeyenda`). Si dibuja un gráfico grande, usa el contenedor `<div class="dash-canvas-wrap dash-canvas-lg"><canvas></canvas></div>` (o `dash-canvas-sm`) para que funcionen el alto y la alineación. Documenta en la cabecera del archivo la forma de `datos`, las opciones y un ejemplo, como los widgets existentes.

Esqueleto mínimo:

```js
import { paleta } from '../../core/paleta.js';
import { formatear, agregar } from './comun.js';

export default {
  tarjeta: 'dash-panel-card',
  encabezado: true,

  render(tarjeta, datos, op) {
    const cuerpo = agregar(tarjeta, '<div></div>');
    cuerpo.innerHTML = `<strong style="font-size:28px; color:${paleta.primario};">${formatear(datos, op.formato || 'clp')}</strong>`;
  },
};
```

---

## 12. Dashboard de ejemplo completo

Copia este archivo como `js/dashboards/cobranza.js` y agrega al final de `js/dashboards/registro.js` la línea `import cobranza from './cobranza.js'; DASHBOARDS.push(cobranza);`. Funciona tal cual.

```js
/* =========================================================
   DASHBOARD «COBRANZA» — ejemplo de la guía
   Facturación, saldo por cobrar y comportamiento de pago.
   ========================================================= */
import { consulta } from '../datos/consulta.js';
import { formatVariacion } from '../core/formato.js';
import { ClientesModule } from '../modulos/clientes.js';

// Saldo pendiente de hoy (todas las fechas de emisión)
const conSaldo = (f) => consulta('facturas', f).periodo('todo').donde('saldo', (s) => s > 0);

// Filas por cliente con saldo: se calcula una vez por render con una()
const saldoPorCliente = (f) => {
  const saldo = conSaldo(f).agruparPor('clienteId').sumar('saldo').ordenar('desc');
  const cuantas = conSaldo(f).agruparPor('clienteId').contar();
  const max = Math.max(1, ...saldo.valores);
  return saldo.claves.map((id, i) => ({
    clave: id,
    nombre: saldo.etiquetas[i],
    facturas: cuantas.valores[cuantas.claves.indexOf(id)],
    saldo: saldo.valores[i],
    proporcion: Math.round((saldo.valores[i] / max) * 100),
  }));
};

export default {
  id: 'cobranza',
  menu: 'Cobranza',
  titulo: 'Cobranza y Cartera',
  icono: 'wallet',
  usaBusqueda: false, // las cifras se comparan entre períodos: el buscador no aplica

  // Filtro propio: 'estado' existe en facturas, pero también en ots y cotizaciones.
  // Aquí solo se consulta 'facturas', así que no hay efectos cruzados.
  filtros: [
    { campo: 'estado', etiqueta: 'Estado de factura', etiquetaCorta: 'Estado', opciones: ['Pagada', 'Parcial', 'Pendiente', 'Vencida'], todas: 'Todos' },
  ],

  vacio: {
    si: (f) => consulta('facturas', f).periodo('todo').contar() === 0,
    titulo: 'Sin facturas para esta combinación de filtros',
    texto: 'Prueba con otra sucursal o quita el filtro de estado.',
  },

  filas: [
    // 1. KPIs
    [
      {
        tipo: 'kpi',
        titulo: 'Facturado en el período',
        ayuda: 'Monto de las facturas emitidas en el período. Tendencia: últimos 6 meses.',
        datos: (f) => {
          const actual = consulta('facturas', f).sumar('monto');
          const anterior = consulta('facturas', f).periodo('anterior').sumar('monto');
          return {
            valor: actual,
            sub: `${consulta('facturas', f).contar()} facturas`,
            comparaciones: [{ variacion: formatVariacion(actual, anterior), texto: 'vs. per. ant.' }],
            tendencia: consulta('facturas', f).periodo({ meses: 6 }).agruparPor('mes').sumar('monto').valores,
          };
        },
      },
      {
        tipo: 'kpi',
        titulo: 'Saldo por cobrar',
        ayuda: 'Foto de hoy: saldo pendiente de todas las facturas, sin importar su fecha.',
        datos: (f) => ({ valor: conSaldo(f).sumar('saldo'), sub: `${conSaldo(f).contar()} facturas con saldo` }),
      },
      {
        tipo: 'kpi',
        titulo: 'Cobrado del período',
        formato: 'pct',
        ayuda: 'Pagos registrados sobre el monto de las facturas emitidas en el período. Sin facturas se muestra «—».',
        datos: (f) => {
          const monto = consulta('facturas', f).sumar('monto');
          const pagado = consulta('facturas', f).sumar('pagado');
          return { valor: monto ? Math.round((pagado / monto) * 100) : null };
        },
      },
      {
        tipo: 'kpi',
        titulo: 'Clientes con deuda',
        formato: 'numero',
        menorEsMejor: true,
        ayuda: 'Foto de hoy: clientes con al menos una factura con saldo.',
        datos: (f) => conSaldo(f).contarDistintos('clienteId'),
      },
    ],

    // 2. Evolución (2/3) y cartera por estado (1/3)
    [
      {
        tipo: 'barras',
        ancho: 2,
        apilado: true,
        estados: 'facturas',
        titulo: 'Facturación por estado (12 meses)',
        ayuda: 'Monto facturado cada mes, separado por el estado actual de la factura. Clic para filtrar por ese estado.',
        vacio: true,
        datos: (f) => consulta('facturas', f).periodo({ meses: 12 }).agruparPor('mes').separarPor('estado').sumar('monto'),
        alClic: (p, nav) => nav.filtrar('estado', p.serie),
      },
      {
        tipo: 'dona',
        titulo: 'Cartera por estado',
        estados: 'facturas',
        vacio: 'Sin saldo por cobrar.',
        ayuda: 'Foto de hoy: saldo pendiente por estado de factura. Clic para ver los clientes con deuda.',
        pistaClic: () => 'Ver clientes con deuda',
        datos: (f) => {
          const r = conSaldo(f).agruparPor('estado').sumar('saldo');
          return { items: r.claves.map((clave, i) => ({ clave, etiqueta: r.etiquetas[i], valor: r.valores[i] })).filter((it) => it.valor > 0) };
        },
        alClic: (_it, nav) => nav.ir('clientes', {
          filterClienteTipo: 'todos',
          filterClienteComuna: 'todas',
          filterClienteLinea: 'todas',
          filterClienteEstado: 'Con deuda',
        }),
      },
    ],

    // 3. Detalle por cliente (tabla) y por sucursal (barras)
    [
      {
        tipo: 'ranking',
        titulo: 'Clientes con saldo pendiente',
        subtitulo: (f, d) => (d.total > 6 ? `Top 6 de ${d.total} clientes` : ''),
        vacio: 'Ningún cliente tiene saldo pendiente.',
        ayuda: 'Foto de hoy, ordenado por saldo. Clic para abrir la ficha del cliente.',
        columnas: [
          { titulo: 'Cliente', campo: 'nombre', destacar: true, barra: 'proporcion' },
          { titulo: 'Facturas', campo: 'facturas', formato: 'numero', derecha: true },
          { titulo: 'Saldo', campo: 'saldo', formato: 'clp', destacar: true, derecha: true },
        ],
        // una(): saldoPorCliente se calcula una sola vez aunque se use dos veces
        datos: (f, { una }) => ({ filas: una(saldoPorCliente).slice(0, 6), total: una(saldoPorCliente).length }),
        alClic: (fila) => ClientesModule.openClienteFromExternal(fila.clave),
      },
      {
        tipo: 'barras',
        orientacion: 'horizontal',
        titulo: 'Saldo por sucursal',
        vacio: 'Sin saldo por cobrar.',
        ayuda: 'Foto de hoy: saldo pendiente por sucursal del cliente. Clic para filtrar la sucursal.',
        datos: (f) => conSaldo(f).agruparPor('sucursal').sumar('saldo'),
        alClic: (p, nav) => nav.filtrarGlobal('sucursal', p.clave),
      },
    ],
  ],
};
```

Qué muestra el ejemplo: KPIs con variación y minigráfico, un KPI con `null` («—»), `menorEsMejor`, barras apiladas por estado con `estados`, una dona filtrada, una tabla con barra de proporción, barras horizontales por sucursal, un filtro propio, `nav.filtrar`, `nav.filtrarGlobal`, `nav.ir` con controles del CRM, una ficha del CRM, `una()`, una opción-función (`subtitulo`) y el estado vacío.

---

## 13. Cómo verificar

Abre la maqueta (sección 1) con las herramientas del navegador abiertas (F12, pestaña Consola). Recarga con Ctrl+F5 para no ver archivos viejos en caché.

1. **Carga:** la consola no muestra errores ni respuestas 404, el dashboard aparece en el menú en el lugar esperado y su sección abre.
2. **Filtros globales:** recorre las 5 sucursales × los 4 períodos. Las cifras cambian con sentido, ningún widget queda vacío sin mensaje y no aparecen `NaN`, `undefined`, `Infinity` ni «$NaN».
3. **Filtros propios:** prueba cada opción y «Quitar filtro». El subtítulo «Mostrando: …» refleja el filtro.
4. **Foto de hoy:** las cifras marcadas como «foto de hoy» no deben cambiar al cambiar el período.
5. **alClic, enlaces y acciones:** prueba cada uno. Al navegar a otra sección, los filtros de destino quedan puestos y la lista coincide con lo que mostraba el gráfico. Hacia un dashboard, revisa el subtítulo «Mostrando: …» del destino: es el que dice qué filtros quedaron aplicados (7.4). Espera a que el dashboard deje de verse atenuado antes de hacer clic: durante el render (unos 110 ms tras cambiar un filtro) los clics se pierden (sección 14).
6. **Re-render:** cambia filtros varias veces seguidas. Ningún gráfico debe crecer ni moverse.
7. **Vista móvil** (375 px, con el modo dispositivo del navegador) y una ventana de unos 1.100 px: las filas se apilan y nada se desborda. Las tablas pueden tener scroll interno (8.7), pero ninguna tarjeta debe salirse por la derecha (ver 14).
8. **Resto de la app:** los otros dashboards y el CRM siguen funcionando.

Errores típicos:

| Síntoma | Causa probable |
|---|---|
| No aparece ningún dashboard y el menú solo tiene el CRM | error de sintaxis o `import` con ruta mala en el config o en `registro.js` (la consola muestra el error o un 404) |
| Ningún dashboard carga: el área principal queda en blanco y el menú muestra solo algunos | un filtro `opciones: 'auto'` sin `fuente` o con una fuente mal escrita (la consola dice `Fuente desconocida`) |
| Un widget queda en blanco y la consola dice `[dashboards] error en widget …` | excepción en `datos` o en una opción-función (campo mal escrito, selector no importado) |
| La consola dice `tipo de widget desconocido` | `tipo` mal escrito; el widget no aparece |
| El dashboard queda semitransparente y no responde | excepción en `vacio.si` |
| Un filtro propio deja todo en 0 | el campo es booleano o numérico, o el valor no coincide exactamente (tildes, mayúsculas) |
| Un filtro propio no cambia un widget | la fuente de ese widget no tiene un campo con ese nombre |
| Colores inesperados en un gráfico de estados | falta `estados: '<fuente>'`, o las claves no son los valores crudos |
| Dos widgets que debían ser mitades quedan angostos | anchos que suman 4, como `[2, 2]` (ver 7.1) |
| Un tooltip (i) se corta o muestra texto raro | comillas dobles o `<` dentro de `ayuda` |

---

## 14. Limitaciones conocidas

Bugs heredados del sistema original y límites del motor y de los datos. No se corrigen como parte de agregar dashboards; tenlos en cuenta al diseñar `alClic` y métricas:

- **Órdenes de Trabajo** no tiene filtros por incidencias, conflicto, prioridad ni origen: un clic en esas categorías solo puede llevar a la lista sin filtrar exacto. Para una sola OT usa `OrdenesModule.openOtFromExternal(id)`.
- **Órdenes de Trabajo aplica el período global** a su lista. Si llegas desde una cifra «foto de hoy» (abiertas, atrasadas, backlog), se ocultan las OT abiertas que empezaron fuera del período elegido. Tampoco recibe un mes ni una semana: un `alClic` desde un gráfico mensual o semanal lleva a las OT del período global, no a las del punto clicado. En gráficos por tiempo usa `enlace` o filtra el propio dashboard (8.3).
- `nav.ir` no lleva el scroll al inicio: el destino se abre a la altura en que estaba la página.
- **Bodega:** al llegar con `filterBodEstado` (o cualquier filtro) no se activa la pestaña correspondiente: si el usuario estaba en otra pestaña (Movimientos, Compras, Reposición), no ve el filtro aplicado hasta volver a «Stock». Lo mismo pasa con `filterMovTipo` y `filterMovProducto` (vista Movimientos).
- **Cotizaciones:** el filtro de estado que fijes al navegar queda puesto hasta que el usuario lo cambie.
- **Facturas:** el estado está fijo en los datos. Registrar un pago cambia `pagado` y `saldo`, pero no `estado`. No hay fecha de vencimiento, así que «Vencida» no depende de la fecha.
- `fechaTerminoReal` es una copia de `fechaTermino`: «cumplimiento de plazos» siempre daría 100 %.
- Los datos de prueba asignan horas también a OT programadas, y `duracionDias` vale 0 para una OT de un solo día.
- El margen de `resumenIngresos` y `getMargenPorLinea` usa `Math.max(0, …)`: un margen negativo se muestra como 0.
- La rotación de inventario (`getAlertasOperativas().rotacionLabel`) tiene un mínimo de 0,8x e ignora la sucursal.
- La vigencia de cotizaciones usa 15 días por defecto en la fuente `cotizaciones`, pero la ficha de Cotizaciones no usa ese valor por defecto.
- El embudo cuenta las cotizaciones «Vencida» como emitidas, pero no como pendientes.
- **Móvil, tablas:** dentro de una fila de 2 columnas (`[1, 1]` o `{ columnas: 2 }`), una tabla de 5 columnas ensancha toda la fila más allá de los 375 px y el borde derecho queda cortado, también el de los widgets vecinos (pasa hoy con «Ranking por sucursal» en Dashboard y «Ventas por vendedor» en Ventas). Sola en su fila, la tabla se queda dentro de la pantalla con scroll horizontal interno (como «Carga por responsable» en Operaciones). Además tiene alto máximo de 520 px con scroll vertical interno. Recomendación: 4 columnas como máximo y las tablas anchas solas en su fila (8.7).
- Las grillas «de otras combinaciones» de anchos (7.1) no se adaptan en pantallas angostas.
- **Render diferido:** tras cambiar un filtro, el dashboard espera unos 110 ms antes de redibujar y mientras tanto se ve atenuado y **no recibe clics** (`pointer-events: none`): un clic en un gráfico en ese lapso se pierde sin aviso. El usuario debe volver a hacer clic.
- Si el usuario sale de un dashboard antes de que termine de renderizar (unos 110 ms), al volver puede ver datos del filtro anterior hasta el siguiente cambio.
- `inventario` no tiene fecha y no hay fuentes de compras ni movimientos de bodega (3.6): no se pueden mostrar tendencias de stock, consumo ni compras sin proponer una fuente nueva.
- En los gráficos `linea`, el clic usa el modo «índice»: hace clic en la primera serie visible de ese mes, no necesariamente en la línea que el usuario apuntó.
- Chart.js y Lucide se cargan desde CDN (`lucide@latest`): sin internet no hay gráficos ni íconos.
