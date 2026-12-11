# LogiFinance · Comercio Exterior — Resumen funcional

Maqueta de una aplicación de una sola página para una agencia de comercio exterior (Perú). Sirve para gestionar la parte financiera de las **carpetas de importación**: provisiones de fondos de clientes, gastos de terceros, gastos extras, mesa de cambio (FX) y cobranza.

- **Stack:** HTML + CSS plano + JavaScript sin módulos ES, con scripts secuenciales y Chart.js local (`vendor/`).
- **Datos:** todos en memoria (`js/store.js`). No hay backend ni persistencia, y un refresco de página reinicia el estado.
- **Fecha de referencia del demo:** `2026-02-03`. Todos los cálculos de días y vencimientos se hacen contra esa fecha.
- **Moneda:** USD, con tipo de cambio PEN para FX.

## Estructura

| Archivo | Rol |
|---|---|
| `index.html` | Layout: sidebar, topbar con selector de rol, contenedor de vistas, drawer y modales |
| `js/store.js` | Datos maestros, estado, pub/sub, cálculos financieros (`window.AppStore`) |
| `js/app.js` | Router, helpers de formato y de toasts, y orquestación de vistas |
| `js/view-dashboard.js` | Tablero Ejecutivo |
| `js/view-carpetas.js` | Carpetas y Embarques |
| `js/view-finanzas.js` | Tesorería, Mesa de Cambio y Clientes |
| `css/styles.css`, `css/componentes.css` | Sistema visual y componentes |

## Navegación y roles

Sidebar con 5 vistas: **Tablero Ejecutivo**, **Carpetas y Embarques**, **Tesorería y Provisiones**, **Mesa de Cambio (FX)** y **Clientes y Cartolas**.

El selector superior alterna entre dos perfiles:

- **Vista Finanzas:** ve montos, márgenes, fugas, provisiones, FX y cartera.
- **Vista Operaciones:** ve solo información operativa (vía, ETA, naviera, demurrage). Se ocultan los márgenes y la pestaña de Rendición. Tesorería y FX quedan inaccesibles y redirigen a Carpetas.

## Datos de ejemplo

- **5 clientes importadores**, cada uno con RUC, ejecutivo, días de crédito y línea de crédito en USD.
- **8 carpetas** (IMP-2026-084 a 091) en distintas etapas, vías (marítimo FCL/LCL, aéreo) y escenarios financieros.
- **3 abonos de clientes** (transferencias globales), con asignaciones por carpeta. `TRF-0143` queda con saldo disponible para imputar.
- **3 operaciones FX** con tipo de cambio real y tipo de cambio cobrado al cliente.

Los casos están armados a propósito para mostrar problemas típicos del rubro:
- 084 tiene provisión insuficiente, así que se cubre con caja propia.
- 086 no tiene provisión.
- 087 tiene un demurrage de USD 480 sin refacturar.
- 091 tiene un aforo físico de USD 220 sin refacturar.

**Etapas de una carpeta:** Cotización / Apertura → En Tránsito → En Aduana → Por Rendir / Facturar → Facturado → Cerrado / Pagado.

## Lógica financiera (por carpeta)

- `totalGastosTerceros = presupuestoTerceros + gastos extras`
- `déficit de provisión = max(0, totalGastosTerceros − provisionRecibida)`, que es la **caja propia comprometida**.
- `saldo a favor = max(0, provisionRecibida − totalGastosTerceros)`
- **Fuga** = gastos extras no refacturados.
- `margen neto real = honorarios − fuga`
- `cobertura = provisión / gastos de terceros` (máximo 100%).
- **Resultado FX** = `montoUSD × (TC cobrado − TC real)`.

## Vistas

