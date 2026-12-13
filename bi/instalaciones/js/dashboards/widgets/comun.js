/* =========================================================
   WIDGETS — utilidades compartidas (formato, chips, ayudas)
   No es un widget: no va en el índice.
   ========================================================= */
import { formatCLP } from '../../core/formato.js';

/* Valor con formato:
     'clp' (por defecto) $1.234.567 · 'numero' 1.234 · 'pct' 42% ·
     'dias' 3 días (1 día; decimales con coma) · 'horas' 1.234 h · 'texto' tal cual */
const numeroCL = (v) => (Number(v) || 0).toLocaleString('es-CL');
function formatear(valor, formato = 'clp') {
  if (formato === 'texto') return String(valor ?? '');
  if (formato === 'numero') return numeroCL(valor);
  if (formato === 'pct') return `${valor}%`;
  if (formato === 'dias') return `${numeroCL(valor)} ${Number(valor) === 1 ? 'día' : 'días'}`;
  if (formato === 'horas') return `${numeroCL(valor)} h`;
  return formatCLP(valor);
}

/* Sin dato: null o undefined se muestran como «—» en cualquier formato */
const SIN_DATO = '—';
function formatearOVacio(valor, formato) {
  return valor === null || valor === undefined ? SIN_DATO : formatear(valor, formato);
}

/* Eje Y compacto en CLP: $0, $850K, $1.5M, $2M */
function tickCLP(v) {
  if (v === 0) return '$0';
  if (Math.abs(v) < 1000000) return '$' + Math.round(v / 1000) + 'K';
  const m = v / 1000000;
  return '$' + (Number.isInteger(m) ? m : m.toFixed(1)) + 'M';
}

/* Ticks del eje de valores según el formato del widget */
function ticksDe(formato = 'clp') {
  if (formato === 'clp') return { callback: tickCLP };
  if (formato === 'pct') return { callback: (v) => `${numeroCL(v)}%` };
  if (formato === 'numero') return { callback: (v) => numeroCL(v) };
  if (formato === 'dias') return { callback: (v) => `${numeroCL(v)} d` };
  if (formato === 'horas') return { callback: (v) => `${numeroCL(v)} h` };
  return {};
}

/* Mensaje de «sin datos» dentro de una tarjeta (opción `vacio` de los widgets).
   vacio: true → texto por defecto · 'texto' → ese texto · false/omitido → no aplica */
const VACIO_DEFECTO = 'Sin datos para mostrar en este periodo.';
function textoVacio(vacio) {
  if (!vacio) return null;
  return typeof vacio === 'string' ? vacio : VACIO_DEFECTO;
}
function vacioHtml(texto) {
  return `
                <div class="empty-state-inline dash-vacio">
                  <i data-lucide="bar-chart-2" class="empty-state-icon"></i>
                  <p class="empty-state-desc">${texto}</p>
                </div>`;
}

/* Monto compacto: $1,2M · $850K */
function clpCompacto(val) {
  const n = Number(val) || 0;
  if (Math.abs(n) >= 1000000) return `$${(n / 1000000).toFixed(1).replace('.', ',')}M`;
  if (Math.abs(n) >= 1000) return `$${Math.round(n / 1000)}K`;
  return formatCLP(n);
}

/* Ícono (i) con tooltip */
function ayudaHtml(texto) {
  return texto ? `<span class="info-tip" tabindex="0" data-tip="${texto}"><i data-lucide="info"></i></span>` : '';
}

/* Chip de variación (resultado de formatVariacion) */
function chipHtml(v, extra = '', estilo = '') {
  if (!v) return '';
  return `<span class="delta-chip ${v.cls}"${estilo ? ` style="${estilo}"` : ''}>${v.arrow} ${v.label}${extra}</span>`;
}

/* Sparkline SVG (mismo trazo que el Dashboard original) */
function sparklineSvg(values, color) {
  if (!values || values.length < 2) return '';
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const w = 82;
  const h = 30;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * (w - 4) + 2;
      const y = h - 3 - ((v - min) / span) * (h - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return `<svg class="sparkline-svg" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${pts}" /></svg>`;
}

/* Leyenda HTML clicable bajo un gráfico (oculta/muestra datasets) */
function leyendaHtml(datasets) {
  return datasets
    .map(
      (ds, idx) => `
              <button type="button" class="dash-legend-item" data-ds-idx="${idx}">
                <span class="dash-legend-swatch ${ds.borderDash ? 'is-dashed' : ''}" style="background-color:${ds.borderColor};"></span>
                <span>${ds.label}</span>
              </button>
            `
    )
    .join('');
}

function enlazarLeyenda(el, obtenerChart) {
  el.onclick = (e) => {
    const btn = e.target.closest('[data-ds-idx]');
    const chart = obtenerChart();
    if (!btn || !chart) return;
    const idx = Number(btn.dataset.dsIdx);
    const visible = chart.isDatasetVisible(idx);
    chart.setDatasetVisibility(idx, !visible);
    btn.classList.toggle('is-hidden', visible);
    chart.update();
  };
}

/* Agrega HTML al final de un contenedor y devuelve el primer elemento agregado */
function agregar(contenedor, html) {
  const antes = contenedor.lastElementChild;
  contenedor.insertAdjacentHTML('beforeend', html);
  return antes ? antes.nextElementSibling : contenedor.firstElementChild;
}

export { formatear, formatearOVacio, SIN_DATO, ticksDe, textoVacio, vacioHtml, tickCLP, clpCompacto, ayudaHtml, chipHtml, sparklineSvg, leyendaHtml, enlazarLeyenda, agregar };
