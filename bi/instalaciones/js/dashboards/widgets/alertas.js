/* =========================================================
   WIDGET 'alertas' — lista de alertas clicables + franja de
   indicadores breves
   ---------------------------------------------------------
   datos: {
     items: [{
       clave:     'ot-atrasadas' (se entrega a alClic)
       icono:     nombre Lucide ('alert-triangle')
       texto:     'OT atrasadas'
       valor:     3 | '2 / 5' | '$1.200.000' (se muestra tal cual)
       activa?:   true si hay algo que atender (por defecto: Number(valor) > 0)
       gravedad?: 'alta' (defecto) | 'media'   → rojo / naranjo cuando está activa
     }]
     indicadores?: [{ etiqueta, valor }]   (color automático por posición)
   }
   opciones: titulo, ayuda, enlace, alClic(item, nav)
   Sin opción vacio: la lista se arma en el config y siempre tiene filas
   (una alerta en 0 se muestra en verde, «sin problema»).
   ========================================================= */
import { agregar } from './comun.js';

const COLORES_INDICADOR = ['var(--color-primary)', 'var(--color-accent-hover)'];

export default {
  tarjeta: 'dash-panel-card',
  encabezado: true,

  render(tarjeta, datos, op, ctx) {
    const d = datos || {};
    const items = (d.items || []).map((it) => {
      const activa = it.activa ?? (Number(it.valor) > 0);
      const sev = !activa ? 'ok' : it.gravedad === 'media' ? 'warning' : 'danger';
      return { ...it, sev };
    });
    const indicadores = d.indicadores || [];

    const cuerpo = agregar(tarjeta, '<div></div>');
    cuerpo.innerHTML = `
      <div class="alerts-list">
        ${items
          .map(
            (it, i) => `
              <button type="button" class="alert-row" data-alerta="${i}">
                <span class="alert-row-left">
                  <span class="alert-icon-badge alert-sev-${it.sev}"><i data-lucide="${it.icono}"></i></span>
                  <span>${it.texto}</span>
                </span>
                <span class="badge ${it.sev === 'danger' ? 'badge-danger' : it.sev === 'warning' ? 'badge-warning' : ''}">${it.valor}</span>
              </button>
            `
          )
          .join('')}
      </div>
${indicadores.length ? `
      <div class="ops-health-strip">${indicadores
        .map((k, i) => `
        <div class="dash-mini-box">
          <span class="meta-label">${k.etiqueta}</span>
          <strong style="font-size:16px; color:${COLORES_INDICADOR[i % COLORES_INDICADOR.length]};">${k.valor}</strong>
        </div>`)
        .join('')}
      </div>` : ''}
    `;

    if (ctx.clic) {
      cuerpo.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-alerta]');
        if (btn) ctx.clic(items[Number(btn.dataset.alerta)]);
      });
    }
  },
};
