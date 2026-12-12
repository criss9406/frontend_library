/* =========================================================
   HECHOS — vistas normalizadas (filas planas) de cada fuente
   ---------------------------------------------------------
   Las filas se construyen AL CONSULTAR, leyendo los mismos
   arreglos que modifican los módulos del CRM (crear OT,
   cotizaciones, pagos, movimientos de bodega). Para no
   reconstruirlas decenas de veces en un mismo render, se
   guardan en caché solo hasta el final de la tarea actual
   (se limpia sola con queueMicrotask). invalidar() la limpia
   a mano si se necesita en la misma tarea tras una mutación.

   No se agregan campos a los datos de prueba: todo lo de abajo
   es lectura directa o valor derivado (días, atrasada, etc.).

   Campos comunes (cuando aplican):
     fecha      Date     fecha principal (filtro de período y agrupación por mes/semana/día)
     sucursal   string   'santiago' | 'valparaiso' | 'concepcion' | 'laserena'
     linea      string   una de LINEAS_NEGOCIO_LIST
     clienteId  string   'CLI-001' (… o 'MOSTRADOR' en ventas de mesón)
     monto      number   CLP

   ---------------------------------------------------------
   FUENTE 'ingresos' — lo mismo que suma hoy el Dashboard
   (facturas de clientes prorrateadas por OT + facturación
   histórica de servicios + ventas históricas de productos)
   ---------------------------------------------------------
     fecha          Date     08-12-2026 → Date(2026,11,8)
     fechaTexto     string   '09-12-2026'
     sucursal       string   'santiago'
     linea          string   'Mantención y reparación'
     clienteId      string   'CLI-001' | 'MOSTRADOR'
     clienteNombre  string   'Agrícola Valle del Maipo SpA'
     vendedor       string   'Camila Fuentes' (vendedor del cliente; null en mostrador)
     monto          number   480000 (en facturas con varias OT: prorrateado por monto de OT)
     costo          number   182400 (costo estimado, misma fórmula del Dashboard)
     utilidad       number   297600 (monto − costo de la fila; puede ser negativa)
     historico      boolean  false (true = histórico generado de 24 meses)
     origen         string   'Factura' | 'Facturación histórica' | 'Venta histórica'
     documentoId    string   'FAC-1091' | 'FH-EXC-0001' | 'VTA-H-0001'
     otId           string   'OT-2026-0412' (solo facturas con OT; si no, null)

   ---------------------------------------------------------
   FUENTE 'ots' — todas las OT de todos los clientes
   ---------------------------------------------------------
     id               string   'OT-2026-0420'
     fecha            Date     inicio programado
     fechaTermino     Date     término programado (si falta: = fecha)
     sucursal         string   'santiago' (ot.sucursal; si falta, la del cliente)
     linea            string   'Excavación de pozos' (misma regla que el Dashboard)
     clienteId        string   'CLI-001'
     clienteNombre    string   'Agrícola Valle del Maipo SpA'
     monto            number   4200000
     estado           string   'Programada' | 'En ejecución' | 'En pausa' | 'Completada' | 'Cerrada/Facturada'
     abierta          boolean  true si no está Completada ni Cerrada/Facturada
     tipo             string   'Excavación de pozos' (texto original)
     tipoServicio     string   'Excavación de pozos' | 'Instalación de equipos' | 'Reparación' | 'Mantención' | 'Venta de productos'
     categoria        string   'servicios' | 'productos'
     responsable      string   'Andrés Rojas'
     prioridad        string   'Normal' | 'Urgente'
     origen           string   'Directa' | 'Cotización' | 'Proyecto'
     atrasada         boolean  true (misma regla que isOtOverdue)
     duracionDias     number   3 (fecha → fechaTermino, días enteros)
     horasTotales     number   8 (suma de ot.horas[].horas)
     numIncidencias   number   1
     conIncidencias   boolean  true si numIncidencias > 0
     tieneConflicto   boolean  false
     conIncidenciaOConflicto boolean
     fechaTerminoReal Date     término real (o null). Hoy es copia de fechaTermino al completar:
                              no sirve para medir cumplimiento de plazos (ver MIGRACION.md)
     cotizacionId     string   'COT-0001' | null
     ubicacion        string   'Fundo Santa Rosa - Pozo 2'

   ---------------------------------------------------------
   FUENTE 'cotizaciones' — cotizaciones y proyectos
   ---------------------------------------------------------
     id                  string   'COT-0001'
     tipoDoc             string   'Cotización' | 'Proyecto'
     fecha               Date     = fechaEmision (filtro de período)
     fechaEmision        Date
     sucursal            string   'santiago'
     linea               string   'Instalación de equipos' (misma regla que el embudo actual)
     clienteId           string   'CLI-001'
     clienteNombre       string   'Agrícola Valle del Maipo SpA'
     vendedor            string   'Camila Fuentes'
     tipoServicio        string   'Instalación de equipos' (texto original)
     estado              string   'Borrador' | 'Enviada' | 'En negociación' | 'Aprobada' | 'Rechazada' | 'Vencida'
     emitida             boolean  estado !== 'Borrador'
     monto               number   2569700 (ítems con descuento, +IVA 19%, igual que el embudo)
     vigenciaDias        number   15
     fechaVencimiento    Date     fechaVencimientoCustom o fechaEmision + vigenciaDias (15 si falta)
     diasParaVencer      number   -12 (negativo = ya pasó)
     porVencer           boolean  vence en < 7 días y no está Aprobada/Rechazada/Vencida
     vencida             boolean  estado 'Vencida', o vigencia pasada sin estar Aprobada/Rechazada
     motivoRechazo       string   '' | 'Cliente postergó…'
     fechaAprobacion     Date     fecha del estado 'Aprobada' en historialEstados (o null)
     diasHastaAprobacion number   5 (mínimo 1; null si nunca se aprobó)

   ---------------------------------------------------------
   FUENTE 'facturas' — facturas de todos los clientes
   ---------------------------------------------------------
     id             string   'FAC-1091'
     fecha          Date     fecha de emisión
     sucursal       string   'santiago' (la del cliente)
     clienteId      string   'CLI-001'
     clienteNombre  string   'Agrícola Valle del Maipo SpA'
     estado         string   'Pagada' | 'Parcial' | 'Pendiente' | 'Vencida'
     monto          number   800000
     pagado         number   0 (ClientesModule.getFacturaPaidAmount)
     saldo          number   800000 (max(0, monto − pagado))
     numOts         number   2
     (sin 'linea': una factura puede cubrir OT de varias líneas)

   ---------------------------------------------------------
   FUENTE 'inventario' — un registro por producto, visto desde
   la sucursal del filtro (f.sucursal). Con 'todas' se suma el
   stock de las 4 bodegas y el mínimo se multiplica por 4, igual
   que BodegaModule. Por eso no se filtra por fila: la sucursal
   cambia los números, no qué productos aparecen.
   ---------------------------------------------------------
     id             string   'PROD-05'
     nombre         string   'Estanque hidroneumático 500L'
     categoria      string   'Estanques y acumuladores'
     unidad         string   'un'
     proveedorId    string   'PRV-03'
     bodega         string   'todas' | 'santiago' | … (la vista usada)
     fisico         number   6
     reservado      number   2
     disponible     number   4 (fisico − reservado)
     minimo         number   12
     costo          number   370000
     precio         number   560000
     valorInventario number  2220000 (max(0, fisico) × costo, igual que getValorInventario)
     estadoStock    string   'Sin stock' | 'Crítico' | 'Bajo' | 'OK'
     enQuiebre      boolean  está en BodegaModule.getProductosEnQuiebre(sucursal)
     bajoMinimo     boolean  está en BodegaModule.getProductosBajoMinimo(sucursal)
   ========================================================= */
