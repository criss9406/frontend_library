/* =========================================================
   DASHBOARD «VENTAS» — desempeño comercial
   ---------------------------------------------------------
   Historia de arriba hacia abajo:
     1. Resumen     KPIs: ingresos vs. meta, ticket, conversión, ciclo
     2. Tendencia   ingresos vs. meta mensual · ingresos por línea
     3. Pipeline    embudo comercial · cotizaciones por vencer
     4. Equipo      ventas por vendedor · motivos de rechazo
     5. Clientes    top clientes · nuevos vs. recurrentes · cartera
   Cifras: js/datos/selectores/ventas.js y consulta.
   Sin colores: los pone cada widget desde js/core/paleta.js.

   Filtros propios: vendedor y línea. consulta los aplica a
   'ingresos' y 'cotizaciones'. Excepciones resueltas aquí:
     - la meta es por sucursal: con vendedor o línea no se muestra
       (compararla con una parte de los ingresos sería engañoso);
     - 'facturas' no tiene vendedor ni línea: el vendedor se aplica
       por el vendedor del cliente; la línea no aplica (se avisa
       en el título de la cartera).
   ========================================================= */
import { CotizacionesModule } from '../modulos/cotizaciones.js';
import { ClientesModule } from '../modulos/clientes.js';
import { consulta } from '../datos/consulta.js';
import { LINEAS_NEGOCIO_LIST } from '../datos/hechos.js';
import { formatVariacion } from '../core/formato.js';
import { clpCompacto } from './widgets/comun.js';
import {
  getIngresosVsMeta,
  getIngresosVsMetaMensual,
  getTicketPromedio,
  getTasaConversion,
  getCicloVenta,
  getEmbudo,
  getCotizacionesPorVencer,
  getMotivosRechazo,
  getTopClientes,
  getCarteraPorEstado,
} from '../datos/selectores/ventas.js';

/* ---------- Ayudantes ---------- */
const SIN_FILTRO = ['todas', 'todos', '', null, undefined];
const hay = (v) => !SIN_FILTRO.includes(v);
// La meta mensual es por sucursal: solo se compara sin filtro de vendedor ni de línea
const conMeta = (f) => !hay(f.vendedor) && !hay(f.linea);
const motivoMeta = (f) => (hay(f.vendedor) ? 'vendedor' : 'línea');

const sinMostrador = (id) => Boolean(id) && id !== 'MOSTRADOR';
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* Variación donde subir es malo (días de ciclo): mismo chip, semáforo invertido */
function invertirSemaforo(v) {
  if (!v || v.cls === 'delta-flat') return v;
  return { ...v, cls: v.cls === 'delta-up' ? 'delta-down' : 'delta-up' };
}

/* Sparkline de 6 meses: cálculo propio por mes sobre una fuente */
const tendencia6m = (fuente, f, fn) => consulta(fuente, f).periodo({ meses: 6 }).agruparPor('mes').agregar(fn).valores;

const ticketFilas = (filas) => {
  const docs = new Set(filas.map((r) => r.documentoId)).size;
  return docs ? filas.reduce((s, r) => s + r.monto, 0) / docs : 0;
};
const conversionFilas = (filas) => pct(filas.filter((r) => r.estado === 'Aprobada').length, filas.filter((r) => r.emitida).length);
const cicloFilas = (filas) => {
  const d = filas.filter((r) => r.estado === 'Aprobada' && r.diasHastaAprobacion !== null).map((r) => r.diasHastaAprobacion);
  return d.length ? d.reduce((a, b) => a + b, 0) / d.length : 0;
};

/* Vendedor del cliente (las facturas no tienen vendedor propio) */
const vendedorDeCliente = (id) => {
  const c = ClientesModule.getClienteById(id);
  return c ? c.vendedor || null : null;
};

/* Navegación a Cotizaciones con sus filtros limpios; el último control dispara el render */
const irACotizaciones = (nav, extra = {}) => nav.ir('cotizaciones', {
  filterCotServicio: 'todos',
  filterCotTipoDoc: 'todos',
  filterCotVendedor: hay(nav.f.vendedor) ? nav.f.vendedor : 'todos',
  filterCotEstado: 'todos',
  ...extra,
});

