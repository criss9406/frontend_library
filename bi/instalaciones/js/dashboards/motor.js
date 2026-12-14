/* =========================================================
   MOTOR DE DASHBOARDS
   ---------------------------------------------------------
   Por cada config de registro.js:
     1. crea su botón en el menú lateral (antes de los módulos del CRM)
     2. crea su <section class="module-section"> con encabezado
        (título, subtítulo de contexto, filtros propios, «Quitar filtro»,
        acciones), estado vacío y la grilla de filas/widgets
     3. se suscribe a GlobalFilters y a sus filtros propios y re-renderiza
        solo cuando su sección está activa (o al activarse)
   Nada de esto se escribe en index.html.

   FORMA DEL CONFIG (export default de js/dashboards/<id>.js):
   {
     id:        'crecimiento'                 → section-<id>, data-section del menú
     menu:      'Dashboard'                   texto del menú y de la barra superior (defecto: titulo)
     titulo:    'Crecimiento por Línea de Negocio'   título de la sección
     icono:     'layout-dashboard'            ícono Lucide del menú
     usaBusqueda: false                       true (defecto): el buscador global llega en f.busqueda
     filtros: [{                              filtros propios (select en el encabezado)
       campo:    'linea'                      clave en f (consulta lo aplica si la fuente tiene ese campo)
       etiqueta: 'Línea de negocio'
       etiquetaCorta?: 'Línea'                para el subtítulo «Mostrando: … · Línea: X»
       opciones: ['A', 'B'] | [{ valor, etiqueta }] | 'auto' (con fuente: 'ots')
       todas?:   'Todas'                      texto de la opción sin filtro (valor 'todas')
     }],
     acciones: [{ texto, icono, principal?, alClic(nav) }]     botones del encabezado
     vacio: { si: (f) => boolean, titulo, texto }              estado vacío general
     filas: [
       [ widget, widget, ... ],                                fila simple
       { columnas: 2, widgets: [ ... ] },                      fila con columnas fijas (2x2)
     ],
   }
   WIDGET EN UN CONFIG:
   {
     tipo:   'kpi' | 'meta' | 'linea' | 'barras' | 'dona' | 'embudo' | 'ranking' | 'alertas'
     titulo: texto
     ayuda?: texto del (i)
     ancho?: 1 | 2                       columnas que ocupa (defecto 1)
     datos:  (f, { estado, una }) => …   f = { sucursal, periodo, busqueda, ...filtros propios }
                                          una(fn) = fn(f) calculado una sola vez por render
     alClic?: (item, nav) => …           nav = { f, filtrar(campo, v), filtrarGlobal(campo, v),
                                                 ir(seccion, { idControl: valor, ... }) }
                                          ir hacia un dashboard aplica todos sus filtros propios
                                          y renderiza una vez (valor fuera de las opciones → 'todas')
     enlace?: { texto, alClic(nav) }     botón .link-action en el encabezado
     ...opciones propias del tipo (ver cada archivo en widgets/)
   }
   OPCIONES-FUNCIÓN: cualquier opción (titulo, ayuda, subtitulo, formato,
   vacio, estados, menorEsMejor, ...) puede ser una función que se
   resuelve en cada render, después de calcular los datos:
       (f, datos, { estado }) => valor
         f      los mismos filtros que recibió datos()
         datos  lo que devolvió datos() en este render
         estado el estado de los controles del widget (p. ej. { modo })
       Ej.: titulo: (f) => (f.linea === 'todas' ? 'Ingresos' : `Ingresos · ${f.linea}`)
            subtitulo: (f, d) => `${d.total} cotizaciones`
   No se resuelven (son callbacks o se leen al montar): tipo, datos,
   alClic, enlace, ancho, controles y las que el widget declare en
   `funciones` (p. ej. pistaClic en 'dona').
   Grilla: suma de anchos 4 → grid-4 · 3 → grid-3 (o grid-charts si es 2+1)
           · 2 → dash-panels-grid · 1 widget solo → ancho completo.
   Margen entre filas: mb-6 (mb-4 si la fila es solo de KPIs); la última, sin margen.
   Alineación: los gráficos (.dash-chart-card) que quedan uno al lado del otro
   igualan la altura de su encabezado (la del más alto, con espacio bajo el
   título de los más bajos), así el área del
   gráfico empieza a la misma altura aunque solo uno tenga controles o su
   título ocupe dos líneas. Los gráficos grandes (.dash-canvas-lg) de esa
   fila alinean además el borde inferior del gráfico (eje X) aunque sus
   leyendas midan distinto. Se recalcula tras cada render y al cambiar el
   ancho del cuerpo (ventana, sidebar colapsado).
   ========================================================= */