import { SUCURSALES_MAP, parseChileanDate, normalizeText, normalizeOtEstado, isOtOverdue } from '../core/formato.js';
import { COTIZACIONES_MOCK_DATA } from '../data/cotizaciones.js';
import { BODEGA_PRODUCTOS } from '../data/bodega.js';
import {
  LINEAS_NEGOCIO_LIST,
  COSTO_MANO_OBRA_SERVICIOS_PCT,
  COSTO_MATERIALES_FALLBACK_PCT,
  VENTAS_PRODUCTOS_HISTORICO,
  FACTURACION_SERVICIOS_HISTORICO,
} from '../data/dashboard.js';
import { ClientesModule } from '../modulos/clientes.js';
import { BodegaModule } from '../modulos/bodega.js';
import { diasEntre, hoy, DIA_MS } from './periodos.js';

const SUCURSALES = ['santiago', 'valparaiso', 'concepcion', 'laserena'];

/* ---------- Reglas copiadas del Dashboard antiguo ---------- */

// Copia de mapOtToLineaNegocio() (dashboard.js)
function mapOtToLineaNegocio(ot) {
  if (!ot) return 'Mantención y reparación';
  const t = normalizeText(ot.tipoServicioCanon || ot.tipo || '');
  if (ot.categoria === 'productos' || t.includes('producto') || t.includes('venta')) return 'Venta de productos';
  if (t.includes('excav') || t.includes('perfor')) return 'Excavación de pozos';
  if (t.includes('instal') || t.includes('telemetr') || t.includes('montaje')) return 'Instalación de equipos';
  return 'Mantención y reparación';
}

