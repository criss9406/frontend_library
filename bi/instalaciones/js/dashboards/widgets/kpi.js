/* =========================================================
   WIDGET 'kpi' — cifra principal con variaciones y sparkline
   ---------------------------------------------------------
   datos: número | {
     valor:          número
     sub?:           texto secundario junto a la cifra ('Margen 42%')
     comparaciones?: [{ variacion: formatVariacion(...), texto: 'vs. per. ant.' }]
     tendencia?:     [números] → sparkline (color automático por posición en la fila)
   }
   opciones: titulo, ayuda, formato ('clp' | 'numero' | 'pct' | 'dias' | 'texto')
   Una fila con solo KPIs usa margen inferior compacto (mb-4).
   ========================================================= */
import { colorPorIndice } from '../../core/paleta.js';
import { formatear, ayudaHtml, chipHtml, sparklineSvg } from './comun.js';

export default {
  tarjeta: 'dash-kpi-card',
  compacto: true,

  render(tarjeta, datos, op, ctx) {
    const d = typeof datos === 'number' ? { valor: datos } : (datos || {});
    const comps = (d.comparaciones || [])
      .map((c) => chipHtml(c.variacion, ` <span class="text-muted" style="font-weight:400;">${c.texto}</span>`))
      .join('\n                ');

    tarjeta.innerHTML = `
            <div class="dash-kpi-top">
              <span class="dash-kpi-label">${op.titulo || ''}</span>
              ${ayudaHtml(op.ayuda)}
            </div>
            <div class="dash-kpi-value-row">
              <span class="dash-kpi-value">${formatear(d.valor, op.formato)}</span>
              ${d.sub ? `<span class="dash-kpi-submetric">${d.sub}</span>` : ''}
            </div>
            <div class="dash-kpi-bottom">
              <div class="dash-kpi-deltas">
                ${comps}
              </div>
              ${sparklineSvg(d.tendencia, colorPorIndice(ctx.indice))}
            </div>
          `;
  },
};
