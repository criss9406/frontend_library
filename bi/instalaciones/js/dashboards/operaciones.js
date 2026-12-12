/* =========================================================
   DASHBOARD «OPERACIONES» — servicios en terreno
   ---------------------------------------------------------
   Historia de arriba hacia abajo:
     1. Resumen (KPIs): carga abierta hoy, atrasos, duración y horas.
     2. Flujo: backlog por semana y estado de las OT del período.
     3. Carga por responsable (tabla).
     4. Mezcla y detalle (2x2): tipo de servicio, origen/prioridad,
        margen por línea y lo que requiere atención.

   Dos tipos de cifra (se dice en cada ayuda):
     · «foto de hoy»  OT abiertas, atrasadas, backlog, incidencias y
                      stock: no dependen del período (periodo 'todo').
     · «del período»  el resto: OT cuyo inicio programado cae en él.

   Filtros propios: responsable y tipo de servicio. Solo existen en la
   fuente 'ots'. 'ingresos' (margen) e 'inventario' (stock) no tienen
   esos campos: consulta los ignora; lo avisan el título del margen
   y la ayuda de «Atención requerida».
   El buscador global no se usa (como en Crecimiento): cada fuente busca
   en campos distintos y las cifras dejarían de ser comparables.
   Sin colores: los pone cada widget desde js/core/paleta.js.
   ========================================================= */
import { consulta } from '../datos/consulta.js';
import { OrdenesModule } from '../modulos/ordenes.js';
import {
  getOtAtrasadas,
  getDuracionPromedio,
  getOtConIncidencias,
  getMargenPorLinea,
} from '../datos/selectores/operaciones.js';

const SIN_FILTRO = ['todas', 'todos', '', null, undefined];
const hayFiltroPropio = (f) => !SIN_FILTRO.includes(f.responsable) || !SIN_FILTRO.includes(f.tipoServicio);

const ots = (f) => consulta('ots', f);
const abiertasHoy = (f) => ots(f).periodo('todo').donde('abierta', true);
const numero = (n) => (Number(n) || 0).toLocaleString('es-CL');

/* Controles de la sección Órdenes de Trabajo al llegar desde aquí:
   se limpian y se trasladan los filtros propios del dashboard.
   El orden importa: el último control dispara el re-render. */
const filtrosOrdenes = (f, extra = {}) => {
  const base = {
    filterOtRecurso: 'todos',
    filterOtServicio: SIN_FILTRO.includes(f.tipoServicio) ? 'todos' : f.tipoServicio,
    filterOtResponsable: SIN_FILTRO.includes(f.responsable) ? 'todos' : f.responsable,
    filterOtEstado: 'todos',
    filterOtAtrasadas: false,
  };
  return { ...base, ...extra };
};

/* Bodega: filtro de estado de stock, sin categoría ni proveedor */
const filtrosBodega = (estado) => ({ filterBodCategoria: 'todas', filterBodProveedor: 'todos', filterBodEstado: estado });

/* Título con aviso cuando la fuente no responde a los filtros propios */
const sinFiltroPropio = (titulo) => (f) => (hayFiltroPropio(f) ? `${titulo} · sin filtro de responsable ni servicio` : titulo);

/* Título con aviso cuando no hay OT en el período */
const conAvisoVacio = (titulo) => (f) => (ots(f).contar() === 0 ? `${titulo} · sin OT en el período` : titulo);