// Copia de mapDocLine() de getEmbudoComercial (dashboard.js)
function mapDocLine(doc) {
  const t = normalizeText(doc.tipoServicio || '');
  if (t.includes('excav')) return 'Excavación de pozos';
  if (t.includes('instal')) return 'Instalación de equipos';
  if (t.includes('producto') || t.includes('venta')) return 'Venta de productos';
  return 'Mantención y reparación';
}

// Copia de calcItemsTotal() de getEmbudoComercial (dashboard.js)
function calcItemsTotal(doc) {
  const all = doc.tipoDoc === 'Proyecto' ? (doc.etapas || []).flatMap((e) => e.items || []) : (doc.items || []);
  const neto = all.reduce((s, it) => s + it.cantidad * it.precioUnitario * (1 - (it.descuento || 0) / 100), 0);
  return Math.round(neto * 1.19);
}

// Mismos umbrales que getStockEstado() de BodegaModule (función interna, no expuesta)
function estadoStock(disponible, minimo) {
  if (disponible <= 0) return 'Sin stock';
  if (disponible < minimo * 0.5) return 'Crítico';
  if (disponible < minimo) return 'Bajo';
  return 'OK';
}

const fechaOrNull = (s) => (s ? parseChileanDate(s) : null);

function nombreCliente(id) {
  if (id === 'MOSTRADOR') return 'Cliente mostrador';
  const c = ClientesModule.getClienteById(id);
  return c ? c.nombre : id;
}

/* ---------- Constructores de cada fuente ---------- */

