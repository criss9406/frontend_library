/* =========================================================
   WIDGET 'linea' — serie temporal (Chart.js) con leyenda clicable
   ---------------------------------------------------------
   datos: {
     etiquetas:     ['Ene 26', ...]
     series:        [{ nombre, clave?, valores }]   una línea por serie (color por categoría)
     total?:        [valores]   línea gruesa con la suma (null = no se dibuja)
     anioAnterior?: [valores]   línea punteada de comparación
   }
   Los datos vienen siempre en modo mensual: el widget acumula si
   el usuario elige «Acumulado».
   opciones:
     titulo, ayuda, ancho
     controles:           ['modo', 'anioAnterior'] (pestañas Mensual/Acumulado y casilla)
     etiquetaTotal:       'Total'
     etiquetaAnioAnterior:'Total año anterior'
     formato:             'clp' (tooltip y eje)
     alClic(punto, nav):  punto = { serie, etiqueta, indice, valor } (solo series, no total)
   ========================================================= */
import { paleta, colorDe } from '../../core/paleta.js';
import { formatear, tickCLP, leyendaHtml, enlazarLeyenda, agregar } from './comun.js';

const acumular = (arr) => {
  let acc = 0;
  return arr.map((v) => { acc += v; return acc; });
};

export default {
  tarjeta: 'dash-chart-card',
  encabezado: true,

  estadoInicial() {
    return { modo: 'mensual', anioAnterior: true };
  },

  controles(cont, op, estado, cambiar) {
    const ctl = op.controles || [];
    const partes = [];
    if (ctl.includes('modo')) {
      partes.push(`
                    <div class="view-tabs">
                      <button type="button" class="tab-btn ${estado.modo === 'mensual' ? 'active' : ''}" data-modo="mensual">Mensual</button>
                      <button type="button" class="tab-btn ${estado.modo === 'acumulado' ? 'active' : ''}" data-modo="acumulado">Acumulado</button>
                    </div>`);
    }
    if (ctl.includes('anioAnterior')) {
      partes.push(`
                    <label class="dash-toggle-label">
                      <input type="checkbox" data-anio-anterior ${estado.anioAnterior ? 'checked' : ''} />
                      <span>Comparar año anterior</span>
                    </label>`);
    }
    if (!partes.length) return false;
    cont.innerHTML = partes.join('');

    const tabs = cont.querySelector('.view-tabs');
    if (tabs) {
      tabs.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-modo]');
        if (!btn) return;
        estado.modo = btn.dataset.modo;
        tabs.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.modo === estado.modo));
        cambiar();
      });
    }
    const chk = cont.querySelector('[data-anio-anterior]');
    if (chk) {
      chk.addEventListener('change', (e) => {
        estado.anioAnterior = e.target.checked;
        cambiar();
      });
    }
    return true;
  },

  render(tarjeta, datos, op, ctx) {
    const d = datos || {};
    const modo = (x) => (ctx.estado.modo === 'acumulado' ? acumular(x || []) : (x || []));
    const series = d.series || [];

    const datasets = series.map((s, i) => {
      const color = colorDe(s.clave ?? s.nombre, i);
      return {
        type: 'line',
        label: s.nombre,
        data: modo(s.valores),
        borderColor: color,
        backgroundColor: color,
        borderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 5,
        tension: 0.25,
        fill: false,
      };
    });
    const origen = series.map((s) => s);

    if (d.total) {
      datasets.push({
        type: 'line',
        label: op.etiquetaTotal || 'Total',
        data: modo(d.total),
        borderColor: paleta.texto,
        backgroundColor: paleta.texto,
        borderWidth: 3,
        pointRadius: 3.5,
        pointHoverRadius: 6,
        tension: 0.25,
        fill: false,
        order: 0,
      });
      origen.push(null);
    }

    if (d.anioAnterior && ctx.estado.anioAnterior !== false) {
      datasets.push({
        type: 'line',
        label: op.etiquetaAnioAnterior || 'Total año anterior',
        data: modo(d.anioAnterior),
        borderColor: paleta.textoTenue,
        backgroundColor: paleta.textoTenue,
        borderDash: [5, 4],
        borderWidth: 2,
        pointRadius: 2.5,
        tension: 0.25,
        fill: false,
        order: 0,
      });
      origen.push(null);
    }

    const wrap = agregar(tarjeta, `
                <div class="dash-canvas-wrap dash-canvas-lg">
                  <canvas></canvas>
                </div>`);
    const leyenda = agregar(tarjeta, `
                <div class="dash-chart-legend${datasets.length <= 3 ? ' is-single-row' : ''}"></div>`);

    if (typeof window.Chart === 'undefined') return undefined;

    const formato = op.formato || 'clp';
    const chart = new window.Chart(wrap.querySelector('canvas').getContext('2d'), {
      type: 'line',
      data: { labels: d.etiquetas || [], datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        onClick: (_evt, elements) => {
          if (!elements.length || !ctx.clic) return;
          const idx = elements[0].datasetIndex;
          const s = origen[idx];
          if (!s) return;
          const i = elements[0].index;
          ctx.clic({ serie: s.clave ?? s.nombre, etiqueta: (d.etiquetas || [])[i], indice: i, valor: datasets[idx].data[i] });
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (c) => `${c.dataset.label}: ${formatear(c.parsed.y, formato)}`,
            },
          },
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            beginAtZero: true,
            ticks: formato === 'clp' ? { callback: tickCLP } : {},
          },
        },
      },
    });

    leyenda.innerHTML = leyendaHtml(datasets);
    enlazarLeyenda(leyenda, () => chart);

    return { chart, destruir: () => chart.destroy() };
  },
};
