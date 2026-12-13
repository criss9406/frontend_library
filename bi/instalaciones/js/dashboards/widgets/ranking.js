/* =========================================================
   WIDGET 'ranking' — tabla ordenada o lista «top N»
   ---------------------------------------------------------
   estilo 'tabla' (defecto)
     datos: [{ clave, ...campos }]  (o { filas: [...] }) en el orden a mostrar
     opciones.columnas: [{
       titulo:   'Ingresos'
       campo:    'ingresos'
       formato?: 'texto' (defecto) | 'clp' | 'numero' | 'pct' | 'dias' | 'horas'
                 | 'variacion' (chip de formatVariacion) | 'etiqueta' (badge)
       destacar?: true → <strong>
       derecha?:  true → alineado a la derecha
       barra?:    'campo' con 0–100 → barra de proporción bajo el valor
     }]
     Un valor null/undefined se muestra «—» en cualquier formato.
     opciones.subtitulo: texto sobre la tabla (igual que en 'lista').
     opciones.vacio: true | 'texto' → mensaje en vez de la tabla si no hay filas
                     (true: texto por defecto). Defecto: tabla con solo encabezados.
   estilo 'lista'
     datos: [{ clave, nombre, detalle?, valor }]  (o { filas: [...] , ...extra })
     opciones: subtitulo ('Top 5 clientes del periodo'; texto o (f, datos) => texto),
               vacio (texto sin filas; defecto 'Sin datos en este periodo.'),
               formato ('clp' | 'numero' | 'pct' | 'dias' | 'horas')
   opciones comunes: titulo, ayuda, enlace, alClic(fila, nav)
   Con { filas, ...extra } los datos extra sirven a las opciones-función:
     subtitulo: (f, d) => `${d.total} en total`
   Ej.: { tipo: 'ranking', estilo: 'lista', titulo: 'Top 5 clientes',
          subtitulo: (f, d) => `${d.pct}% de los ingresos`, datos: (f) => ({ filas, pct }) }
   ========================================================= */
import { formatear, formatearOVacio, chipHtml, textoVacio, vacioHtml, agregar } from './comun.js';

function celda(fila, col) {
  const v = fila[col.campo];
  let html;
  if (col.formato === 'variacion') html = chipHtml(v);
  else if (col.formato === 'etiqueta') html = `<span class="badge badge-primary">${v}</span>`;
  else html = formatearOVacio(v, col.formato || 'texto'); // null → «—»
  if (col.destacar) html = `<strong>${html}</strong>`;
  if (col.barra) {
    html = `
                      ${html}
                      <div class="rank-bar-track"><div class="rank-bar-fill" style="width:${fila[col.barra]}%;"></div></div>
                    `;
  }
  return `<td${col.derecha ? ' class="text-right"' : ''}>${html}</td>`;
}

const subtituloHtml = (op) => (op.subtitulo ? `<span class="meta-label" style="display:block; margin-bottom:8px;">${op.subtitulo}</span>` : '');

function tabla(filas, op, clic) {
  const cols = op.columnas || [];
  return `${subtituloHtml(op)}
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              ${cols.map((c) => `<th${c.derecha ? ' class="text-right"' : ''}>${c.titulo}</th>`).join('\n              ')}
            </tr>
          </thead>
          <tbody>
            ${filas
              .map(
                (r, i) => `
                  <tr${clic ? ' class="clickable-row"' : ''} data-fila="${i}">
                    ${cols.map((c) => celda(r, c)).join('\n                    ')}
                  </tr>
                `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
}

function lista(filas, op) {
  const formato = op.formato || 'clp';
  const items = filas.length
    ? filas
        .map(
          (c, i) => `
              <div class="top-client-row" data-fila="${i}">
                <div>
                  <span class="cell-primary">${c.nombre}</span>
                  <span class="cell-secondary">${c.detalle ?? ''}</span>
                </div>
                <strong>${formatear(c.valor, formato)}</strong>
              </div>
            `
        )
        .join('')
    : `<p class="text-muted">${op.vacio || 'Sin datos en este periodo.'}</p>`;

  return `
      <div>
        ${subtituloHtml(op)}
        <div class="top-clients-list">${items}</div>
      </div>
    `;
}

export default {
  tarjeta: 'dash-panel-card',
  encabezado: true,

  render(tarjeta, datos, op, ctx) {
    const filas = Array.isArray(datos) ? datos : ((datos && datos.filas) || []);
    const cuerpo = agregar(tarjeta, '<div></div>');
    const mensaje = op.estilo !== 'lista' && !filas.length ? textoVacio(op.vacio) : null;
    cuerpo.innerHTML = mensaje ? vacioHtml(mensaje) : (op.estilo === 'lista' ? lista(filas, op) : tabla(filas, op, ctx.clic));

    if (ctx.clic) {
      cuerpo.addEventListener('click', (e) => {
        const row = e.target.closest('[data-fila]');
        if (row) ctx.clic(filas[Number(row.dataset.fila)]);
      });
    }
  },
};
