/* =========================================================
   WIDGET 'dona' — participación por categoría (Chart.js) con
   lista opcional de detalle debajo
   ---------------------------------------------------------
   datos: {
     items: [{
       clave, etiqueta, valor,
       pct?:          participación (si falta se calcula, 1 decimal)
       variacion?:    formatVariacion(...) → chip en la lista
       tendencia?:    'En crecimiento' | 'Estancada' | 'En caída' → etiqueta en la lista
       seleccionado?: true → fila resaltada
       atenuado?:     true → segmento y fila atenuados
     }]
     lista?: mismos items en el orden de la lista (por defecto, el de items)
   }
   Colores por categoría (línea de negocio, sucursal, estado) o por índice.
   opciones:
     titulo, ayuda, enlace
     lista:     true (defecto) | false → lista de detalle bajo la dona
     formato:   'clp' (defecto) | 'numero' | 'pct' | 'dias' | 'horas'
     estados:   'ots' | 'cotizaciones' | 'facturas' | 'inventario'
                fuente de los estados, para su color (ver js/core/paleta.js)
     vacio:     true | 'texto' → mensaje en vez de la dona si no hay items
                o todos valen 0 (true: texto por defecto). Defecto: sin mensaje.
     pistaClic: (item) => texto del title de cada fila (defecto 'Filtrar por …').
                Es un callback: el motor no lo resuelve como opción-función.
     alClic(item, nav) en segmento y en fila de la lista
   Ej.: { tipo: 'dona', titulo: 'Cartera por cobrar', estados: 'facturas',
          vacio: 'Sin saldo por cobrar.', datos: (f) => ({ items: [...] }) }
   ========================================================= */
import { paleta, colorDe, conAlfa } from '../../core/paleta.js';
import { formatear, chipHtml, textoVacio, vacioHtml, agregar } from './comun.js';

const TAG_TENDENCIA = { 'En crecimiento': 'tag-crecimiento', 'En caída': 'tag-caida', Estancada: 'tag-estancada' };

export default {
  tarjeta: 'dash-chart-card',
  encabezado: true,
  funciones: ['pistaClic'],

  render(tarjeta, datos, op, ctx) {
    const d = datos || {};
    const formato = op.formato || 'clp';
    const total = (d.items || []).reduce((s, it) => s + (Number(it.valor) || 0), 0);
    const mensaje = textoVacio(op.vacio);
    if (mensaje && !(d.items || []).some((it) => Number(it.valor))) {
      agregar(tarjeta, vacioHtml(mensaje));
      return undefined;
    }
    const items = (d.items || []).map((it, i) => ({
      ...it,
      color: colorDe(it.clave, i, op.estados),
      pct: it.pct ?? (total > 0 ? Math.round((it.valor / total) * 1000) / 10 : 0),
    }));
    const porClave = new Map(items.map((it) => [String(it.clave), it]));
    const lista = (d.lista || items).map((it) => porClave.get(String(it.clave)) || it);

    const wrap = agregar(tarjeta, `
                <div class="dash-canvas-wrap dash-canvas-sm">
                  <canvas></canvas>
                </div>`);

    if (op.lista !== false) {
      const pista = (it) => (op.pistaClic ? op.pistaClic(it) : `Filtrar por ${it.etiqueta}`);
      agregar(tarjeta, `
                <div class="dash-mezcla-list">${lista
                  .map((it) => {
                    const rowStyle = it.seleccionado
                      ? 'outline:1.5px solid var(--color-primary); background:var(--bg-app);'
                      : it.atenuado
                        ? 'opacity:0.55;'
                        : '';
                    return `
            <div class="dash-mezcla-row" data-clave="${it.clave}" style="${rowStyle}"${ctx.clic ? ` title="${pista(it)}"` : ''}>
              <div class="dash-mezcla-left">
                <span class="dash-color-dot" style="background:${it.color};"></span>
                <span class="dash-mezcla-name">${it.etiqueta} (${it.pct}%)</span>
              </div>
              <div class="dash-mezcla-right">
                <strong>${formatear(it.valor, formato)}</strong>
                ${chipHtml(it.variacion)}
                ${it.tendencia ? `<span class="${TAG_TENDENCIA[it.tendencia] || 'tag-estancada'}">${it.tendencia}</span>` : ''}
              </div>
            </div>
          `;
                  })
                  .join('')}</div>`);

      if (ctx.clic) {
        tarjeta.lastElementChild.addEventListener('click', (e) => {
          const row = e.target.closest('[data-clave]');
          if (row && porClave.has(row.dataset.clave)) ctx.clic(porClave.get(row.dataset.clave));
        });
      }
    }

    if (typeof window.Chart === 'undefined') return undefined;

    const chart = new window.Chart(wrap.querySelector('canvas').getContext('2d'), {
      type: 'doughnut',
      data: {
        labels: items.map((i) => i.etiqueta),
        datasets: [{
          data: items.map((i) => i.valor),
          backgroundColor: items.map((i) => (i.atenuado ? conAlfa(i.color, '40') : i.color)),
          borderWidth: 2,
          borderColor: paleta.superficie,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        onClick: (_evt, elements) => {
          if (!elements.length || !ctx.clic) return;
          const clicked = items[elements[0].index];
          if (clicked) ctx.clic(clicked);
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (c) => {
                const it = items[c.dataIndex];
                return `${it.etiqueta}: ${formatear(it.valor, formato)} (${it.pct}%)`;
              },
            },
          },
        },
      },
    });

    return { chart, destruir: () => chart.destroy() };
  },
};
