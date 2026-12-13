/* =========================================================
   PALETA — colores de los dashboards
   ---------------------------------------------------------
   No define colores nuevos: los lee de las variables CSS de
   css/base.css (:root) y de LINEAS_NEGOCIO_COLORS. Los configs
   de dashboard NO definen colores; los widgets piden aquí:

     paleta.primario, paleta.acento, paleta.texto, ...   (variables CSS)
     colorDe(categoria, i, fuente?)  color de una categoría conocida
                             (línea de negocio, sucursal, estado);
                             si no la conoce, colorPorIndice(i)
     colorCategoria(c, fuente?)      color de una categoría conocida o null
     colorDeEstado(estado, fuente?)  color de un estado (ver ESTADOS_POR_FUENTE)
     colorPorIndice(i)       secuencia fija para series sin categoría
     conAlfa(color, '40')    '#0B3C5D' → '#0B3C5D40' (atenuado)

   Estados: cada fuente tiene su propio mapa, alineado con los
   badges (css/crm.css, css/componentes.css y css/dashboards.css):
     ots           .badge-ot-*            Programada → primario, En ejecución → acento,
                                          En pausa → advertencia, Completada → verde,
                                          Cerrada/Facturada → texto secundario
     cotizaciones  .badge-borrador, ...   Borrador → texto secundario, Enviada → primario,
                                          En negociación → acento, Aprobada → verde,
                                          Rechazada → peligro, Vencida → advertencia
     facturas      getEstadoFacturaBadge  Pagada → acento, Parcial → advertencia,
                                          Pendiente → primario, Vencida → peligro
     inventario    .badge-stock-*         OK → verde, Bajo → advertencia,
                                          Crítico y Sin stock → peligro
   «Verde» es el verde de la paleta de líneas (Venta de productos):
   el verde de .badge-aprobada / .badge-ot-completada (#137A54) no
   es una variable CSS y no se agregan colores.
   Sin `fuente`, un estado se busca en todos los mapas; el único
   nombre repetido con distinto color es «Vencida» (cotización →
   advertencia, factura → peligro): sin fuente se usa peligro.
   Los widgets reciben la fuente con la opción `estados`
   ('ots' | 'cotizaciones' | 'facturas' | 'inventario').

   Los valores se devuelven en mayúsculas ('#0B3C5D'), igual que
   están escritos en el CSS y en LINEAS_NEGOCIO_COLORS.
   ========================================================= */
import { LINEAS_NEGOCIO_COLORS } from '../data/dashboard.js';

const VARIABLES = {
  primario: '--color-primary',
  primarioHover: '--color-primary-hover',
  primarioClaro: '--color-primary-light',
  acento: '--color-accent',
  acentoHover: '--color-accent-hover',
  acentoClaro: '--color-accent-light',
  fondo: '--bg-app',
  superficie: '--bg-surface',
  borde: '--border-color',
  texto: '--text-primary',
  textoSecundario: '--text-secondary',
  textoTenue: '--text-muted',
  advertencia: '--color-warning',
  peligro: '--color-danger',
};

// Valores de respaldo (los mismos de css/base.css) por si el CSS aún no cargó
const RESPALDO = {
  primario: '#0B3C5D',
  primarioHover: '#092F49',
  primarioClaro: '#E8F0F6',
  acento: '#1CA7B8',
  acentoHover: '#168C9B',
  acentoClaro: '#E6F7F9',
  fondo: '#F4F7FA',
  superficie: '#FFFFFF',
  borde: '#DDE5EE',
  texto: '#142433',
  textoSecundario: '#5A6B7C',
  textoTenue: '#8494A5',
  advertencia: '#E67E22',
  peligro: '#D64545',
};

function leerVariable(nombre, respaldo) {
  if (typeof document === 'undefined') return respaldo;
  const v = getComputedStyle(document.documentElement).getPropertyValue(nombre).trim();
  return v ? v.toUpperCase() : respaldo;
}