// Copia de getAllRevenueEntries() (dashboard.js), con campos extra derivados
function construirIngresos() {
  const filas = [];
  const push = (e) => {
    const cli = e.clienteId && e.clienteId !== 'MOSTRADOR' ? ClientesModule.getClienteById(e.clienteId) : null;
    filas.push({
      fecha: fechaOrNull(e.fecha),
      fechaTexto: e.fecha,
      sucursal: e.sucursal,
      linea: e.linea,
      clienteId: e.clienteId,
      clienteNombre: e.clienteId ? nombreCliente(e.clienteId) : null,
      vendedor: cli ? cli.vendedor || null : null,
      monto: e.monto,
      costo: e.costo,
      utilidad: e.monto - e.costo,
      historico: e.historico,
      origen: e.origen,
      documentoId: e.documentoId,
      otId: e.otId || null,
    });
  };

  // 1. Facturas reales de clientes (prorrateadas por OT asociadas)
  ClientesModule.getClientes().forEach((cli) => {
    (cli.facturas || []).forEach((fac) => {
      const linkedOts = (fac.otIds || [])
        .map((id) => (cli.ots || []).find((o) => o.id === id))
        .filter(Boolean);

      if (linkedOts.length === 0) {
        const linea = 'Mantención y reparación';
        const costo = Math.round(fac.monto * (COSTO_MANO_OBRA_SERVICIOS_PCT[linea] + COSTO_MATERIALES_FALLBACK_PCT[linea]));
        push({ fecha: fac.fecha, sucursal: cli.sucursal, clienteId: cli.id, linea, monto: fac.monto, costo, historico: false, origen: 'Factura', documentoId: fac.id });
        return;
      }

      const totalOtSum = linkedOts.reduce((s, o) => s + (o.monto || 0), 0) || 1;
      linkedOts.forEach((ot) => {
        const weight = (ot.monto || 0) / totalOtSum;
        const montoProrrateado = Math.round(fac.monto * weight);
        const linea = mapOtToLineaNegocio(ot);
        const matCosto = (ot.materiales || []).reduce((s, m) => s + (m.cantidad * m.precioUnitario * 0.55), 0);
        const costo = linea === 'Venta de productos'
          ? Math.round(montoProrrateado * COSTO_MATERIALES_FALLBACK_PCT[linea])
          : Math.round(Math.min(montoProrrateado * 0.3, matCosto * weight) + montoProrrateado * (COSTO_MANO_OBRA_SERVICIOS_PCT[linea] || 0.34));
        push({
          fecha: fac.fecha,
          sucursal: ot.sucursal || cli.sucursal,
          clienteId: cli.id,
          linea,
          monto: montoProrrateado,
          costo,
          historico: false,
          origen: 'Factura',
          documentoId: fac.id,
          otId: ot.id,
        });
      });
    });
  });

  // 2. Historial de facturación de servicios (24 meses)
  FACTURACION_SERVICIOS_HISTORICO.forEach((f) => {
    const moPct = COSTO_MANO_OBRA_SERVICIOS_PCT[f.linea] || 0.34;
    const costo = Math.round((f.costoMateriales || 0) + f.monto * moPct);
    push({ fecha: f.fecha, sucursal: f.sucursal, clienteId: f.clienteId, linea: f.linea, monto: f.monto, costo, historico: true, origen: 'Facturación histórica', documentoId: f.id });
  });

  // 3. Historial de ventas de productos (24 meses)
  VENTAS_PRODUCTOS_HISTORICO.forEach((v) => {
    push({ fecha: v.fecha, sucursal: v.sucursal, clienteId: v.clienteId, linea: 'Venta de productos', monto: v.monto, costo: v.costoTotal, historico: true, origen: 'Venta histórica', documentoId: v.id });
  });

  return filas;
}

function construirOts() {
  const filas = [];
  ClientesModule.getClientes().forEach((cli) => {
    (cli.ots || []).forEach((ot) => {
      const estado = normalizeOtEstado(ot.estado);
      const fecha = fechaOrNull(ot.fecha);
      const fechaTermino = fechaOrNull(ot.fechaTermino || ot.fecha);
      const numIncidencias = (ot.incidencias || []).length;
      const tieneConflicto = Boolean(ot.tieneConflicto);
      filas.push({
        id: ot.id,
        fecha,
        fechaTermino,
        sucursal: ot.sucursal || cli.sucursal,
        linea: mapOtToLineaNegocio(ot),
        clienteId: cli.id,
        clienteNombre: cli.nombre,
        monto: ot.monto || 0,
        estado,
        abierta: estado !== 'Completada' && estado !== 'Cerrada/Facturada',
        tipo: ot.tipo,
        tipoServicio: ot.tipoServicioCanon || ot.tipo,
        categoria: ot.categoria,
        responsable: ot.responsable || ot.supervisor || null,
        prioridad: ot.prioridad || 'Normal',
        origen: ot.origen || 'Directa',
        atrasada: isOtOverdue(ot),
        duracionDias: diasEntre(fecha, fechaTermino),
        horasTotales: (ot.horas || []).reduce((s, h) => s + (Number(h.horas) || 0), 0),
        numIncidencias,
        conIncidencias: numIncidencias > 0,
        tieneConflicto,
        conIncidenciaOConflicto: numIncidencias > 0 || tieneConflicto,
        fechaTerminoReal: fechaOrNull(ot.fechaTerminoReal),
        cotizacionId: ot.cotizacionId || null,
        ubicacion: ot.ubicacion || '',
      });
    });
  });
  return filas;
}

