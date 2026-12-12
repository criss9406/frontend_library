/* =========================================================
   WIDGET 'barras' — barras verticales, horizontales o apiladas
   ---------------------------------------------------------
   datos: resultado de consulta(...).agruparPor(...)
     { etiquetas, valores, claves? }                 una serie
     { etiquetas, claves?, series: [{ nombre, clave?, valores }] }  varias series
   Colores: una serie → por categoría de cada barra (línea, sucursal,
   estado) o color primario; varias series → por categoría de la serie
   o por índice.
   opciones:
     titulo, ayuda, ancho
     orientacion: 'vertical' (defecto) | 'horizontal'
     apilado:     false | true
     formato:     'clp' (defecto) | 'numero' | 'pct' | 'dias'
     alto:        'lg' (340px mín.) | 'sm' (190px)
     alClic(punto, nav): punto = { clave, etiqueta, indice, valor, serie? }
   ========================================================= */
import { paleta, colorDe, colorCategoria } from '../../core/paleta.js';
import { formatear, tickCLP, leyendaHtml, enlazarLeyenda, agregar } from './comun.js';

export default {
  tarjeta: 'dash-chart-card',
  encabezado: true,

  render(tarjeta, datos, op, ctx) {
    const d = datos || {};
    const etiquetas = d.etiquetas || [];
    const claves = d.claves || etiquetas;
    const horizontal = op.orientacion === 'horizontal';
    const formato = op.formato || 'clp';
    const varias = Array.isArray(d.series);

    const datasets = varias
      ? d.series.map((s, i) => {
        const color = colorDe(s.clave ?? s.nombre, i);
        return { label: s.nombre, data: s.valores, backgroundColor: color, borderColor: color, borderRadius: 4, maxBarThickness: 42 };
      })
      : [{
        label: op.titulo || '',
        data: d.valores || [],
        backgroundColor: claves.map((c) => colorCategoria(c) || paleta.primario),
        borderColor: paleta.primario,
        borderRadius: 4,
        maxBarThickness: 42,
      }];

    const wrap = agregar(tarjeta, `
                <div class="dash-canvas-wrap ${op.alto === 'sm' ? 'dash-canvas-sm' : 'dash-canvas-lg'}">
                  <canvas></canvas>
                </div>`);
    const leyenda = varias
      ? agregar(tarjeta, `
                <div class="dash-chart-legend${datasets.length <= 3 ? ' is-single-row' : ''}"></div>`)
      : null;

    if (typeof window.Chart === 'undefined') return undefined;

    const ejeValor = {
      beginAtZero: true,
      stacked: Boolean(op.apilado),
      ticks: formato === 'clp' ? { callback: tickCLP } : {},
    };
    const ejeCategoria = { stacked: Boolean(op.apilado), grid: { display: false } };

    const chart = new window.Chart(wrap.querySelector('canvas').getContext('2d'), {
      type: 'bar',
      data: { labels: etiquetas, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: horizontal ? 'y' : 'x',
        onClick: (_evt, elements) => {
          if (!elements.length || !ctx.clic) return;
          const { index, datasetIndex } = elements[0];
          ctx.clic({
            clave: claves[index],
            etiqueta: etiquetas[index],
            indice: index,
            valor: datasets[datasetIndex].data[index],
            serie: varias ? (d.series[datasetIndex].clave ?? d.series[datasetIndex].nombre) : undefined,
          });
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (c) => `${varias ? `${c.dataset.label}: ` : ''}${formatear(horizontal ? c.parsed.x : c.parsed.y, formato)}`,
            },
          },
        },
        scales: horizontal ? { x: ejeValor, y: ejeCategoria } : { x: ejeCategoria, y: ejeValor },
      },
    });

    if (leyenda) {
      leyenda.innerHTML = leyendaHtml(datasets);
      enlazarLeyenda(leyenda, () => chart);
    }

    return { chart, destruir: () => chart.destroy() };
  },
};
