/* =========================================================
   WIDGET 'kpi' — cifra principal con variaciones y sparkline
   ---------------------------------------------------------
   datos: número | null | {
     valor:          número | null   (null/undefined → «—», en cualquier formato)
     sub?:           texto secundario junto a la cifra ('Margen 42%')
     comparaciones?: [{ variacion: formatVariacion(...), texto: 'vs. per. ant.' }]
     tendencia?:     [números] → sparkline (color automático por posición en la fila)
   }
   opciones:
     titulo, ayuda       texto o (f, datos) => texto (ver motor.js)
     formato:            'clp' (defecto) | 'numero' | 'pct' | 'dias' | 'horas' | 'texto'
     menorEsMejor:       true → invierte el color de las variaciones
                         (subir se pinta rojo y bajar verde; la flecha no cambia).
                         Ej.: { tipo: 'kpi', titulo: 'Ciclo de venta', formato: 'dias', menorEsMejor: true }
   Una fila con solo KPIs usa margen inferior compacto (mb-4).
   ========================================================= */
import { colorPorIndice } from '../../core/paleta.js';
import { formatearOVacio, ayudaHtml, chipHtml, sparklineSvg } from './comun.js';

/* Mismo chip, semáforo invertido (lo flat queda igual) */
function invertir(v) {
  if (!v || v.cls === 'delta-flat') return v;
  return { ...v, cls: v.cls === 'delta-up' ? 'delta-down' : 'delta-up' };
}

export default {
  tarjeta: 'dash-kpi-card',
  compacto: true,

  render(tarjeta, datos, op, ctx) {
    const d = datos !== null && typeof datos === 'object' ? datos : { valor: datos };
    const comps = (d.comparaciones || [])
      .map((c) => chipHtml(op.menorEsMejor ? invertir(c.variacion) : c.variacion, ` <span class="text-muted" style="font-weight:400;">${c.texto}</span>`))
      .join('\n                ');

    tarjeta.innerHTML = `
            <div class="dash-kpi-top">
              <span class="dash-kpi-label">${op.titulo || ''}</span>
              ${ayudaHtml(op.ayuda)}
            </div>
            <div class="dash-kpi-value-row">
              <span class="dash-kpi-value">${formatearOVacio(d.valor, op.formato)}</span>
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
