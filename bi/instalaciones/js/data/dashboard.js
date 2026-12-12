import { PRODUCTOS_CATALOGO } from './cotizaciones.js';

/* =========================================================
   CONFIGURACIÓN Y DATOS HISTÓRICOS (24 MESES) — DASHBOARD
   (Bloque separado y comentado para fácil reemplazo por API)
   ========================================================= */
const LINEAS_NEGOCIO_LIST = [
  'Excavación de pozos',
  'Instalación de equipos',
  'Mantención y reparación',
  'Venta de productos',
];

const LINEAS_NEGOCIO_COLORS = {
  'Excavación de pozos': '#0B3C5D',      // Azul profundo corporativo
  'Instalación de equipos': '#1CA7B8',   // Turquesa acento
  'Mantención y reparación': '#4B7B9D',  // Azul acero complementario
  'Venta de productos': '#2E8B7D',       // Verde petróleo sobrio
};

// Meta mensual configurable por sucursal (Total empresa = $85.000.000)
const METAS_MENSUALES_SUCURSAL = {
  santiago: 34000000,
  valparaiso: 19000000,
  concepcion: 45000000,
  laserena: 12000000,
};

// % estimado de costo de mano de obra / recursos sobre ingresos de servicios
const COSTO_MANO_OBRA_SERVICIOS_PCT = {
  'Excavación de pozos': 0.34,
  'Instalación de equipos': 0.28,
  'Mantención y reparación': 0.38,
};

// Relación costo de materiales/productos estimada si no viene informada desde Bodega
const COSTO_MATERIALES_FALLBACK_PCT = {
  'Excavación de pozos': 0.16,
  'Instalación de equipos': 0.24,
  'Mantención y reparación': 0.14,
  'Venta de productos': 0.71, // Margen menor en venta de productos (~29%)
};

/* ---------------------------------------------------------
   NOTA DE INTEGRACIÓN FUTURA (MÓDULO VENTAS DE PRODUCTOS):
   Cuando se implemente el módulo Ventas de Productos, reemplaza
   VENTAS_PRODUCTOS_HISTORICO por el arreglo real de ventas del
   módulo manteniendo esta misma estructura de objeto:
   { id, fecha, sucursal, clienteId, clienteNombre, items: [{ productoId, nombre, cantidad, precioUnitario, costoUnitario }], monto, costoTotal, historico }
   --------------------------------------------------------- */