/* Vendedores conocidos (para listar a todos, aunque no hayan cotizado en el período) */
const vendedores = () => consulta('cotizaciones', {}).periodo('todo').agruparPor('vendedor').contar().claves.filter((v) => v !== 'Sin dato');

export default {
  id: 'ventas',
  menu: 'Ventas',
  titulo: 'Desempeño Comercial',
  icono: 'trending-up',
  usaBusqueda: false, // como Crecimiento: el buscador global no afecta a los dashboards

  filtros: [
    { campo: 'vendedor', etiqueta: 'Vendedor', opciones: 'auto', fuente: 'cotizaciones', todas: 'Todos' },
    { campo: 'linea', etiqueta: 'Línea de negocio', etiquetaCorta: 'Línea', opciones: LINEAS_NEGOCIO_LIST },
  ],

  vacio: {
    si: (f) => consulta('ingresos', f).sumar('monto') === 0
      && consulta('ingresos', f).periodo('anterior').sumar('monto') === 0
      && consulta('cotizaciones', f).contar() === 0
      && consulta('cotizaciones', f).periodo('anterior').contar() === 0,
    titulo: 'Sin actividad comercial para esta combinación de filtros',
    texto: 'Prueba con otro periodo o sucursal, o quita el filtro de vendedor o de línea de negocio.',
  },

  filas: [
    // 1. Resumen
    [
      {
        tipo: 'kpi',
        titulo: (f) => (conMeta(f) ? 'Ingresos vs. meta' : 'Ingresos del periodo'),
        ayuda: 'Servicios facturados más venta de productos del periodo, comparados con la meta mensual de la sucursal (× meses del periodo). Con filtro de vendedor o línea no se muestra la meta, porque se define por sucursal.',
        datos: (f) => {
          const m = getIngresosVsMeta(f);
          const anterior = consulta('ingresos', f).periodo('anterior').sumar('monto');
          return {
            valor: m.ingresos,
            sub: conMeta(f) ? `${m.pct}% de la meta` : '',
            comparaciones: [{ variacion: formatVariacion(m.ingresos, anterior), texto: 'vs. per. ant.' }],
            tendencia: consulta('ingresos', f).periodo({ meses: 6 }).agruparPor('mes').sumar('monto').valores,
          };
        },
      },
      {
        tipo: 'kpi',
        titulo: 'Ticket promedio',
        ayuda: 'Monto promedio por documento de venta (factura, facturación de servicios o venta de productos) emitido en el periodo.',
        datos: (f) => {
          const t = getTicketPromedio(f);
          const docs = consulta('ingresos', f).contarDistintos('documentoId');
          return {
            valor: t.valor,
            sub: plural(docs, 'documento', 'documentos'),
            comparaciones: [{ variacion: t.variacion, texto: 'vs. per. ant.' }],
            tendencia: tendencia6m('ingresos', f, ticketFilas),
          };
        },
      },
      {
        tipo: 'kpi',
        titulo: 'Tasa de conversión',
        formato: 'texto', // '—' sin cotizaciones emitidas (0% sería engañoso)
        ayuda: 'Cotizaciones y proyectos aprobados sobre los emitidos (todo estado salvo Borrador), según fecha de emisión.',
        datos: (f) => {
          const c = getTasaConversion(f);
          return {
            valor: c.emitidas ? `${c.pct}%` : '—',
            sub: c.emitidas ? `${c.aprobadas} de ${c.emitidas}` : 'Sin emitidas',
            comparaciones: c.emitidas ? [{ variacion: c.variacion, texto: 'vs. per. ant.' }] : [],
            tendencia: tendencia6m('cotizaciones', f, conversionFilas),
          };
        },
      },
      {
        tipo: 'kpi',
        titulo: 'Ciclo de venta',
        formato: 'texto', // '—' sin aprobadas (0 días sería engañoso)
        ayuda: 'Días promedio entre la emisión y la aprobación de las cotizaciones aprobadas del periodo. Menos días es mejor.',
        datos: (f) => {
          const c = getCicloVenta(f);
          const anterior = Math.round(cicloFilas(consulta('cotizaciones', f).periodo('anterior').filas()));
          return {
            valor: c.cotizaciones ? `${c.dias} días` : '—',
            sub: c.cotizaciones ? plural(c.cotizaciones, 'aprobada', 'aprobadas') : 'Sin aprobadas',
            comparaciones: c.cotizaciones && anterior
              ? [{ variacion: invertirSemaforo(formatVariacion(c.dias, anterior)), texto: 'vs. per. ant.' }]
              : [],
            tendencia: tendencia6m('cotizaciones', f, cicloFilas),
          };
        },
      },
    ],

    // 2. Tendencia
    [
      {
        tipo: 'linea',
        titulo: (f) => (conMeta(f) ? 'Ingresos vs. meta mensual (12 meses)' : 'Ingresos mensuales (12 meses)'),
        ayuda: (f) => (conMeta(f)
          ? 'Ingresos de cada mes frente a la meta mensual de la sucursal (línea punteada). En «Acumulado» se suman ambos.'
          : `Ingresos de cada mes. La meta no se muestra con filtro de ${motivoMeta(f)} porque se define por sucursal.`),
        controles: ['modo'],
        etiquetaAnioAnterior: 'Meta mensual',
        datos: (f) => {
          const s = getIngresosVsMetaMensual(f);
          const ingresos = s.series[0];
          return {
            etiquetas: s.etiquetas,
            series: [hay(f.linea) ? { nombre: f.linea, clave: f.linea, valores: ingresos.valores } : ingresos],
            anioAnterior: conMeta(f) ? s.series[1].valores : null,
          };
        },
      },
      {
        tipo: 'barras',
        apilado: true,
        titulo: 'Ingresos por línea de negocio (12 meses)',
        ayuda: 'Composición mensual de los ingresos por línea. Haz clic en una barra para filtrar el dashboard por esa línea.',
        datos: (f) => {
          const r = consulta('ingresos', f).periodo({ meses: 12 }).agruparPor('mes').separarPor('linea').sumar('monto');
          // Con filtro de línea, solo la serie con datos (las demás valen 0 y ensucian la leyenda)
          return hay(f.linea) ? { ...r, series: r.series.filter((s) => s.clave === f.linea) } : r;
        },
        alClic: (p, nav) => nav.filtrar('linea', p.serie),
      },
    ],

    // 3. Pipeline
    [
      {
        tipo: 'embudo',
        titulo: 'Embudo comercial',
        ayuda: 'Cotizaciones y proyectos emitidos en el periodo: cuántos avanzan a negociación y cuántos se aprueban, con el monto de cada etapa.',
        enlace: { texto: 'Ver cotizaciones', alClic: (nav) => irACotizaciones(nav) },
        datos: (f) => {
          const e = getEmbudo(f);
          const q = (estado) => consulta('cotizaciones', f).donde('estado', estado);
          return {
            etapas: [
              { nombre: 'Emitidas', cantidad: e.countEmitidas, monto: e.montoCotizado },
              { nombre: 'En negociación', cantidad: e.countNegociacion, monto: e.montoNegociacion, paso: 'avanza a negociación' },
              { nombre: 'Aprobadas', cantidad: e.countAprobadas, monto: e.montoAprobado, paso: 'aprueba' },
            ],
            pendiente: e.montoPendiente,
            indicadores: [
              { etiqueta: 'Cotizado', valor: e.montoCotizado },
              { etiqueta: 'Aprobado', valor: e.montoAprobado, destacado: true },
              { etiqueta: 'Rechazado', valor: q('Rechazada').sumar('monto') },
              { etiqueta: 'Vencidas', valor: q('Vencida').contar(), formato: 'numero' },
            ],
          };
        },
      },
      {
        tipo: 'ranking',
        estilo: 'lista',
        // El motor solo resuelve titulo/ayuda como función: el resumen va en el título
        titulo: (f, d) => (d && d.total ? `Cotizaciones por vencer · ${d.total} · ${clpCompacto(d.monto)}` : 'Cotizaciones por vencer'),
        ayuda: 'Cotizaciones abiertas cuya vigencia termina en menos de 7 días (foto de hoy: no depende del periodo). Haz clic en una para abrirla.',
        enlace: { texto: 'Ver todas', alClic: (nav) => irACotizaciones(nav) },
        vacio: 'No hay cotizaciones por vencer en los próximos 7 días.',
        datos: (f) => {
          const lista = getCotizacionesPorVencer(f);
          const vence = (n) => (n <= 0 ? 'vence hoy' : n === 1 ? 'vence mañana' : `vence en ${n} días`);
          return {
            total: lista.length,
            monto: lista.reduce((s, c) => s + c.monto, 0),
            filas: lista.slice(0, 6).map((c) => ({
              clave: c.id,
              nombre: `${c.id} · ${c.clienteNombre}`,
              detalle: `${vence(c.diasParaVencer)} · ${c.estado} · ${c.vendedor || 'Sin vendedor'}`,
              valor: c.monto,
            })),
          };
        },
        alClic: (c) => CotizacionesModule.openDocFromExternal(c.clave),
      },
    ],

    // 4. Equipo comercial
    [
      {
        tipo: 'ranking',
        titulo: 'Ventas por vendedor',
        ayuda: 'Monto aprobado de las cotizaciones emitidas en el periodo, cotizaciones ganadas sobre emitidas y días promedio hasta la aprobación. Haz clic en un vendedor para filtrar el dashboard.',
        columnas: [
          { titulo: 'Vendedor', campo: 'nombre', destacar: true, barra: 'proporcion' },
          { titulo: 'Aprobado', campo: 'aprobado', formato: 'clp', destacar: true, derecha: true },
          { titulo: 'Ganadas', campo: 'ganadas', derecha: true },
          { titulo: 'Conv.', campo: 'conversion', derecha: true },
          { titulo: 'Ciclo', campo: 'ciclo', derecha: true },
        ],
        datos: (f) => {
          const filas = consulta('cotizaciones', f).filas();
          const lista = hay(f.vendedor) ? [f.vendedor] : vendedores();
          const rows = lista.map((v) => {
            const propias = filas.filter((r) => r.vendedor === v);
            const aprobadas = propias.filter((r) => r.estado === 'Aprobada');
            const emitidas = propias.filter((r) => r.emitida).length;
            const ciclo = Math.round(cicloFilas(propias));
            return {
              clave: v,
              nombre: v,
              aprobado: aprobadas.reduce((s, r) => s + r.monto, 0),
              ganadas: `${aprobadas.length} / ${emitidas}`,
              conversion: emitidas ? `${pct(aprobadas.length, emitidas)}%` : '—',
              ciclo: ciclo ? `${ciclo} d` : '—',
            };
          });
          rows.sort((a, b) => b.aprobado - a.aprobado || a.nombre.localeCompare(b.nombre, 'es'));
          const max = rows[0] && rows[0].aprobado ? rows[0].aprobado : 1;
          rows.forEach((r) => { r.proporcion = Math.round((r.aprobado / max) * 100); });
          return rows;
        },
        alClic: (fila, nav) => nav.filtrar('vendedor', fila.clave),
      },
      {
        tipo: 'ranking',
        estilo: 'lista',
        titulo: (f, d) => (d && d.total ? `Motivos de rechazo · ${clpCompacto(d.monto)} perdidos` : 'Motivos de rechazo'),
        ayuda: 'Cotizaciones rechazadas en el periodo agrupadas por motivo, con el monto perdido. Haz clic para ver las rechazadas en Cotizaciones.',
        vacio: 'Sin cotizaciones rechazadas en este periodo.',
        datos: (f) => {
          const porMotivo = getMotivosRechazo(f);
          const monto = consulta('cotizaciones', f).donde('estado', 'Rechazada').agruparPor('motivoRechazo').sumar('monto');
          const montoDe = (clave) => monto.valores[monto.claves.indexOf(clave)] || 0;
          const total = porMotivo.valores.reduce((a, b) => a + b, 0);
          return {
            total,
            monto: monto.valores.reduce((a, b) => a + b, 0),
            filas: porMotivo.claves.map((clave, i) => ({
              clave,
              nombre: porMotivo.etiquetas[i] === 'Sin dato' ? 'Sin motivo registrado' : porMotivo.etiquetas[i],
              detalle: `${plural(porMotivo.valores[i], 'cotización', 'cotizaciones')} · ${pct(porMotivo.valores[i], total)}% de los rechazos`,
              valor: montoDe(clave),
            })),
          };
        },
        alClic: (_m, nav) => irACotizaciones(nav, { filterCotEstado: 'Rechazada' }),
      },
    ],

    // 5. Clientes y cobranza
    [
      {
        tipo: 'ranking',
        estilo: 'lista',
        titulo: (f, d) => (d && d.filas.length ? `Top 5 clientes · ${d.pct}% de los ingresos` : 'Top 5 clientes'),
        ayuda: 'Clientes con más ingresos en el periodo (sin ventas de mesón). Haz clic para abrir la ficha del cliente.',
        vacio: 'Sin clientes facturados en este periodo.',
        datos: (f) => {
          const top = getTopClientes(f, 5);
          const total = consulta('ingresos', f).sumar('monto');
          const suma = top.valores.reduce((a, b) => a + b, 0);
          return {
            pct: pct(suma, total),
            filas: top.claves.filter(sinMostrador).map((id, i) => ({
              clave: id,
              nombre: top.etiquetas[i],
              detalle: `${vendedorDeCliente(id) || 'Sin vendedor'} · ${pct(top.valores[i], total)}% del total`,
              valor: top.valores[i],
            })),
          };
        },
        alClic: (c) => ClientesModule.openClienteFromExternal(c.clave),
      },
      {
        tipo: 'dona',
        titulo: 'Clientes nuevos vs. recurrentes',
        ayuda: 'Clientes con ingresos en el periodo. Recurrente: ya tenía ingresos antes del inicio del periodo (con los mismos filtros); nuevo: es su primera compra. Variación vs. periodo anterior.',
        formato: 'numero',
        datos: (f) => {
          const contar = (cual) => {
            const q = consulta('ingresos', f).periodo(cual).donde('clienteId', sinMostrador);
            const inicio = q.rango().start;
            const activos = new Set(q.filas().map((r) => r.clienteId));
            const previos = new Set(consulta('ingresos', f).periodo('todo').donde('clienteId', sinMostrador)
              .donde('fecha', (d) => d < inicio).filas().map((r) => r.clienteId));
            const recurrentes = [...activos].filter((id) => previos.has(id)).length;
            return { nuevos: activos.size - recurrentes, recurrentes };
          };
          const cur = contar('actual');
          const prev = contar('anterior');
          return {
            items: [
              { clave: 'Recurrentes', etiqueta: 'Recurrentes', valor: cur.recurrentes, variacion: formatVariacion(cur.recurrentes, prev.recurrentes) },
              { clave: 'Nuevos', etiqueta: 'Nuevos', valor: cur.nuevos, variacion: formatVariacion(cur.nuevos, prev.nuevos) },
            ],
          };
        },
      },
      {
        tipo: 'dona',
        titulo: (f) => (hay(f.linea) ? 'Cartera por cobrar (todas las líneas)' : 'Cartera por cobrar'),
        ayuda: 'Saldo pendiente de las facturas por estado (foto de hoy: no depende del periodo). El filtro de vendedor se aplica por el vendedor del cliente; el de línea no aplica, porque una factura puede cubrir varias líneas. Haz clic para ver los clientes con deuda.',
        pistaClic: () => 'Ver clientes con deuda',
        datos: (f) => {
          const r = hay(f.vendedor)
            ? consulta('facturas', f).periodo('todo').donde('clienteId', (id) => vendedorDeCliente(id) === f.vendedor).agruparPor('estado').sumar('saldo')
            : getCarteraPorEstado(f);
          // 'Pagada' siempre tiene saldo 0: no es cartera
          return {
            items: r.claves
              .map((clave, i) => ({ clave, etiqueta: r.etiquetas[i], valor: r.valores[i] }))
              .filter((it) => it.clave !== 'Pagada'),
          };
        },
        alClic: (_it, nav) => nav.ir('clientes', {
          filterClienteTipo: 'todos',
          filterClienteComuna: 'todas',
          filterClienteLinea: 'todas',
          filterClienteEstado: 'Con deuda',
        }),
      },
    ],
  ],
};