function construirCotizaciones() {
  const today = hoy();
  return COTIZACIONES_MOCK_DATA.map((d) => {
    const fechaEmision = fechaOrNull(d.fechaEmision);
    let fechaVencimiento;
    if (d.fechaVencimientoCustom) {
      fechaVencimiento = parseChileanDate(d.fechaVencimientoCustom);
    } else {
      fechaVencimiento = parseChileanDate(d.fechaEmision);
      fechaVencimiento.setDate(fechaVencimiento.getDate() + (d.vigenciaDias || 15));
    }
    const diasParaVencer = Math.ceil((fechaVencimiento - today) / DIA_MS);
    const terminal = d.estado === 'Aprobada' || d.estado === 'Rechazada';
    const hAp = (d.historialEstados || []).find((h) => h.estado === 'Aprobada');
    const fechaAprobacion = hAp ? parseChileanDate(hAp.fecha) : null;
    return {
      id: d.id,
      tipoDoc: d.tipoDoc,
      fecha: fechaEmision,
      fechaEmision,
      sucursal: d.sucursal,
      linea: mapDocLine(d),
      clienteId: d.clienteId,
      clienteNombre: nombreCliente(d.clienteId),
      vendedor: d.vendedor || null,
      tipoServicio: d.tipoServicio || '',
      estado: d.estado,
      emitida: d.estado !== 'Borrador',
      monto: calcItemsTotal(d),
      vigenciaDias: d.vigenciaDias || 15,
      fechaVencimiento,
      diasParaVencer,
      porVencer: !terminal && d.estado !== 'Vencida' && diasParaVencer >= 0 && diasParaVencer < 7,
      vencida: d.estado === 'Vencida' || (!terminal && diasParaVencer < 0),
      motivoRechazo: d.motivoRechazo || '',
      fechaAprobacion,
      diasHastaAprobacion: fechaAprobacion
        ? Math.max(1, Math.round((fechaAprobacion - fechaEmision) / DIA_MS))
        : null,
    };
  });
}

function construirFacturas() {
  const filas = [];
  ClientesModule.getClientes().forEach((cli) => {
    (cli.facturas || []).forEach((fac) => {
      const pagado = ClientesModule.getFacturaPaidAmount(cli, fac.id);
      filas.push({
        id: fac.id,
        fecha: fechaOrNull(fac.fecha),
        sucursal: cli.sucursal,
        clienteId: cli.id,
        clienteNombre: cli.nombre,
        estado: fac.estado,
        monto: fac.monto,
        pagado,
        saldo: Math.max(0, fac.monto - pagado),
        numOts: (fac.otIds || []).length,
      });
    });
  });
  return filas;
}

function construirInventario(f = {}) {
  const suc = f.sucursal && f.sucursal !== 'todas' ? f.sucursal : 'todas';
  const enQuiebre = new Set(BodegaModule.getProductosEnQuiebre(suc).map((p) => p.id));
  const bajoMin = new Set(BodegaModule.getProductosBajoMinimo(suc).map((p) => p.id));
  return BODEGA_PRODUCTOS.map((p) => {
    let fisico = 0;
    let reservado = 0;
    let minimo;
    if (suc === 'todas') {
      SUCURSALES.forEach((b) => {
        fisico += p.stockPorBodega[b].fisico;
        reservado += p.stockPorBodega[b].reservado;
      });
      minimo = p.stockMinimo * SUCURSALES.length;
    } else {
      const slot = p.stockPorBodega[suc] || { fisico: 0, reservado: 0 };
      fisico = slot.fisico;
      reservado = slot.reservado;
      minimo = p.stockMinimo;
    }
    const disponible = fisico - reservado;
    return {
      id: p.id,
      nombre: p.nombre,
      categoria: p.categoria,
      unidad: p.unidad,
      proveedorId: p.proveedorId,
      bodega: suc,
      fisico,
      reservado,
      disponible,
      minimo,
      costo: p.costo,
      precio: p.precio,
      valorInventario: Math.max(0, fisico) * p.costo,
      estadoStock: estadoStock(disponible, minimo),
      enQuiebre: enQuiebre.has(p.id),
      bajoMinimo: bajoMin.has(p.id),
    };
  });
}

