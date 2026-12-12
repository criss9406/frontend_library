import { relDateCL } from '../core/formato.js';

/* =========================================================
   DATOS FICTICIOS — MÓDULO BODEGA / INVENTARIO
   (Bloque separado y comentado para fácil reemplazo por API)
   ========================================================= */
const BODEGA_PROVEEDORES = [
  { id: 'PRV-01', nombre: 'HidroBombas Chile S.A.', rut: '96.812.400-5', contacto: '+56 2 2480 3100 · ventas@hidrobombas.cl', categorias: ['Bombas', 'Cables sumergibles'], plazo: '3 días hábiles', condicionPago: '30 días factura' },
  { id: 'PRV-02', nombre: 'Acero y Entubados del Pacífico Ltda.', rut: '76.540.112-8', contacto: '+56 2 2731 9900 · comercial@aceropacifico.cl', categorias: ['Tuberías de ademe/entubado', 'Cañerías y fittings'], plazo: '5 días hábiles', condicionPago: '45 días factura' },
  { id: 'PRV-03', nombre: 'TecnoFluidos Industriales SpA', rut: '77.109.884-2', contacto: '+56 32 268 4410 · pedidos@tecnofluidos.cl', categorias: ['Estanques y acumuladores', 'Válvulas'], plazo: '2 días hábiles', condicionPago: '30 días factura' },
  { id: 'PRV-04', nombre: 'ElectroControl Sur S.A.', rut: '76.392.710-K', contacto: '+56 41 291 5520 · ventas@electrocontrolsur.cl', categorias: ['Tableros y eléctrico', 'Cables sumergibles'], plazo: '4 días hábiles', condicionPago: '30 días factura' },
  { id: 'PRV-05', nombre: 'AquaPure Filtración Ltda.', rut: '76.884.205-1', contacto: '+56 2 2655 1290 · contacto@aquapure.cl', categorias: ['Filtros y tratamiento'], plazo: '2 días hábiles', condicionPago: 'Contado / 15 días' },
  { id: 'PRV-06', nombre: 'PerfoMin Insumos de Perforación S.A.', rut: '96.955.310-4', contacto: '+56 51 233 7780 · despacho@perfomin.cl', categorias: ['Consumibles de perforación', 'Tuberías de ademe/entubado'], plazo: '4 días hábiles', condicionPago: '30 días factura' },
  { id: 'PRV-07', nombre: 'Polímeros y HDPE Maipo SpA', rut: '77.415.900-6', contacto: '+56 2 2850 6100 · ventas@hdpemaipo.cl', categorias: ['Cañerías y fittings', 'Válvulas'], plazo: '2 días hábiles', condicionPago: '30 días factura' },
  { id: 'PRV-08', nombre: 'Importadora Hidráulica Andina Ltda.', rut: '76.220.490-3', contacto: '+56 2 2512 8840 · importaciones@hidraulicaandina.cl', categorias: ['Bombas', 'Filtros y tratamiento', 'Estanques y acumuladores'], plazo: '7 días hábiles', condicionPago: '60 días factura' },
];

