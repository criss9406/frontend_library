/* =========================================================
   WIDGET 'embudo' — etapas con conversión entre ellas, monto
   pendiente e indicadores laterales
   ---------------------------------------------------------
   datos: {
     etapas: [{ nombre, cantidad, monto, paso? }]
             paso: texto del conector que lleva a esa etapa
             ('avanza a negociación'); el % se calcula solo
             (cantidad de esta etapa / la anterior, entero).
     pendiente?: monto → franja «Pendiente de respuesta»
     indicadores?: [{ etiqueta, valor, formato?, destacado?, variacion? }]
   }
   opciones:
     titulo, ayuda, enlace
     unidad:            ['doc', 'docs'] (singular/plural de la cantidad)
     etiquetaFlujo:     'Flujo de conversión'
     etiquetaPendiente: 'Pendiente de respuesta:'
     formato:           'clp' (defecto) para montos e indicadores sin formato propio
     vacio:             true | 'texto' → mensaje en vez del embudo si no hay
                        etapas o todas tienen cantidad 0 (true: texto por defecto).
                        Defecto: sin mensaje (se dibuja el embudo en 0).
   Ej.: { tipo: 'embudo', titulo: 'Embudo comercial',
          vacio: 'Sin cotizaciones emitidas en este periodo.', datos: (f) => ({ etapas: [...] }) }
   ========================================================= */
import { formatear, chipHtml, textoVacio, vacioHtml, agregar } from './comun.js';

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

export default {
  tarjeta: 'dash-panel-card',
  encabezado: true,

  render(tarjeta, datos, op) {
    const d = datos || {};
    const etapas = d.etapas || [];
    const formato = op.formato || 'clp';
    const [uno, varios] = op.unidad || ['doc', 'docs'];
    const cant = (n) => `${n} ${n === 1 ? uno : varios}`;

    const mensaje = textoVacio(op.vacio);
    if (mensaje && !etapas.some((e) => Number(e.cantidad))) {
      agregar(tarjeta, vacioHtml(mensaje));
      return;
    }

    const piramide = etapas
      .map((e, i) => {
        const conector = i === 0 ? '' : `
            <div class="funnel-connector">
              <span class="funnel-step-pill">↓ ${pct(e.cantidad, etapas[i - 1].cantidad)}% ${e.paso || ''}</span>
            </div>
`;
        return `${conector}
            <div class="funnel-stage-box stage-${i + 1}">
              <span class="funnel-stage-title">${e.nombre} · ${cant(e.cantidad)}</span>
              <span class="funnel-stage-amount">${formatear(e.monto, formato)}</span>
            </div>
`;
      })
      .join('');

    const indicadores = (d.indicadores || [])
      .map((k) => {
        const valor = formatear(k.valor, k.formato || formato);
        const chip = k.variacion ? `
              ${chipHtml(k.variacion, '', 'font-size:11px; margin-left:4px;')}
            ` : '';
        return `
          <div class="funnel-kpi-item">
            <span class="meta-label">${k.etiqueta}</span>
            <span class="funnel-kpi-value${k.destacado ? ' is-approved' : ''}">${k.variacion ? `
              ${valor}` : valor}${chip}</span>
          </div>
`;
      })
      .join('');

    const cuerpo = agregar(tarjeta, '<div class="dash-embudo-cuerpo"></div>');
    cuerpo.innerHTML = `
      <div class="funnel-split-layout">
        <div class="funnel-flow-col">
          <span class="funnel-flow-label">${op.etiquetaFlujo || 'Flujo de conversión'}</span>

          <div class="funnel-pyramid">${piramide}          </div>
${d.pendiente !== undefined && d.pendiente !== null ? `
          <div class="funnel-pending-bar">
            <i data-lucide="clock"></i>
            <span>${op.etiquetaPendiente || 'Pendiente de respuesta:'}</span>
            <strong>${formatear(d.pendiente, formato)}</strong>
          </div>` : ''}
        </div>

        <div class="funnel-kpis-col">${indicadores}        </div>
      </div>
    `;
  },
};
