/* =========================================================
   PALETA — colores de los dashboards
   ---------------------------------------------------------
   No define colores nuevos: los lee de las variables CSS de
   css/base.css (:root) y de LINEAS_NEGOCIO_COLORS. Los configs
   de dashboard NO definen colores; los widgets piden aquí:

     paleta.primario, paleta.acento, paleta.texto, ...   (variables CSS)
     colorDe(categoria, i)   color de una categoría conocida
                             (línea de negocio, sucursal, estado);
                             si no la conoce, colorPorIndice(i)
     colorCategoria(c)       color de una categoría conocida o null
     colorPorIndice(i)       secuencia fija para series sin categoría
     conAlfa(color, '40')    '#0B3C5D' → '#0B3C5D40' (atenuado)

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

// Estados conocidos (OT, cotizaciones, facturas, stock) → color semántico
const ESTADOS = {
  positivo: ['Completada', 'Cerrada/Facturada', 'Aprobada', 'Pagada', 'OK'],
  enCurso: ['En ejecución', 'En negociación', 'Enviada', 'Parcial'],
  neutro: ['Programada', 'Borrador', 'Sin dato'],
  advertencia: ['En pausa', 'Pendiente', 'Bajo', 'Crítico'],
  peligro: ['Vencida', 'Rechazada', 'Sin stock', 'Atrasada'],
};

function colorDeEstado(estado) {
  if (ESTADOS.positivo.includes(estado)) return LINEAS_NEGOCIO_COLORS['Venta de productos'];
  if (ESTADOS.enCurso.includes(estado)) return paleta.acento;
  if (ESTADOS.neutro.includes(estado)) return paleta.textoTenue;
  if (ESTADOS.advertencia.includes(estado)) return paleta.advertencia;
  if (ESTADOS.peligro.includes(estado)) return paleta.peligro;
  return null;
}

/* Color de una categoría conocida (línea, sucursal, estado) o null */
function colorCategoria(categoria) {
  if (LINEAS_NEGOCIO_COLORS[categoria]) return LINEAS_NEGOCIO_COLORS[categoria];
  const s = SUCURSALES_ORDEN.indexOf(categoria);
  if (s >= 0) return colorPorIndice(s);
  return colorDeEstado(categoria);
}

/* Color de una categoría conocida; si no se conoce, por índice */
function colorDe(categoria, i = 0) {
  return colorCategoria(categoria) || colorPorIndice(i);
}

function conAlfa(color, alfa = '40') {
  return `${color}${alfa}`;
}

export { paleta, colorDe, colorCategoria, colorPorIndice, conAlfa };