const BODEGA_PRODUCTOS_SEED = [
  // 1-10: Reutilizan mismos IDs que PRODUCTOS_CATALOGO de Cotizaciones
  ['PROD-01', 'Bomba sumergible Pedrollo 7.5 HP', 'Bombas', 'un', 810000, 1180000, 'PRV-01', 3, [5, 2, 3, 2]],
  ['PROD-02', 'Bomba sumergible Franklin 10 HP', 'Bombas', 'un', 995000, 1450000, 'PRV-01', 3, [4, 2, 1, 1]],
  ['PROD-03', 'Bomba sumergible Grundfos SP 15 HP', 'Bombas', 'un', 1520000, 2150000, 'PRV-08', 2, [3, 1, 2, 0]], // Sin stock en La Serena
  ['PROD-04', 'Estanque hidroneumático 300L', 'Estanques y acumuladores', 'un', 255000, 390000, 'PRV-03', 4, [6, 3, 5, 2]],
  ['PROD-05', 'Estanque hidroneumático 500L', 'Estanques y acumuladores', 'un', 370000, 560000, 'PRV-03', 3, [2, 1, 2, 1]], // Bajo + faltante
  ['PROD-06', 'Tubería HDPE PN10 90mm (tramo 6m)', 'Cañerías y fittings', 'un', 22500, 35000, 'PRV-07', 20, [48, 26, 30, 18]],
  ['PROD-07', 'Cañería acero galvanizado 3" (6m)', 'Cañerías y fittings', 'un', 41000, 62000, 'PRV-02', 15, [28, 12, 18, 10]],
  ['PROD-08', 'Filtro de anillas 2" 120 mesh', 'Filtros y tratamiento', 'un', 61000, 95000, 'PRV-05', 6, [12, 8, 7, 3]],
  ['PROD-09', 'Tablero de control con variador 10 HP', 'Tableros y eléctrico', 'un', 465000, 680000, 'PRV-04', 3, [2, 2, 1, 1]],
  ['PROD-10', 'Sonda de nivel sumergible 4-20mA', 'Tableros y eléctrico', 'un', 275000, 420000, 'PRV-04', 4, [1, 2, 1, 0]], // Crítico

  // 11-45: Catálogo ampliado (45 productos totales)
  ['PROD-11', 'Bomba sumergible Pedrollo 3 HP', 'Bombas', 'un', 390000, 580000, 'PRV-01', 4, [7, 5, 4, 4]],
  ['PROD-12', 'Bomba sumergible 5 HP drenaje obra', 'Bombas', 'un', 395000, 590000, 'PRV-08', 3, [5, 3, 4, 2]],
  ['PROD-13', 'Bomba centrífuga KSB 15 HP', 'Bombas', 'un', 1290000, 1890000, 'PRV-01', 2, [0, 0, 0, 0]], // SIN STOCK global #1
  ['PROD-14', 'Bomba solar Lorentz 7.5 HP + MPPT', 'Bombas', 'un', 1650000, 2390000, 'PRV-08', 2, [6, 0, 0, 0]], // Concentrado solo en Santiago (para probar traspaso)
  ['PROD-15', 'Dosificador de cloro Grundfos DDA', 'Filtros y tratamiento', 'un', 480000, 720000, 'PRV-05', 2, [3, 2, 2, 1]],
  ['PROD-16', 'Estanque hidroneumático 100L horizontal', 'Estanques y acumuladores', 'un', 115000, 178000, 'PRV-03', 5, [9, 6, 7, 5]],
  ['PROD-17', 'Membrana EPDM repuesto estanque 300L', 'Estanques y acumuladores', 'un', 48000, 79000, 'PRV-03', 6, [10, 4, 6, 3]],
  ['PROD-18', 'Estanque acumulación polietileno 5.000L', 'Estanques y acumuladores', 'un', 490000, 720000, 'PRV-03', 2, [3, 2, 2, 2]],
  ['PROD-19', 'Tubería HDPE PN16 63mm (rollo 100m)', 'Cañerías y fittings', 'un', 165000, 245000, 'PRV-07', 4, [8, 5, 6, 4]],
  ['PROD-20', 'Copla compresión HDPE 90mm', 'Cañerías y fittings', 'un', 12500, 21000, 'PRV-07', 25, [45, 30, 28, 22]],
  ['PROD-21', 'Flange acero carbono 4" PN16', 'Cañerías y fittings', 'un', 18500, 29500, 'PRV-02', 20, [32, 18, 24, 15]],
  ['PROD-22', 'Codo 90° PVC presión 63mm', 'Cañerías y fittings', 'un', 3200, 5900, 'PRV-07', 40, [85, 60, 55, 45]],
  ['PROD-23', 'Acople rápido Bauer 4" juego', 'Cañerías y fittings', 'un', 34000, 55000, 'PRV-02', 8, [12, 8, 10, 6]],
  ['PROD-24', 'Variador de frecuencia 7.5 HP trifásico', 'Tableros y eléctrico', 'un', 360000, 540000, 'PRV-04', 3, [1, 1, 1, 0]], // CRÍTICO global
  ['PROD-25', 'Contactor trifásico 25A 220V', 'Tableros y eléctrico', 'un', 28000, 48000, 'PRV-04', 10, [18, 12, 14, 9]],
  ['PROD-26', 'Relé protector de voltaje y fase', 'Tableros y eléctrico', 'un', 68000, 110000, 'PRV-04', 6, [10, 7, 6, 5]],
  ['PROD-27', 'Presostato industrial 2-10 bar', 'Tableros y eléctrico', 'un', 26000, 45000, 'PRV-04', 10, [15, 9, 11, 8]],
  ['PROD-28', 'Módulo telemetría GSM/4G industrial', 'Tableros y eléctrico', 'un', 210000, 320000, 'PRV-04', 4, [2, 1, 1, 0]], // CRÍTICO
  ['PROD-29', 'Membrana ósmosis inversa 8040', 'Filtros y tratamiento', 'un', 250000, 380000, 'PRV-05', 4, [6, 3, 5, 2]],
  ['PROD-30', 'Cartucho polipropileno sedimentos 20"', 'Filtros y tratamiento', 'un', 5800, 11000, 'PRV-05', 30, [65, 40, 48, 35]],
  ['PROD-31', 'Sal en pellets ablandador (saco 25 kg)', 'Filtros y tratamiento', 'saco', 8900, 15000, 'PRV-05', 25, [40, 30, 35, 22]],
  ['PROD-32', 'Fotómetro portátil cloro libre', 'Filtros y tratamiento', 'un', 108000, 165000, 'PRV-05', 3, [2, 1, 1, 1]], // BAJO
  ['PROD-33', 'Tubería ademe acero 8" ranurada (6m)', 'Tuberías de ademe/entubado', 'un', 185000, 275000, 'PRV-02', 12, [18, 10, 14, 8]],
  ['PROD-34', 'Tubería ademe acero 6" ciega (6m)', 'Tuberías de ademe/entubado', 'un', 132000, 198000, 'PRV-02', 12, [22, 14, 16, 12]],
  ['PROD-35', 'Tubería entubado PVC-U pozo 160mm (6m)', 'Tuberías de ademe/entubado', 'un', 68000, 105000, 'PRV-07', 15, [28, 18, 20, 16]],
  ['PROD-36', 'Válvula de retención bronce 2"', 'Válvulas', 'un', 39000, 65000, 'PRV-03', 10, [16, 11, 12, 8]],
  ['PROD-37', 'Válvula ventosa trifuncional 2"', 'Válvulas', 'un', 88000, 140000, 'PRV-03', 5, [3, 2, 2, 1]], // BAJO
  ['PROD-38', 'Válvula compuerta hierro dúctil 4"', 'Válvulas', 'un', 112000, 175000, 'PRV-03', 4, [6, 5, 5, 4]],
  ['PROD-39', 'Válvula mariposa wafer 3" con palanca', 'Válvulas', 'un', 44000, 72000, 'PRV-07', 8, [14, 9, 10, 8]],
  ['PROD-40', 'Cable sumergible plano 4x6 mm²', 'Cables sumergibles', 'm', 6200, 9800, 'PRV-04', 150, [260, 180, 190, 140]],
  ['PROD-41', 'Cable sumergible plano 4x10 mm²', 'Cables sumergibles', 'm', 9800, 15200, 'PRV-04', 100, [80, 50, 60, 40]], // BAJO
  ['PROD-42', 'Kit empalme termocontraíble sumergible', 'Cables sumergibles', 'un', 14500, 24000, 'PRV-01', 12, [25, 16, 18, 14]],
  ['PROD-43', 'Tricono perforación 8-1/2" inserto tungsteno', 'Consumibles de perforación', 'un', 720000, 1050000, 'PRV-06', 2, [0, 0, 0, 0]], // SIN STOCK global #2
  ['PROD-44', 'Lodo bentonítico perforación (saco 25 kg)', 'Consumibles de perforación', 'saco', 11500, 18500, 'PRV-06', 40, [68, 42, 55, 35]],
  ['PROD-45', 'Grava silícea seleccionada 3-5mm (saco 25 kg)', 'Consumibles de perforación', 'saco', 4800, 8200, 'PRV-06', 60, [110, 70, 90, 65]],
];