import { SUCURSALES_MAP, refreshIcons } from '../core/formato.js';
import { GlobalFilters } from '../core/filtros-globales.js';
import { getPeriodRanges } from '../datos/periodos.js';
import { consulta, desdeFiltrosGlobales } from '../datos/consulta.js';
import * as WIDGETS from './widgets/index.js';
import { DASHBOARDS } from './registro.js';

const ESPERA_RENDER = 110; // ms; breve estado «recalculando» igual al Dashboard original
const SIN_FILTRO = ['todas', 'todos', '', null, undefined];

// Opciones que nunca se resuelven como opción-función (callbacks o leídas al montar)
const NO_RESOLVER = ['tipo', 'datos', 'alClic', 'enlace', 'ancho', 'controles'];

const CONTROLES_GLOBALES = {
  sucursal: { id: 'branchSelect', evento: 'change' },
  periodo: { id: 'periodSelect', evento: 'change' },
  busqueda: { id: 'globalSearchInput', evento: 'input' },
};

/* ---------- Utilidades ---------- */
function crear(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

function opcionesDe(fl) {
  let lista = fl.opciones || [];
  if (lista === 'auto') {
    const res = consulta(fl.fuente, {}).periodo('todo').agruparPor(fl.campo).contar();
    lista = res.claves.map((c, i) => ({ valor: c, etiqueta: res.etiquetas[i] }));
  }
  return lista.map((o) => (typeof o === 'object' ? o : { valor: o, etiqueta: String(o) }));
}

function etiquetaDeOpcion(fl, v) {
  const o = (fl._opciones || []).find((x) => String(x.valor) === String(v));
  return o ? o.etiqueta : v;
}

// Dashboards montados por id (los llena iniciarDashboards); irA los usa para fijar sus filtros
const MONTADOS = new Map();

/* Valor que se aplicará a un select de filtro propio: el pedido si es una de
   sus opciones; si no ('todos', un valor inexistente, null…), 'todas'. */
function valorDeFiltro(sel, valor) {
  const v = valor === null || valor === undefined ? '' : String(valor);
  return [...sel.options].some((o) => o.value === v) ? v : 'todas';
}

/* Dashboard montado dueño de un select de filtro propio (dash-<id>-<campo>), o null */
function dashboardDeFiltro(el) {
  if (!el || el.tagName !== 'SELECT' || !el.dataset.filtro) return null;
  const sec = el.closest('.module-section');
  const d = sec && MONTADOS.get(sec.id.replace(/^section-/, ''));
  return d && d.seccion === sec ? d : null;
}

function irA(seccion, controles = {}) {
  // Filtros propios de dashboards (dash-<id>-<campo>): se aplican todos juntos a
  // d.filtros y al select, sin eventos. El destino se renderiza una sola vez;
  // otro dashboard nombrado actualiza su encabezado y se renderiza al abrirlo.
  const destino = MONTADOS.get(seccion);
  let destinoFijado = false;
  const ids = Object.keys(controles).filter((id) => {
    const sel = document.getElementById(id);
    const d = dashboardDeFiltro(sel);
    if (!d) return true;
    const v = valorDeFiltro(sel, controles[id]);
    d.filtros[sel.dataset.filtro] = v;
    sel.value = v;
    if (d === destino) destinoFijado = true;
    else {
      actualizarEncabezado(d, GlobalFilters.getState());
      d.ultimaClave = null; // fuerza el render al activarlo
    }
    return false;
  });

  const btn = document.querySelector(`.nav-item[data-section="${seccion}"]`);
  if (window.AppNav) window.AppNav.activateSection(seccion, btn ? btn.dataset.title : undefined);
  else GlobalFilters.setActiveSection(seccion);
  // Si la activación ya programó un render, este lo reemplaza (mismo temporizador): uno solo
  if (destinoFijado) programarRender(destino);

  // Resto de controles (CRM): se fijan en orden; solo el último dispara su evento (como el Dashboard original)
  ids.forEach((id, i) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.type === 'checkbox') el.checked = Boolean(controles[id]);
    else el.value = controles[id];
    if (i === ids.length - 1) {
      const evento = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
      el.dispatchEvent(new Event(evento));
    }
  });
}