const paleta = {};
Object.keys(VARIABLES).forEach((clave) => {
  Object.defineProperty(paleta, clave, {
    enumerable: true,
    get: () => leerVariable(VARIABLES[clave], RESPALDO[clave]),
  });
});

// Secuencia por índice: los dos colores corporativos y luego los
// complementarios de las líneas de negocio (sin colores nuevos).
function secuencia() {
  return [
    paleta.primario,
    paleta.acento,
    LINEAS_NEGOCIO_COLORS['Venta de productos'],
    LINEAS_NEGOCIO_COLORS['Mantención y reparación'],
    paleta.textoSecundario,
    paleta.acentoHover,
    paleta.advertencia,
    paleta.textoTenue,
  ];
}

function colorPorIndice(i = 0) {
  const s = secuencia();
  return s[((i % s.length) + s.length) % s.length];
}

const SUCURSALES_ORDEN = ['santiago', 'valparaiso', 'concepcion', 'laserena'];

// Estados por fuente → nombre del color en `paleta` ('verde' = línea Venta de productos)
const ESTADOS_POR_FUENTE = {
  ots: {
    Programada: 'primario',
    'En ejecución': 'acento',
    'En pausa': 'advertencia',
    Completada: 'verde',
    'Cerrada/Facturada': 'textoSecundario',
  },
  cotizaciones: {
    Borrador: 'textoSecundario',
    Enviada: 'primario',
    'En negociación': 'acento',
    Aprobada: 'verde',
    Rechazada: 'peligro',
    Vencida: 'advertencia',
  },
  facturas: {
    Pagada: 'acento',
    Parcial: 'advertencia',
    Pendiente: 'primario',
    Vencida: 'peligro',
  },
  inventario: {
    OK: 'verde',
    Bajo: 'advertencia',
    'Crítico': 'peligro',
    'Sin stock': 'peligro',
  },
};
// Estados sin fuente propia
const ESTADOS_GENERALES = { 'Sin dato': 'textoTenue', Atrasada: 'peligro' };
// Nombres repetidos entre fuentes: cuál gana cuando no se indica la fuente
const ESTADOS_AMBIGUOS = { Vencida: 'peligro' };

function colorPorNombre(nombre) {
  return nombre === 'verde' ? LINEAS_NEGOCIO_COLORS['Venta de productos'] : paleta[nombre];
}

/* Color de un estado; `fuente` resuelve los nombres repetidos (Vencida) */
function colorDeEstado(estado, fuente) {
  const mapa = fuente && ESTADOS_POR_FUENTE[fuente];
  if (mapa && mapa[estado]) return colorPorNombre(mapa[estado]);
  if (ESTADOS_AMBIGUOS[estado]) return colorPorNombre(ESTADOS_AMBIGUOS[estado]);
  if (ESTADOS_GENERALES[estado]) return colorPorNombre(ESTADOS_GENERALES[estado]);
  const f = Object.keys(ESTADOS_POR_FUENTE).find((k) => ESTADOS_POR_FUENTE[k][estado]);
  return f ? colorPorNombre(ESTADOS_POR_FUENTE[f][estado]) : null;
}

/* Color de una categoría conocida (línea, sucursal, estado) o null */
function colorCategoria(categoria, fuente) {
  if (LINEAS_NEGOCIO_COLORS[categoria]) return LINEAS_NEGOCIO_COLORS[categoria];
  const s = SUCURSALES_ORDEN.indexOf(categoria);
  if (s >= 0) return colorPorIndice(s);
  return colorDeEstado(categoria, fuente);
}

/* Color de una categoría conocida; si no se conoce, por índice */
function colorDe(categoria, i = 0, fuente) {
  return colorCategoria(categoria, fuente) || colorPorIndice(i);
}

function conAlfa(color, alfa = '40') {
  return `${color}${alfa}`;
}

export { paleta, colorDe, colorCategoria, colorDeEstado, colorPorIndice, conAlfa };
