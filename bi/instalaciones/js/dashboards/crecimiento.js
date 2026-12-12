/* =========================================================
   DASHBOARD «CRECIMIENTO» — el Dashboard original, desde config
   ---------------------------------------------------------
   Cifras: js/datos/selectores/crecimiento.js (validados en la
   Etapa 2 contra el Dashboard original) y consulta.
   Sin colores: los pone cada widget desde js/core/paleta.js.
   ========================================================= */
import { CotizacionesModule } from '../modulos/cotizaciones.js';
import { ClientesModule } from '../modulos/clientes.js';
import { consulta } from '../datos/consulta.js';
import { LINEAS_NEGOCIO_LIST } from '../datos/hechos.js';
import { getPeriodRanges } from '../datos/periodos.js';
import {
  getIngresos,
  getSerieMensual,
  getMezclaIngresos,
  getRankingSucursales,
  getClientesNuevosVsRecurrentes,
  getEmbudoComercial,
  getAlertasOperativas,
} from '../datos/selectores/crecimiento.js';
import { formatCLP } from '../core/formato.js';

/* KPI de ingresos: cifra, variaciones vs. período y año anterior, sparkline 6 meses */
const kpiIngresos = (campo, titulo, ayuda, sub) => ({
  tipo: 'kpi',
  titulo,
  ayuda,
  datos: (f, { una }) => {
    const ing = una(getIngresos);
    return {
      valor: ing.actual[campo],
      sub: sub ? sub(ing) : '',
      comparaciones: [
        { variacion: ing.variaciones[campo].vsAnterior, texto: 'vs. per. ant.' },
        { variacion: ing.variaciones[campo].vsAnioAnterior, texto: 'vs. año ant.' },
      ],
      tendencia: ing.spark[campo],
    };
  },
});

/* Filtros de la sección Órdenes de Trabajo que se limpian al llegar desde una alerta */
const OT_SIN_FILTROS = { filterOtServicio: 'todos', filterOtResponsable: 'todos', filterOtRecurso: 'todos' };