function filtrarGlobal(campo, valor) {
  const c = CONTROLES_GLOBALES[campo];
  const el = c && document.getElementById(c.id);
  if (!el) return;
  el.value = valor;
  el.dispatchEvent(new Event(c.evento));
}

/* ---------- Grilla ---------- */
function claseFila(widgets, columnas) {
  const anchos = widgets.map((w) => w.ancho || 1);
  const total = columnas || anchos.reduce((a, b) => a + b, 0);
  if (widgets.length === 1 && !columnas) return { clase: null };
  if (total === 4) return { clase: 'grid grid-4' };
  if (total === 3) {
    if (anchos.every((a) => a === 1)) return { clase: 'grid grid-3' };
    if (anchos.length === 2 && anchos[0] === 2) return { clase: 'grid grid-charts' };
  }
  if (total === 2) return { clase: 'grid dash-panels-grid' };
  // Otras combinaciones: columnas fijas (cada widget abarca su ancho) o proporcionales a los anchos
  if (columnas) return { clase: 'grid', estilo: `grid-template-columns:repeat(${columnas}, minmax(0, 1fr));`, abarcar: true };
  return {
    clase: 'grid',
    estilo: `grid-template-columns:${anchos.map((a) => `minmax(0, ${a}fr)`).join(' ')};`,
  };
}

/* ---------- Construcción ---------- */
function montarWidget(d, cfg, indice, claseExtra) {
  const mod = WIDGETS[cfg.tipo];
  if (!mod) {
    console.error(`[dashboards] tipo de widget desconocido: '${cfg.tipo}' (dashboard '${d.id}')`);
    return null;
  }
  const tarjeta = crear(`<div class="card ${mod.tarjeta || ''}${claseExtra ? ` ${claseExtra}` : ''}"></div>`);
  const w = { cfg, mod, tarjeta, indice, estado: mod.estadoInicial ? mod.estadoInicial(cfg) : {}, encabezado: null, tituloEl: null, instancia: null };

  if (mod.encabezado) {
    const titulo = typeof cfg.titulo === 'function' ? '' : (cfg.titulo || '');
    const ayuda = typeof cfg.ayuda === 'function' ? '' : (cfg.ayuda || '');
    const enc = crear(`
                <div class="dash-card-header">
                  <div class="dash-title-wrap">
                    <h3 class="card-subtitle-title">${titulo}</h3>
                    ${cfg.ayuda ? `<span class="info-tip" tabindex="0" data-tip="${ayuda}">
                      <i data-lucide="info"></i>
                    </span>` : ''}
                  </div>
                </div>`);
    if (mod.controles) {
      const cont = crear('<div class="dash-chart-actions"></div>');
      if (mod.controles(cont, cfg, w.estado, () => programarRender(d)) !== false) enc.appendChild(cont);
    }
    if (cfg.enlace) {
      const btn = crear(`<button type="button" class="link-action">${cfg.enlace.texto}</button>`);
      btn.addEventListener('click', () => cfg.enlace.alClic(navDe(d)));
      enc.appendChild(btn);
    }
    tarjeta.appendChild(enc);
    w.encabezado = enc;
    w.tituloEl = enc.querySelector('.card-subtitle-title');
    w.ayudaEl = enc.querySelector('.info-tip');
  }
  return w;
}