### 1. Tablero Ejecutivo
- **Barra de filtros fija:** período (todos, mes actual, 30, 60 o 90 días), cliente y etapa. Muestra chips de filtros activos y un contador, y tiene el botón Limpiar.
- **Filtrado desde los gráficos:** al hacer clic en un elemento de un gráfico se filtra el tablero.
- **Vista Finanzas:**
  - 4 KPIs con sparkline y delta: Caja propia comprometida, Fugas por gastos extras sin rendir, Margen neto real (honorarios + FX) y DSO con cartera vencida.
  - Medidor de DSO con tramos por vencer, vencido hasta 30 días y vencido a más de 30 días.
  - Cobertura de caja internacional a 15 días, agrupada por naviera: compromiso vs. provisión.
  - Rentabilidad por cliente, con detección de **«clientes vampiro»** (alto volumen con poco margen o mucha caja consumida).
  - Tabla de rentabilidad detallada, que se abre desde un `<details>`.
- **Vista Operaciones:**
  - Carpetas por etapa.
  - ETAs de los próximos 15 días.
  - Demurrage por vencer, con urgencia: vencido, crítico (2 días o menos), advertencia (5 días o menos) u ok.

### 2. Carpetas y Embarques
Tres sub-vistas, con un filtro por cliente y un toggle «solo con alertas financieras»:
- **Listado:** tabla con código, cliente, vía y BL/AWB, etapa, estado de provisión (Cubierta, Parcial o Sin provisión), alerta de extras sin rendir y margen neto (solo Finanzas). Al hacer clic en una fila se abre el detalle.
- **Kanban:** 6 columnas, una por etapa. Cada tarjeta tiene chips contextuales según el rol y un selector para **mover la etapa**.
- **Calendario:** mes con hitos de ETA, vencimiento de demurrage y vencimiento de rendición/factura. Se filtra por tipo, se navega por mes y cada hito abre su carpeta.
- **Drawer de detalle** con selector de etapa y dos pestañas:
  - *Operación e Imprevistos:* datos logísticos (naviera, ruta, contenedor, ETA, demurrage, incoterm, proveedor) y registro de gastos extras (demurrage, almacenaje, aforo físico, falso flete).
  - *Rendición Financiera* (solo Finanzas): provisión vs. gastos, déficit o saldo a favor, y marcado de cada gasto como refacturado.
- **Modal «Nueva Carpeta»** para el alta.

### 3. Tesorería y Provisiones (Finanzas)
- KPIs: total recibido, total imputado y saldo disponible.
- Tabla de transferencias de clientes con su saldo.
- **Registrar transferencia:** formulario con validación; la transferencia queda como saldo a favor.
- **Imputar a carpetas:** modal que reparte un abono entre las carpetas abiertas del cliente, mostrando el déficit de cada una. Calcula distribuido y restante en vivo, valida que no se exceda el saldo y, al guardar, actualiza la provisión de cada carpeta.

### 4. Mesa de Cambio (FX) (Finanzas)
- KPIs: volumen comprado, número de operaciones y resultado cambiario.
- Tabla de operaciones con banco, monto USD, TC real, TC cobrado, proveedor y carpetas cubiertas, y spread positivo o negativo.
- **Registrar compra de divisa:** formulario con validación, selección múltiple de carpetas y **vista previa del spread en vivo**.

### 5. Clientes y Cartolas
- Directorio de importadores con carpetas activas, saldo a favor, caja comprometida, honorarios, fugas, DSO y línea de crédito.
- Cartola cronológica por cliente (código en `view-finanzas.js`).

## Interacciones transversales
- Los cambios (mover etapa, registrar gasto, imputar abono, registrar FX) actualizan el estado en memoria y se **reflejan en todas las vistas** por el mecanismo de suscripción del store.
- Toasts de confirmación y de error, drawer lateral y modales.
- Validación de formularios con mensajes por campo.
- Se escapan textos al construir HTML en el tablero, y se destruyen las instancias de Chart.js en cada re-render para evitar fugas.

## Limitaciones de la maqueta
- Sin backend, sin persistencia y sin autenticación (el rol se cambia con un botón).
- Los sparklines y deltas del tablero son ilustrativos, no hay histórico real.
- Un solo tipo de moneda (USD) y la fecha de «hoy» está fija.