export default {
  id: 'crecimiento',
  menu: 'Dashboard',
  titulo: 'Crecimiento por Línea de Negocio',
  icono: 'layout-dashboard',
  usaBusqueda: false, // como el original: el buscador global no afecta al Dashboard

  filtros: [
    { campo: 'linea', etiqueta: 'Línea de negocio', etiquetaCorta: 'Línea', opciones: LINEAS_NEGOCIO_LIST },
  ],

  acciones: [
    {
      texto: 'Exportar resumen',
      icono: 'download',
      principal: true,
      alClic: () => CotizacionesModule.showToast('Función disponible próximamente.'),
    },
  ],

  vacio: {
    si: (f) => consulta('ingresos', f).sumar('monto') === 0 && consulta('ingresos', f).periodo('anterior').sumar('monto') === 0,
    titulo: 'Sin datos para esta combinación de filtros',
    texto: 'Prueba seleccionando otro periodo, sucursal o quitando el filtro de línea de negocio.',
  },

  filas: [
    // 1. KPIs
    [
      kpiIngresos('total', 'Ingresos totales', 'Suma de servicios facturados (fecha de emisión) más ventas de productos en el periodo.'),
      kpiIngresos('servicios', 'Ingresos por servicios', 'Excavación de pozos, instalación de equipos y mantención/reparación según facturas emitidas.'),
      kpiIngresos('productos', 'Venta de productos', 'Ingresos por venta de bombas, estanques, filtros e insumos en mesón y proyectos.'),
      kpiIngresos(
        'utilidad',
        'Utilidad bruta estimada',
        'Estimado: ingresos menos costo de materiales/productos de bodega y porcentaje estimado de mano de obra/recursos.',
        (ing) => `Margen ${ing.actual.margenPct}%`
      ),
    ],

    // 2. Meta por sucursal
    [
      {
        tipo: 'meta',
        titulo: (f) => (f.periodo === 'mes-actual'
          ? 'Cumplimiento de meta por sucursal'
          : `Cumplimiento de meta por sucursal (${getPeriodRanges(f.periodo).label})`),
        ayuda: 'Comparación de ingresos vs. meta por sucursal. Haz clic en una sucursal para filtrar el dashboard o en Total empresa para ver todas.',
        datos: (f, { una }) => {
          const ing = una(getIngresos);
          return {
            total: { clave: 'todas', nombre: 'Total empresa', valor: ing.metaGlobal.ingresos, meta: ing.metaGlobal.meta, pct: ing.metaGlobal.pct },
            items: ing.metaSucursales.map((s) => ({ clave: s.sucursal, nombre: s.nombre, valor: s.ingresos, meta: s.meta, pct: s.pct })),
            activa: f.sucursal,
          };
        },
        // Sin alClic: el Dashboard original no reacciona al clic (ver «Bugs» en MIGRACION.md)
      },
    ],

    // 3. Gráficos principales (2/3 y 1/3)
    [
      {
        tipo: 'linea',
        ancho: 2,
        titulo: 'Evolución de ingresos (últimos 12 meses)',
        ayuda: 'Ingresos mensuales facturados por servicios (prorrateados por OT) más ventas de productos. Haz clic en una línea para filtrar.',
        controles: ['modo', 'anioAnterior'],
        etiquetaTotal: 'Total ingresos',
        etiquetaAnioAnterior: 'Total año anterior',
        datos: (f) => {
          const s = getSerieMensual(f);
          const todas = f.linea === 'todas';
          return {
            etiquetas: s.etiquetas,
            series: todas ? s.series : s.series.filter((x) => x.nombre === f.linea),
            total: todas ? s.total : null,
            anioAnterior: s.totalAnioAnterior,
          };
        },
        alClic: (p, nav) => nav.filtrar('linea', p.serie),
      },
      {
        tipo: 'dona',
        titulo: 'Distribución de ingresos por línea',
        ayuda: 'Participación sobre los ingresos del periodo seleccionado y variación vs. periodo anterior. Estancada: variación entre -3% y +3%. Clic en un segmento para filtrar.',
        datos: (f) => {
          const m = getMezclaIngresos(f);
          const item = (it) => ({
            clave: it.linea,
            etiqueta: it.linea,
            valor: it.monto,
            pct: it.pct,
            variacion: it.variacion,
            tendencia: it.estadoCrec,
            seleccionado: it.selected,
            atenuado: it.dimmed,
          });
          return { items: m.items.map(item), lista: m.sortedByGrowth.map(item) };
        },
        alClic: (it, nav) => nav.filtrar('linea', it.clave),
      },
    ],

    // 4. Paneles inferiores (2x2)
    {
      columnas: 2,
      widgets: [
        {
          tipo: 'ranking',
          titulo: 'Ranking por sucursal',
          ayuda: 'Ingresos del periodo, crecimiento vs. periodo anterior, cumplimiento de meta proporcional y línea líder. Haz clic en una fila para filtrar la sucursal.',
          columnas: [
            { titulo: 'Sucursal', campo: 'nombre', destacar: true, barra: 'proporcion' },
            { titulo: 'Ingresos', campo: 'ingresos', formato: 'clp', destacar: true, derecha: true },
            { titulo: 'Crec.', campo: 'variacion', formato: 'variacion', derecha: true },
            { titulo: 'Meta', campo: 'cumplimiento', formato: 'pct', derecha: true },
            { titulo: 'Línea líder', campo: 'lineaLider', formato: 'etiqueta' },
          ],
          datos: (f) => getRankingSucursales(f).map((r) => ({
            ...r,
            clave: r.sucursal,
            nombre: r.nombre.replace('Sucursal ', '').replace('Casa Matriz — ', ''),
          })),
          alClic: (fila, nav) => nav.filtrarGlobal('sucursal', fila.clave),
        },
        {
          tipo: 'ranking',
          estilo: 'lista',
          titulo: 'Top 5 clientes',
          ayuda: 'Ranking de clientes.',
          subtitulo: 'Top 5 clientes del periodo',
          vacio: 'Sin clientes facturados en este periodo.',
          datos: (f) => getClientesNuevosVsRecurrentes(f).top5.map((c) => ({
            clave: c.clienteId,
            nombre: c.nombre,
            detalle: c.lineaPrincipal,
            valor: c.monto,
          })),
          alClic: (c) => ClientesModule.openClienteFromExternal(c.clave),
        },
        {
          tipo: 'embudo',
          titulo: 'Embudo comercial',
          ayuda: 'Desempeño de cotizaciones y proyectos emitidos en el periodo: tasa de aprobación, monto pendiente de respuesta y días promedio hasta aprobación.',
          enlace: { texto: 'Ver cotizaciones', alClic: (nav) => nav.ir('cotizaciones') },
          datos: (f) => {
            const e = getEmbudoComercial(f);
            return {
              etapas: [
                { nombre: 'Emitidas', cantidad: e.countEmitidas, monto: e.montoCotizado },
                { nombre: 'En negociación', cantidad: e.countNegociacion, monto: e.montoNegociacion, paso: 'avanza a negociación' },
                { nombre: 'Aprobadas', cantidad: e.countAprobadas, monto: e.montoAprobado, paso: 'aprueba' },
              ],
              pendiente: e.montoPendiente,
              indicadores: [
                { etiqueta: 'Cotizado', valor: e.montoCotizado },
                { etiqueta: 'Aprobado', valor: e.montoAprobado, destacado: true },
                { etiqueta: 'Conversión', valor: e.conversionPct, formato: 'pct', variacion: e.conversionVar },
                { etiqueta: 'Cierre prom.', valor: e.diasPromedioCierre, formato: 'dias' },
              ],
            };
          },
        },
        {
          tipo: 'alertas',
          titulo: 'Alertas operativas y bodega',
          ayuda: 'Indicadores críticos de terreno, inventario, compras, vencimientos comerciales y cobranza. Haz clic en cada alerta para ir al módulo.',
          datos: (f) => {
            const a = getAlertasOperativas(f);
            return {
              items: [
                { clave: 'ot-atrasadas', icono: 'alert-triangle', texto: 'OT atrasadas', valor: `${a.otAtrasadas}` },
                { clave: 'ot-pausa', icono: 'pause-circle', texto: 'OT en pausa', valor: `${a.otEnPausa}`, gravedad: 'media' },
                {
                  clave: 'bodega-stock',
                  icono: 'package-x',
                  texto: 'Productos en quiebre / bajo mínimo',
                  valor: `${a.productosQuiebre} / ${a.productosBajoMin}`,
                  activa: (a.productosQuiebre + a.productosBajoMin) > 0,
                },
                { clave: 'bodega-oc', icono: 'truck', texto: 'Órdenes de compra pendientes', valor: `${a.comprasPendientes}`, gravedad: 'media' },
                { clave: 'cot-vencer', icono: 'clock', texto: 'Cotizaciones por vencer (7 días)', valor: `${a.cotPorVencer}`, gravedad: 'media' },
                {
                  clave: 'fac-vencidas',
                  icono: 'file-warning',
                  texto: `Facturas vencidas (${a.facVencidasCount})`,
                  valor: formatCLP(a.facVencidasMonto),
                  activa: a.facVencidasCount > 0,
                },
              ],
              indicadores: [
                { etiqueta: 'OT completadas a tiempo', valor: `${a.cumplimientoPlazosPct}%` },
                { etiqueta: 'Rotación de inventario', valor: a.rotacionLabel },
              ],
            };
          },
          alClic: (it, nav) => {
            if (it.clave === 'ot-atrasadas') {
              nav.ir('ordenes', { ...OT_SIN_FILTROS, filterOtEstado: 'todos', filterOtAtrasadas: true });
            } else if (it.clave === 'ot-pausa') {
              nav.ir('ordenes', { ...OT_SIN_FILTROS, filterOtAtrasadas: false, filterOtEstado: 'En pausa' });
            } else if (it.clave === 'bodega-stock' || it.clave === 'bodega-oc') {
              nav.ir('bodega');
            } else if (it.clave === 'cot-vencer') {
              nav.ir('cotizaciones');
            } else if (it.clave === 'fac-vencidas') {
              nav.ir('clientes', { filterClienteTipo: 'todos', filterClienteComuna: 'todas', filterClienteLinea: 'todas', filterClienteEstado: 'Con deuda' });
            }
          },
        },
      ],
    },
  ],
};