function montarDashboard(cfg, navList, antesDeLi, main, antesDeSeccion) {
  const menu = cfg.menu || cfg.titulo;
  const d = {
    id: cfg.id,
    menu,
    cfg,
    filtros: {},
    widgets: [],
    timer: null,
    ultimaClave: null,
    conContenido: false,
    usaBusqueda: cfg.usaBusqueda !== false,
  };
  (cfg.filtros || []).forEach((fl) => {
    fl._opciones = opcionesDe(fl);
    d.filtros[fl.campo] = 'todas';
  });

  // 1. Botón del menú lateral (mismo marcado que los ítems del CRM)
  const li = crear(`
          <li>
            <button class="nav-item" data-section="${cfg.id}" data-title="${menu}" title="${menu}">
              <i data-lucide="${cfg.icono || 'layout-dashboard'}" class="nav-icon"></i>
              <span class="nav-label">${menu}</span>
            </button>
          </li>`);
  navList.insertBefore(li, antesDeLi);

  // 2. Sección: encabezado, estado vacío y cuerpo
  const filtrosHtml = (cfg.filtros || [])
    .map((fl) => {
      const idSel = `dash-${cfg.id}-${fl.campo}`;
      return `
              <div class="dash-inline-filter">
                <label class="filter-label" for="${idSel}">${fl.etiqueta}</label>
                <select class="select-control" id="${idSel}" data-filtro="${fl.campo}" aria-label="Filtrar por ${fl.etiqueta.toLowerCase()}">
                  <option value="todas">${fl.todas || 'Todas'}</option>
                  ${fl._opciones.map((o) => `<option value="${o.valor}">${o.etiqueta}</option>`).join('\n                  ')}
                </select>
              </div>`;
    })
    .join('');
  const quitarHtml = (cfg.filtros || []).length
    ? `
              <button type="button" class="btn btn-secondary hidden" data-quitar-filtro>
                <i data-lucide="x"></i>
                <span>Quitar filtro</span>
              </button>`
    : '';
  const accionesHtml = (cfg.acciones || [])
    .map((a, i) => `
              <button type="button" class="btn ${a.principal ? 'btn-primary' : 'btn-secondary'}" data-accion="${i}">
                ${a.icono ? `<i data-lucide="${a.icono}"></i>` : ''}
                <span>${a.texto}</span>
              </button>`)
    .join('');
  const controlesHtml = filtrosHtml + quitarHtml + accionesHtml;
  const vacio = cfg.vacio || {};

  const seccion = crear(`
        <section id="section-${cfg.id}" class="module-section" aria-label="${menu}">
          <div class="dash-topbar mb-6">
            <div>
              <h2 class="section-title">${cfg.titulo || menu}</h2>
              <p class="section-subtitle"></p>
            </div>
${controlesHtml ? `
            <div class="dash-controls">${controlesHtml}
            </div>` : ''}
          </div>

          <div class="card empty-state hidden">
            <i data-lucide="${vacio.icono || 'bar-chart-2'}" class="empty-state-icon"></i>
            <p class="empty-state-title">${vacio.titulo || 'Sin datos para esta combinación de filtros'}</p>
            <p class="empty-state-desc">${vacio.texto || 'Prueba seleccionando otro periodo o sucursal.'}</p>
          </div>

          <div class="dash-cuerpo"></div>
        </section>`);
  main.insertBefore(seccion, antesDeSeccion);

  d.seccion = seccion;
  d.subtitulo = seccion.querySelector('.section-subtitle');
  d.vacioEl = seccion.querySelector('.empty-state');
  d.cuerpo = seccion.querySelector('.dash-cuerpo');
  d.btnQuitar = seccion.querySelector('[data-quitar-filtro]');

  // 3. Filas y widgets
  const filas = cfg.filas || [];
  filas.forEach((fila, iFila) => {
    const lista = Array.isArray(fila) ? fila : (fila.widgets || []);
    const columnas = Array.isArray(fila) ? null : fila.columnas;
    const ultima = iFila === filas.length - 1;
    const compacta = lista.length > 0 && lista.every((wc) => WIDGETS[wc.tipo] && WIDGETS[wc.tipo].compacto);
    const margen = ultima ? '' : (compacta ? 'mb-4' : 'mb-6');
    const { clase, estilo, abarcar } = claseFila(lista, columnas);

    let contenedor = d.cuerpo;
    if (clase) {
      contenedor = crear(`<div class="${clase}${margen ? ` ${margen}` : ''}"${estilo ? ` style="${estilo}"` : ''}></div>`);
      d.cuerpo.appendChild(contenedor);
    }
    lista.forEach((wc, i) => {
      const w = montarWidget(d, wc, i, clase ? '' : margen);
      if (!w) return;
      if (abarcar && wc.ancho > 1) w.tarjeta.style.gridColumn = `span ${wc.ancho}`;
      contenedor.appendChild(w.tarjeta);
      d.widgets.push(w);
    });
  });

  // 4. Eventos del encabezado
  seccion.querySelectorAll('[data-filtro]').forEach((sel) => {
    sel.addEventListener('change', (e) => filtrar(d, sel.dataset.filtro, e.target.value));
  });
  if (d.btnQuitar) {
    d.btnQuitar.addEventListener('click', () => {
      Object.keys(d.filtros).forEach((campo) => { d.filtros[campo] = 'todas'; });
      seccion.querySelectorAll('[data-filtro]').forEach((sel) => { sel.value = 'todas'; });
      programarRender(d);
    });
  }
  seccion.querySelectorAll('[data-accion]').forEach((btn) => {
    const a = cfg.acciones[Number(btn.dataset.accion)];
    btn.addEventListener('click', () => a.alClic && a.alClic(navDe(d)));
  });

  actualizarEncabezado(d, GlobalFilters.getState());
  return d;
}