const {
  BODEGA_PRODUCTOS,
  BODEGA_OCS,
  BODEGA_MOVIMIENTOS,
  BODEGA_RESERVAS,
  BODEGA_TRASPASOS,
} = (() => {
  const sucs = ['santiago', 'valparaiso', 'concepcion', 'laserena'];

  // 1. Productos + stock por bodega + historial de costos (3 registros por producto)
  const productos = BODEGA_PRODUCTOS_SEED.map(([id, nombre, categoria, unidad, costo, precio, proveedorId, minimo, stocks]) => ({
    id,
    sku: id,
    nombre,
    categoria,
    unidad,
    costo,
    precio,
    proveedorId,
    stockMinimo: minimo,
    stockPorBodega: {
      santiago: { fisico: stocks[0], reservado: 0 },
      valparaiso: { fisico: stocks[1], reservado: 0 },
      concepcion: { fisico: stocks[2], reservado: 0 },
      laserena: { fisico: stocks[3], reservado: 0 },
    },
    historialCostos: [
      { fecha: relDateCL(-150), proveedorId, costo: Math.round(costo * 0.92) },
      { fecha: relDateCL(-75), proveedorId, costo: Math.round(costo * 0.96) },
      { fecha: relDateCL(-15), proveedorId, costo },
    ],
  }));

  // 2. 6 Reservas activas ligadas a Cotizaciones aprobadas y OT programadas existentes (incluye 1 Faltante)
  const reservas = [
    { id: 'RES-001', productoId: 'PROD-05', bodega: 'laserena', cantidad: 2, documentoId: 'COT-0003', documentoTipo: 'Cotización', fecha: relDateCL(-3), estado: 'Faltante', faltanteCantidad: 1 },
    { id: 'RES-002', productoId: 'PROD-08', bodega: 'laserena', cantidad: 4, documentoId: 'COT-0003', documentoTipo: 'Cotización', fecha: relDateCL(-3), estado: 'Activa', faltanteCantidad: 0 },
    { id: 'RES-003', productoId: 'PROD-09', bodega: 'santiago', cantidad: 1, documentoId: 'PRY-0001', documentoTipo: 'Proyecto', fecha: relDateCL(-5), estado: 'Activa', faltanteCantidad: 0 },
    { id: 'RES-004', productoId: 'PROD-10', bodega: 'santiago', cantidad: 1, documentoId: 'PRY-0001', documentoTipo: 'Proyecto', fecha: relDateCL(-5), estado: 'Activa', faltanteCantidad: 0 },
    { id: 'RES-005', productoId: 'PROD-12', bodega: 'concepcion', cantidad: 2, documentoId: 'OT-2026-0415', documentoTipo: 'OT', fecha: relDateCL(-1), estado: 'Activa', faltanteCantidad: 0 },
    { id: 'RES-006', productoId: 'PROD-04', bodega: 'santiago', cantidad: 1, documentoId: 'OT-2026-0429', documentoTipo: 'OT', fecha: relDateCL(0), estado: 'Activa', faltanteCantidad: 0 },
  ];

  // Aplicar reservas activas al campo reservado
  reservas.forEach((r) => {
    const p = productos.find((x) => x.id === r.productoId);
    if (p && (r.estado === 'Activa' || r.estado === 'Faltante')) {
      p.stockPorBodega[r.bodega].reservado += r.cantidad;
    }
  });

  // 3. 10 Órdenes de compra (1 Borrador, 2 Enviada, 1 Recibida parcial, 6 Recibida)
  const ocs = [
    { id: 'OC-0001', proveedorId: 'PRV-01', bodega: 'santiago', fecha: relDateCL(-140), estado: 'Recibida', items: [{ productoId: 'PROD-01', cantidad: 4, recibida: 4, costoUnitario: 810000 }, { productoId: 'PROD-02', cantidad: 3, recibida: 3, costoUnitario: 995000 }] },
    { id: 'OC-0002', proveedorId: 'PRV-02', bodega: 'concepcion', fecha: relDateCL(-115), estado: 'Recibida', items: [{ productoId: 'PROD-33', cantidad: 12, recibida: 12, costoUnitario: 185000 }] },
    { id: 'OC-0003', proveedorId: 'PRV-07', bodega: 'santiago', fecha: relDateCL(-90), estado: 'Recibida', items: [{ productoId: 'PROD-06', cantidad: 40, recibida: 40, costoUnitario: 22500 }, { productoId: 'PROD-20', cantidad: 50, recibida: 50, costoUnitario: 12500 }] },
    { id: 'OC-0004', proveedorId: 'PRV-05', bodega: 'valparaiso', fecha: relDateCL(-65), estado: 'Recibida', items: [{ productoId: 'PROD-08', cantidad: 10, recibida: 10, costoUnitario: 61000 }, { productoId: 'PROD-30', cantidad: 40, recibida: 40, costoUnitario: 5800 }] },
    { id: 'OC-0005', proveedorId: 'PRV-06', bodega: 'laserena', fecha: relDateCL(-45), estado: 'Recibida', items: [{ productoId: 'PROD-44', cantidad: 50, recibida: 50, costoUnitario: 11500 }, { productoId: 'PROD-45', cantidad: 60, recibida: 60, costoUnitario: 4800 }] },
    { id: 'OC-0006', proveedorId: 'PRV-03', bodega: 'santiago', fecha: relDateCL(-25), estado: 'Recibida', items: [{ productoId: 'PROD-04', cantidad: 6, recibida: 6, costoUnitario: 255000 }, { productoId: 'PROD-36', cantidad: 15, recibida: 15, costoUnitario: 39000 }] },
    { id: 'OC-0007', proveedorId: 'PRV-04', bodega: 'santiago', fecha: relDateCL(-12), estado: 'Recibida parcial', items: [{ productoId: 'PROD-09', cantidad: 4, recibida: 2, costoUnitario: 465000 }, { productoId: 'PROD-10', cantidad: 6, recibida: 2, costoUnitario: 275000 }] },
    { id: 'OC-0008', proveedorId: 'PRV-01', bodega: 'concepcion', fecha: relDateCL(-6), estado: 'Enviada', items: [{ productoId: 'PROD-13', cantidad: 2, recibida: 0, costoUnitario: 1290000 }, { productoId: 'PROD-02', cantidad: 3, recibida: 0, costoUnitario: 995000 }] },
    { id: 'OC-0009', proveedorId: 'PRV-03', bodega: 'laserena', fecha: relDateCL(-3), estado: 'Enviada', items: [{ productoId: 'PROD-05', cantidad: 4, recibida: 0, costoUnitario: 370000 }] },
    { id: 'OC-0010', proveedorId: 'PRV-06', bodega: 'santiago', fecha: relDateCL(-1), estado: 'Borrador', items: [{ productoId: 'PROD-43', cantidad: 4, recibida: 0, costoUnitario: 720000 }] },
  ];

  // 4. 2 Traspasos: 1 En tránsito y 1 Recibido
  const traspasos = [
    { id: 'TRA-0001', fecha: relDateCL(-14), origen: 'santiago', destino: 'valparaiso', motivo: 'Apoyo mantención APR Quillota', estado: 'Recibido', usuario: 'Andrés Rojas', items: [{ productoId: 'PROD-08', cantidad: 4 }] },
    { id: 'TRA-0002', fecha: relDateCL(-1), origen: 'santiago', destino: 'laserena', motivo: 'Despacho bomba solar para Viña Elqui', estado: 'En tránsito', usuario: 'Andrés Rojas', items: [{ productoId: 'PROD-14', cantidad: 2 }] },
  ];

  // 5. ~80 Movimientos de los últimos 3 meses (coherentes con OT, OC, ventas y traspasos)
  const movimientos = [];
  let movSeq = 1;
  const otRefs = ['OT-2026-0412', 'OT-2026-0398', 'OT-2026-0365', 'OT-2026-0340', 'OT-2026-0410', 'OT-2026-0389', 'OT-2026-0351', 'OT-2026-0415', 'OT-2026-0377', 'OT-2026-0404', 'OT-2026-0392', 'OT-2026-0381'];
  const usuarios = ['Andrés Rojas', 'Camila Fuentes', 'Marcelo Díaz', 'Ignacio Vera', 'Paula Araya'];

  // Movimientos vinculados a traspasos y recepciones recientes
  movimientos.push(
    { id: `MOV-${String(movSeq++).padStart(4, '0')}`, fecha: relDateCL(-1), tipo: 'Traspaso salida', productoId: 'PROD-14', bodega: 'santiago', cantidad: -2, saldo: 6, documentoId: 'TRA-0002', documentoTipo: 'Traspaso', usuario: 'Andrés Rojas', motivo: 'Despacho en tránsito a La Serena' },
    { id: `MOV-${String(movSeq++).padStart(4, '0')}`, fecha: relDateCL(-14), tipo: 'Traspaso salida', productoId: 'PROD-08', bodega: 'santiago', cantidad: -4, saldo: 12, documentoId: 'TRA-0001', documentoTipo: 'Traspaso', usuario: 'Andrés Rojas', motivo: 'Traspaso a Valparaíso' },
    { id: `MOV-${String(movSeq++).padStart(4, '0')}`, fecha: relDateCL(-12), tipo: 'Traspaso entrada', productoId: 'PROD-08', bodega: 'valparaiso', cantidad: 4, saldo: 8, documentoId: 'TRA-0001', documentoTipo: 'Traspaso', usuario: 'Marcelo Díaz', motivo: 'Recepción desde Santiago' },
    { id: `MOV-${String(movSeq++).padStart(4, '0')}`, fecha: relDateCL(-10), tipo: 'Entrada por compra', productoId: 'PROD-09', bodega: 'santiago', cantidad: 2, saldo: 2, documentoId: 'OC-0007', documentoTipo: 'OC', usuario: 'Andrés Rojas', motivo: 'Recepción parcial OC-0007' },
    { id: `MOV-${String(movSeq++).padStart(4, '0')}`, fecha: relDateCL(-10), tipo: 'Entrada por compra', productoId: 'PROD-10', bodega: 'santiago', cantidad: 2, saldo: 1, documentoId: 'OC-0007', documentoTipo: 'OC', usuario: 'Andrés Rojas', motivo: 'Recepción parcial OC-0007' }
  );

  // Generar 75 movimientos adicionales en los últimos 85 días (total 80)
  for (let i = 0; i < 75; i++) {
    const p = productos[i % productos.length];
    const bod = sucs[i % 4];
    const offset = -Math.floor((i * 85) / 75);
    const mod = i % 6;
    let tipo = 'Salida por OT';
    let cant = -((i % 3) + 1);
    let docId = otRefs[i % otRefs.length];
    let docTipo = 'OT';

    if (mod === 0) { tipo = 'Entrada por compra'; cant = (i % 5) + 4; docId = ocs[i % 6].id; docTipo = 'OC'; }
    else if (mod === 2) { tipo = 'Salida por venta'; cant = -((i % 2) + 1); docId = `VTA-${String(300 + i).padStart(4, '0')}`; docTipo = 'Venta'; }
    else if (mod === 4) { tipo = 'Ajuste'; cant = i % 2 === 0 ? -1 : 2; docId = `AJ-${String(10 + i).padStart(3, '0')}`; docTipo = 'Ajuste'; }
    else if (mod === 5) { tipo = 'Devolución'; cant = 1; docId = otRefs[(i + 2) % otRefs.length]; docTipo = 'OT'; }

    movimientos.push({
      id: `MOV-${String(movSeq++).padStart(4, '0')}`,
      fecha: relDateCL(offset),
      tipo,
      productoId: p.id,
      bodega: bod,
      cantidad: cant,
      saldo: Math.max(0, p.stockPorBodega[bod].fisico),
      documentoId: docId,
      documentoTipo: docTipo,
      usuario: usuarios[i % usuarios.length],
      motivo: tipo === 'Ajuste' ? 'Error de conteo' : '',
    });
  }

  return {
    BODEGA_PRODUCTOS: productos,
    BODEGA_OCS: ocs,
    BODEGA_MOVIMIENTOS: movimientos,
    BODEGA_RESERVAS: reservas,
    BODEGA_TRASPASOS: traspasos,
  };
})();

export { BODEGA_PROVEEDORES, BODEGA_PRODUCTOS_SEED, BODEGA_PRODUCTOS, BODEGA_OCS, BODEGA_MOVIMIENTOS, BODEGA_RESERVAS, BODEGA_TRASPASOS };