const { VENTAS_PRODUCTOS_HISTORICO, FACTURACION_SERVICIOS_HISTORICO } = (() => {
  const ventas = [];
  const facturasSrv = [];

  const sucursales = ['santiago', 'valparaiso', 'concepcion', 'laserena'];

  // Devuelve los clientes activos de cada sucursal según el mes:
  // - CLI-009 y CLI-011 solo facturan en el mes actual (m === 0) para aparecer como "Clientes nuevos".
  // - CLI-012 está inactivo y no recibe facturas históricas recientes.
  function getClientesSucursalEnMes(suc, m) {
    if (suc === 'santiago') return ['CLI-001', 'CLI-006', 'CLI-007'];
    if (suc === 'valparaiso') return m === 0 ? ['CLI-002', 'CLI-009', 'CLI-010'] : ['CLI-002', 'CLI-010'];
    if (suc === 'concepcion') return m === 0 ? ['CLI-003', 'CLI-005', 'CLI-011'] : ['CLI-003', 'CLI-005'];
    return ['CLI-004', 'CLI-008'];
  }

  const prodRef = typeof PRODUCTOS_CATALOGO !== 'undefined' && PRODUCTOS_CATALOGO.length
    ? PRODUCTOS_CATALOGO
    : [
        { id: 'PROD-01', nombre: 'Bomba sumergible Pedrollo 7.5 HP', precio: 1180000 },
        { id: 'PROD-04', nombre: 'Estanque hidroneumático 300L', precio: 390000 },
        { id: 'PROD-08', nombre: 'Filtro de anillas 2" 120 mesh', precio: 95000 },
      ];

  const now = new Date();
  let vSeq = 1;
  let fSeq = 1;

  // Genera 24 meses (m = 23 hace 23 meses ... m = 0 mes actual)
  for (let m = 23; m >= 0; m--) {
    const refDate = new Date(now.getFullYear(), now.getMonth() - m, 12);
    const monthIdx = refDate.getMonth(); // 0=Ene ... 11=Dic
    const dd1 = '08';
    const dd2 = '18';
    const mm = String(monthIdx + 1).padStart(2, '0');
    const yyyy = refDate.getFullYear();

    // Estacionalidad Chile: primavera-verano (Oct-Mar) sube demanda de agua y bombas
    const isPrimaveraVerano = monthIdx >= 9 || monthIdx <= 2;
    const seasonProd = isPrimaveraVerano ? 1.28 : 0.86;
    const seasonExc = isPrimaveraVerano ? 1.15 : 0.92;

    // Progreso temporal 0 -> 1 en 24 meses para curvas de crecimiento realistas
    const t = (23 - m) / 23;

    sucursales.forEach((suc, sIdx) => {
      const cliIds = getClientesSucursalEnMes(suc, m);
      const baseScale = suc === 'santiago' ? 1.45 : suc === 'concepcion' ? 1.05 : suc === 'valparaiso' ? 0.95 : 0.72;

      // 1) EXCAVACIÓN DE POZOS: fuerte crecimiento en Santiago y Concepción, caída en La Serena
      let excFactor = 1;
      if (suc === 'santiago') excFactor = 0.72 + 0.68 * t;
      else if (suc === 'concepcion') excFactor = 0.70 + 0.62 * t;
      else if (suc === 'valparaiso') excFactor = 0.95 + 0.14 * t;
      else excFactor = 1.22 - 0.42 * t;

      const montoExc = Math.round((9800000 * baseScale * excFactor * seasonExc) / 10000) * 10000;
      facturasSrv.push({
        id: `FH-EXC-${String(fSeq++).padStart(4, '0')}`,
        fecha: `${dd1}-${mm}-${yyyy}`,
        sucursal: suc,
        clienteId: cliIds[m % cliIds.length],
        linea: 'Excavación de pozos',
        monto: montoExc,
        costoMateriales: Math.round(montoExc * 0.16),
        historico: true,
      });

      // 2) INSTALACIÓN DE EQUIPOS: crecimiento moderado (~14% anual)
      const instFactor = 0.86 + 0.28 * t;
      const montoInst = Math.round((5200000 * baseScale * instFactor * (isPrimaveraVerano ? 1.08 : 0.96)) / 10000) * 10000;
      facturasSrv.push({
        id: `FH-INS-${String(fSeq++).padStart(4, '0')}`,
        fecha: `${dd2}-${mm}-${yyyy}`,
        sucursal: suc,
        clienteId: cliIds[(m + 1) % cliIds.length],
        linea: 'Instalación de equipos',
        monto: montoInst,
        costoMateriales: Math.round(montoInst * 0.24),
        historico: true,
      });

      // 3) MANTENCIÓN Y REPARACIÓN: estable / estancada
      const mantWave = 1 + (m % 2 === 0 ? 0.01 : -0.01);
      const montoMant = Math.round((4100000 * baseScale * mantWave) / 10000) * 10000;
      facturasSrv.push({
        id: `FH-MNT-${String(fSeq++).padStart(4, '0')}`,
        fecha: `${dd1}-${mm}-${yyyy}`,
        sucursal: suc,
        clienteId: cliIds[(m + 2) % cliIds.length],
        linea: 'Mantención y reparación',
        monto: montoMant,
        costoMateriales: Math.round(montoMant * 0.14),
        historico: true,
      });

      // 4) VENTA DE PRODUCTOS (2 registros por mes/sucursal: 1 cliente existente + 1 mostrador)
      const prodGrowth = 0.62 + 0.72 * t;
      const montoProdTotal = Math.round((4600000 * baseScale * prodGrowth * seasonProd) / 10000) * 10000;
      const pA = prodRef[(m + sIdx) % prodRef.length];
      const pB = prodRef[(m + sIdx + 1) % prodRef.length];
      const m1 = Math.round(montoProdTotal * 0.62);
      const m2 = montoProdTotal - m1;

      ventas.push({
        id: `VTA-H-${String(vSeq++).padStart(4, '0')}`,
        fecha: `${dd1}-${mm}-${yyyy}`,
        sucursal: suc,
        clienteId: cliIds[0],
        clienteNombre: null,
        items: [{ productoId: pA.id, nombre: pA.nombre, cantidad: Math.max(1, Math.round(m1 / pA.precio)), precioUnitario: pA.precio, costoUnitario: Math.round(pA.precio * 0.71) }],
        monto: m1,
        costoTotal: Math.round(m1 * 0.71),
        historico: true,
      });

      ventas.push({
        id: `VTA-H-${String(vSeq++).padStart(4, '0')}`,
        fecha: `${dd2}-${mm}-${yyyy}`,
        sucursal: suc,
        clienteId: 'MOSTRADOR',
        clienteNombre: 'Cliente mostrador',
        items: [{ productoId: pB.id, nombre: pB.nombre, cantidad: Math.max(1, Math.round(m2 / pB.precio)), precioUnitario: pB.precio, costoUnitario: Math.round(pB.precio * 0.72) }],
        monto: m2,
        costoTotal: Math.round(m2 * 0.72),
        historico: true,
      });
    });
  }

  return { VENTAS_PRODUCTOS_HISTORICO: ventas, FACTURACION_SERVICIOS_HISTORICO: facturasSrv };
})();

export { LINEAS_NEGOCIO_LIST, LINEAS_NEGOCIO_COLORS, METAS_MENSUALES_SUCURSAL, COSTO_MANO_OBRA_SERVICIOS_PCT, COSTO_MATERIALES_FALLBACK_PCT, VENTAS_PRODUCTOS_HISTORICO, FACTURACION_SERVICIOS_HISTORICO };