/* ---------- Filtros y navegación que reciben los alClic ---------- */
function filtrar(d, campo, valor) {
  d.filtros[campo] = valor;
  const sel = d.seccion.querySelector(`[data-filtro="${campo}"]`);
  if (sel) sel.value = valor;
  programarRender(d);
}

function navDe(d, f) {
  return {
    f: f || construirF(d, GlobalFilters.getState()),
    filtrar: (campo, valor) => filtrar(d, campo, valor),
    filtrarGlobal,
    ir: irA,
  };
}

function construirF(d, gf) {
  const f = desdeFiltrosGlobales(gf, { ...d.filtros });
  if (!d.usaBusqueda) f.busqueda = '';
  return f;
}

function claveGlobal(d, gf) {
  return d.usaBusqueda ? `${gf.branch}|${gf.period}|${gf.search}` : `${gf.branch}|${gf.period}`;
}

function actualizarEncabezado(d, gf) {
  const ranges = getPeriodRanges(gf.period);
  const suc = gf.branch === 'todas' ? 'Todas las sucursales' : (SUCURSALES_MAP[gf.branch] || gf.branch);
  let txt = `Mostrando: ${ranges.label} · ${suc}`;
  (d.cfg.filtros || []).forEach((fl) => {
    const v = d.filtros[fl.campo];
    if (!SIN_FILTRO.includes(v)) txt += ` · ${fl.etiquetaCorta || fl.etiqueta}: ${etiquetaDeOpcion(fl, v)}`;
  });
  if (d.usaBusqueda && gf.search) txt += ` · Búsqueda: «${gf.search}»`;
  d.subtitulo.textContent = txt;

  if (d.btnQuitar) {
    const hayFiltro = Object.values(d.filtros).some((v) => !SIN_FILTRO.includes(v));
    d.btnQuitar.classList.toggle('hidden', !hayFiltro);
  }
}

/* ---------- Render ---------- */
function programarRender(d) {
  const gf = GlobalFilters.getState();
  d.ultimaClave = claveGlobal(d, gf);
  const f = construirF(d, gf);
  actualizarEncabezado(d, gf);

  clearTimeout(d.timer);
  d.cuerpo.classList.add('is-loading');
  d.timer = setTimeout(() => {
    if (GlobalFilters.getState().activeSection !== d.id) {
      d.cuerpo.classList.remove('is-loading');
      return;
    }
    renderizar(d, f);
    d.cuerpo.classList.remove('is-loading');
    refreshIcons();
    alinearEncabezados(d);
  }, ESPERA_RENDER);
}

/* Encabezados de gráficos lado a lado con la misma altura (ver cabecera).
   El espacio se agrega abajo (padding-bottom), así los títulos quedan
   en la misma línea y el gráfico empieza a la misma altura. */
function alinearEncabezados(d) {
  const lista = d.widgets.filter((w) => w.encabezado && w.tarjeta.classList.contains('dash-chart-card'));
  lista.forEach((w) => { w.encabezado.style.paddingBottom = ''; });
  const grupos = new Map();
  lista.forEach((w) => {
    const r = w.tarjeta.getBoundingClientRect();
    if (!r.width) return;
    const clave = Math.round(r.top);
    const g = grupos.get(w.tarjeta.parentElement) || new Map();
    if (!g.has(clave)) g.set(clave, []);
    g.get(clave).push(w);
    grupos.set(w.tarjeta.parentElement, g);
  });
  grupos.forEach((g) => g.forEach((fila) => {
    if (fila.length < 2) return;
    const altos = fila.map((w) => w.encabezado.getBoundingClientRect().height);
    const max = Math.max(...altos);
    fila.forEach((w, i) => {
      if (max - altos[i] >= 1) w.encabezado.style.paddingBottom = `${max - altos[i]}px`;
    });
  }));
  alinearEjes(grupos);
}

/* Gráficos grandes (.dash-canvas-lg) de la misma fila visual: el borde
   inferior del área del gráfico (eje X) queda a la misma altura aunque
   sus leyendas midan distinto. Al de pie más bajo (leyenda + relleno de
   la tarjeta) se le da margen inferior en el contenedor del canvas; como
   ese contenedor crece con flex: 1, el margen nunca agranda la fila. */