/* ---------- Registro de fuentes ----------
   campos:   claves que aceptan filtro automático desde f
   busqueda: campos de texto donde se busca f.busqueda
   porSucursal: true si las filas dependen de f.sucursal (inventario) */
const FUENTES = {
  ingresos: {
    construir: construirIngresos,
    campos: ['fecha', 'fechaTexto', 'sucursal', 'linea', 'clienteId', 'clienteNombre', 'vendedor', 'monto', 'costo', 'utilidad', 'historico', 'origen', 'documentoId', 'otId'],
    busqueda: ['clienteNombre', 'documentoId', 'vendedor'],
  },
  ots: {
    construir: construirOts,
    campos: ['id', 'fecha', 'fechaTermino', 'sucursal', 'linea', 'clienteId', 'clienteNombre', 'monto', 'estado', 'abierta', 'tipo', 'tipoServicio', 'categoria', 'responsable', 'prioridad', 'origen', 'atrasada', 'duracionDias', 'horasTotales', 'numIncidencias', 'conIncidencias', 'tieneConflicto', 'conIncidenciaOConflicto', 'fechaTerminoReal', 'cotizacionId', 'ubicacion'],
    busqueda: ['id', 'clienteNombre', 'tipo', 'responsable', 'ubicacion'],
  },
  cotizaciones: {
    construir: construirCotizaciones,
    campos: ['id', 'tipoDoc', 'fecha', 'fechaEmision', 'sucursal', 'linea', 'clienteId', 'clienteNombre', 'vendedor', 'tipoServicio', 'estado', 'emitida', 'monto', 'vigenciaDias', 'fechaVencimiento', 'diasParaVencer', 'porVencer', 'vencida', 'motivoRechazo', 'fechaAprobacion', 'diasHastaAprobacion'],
    busqueda: ['id', 'clienteNombre', 'vendedor', 'tipoServicio'],
  },
  facturas: {
    construir: construirFacturas,
    campos: ['id', 'fecha', 'sucursal', 'clienteId', 'clienteNombre', 'estado', 'monto', 'pagado', 'saldo', 'numOts'],
    busqueda: ['id', 'clienteNombre'],
  },
  inventario: {
    construir: construirInventario,
    porSucursal: true,
    campos: ['id', 'nombre', 'categoria', 'unidad', 'proveedorId', 'bodega', 'fisico', 'reservado', 'disponible', 'minimo', 'costo', 'precio', 'valorInventario', 'estadoStock', 'enQuiebre', 'bajoMinimo'],
    busqueda: ['id', 'nombre', 'categoria'],
  },
};

/* ---------- Caché de corta vida (hasta el fin de la tarea actual) ---------- */
let cache = new Map();
let limpiezaProgramada = false;

function invalidar() {
  cache = new Map();
}

function hechos(nombre, f = {}) {
  const fuente = FUENTES[nombre];
  if (!fuente) throw new Error(`Fuente desconocida: '${nombre}'. Disponibles: ${Object.keys(FUENTES).join(', ')}`);
  const key = fuente.porSucursal ? `${nombre}|${f.sucursal || 'todas'}` : nombre;
  if (!cache.has(key)) {
    cache.set(key, fuente.construir(f));
    if (!limpiezaProgramada) {
      limpiezaProgramada = true;
      queueMicrotask(() => {
        limpiezaProgramada = false;
        invalidar();
      });
    }
  }
  return cache.get(key);
}

function infoFuente(nombre) {
  return FUENTES[nombre];
}

/* Nombre corto de sucursal (mismo recorte que usa el Dashboard) */
function nombreSucursal(clave) {
  return (SUCURSALES_MAP[clave] || clave).replace('Sucursal ', '').replace('Casa Matriz — ', '');
}

export {
  hechos,
  invalidar,
  infoFuente,
  FUENTES,
  SUCURSALES,
  LINEAS_NEGOCIO_LIST,
  nombreCliente,
  nombreSucursal,
  mapOtToLineaNegocio,
  mapDocLine,
  calcItemsTotal,
};
