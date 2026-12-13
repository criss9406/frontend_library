/* =========================================================
   WIDGET 'meta' — cumplimiento de meta: bloque total + uno por
   categoría (p. ej. sucursal), con barra de avance
   ---------------------------------------------------------
   datos: {
     total:  { clave, nombre, valor, meta, pct }      bloque destacado (opcional)
     items:  [{ clave, nombre, valor, meta, pct }]    en el orden a mostrar
     activa: clave seleccionada ('todas' = ninguna; resalta y atenúa el resto)
   }
   opciones: titulo, ayuda (texto o (f, datos) => texto), alClic(item, nav) opcional
   Dibuja su propio encabezado (no usa .dash-card-header ni enlace).
   Va solo en su fila (ocupa el ancho completo).
   ========================================================= */
import { formatCLP } from '../../core/formato.js';
import { ayudaHtml, clpCompacto } from './comun.js';

function columna({ clave, nombre, valor, meta, pct }, esTotal, activa) {
  const barWidth = Math.min(100, Math.max(0, pct));
  const isReached = pct >= 100;
  const todas = activa === undefined || activa === null || activa === 'todas';
  const isSelected = esTotal ? todas : activa === clave;
  const isDimmed = !esTotal && !todas && !isSelected;
  const badgeCls = isReached ? 'meta-pct-ok' : 'meta-pct-progress';
  const tooltipTxt = `${nombre}: ${formatCLP(valor)} de ${formatCLP(meta)} (${pct}%)`;

  return `
        <button
          type="button"
          class="dash-meta-col ${esTotal ? 'is-global' : ''} ${isSelected && !esTotal ? 'is-active-branch' : ''} ${isDimmed ? 'is-dimmed' : ''}"
          data-meta-clave="${clave}"
          title="${tooltipTxt}"
        >
          <div class="dash-meta-col-top">
            <span class="dash-meta-col-name">${nombre}</span>
            <span class="meta-pct-badge ${badgeCls}">${pct}%</span>
          </div>
          <div class="dash-meta-col-nums">
            <strong class="dash-meta-val">${clpCompacto(valor)}</strong>
            <span class="dash-meta-target">/ ${clpCompacto(meta)}</span>
          </div>
          <div class="dash-meta-track">
            <div class="dash-meta-fill ${!isReached ? 'is-warn' : ''}" style="width:${barWidth}%;"></div>
          </div>
        </button>
      `;
}

export default {
  tarjeta: 'dash-meta-card',

  render(tarjeta, datos, op, ctx) {
    const d = datos || {};
    const items = d.items || [];
    tarjeta.innerHTML = `
      <div class="dash-meta-header">
        <div class="dash-title-wrap">
          <h3 class="card-subtitle-title">${op.titulo || ''}</h3>
          ${ayudaHtml(op.ayuda)}
        </div>
      </div>
      <div class="dash-meta-grid">
        ${d.total ? columna(d.total, true, d.activa) : ''}
        ${items.map((it) => columna(it, false, d.activa)).join('')}
      </div>
    `;

    if (ctx.clic) {
      tarjeta.onclick = (e) => {
        const btn = e.target.closest('[data-meta-clave]');
        if (!btn) return;
        const todos = d.total ? [d.total, ...items] : items;
        const item = todos.find((it) => String(it.clave) === btn.dataset.metaClave);
        if (item) ctx.clic(item);
      };
    }
  },
};