function alinearEjes(grupos) {
  grupos.forEach((g) => g.forEach((fila) => {
    const conCanvas = fila
      .map((w) => ({ w, wrap: w.tarjeta.querySelector('.dash-canvas-lg') }))
      .filter((x) => x.wrap);
    conCanvas.forEach((x) => { x.wrap.style.marginBottom = ''; });
    if (conCanvas.length < 2) return;
    const pies = conCanvas.map((x) => x.w.tarjeta.getBoundingClientRect().bottom - x.wrap.getBoundingClientRect().bottom);
    const max = Math.max(...pies);
    conCanvas.forEach((x, i) => {
      if (max - pies[i] >= 1) x.wrap.style.marginBottom = `${max - pies[i]}px`;
    });
  }));
}

/* Opciones del widget con las opciones-función ya resueltas */
function resolverOpciones(w, f, datos) {
  const fijas = NO_RESOLVER.concat(w.mod.funciones || []);
  const op = { ...w.cfg };
  Object.keys(op).forEach((k) => {
    if (typeof op[k] === 'function' && !fijas.includes(k)) op[k] = op[k](f, datos, { estado: w.estado });
  });
  return op;
}

function renderizar(d, f) {
  const esVacio = Boolean(d.cfg.vacio && d.cfg.vacio.si && d.cfg.vacio.si(f));
  d.vacioEl.classList.toggle('hidden', !esVacio);
  d.cuerpo.classList.toggle('hidden', esVacio);
  if (esVacio) return;

  const memo = new Map();
  const una = (fn) => {
    if (!memo.has(fn)) memo.set(fn, fn(f));
    return memo.get(fn);
  };
  const nav = navDe(d, f);

  d.widgets.forEach((w) => {
    if (w.instancia && typeof w.instancia.destruir === 'function') w.instancia.destruir();
    w.instancia = null;
    [...w.tarjeta.childNodes].forEach((n) => { if (n !== w.encabezado) n.remove(); });

    try {
      const datos = w.cfg.datos ? w.cfg.datos(f, { estado: w.estado, una }) : undefined;
      const op = resolverOpciones(w, f, datos);
      if (w.tituloEl && typeof w.cfg.titulo === 'function') w.tituloEl.textContent = op.titulo;
      if (w.ayudaEl && typeof w.cfg.ayuda === 'function') w.ayudaEl.setAttribute('data-tip', op.ayuda || '');
      const clic = w.cfg.alClic ? (item) => w.cfg.alClic(item, nav) : null;
      w.instancia = w.mod.render(w.tarjeta, datos, op, { f, estado: w.estado, indice: w.indice, clic }) || null;
    } catch (err) {
      console.error(`[dashboards] error en widget '${w.cfg.tipo}' («${w.cfg.titulo}») de '${d.id}':`, err);
    }
  });
  d.conContenido = true;
}

/* ---------- Arranque ---------- */
function iniciarDashboards() {
  const navList = document.querySelector('.sidebar-nav .nav-list');
  const main = document.getElementById('mainContent');
  if (!navList || !main) return [];
  const primerLi = navList.firstElementChild;
  const primeraSeccion = main.querySelector('.module-section');

  const montados = DASHBOARDS.map((cfg) => montarDashboard(cfg, navList, primerLi, main, primeraSeccion));
  montados.forEach((d) => MONTADOS.set(d.id, d));
  refreshIcons();

  montados.forEach((d) => {
    GlobalFilters.subscribe((gf) => {
      if (gf.activeSection !== d.id) return;
      if (claveGlobal(d, gf) === d.ultimaClave && d.conContenido) return;
      programarRender(d);
    });
  });

  // Al cambiar el ancho del cuerpo (ventana, sidebar colapsado), los encabezados
  // pueden pasar a otra línea: realinear. Solo cambios de ancho (evita ciclos).
  if (typeof ResizeObserver !== 'undefined') {
    montados.forEach((d) => {
      let ancho = 0;
      new ResizeObserver((entradas) => {
        const nuevo = Math.round(entradas[0].contentRect.width);
        if (!nuevo || nuevo === ancho) return;
        ancho = nuevo;
        if (d.conContenido) alinearEncabezados(d);
      }).observe(d.cuerpo);
    });
  }

  // El primer dashboard del registro es la sección activa al cargar
  if (montados.length) irA(montados[0].id);
  return montados;
}

export { iniciarDashboards };