export default {
  id: 'operaciones',
  menu: 'Operaciones',
  titulo: 'Operaciones en Terreno',
  icono: 'hard-hat',
  usaBusqueda: false,

  filtros: [
    { campo: 'responsable', etiqueta: 'Responsable', etiquetaCorta: 'Responsable', opciones: 'auto', fuente: 'ots', todas: 'Todos' },
    { campo: 'tipoServicio', etiqueta: 'Tipo de servicio', etiquetaCorta: 'Servicio', opciones: 'auto', fuente: 'ots', todas: 'Todos' },
  ],

  vacio: {
    si: (f) => ots(f).periodo('todo').contar() === 0,
    titulo: 'Sin órdenes de trabajo para esta combinación de filtros',
    texto: 'Prueba con otra sucursal o quitando el filtro de responsable o de tipo de servicio.',
  },

  filas: [
    // 1. Resumen
    [
      {
        tipo: 'kpi',
        titulo: 'OT abiertas hoy',
        formato: 'numero',
        ayuda: 'Foto de hoy: OT que no están Completadas ni Cerradas/Facturadas, de cualquier fecha. No depende del período.',
        datos: (f) => {
          const filas = abiertasHoy(f).filas();
          const enEjecucion = filas.filter((o) => o.estado === 'En ejecución').length;
          const enPausa = filas.filter((o) => o.estado === 'En pausa').length;
          return { valor: filas.length, sub: `${enEjecucion} en ejecución · ${enPausa} en pausa` };
        },
      },
      {
        tipo: 'kpi',
        titulo: 'OT atrasadas',
        formato: 'numero',
        ayuda: 'Foto de hoy: OT abiertas cuyo término programado ya pasó (misma regla que la vista de Órdenes).',
        datos: (f) => {
          const atrasadas = getOtAtrasadas(f).cantidad;
          const abiertas = abiertasHoy(f).contar();
          const pct = abiertas ? Math.round((atrasadas / abiertas) * 100) : 0;
          return { valor: atrasadas, sub: `${pct}% de las abiertas` };
        },
      },
      {
        tipo: 'kpi',
        titulo: 'Duración promedio programada',
        formato: 'texto',
        ayuda: 'Días entre el inicio y el término programados, promedio de las OT que inician en el período.',
        datos: (f) => {
          const n = ots(f).contar();
          const dias = getDuracionPromedio(f);
          return {
            valor: n ? `${numero(dias)} ${dias === 1 ? 'día' : 'días'}` : '—',
            sub: `${n} OT del período`,
          };
        },
      },
      {
        tipo: 'kpi',
        titulo: 'Horas registradas',
        formato: 'texto',
        ayuda: 'Horas cargadas en las OT que inician en el período (registro de horas por persona). Tendencia: últimos 6 meses.',
        datos: (f) => {
          // Sin variación vs. período anterior: los datos de prueba concentran
          // las OT en las últimas semanas y daría saltos de +1.700%.
          const horas = ots(f).sumar('horasTotales');
          return {
            valor: `${numero(horas)} h`,
            sub: `en ${ots(f).contar()} OT`,
            tendencia: ots(f).periodo({ meses: 6 }).agruparPor('mes').sumar('horasTotales').valores,
          };
        },
      },
    ],

    // 2. Flujo: backlog (2/3) y estado del período (1/3)
    [
      {
        tipo: 'barras',
        ancho: 2,
        apilado: true,
        formato: 'numero',
        titulo: 'Backlog: OT abiertas por semana de inicio',
        ayuda: 'Foto de hoy: OT abiertas según la semana de su inicio programado, separadas por estado. Haz clic en una barra para ver esas OT en Órdenes.',
        datos: (f) => {
          const r = abiertasHoy(f).agruparPor('semana').separarPor('estado').contar();
          return { ...r, series: (r.series || []).filter((s) => s.valores.some((v) => v > 0)) };
        },
        alClic: (p, nav) => nav.ir('ordenes', filtrosOrdenes(nav.f, { filterOtEstado: p.serie })),
      },
      {
        tipo: 'dona',
        titulo: conAvisoVacio('OT por estado'),
        formato: 'numero',
        ayuda: 'OT que inician en el período, por estado. Haz clic en un estado para verlas en Órdenes.',
        pistaClic: (it) => `Ver OT ${it.etiqueta} en Órdenes`,
        datos: (f) => {
          const r = ots(f).agruparPor('estado').contar();
          return { items: r.claves.map((c, i) => ({ clave: c, etiqueta: r.etiquetas[i], valor: r.valores[i] })) };
        },
        alClic: (it, nav) => nav.ir('ordenes', filtrosOrdenes(nav.f, { filterOtEstado: it.clave })),
      },
    ],

    // 3. Carga por responsable (ancho completo: una tabla dentro de una grilla
    //    de 1fr se desborda en móvil, ver informe de la Etapa 5)
    [
      {
        tipo: 'ranking',
        titulo: (f, filas) => {
          const total = filas && filas.total;
          return total > 8 ? `Carga por responsable · top 8 de ${total}` : 'Carga por responsable';
        },
        ayuda: 'OT que inician en el período, por responsable, ordenadas por horas. Abiertas y atrasadas: estado actual de esas mismas OT. Haz clic en una fila para filtrar el dashboard por ese responsable.',
        columnas: [
          { titulo: 'Responsable', campo: 'nombre', destacar: true, barra: 'proporcion' },
          { titulo: 'Horas', campo: 'horas', formato: 'numero', destacar: true, derecha: true },
          { titulo: 'OT', campo: 'ot', formato: 'numero', derecha: true },
          { titulo: 'Abiertas', campo: 'abiertas', formato: 'numero', derecha: true },
          { titulo: 'Atrasadas', campo: 'atrasadas', formato: 'numero', derecha: true },
        ],
        datos: (f) => {
          const grupos = new Map();
          ots(f).filas().forEach((o) => {
            const k = o.responsable || 'Sin dato';
            const g = grupos.get(k) || { clave: k, nombre: k, horas: 0, ot: 0, abiertas: 0, atrasadas: 0 };
            g.horas += o.horasTotales;
            g.ot += 1;
            if (o.abierta) g.abiertas += 1;
            if (o.atrasada) g.atrasadas += 1;
            grupos.set(k, g);
          });
          const todas = [...grupos.values()].sort((a, b) => b.horas - a.horas || b.ot - a.ot || a.nombre.localeCompare(b.nombre, 'es'));
          const max = Math.max(1, ...todas.map((g) => g.horas));
          const filas = todas.slice(0, 8).map((g) => ({ ...g, proporcion: Math.round((g.horas / max) * 100) }));
          return { filas, total: todas.length };
        },
        alClic: (fila, nav) => nav.filtrar('responsable', fila.clave),
      },
    ],

    // 4. Mezcla y detalle (2x2): tipo de servicio, origen/prioridad, margen y atención
    {
      columnas: 2,
      widgets: [
        {
          tipo: 'barras',
          orientacion: 'horizontal',
          formato: 'numero',
          titulo: conAvisoVacio('OT por tipo de servicio'),
          ayuda: 'OT que inician en el período, por tipo de servicio. Haz clic en una barra para filtrar el dashboard.',
          datos: (f) => {
            const r = ots(f).agruparPor('tipoServicio').contar();
            // Un solo color: los tipos «Mantención» y «Reparación» no son categorías
            // de la paleta y mezclarían colores de línea con el primario.
            return { etiquetas: r.etiquetas, valores: r.valores, claves: r.claves.map(() => null) };
          },
          alClic: (p, nav) => nav.filtrar('tipoServicio', p.etiqueta),
        },
        {
          tipo: 'barras',
          apilado: true,
          formato: 'numero',
          titulo: conAvisoVacio('OT por origen y prioridad'),
          ayuda: 'OT que inician en el período según de dónde vienen (directa, cotización o proyecto), separadas por prioridad.',
          datos: (f) => ots(f).agruparPor('origen').separarPor('prioridad').contar(),
        },
        {
          tipo: 'barras',
          orientacion: 'horizontal',
          formato: 'pct',
          titulo: sinFiltroPropio('Margen bruto estimado por línea'),
          ayuda: 'Utilidad bruta estimada sobre ingresos del período, por línea de negocio (mismo cálculo del Dashboard). Sale de la facturación: no depende del responsable ni del tipo de servicio.',
          datos: (f) => {
            const m = getMargenPorLinea(f);
            return { etiquetas: m.etiquetas, valores: m.valores, claves: m.etiquetas };
          },
        },
        {
          tipo: 'alertas',
          titulo: 'Atención requerida',
          ayuda: 'Foto de hoy. OT con incidencias en terreno o conflicto de recursos (si hay una sola, se abre su ficha) y productos bajo el mínimo según el estado de stock de Bodega. El stock no depende del responsable ni del tipo de servicio.',
          datos: (f) => {
            const inc = getOtConIncidencias(f);
            const stock = consulta('inventario', f).agruparPor('estadoStock').contar();
            const deStock = (estado) => stock.valores[stock.claves.indexOf(estado)] || 0;
            const pausa = ots(f).periodo('todo').donde('estado', 'En pausa').contar();
            return {
              items: [
                { clave: 'ot-incidencias', icono: 'alert-octagon', texto: 'OT con incidencias en terreno', valor: `${inc.conIncidencias}`, ids: inc.filas.filter((o) => o.conIncidencias).map((o) => o.id) },
                { clave: 'ot-conflicto', icono: 'git-merge', texto: 'OT con conflicto de recursos', valor: `${inc.conConflicto}`, ids: inc.filas.filter((o) => o.tieneConflicto).map((o) => o.id) },
                { clave: 'ot-pausa', icono: 'pause-circle', texto: 'OT en pausa', valor: `${pausa}`, gravedad: 'media' },
                { clave: 'stock', estado: 'Sin stock', icono: 'package-x', texto: 'Productos en quiebre (sin stock)', valor: `${deStock('Sin stock')}` },
                { clave: 'stock', estado: 'Crítico', icono: 'package-minus', texto: 'Productos en nivel crítico', valor: `${deStock('Crítico')}`, gravedad: 'media' },
                { clave: 'stock', estado: 'Bajo', icono: 'package', texto: 'Productos bajo el mínimo', valor: `${deStock('Bajo')}`, gravedad: 'media' },
              ],
            };
          },
          alClic: (it, nav) => {
            if (it.clave === 'ot-incidencias' || it.clave === 'ot-conflicto') {
              if (it.ids.length === 1) OrdenesModule.openOtFromExternal(it.ids[0]);
              else nav.ir('ordenes', filtrosOrdenes(nav.f));
            } else if (it.clave === 'ot-pausa') {
              nav.ir('ordenes', filtrosOrdenes(nav.f, { filterOtEstado: 'En pausa' }));
            } else if (it.clave === 'stock') {
              nav.ir('bodega', filtrosBodega(it.estado));
            }
          },
        },
      ],
    },
  ],
};
