/* =============================================================================
 * LogiFinance · Comercio Exterior
 * store.js — Estado en memoria + datos maestros (Etapa 1)
 *
 * Contrato público: window.AppStore
 *   .state                → estado reactivo en memoria
 *   .clientes             → 5 clientes importadores
 *   .carpetas             → 8 carpetas de importación
 *   .abonosClientes       → 3 ingresos de tesorería (transferencias globales)
 *   .operacionesFX        → 3 operaciones de mesa de cambio
 *   .subscribe(fn)        → pub/sub simple
 *   .setState(patch)      → mutación + notify
 *   .navigate(viewId)     → cambia de vista
 *   .setRole(role)        → 'finanzas' | 'operaciones'
 *   .calcularCarpeta(c)   → métricas derivadas de una carpeta
 *   .resumen()            → KPIs globales del tablero
 *   .resumenFX()          → KPIs de mesa de cambio
 *   .saldosAbonos()       → saldo imputable por transferencia
 *   + helpers de formato (fmtUSD, fmtPEN, fmtFecha, diasHasta, …)
 * ========================================================================== */
(function (window) {
  'use strict';

  /* ===========================================================================
   * 1. CONSTANTES DEL RUBRO
   * ======================================================================== */

  /** Fecha de referencia del demo (todos los cálculos de días se hacen contra HOY). */
  const HOY = '2026-02-03';

  /** Etapas del ciclo de vida de una carpeta de importación. */
  const ETAPAS = [
    'Cotización / Apertura',
    'En Tránsito',
    'En Aduana',
    'Por Rendir / Facturar',
    'Facturado',
    'Cerrado / Pagado'
  ];

  /** Metadatos de presentación por etapa (badge + orden). */
  const ETAPA_META = {
    'Cotización / Apertura': { badge: 'slate',  orden: 1, descripcion: 'Cotización enviada o en apertura de carpeta.' },
    'En Tránsito':           { badge: 'blue',   orden: 2, descripcion: 'Carga embarcada, en ruta al puerto de destino.' },
    'En Aduana':             { badge: 'amber',  orden: 3, descripcion: 'Numeración, canal, aforo y levante.' },
    'Por Rendir / Facturar': { badge: 'violet', orden: 4, descripcion: 'Rendición de Gastos en preparación.' },
    'Facturado':             { badge: 'teal',   orden: 5, descripcion: 'Liquidación emitida, pendiente de cobro.' },
    'Cerrado / Pagado':      { badge: 'green',  orden: 6, descripcion: 'Carpeta cerrada y conciliada.' }
  };

  /** Vías de transporte. */
  const VIAS = ['Marítimo FCL', 'Marítimo LCL', 'Aéreo'];

  /** Metadatos de cada vista (título y subtítulo del header). */
  const VIEW_META = {
    dashboard: {
      titulo: 'Tablero Ejecutivo',
      subtitulo: 'Resumen consolidado de carpetas de importación, provisiones y caja.'
    },
    carpetas: {
      titulo: 'Carpetas y Embarques',
      subtitulo: 'Seguimiento operativo de despachos, BL/AWB, demurrage y rendiciones.'
    },
    tesoreria: {
      titulo: 'Tesorería y Provisiones',
      subtitulo: 'Provisiones de fondos recibidas, anticipos de terceros y saldos imputables.'
    },
    fx: {
      titulo: 'Mesa de Cambio (FX)',
      subtitulo: 'Compras de divisas, tipo de cambio real vs. referencial y spread por operación.'
    },
    clientes: {
      titulo: 'Clientes y Cartolas',
      subtitulo: 'Estado de cuenta, líneas de crédito y cartolas por importador.'
    }
  };

  /* ===========================================================================
   * 2. CLIENTES IMPORTADORES (5)
   * ======================================================================== */

  const clientes = [
    {
      id: 'cli-01',
      nombre: 'Agroindustria del Sur S.A.',
      nombreCorto: 'Agroindustria del Sur',
      ruc: '20481234567',
      contacto: 'Mariela Quispe',
      email: 'mquispe@agrosur.com.pe',
      telefono: '+51 954 112 330',
      ejecutivo: 'R. Salazar',
      creditoDias: 30,
      lineaCreditoUSD: 80000
    },
    {
      id: 'cli-02',
      nombre: 'TecnoMed Importaciones',
      nombreCorto: 'TecnoMed',
      ruc: '20556677889',
      contacto: 'Diego Peralta',
      email: 'dperalta@tecnomed.pe',
      telefono: '+51 987 220 114',
      ejecutivo: 'C. Rivas',
      creditoDias: 15,
      lineaCreditoUSD: 60000
    },
    {
      id: 'cli-03',
      nombre: 'Ferretería Industrial Andina',
      nombreCorto: 'Ferretería Andina',
      ruc: '20334455667',
      contacto: 'Lucía Bermúdez',
      email: 'lbermudez@ferriandina.pe',
      telefono: '+51 943 887 201',
      ejecutivo: 'R. Salazar',
      creditoDias: 45,
      lineaCreditoUSD: 55000
    },
    {
      id: 'cli-04',
      nombre: 'Distribuidora Gourmet Pacífico',
      nombreCorto: 'Gourmet Pacífico',
      ruc: '20601122334',
      contacto: 'Andrea Zegarra',
      email: 'azegarra@dgourmet.pe',
      telefono: '+51 962 774 018',
      ejecutivo: 'M. Torres',
      creditoDias: 30,
      lineaCreditoUSD: 70000
    },
    {
      id: 'cli-05',
      nombre: 'Textiles Norte Ltda.',
      nombreCorto: 'Textiles Norte',
      ruc: '20219988776',
      contacto: 'Jorge Vílchez',
      email: 'jvilchez@textilesnorte.pe',
      telefono: '+51 978 330 552',
      ejecutivo: 'C. Rivas',
      creditoDias: 60,
      lineaCreditoUSD: 50000
    }
  ];

  /* ===========================================================================
   * 3. CARPETAS DE IMPORTACIÓN (8)
   *
   * Campos:
   *   id, codigo, clienteId, via, bl_awb, naviera, etapa, eta,
   *   vencimientoDemurrage, honorarios (ingreso propio),
   *   presupuestoTerceros (gastos reembolsables), provisionRecibida,
   *   gastosExtras[{concepto, monto, refacturado}], pagosProveedorUSD
   * ======================================================================== */

  const carpetas = [
    /* ---------------------------------------------------------------------
     * IMP-2026-084 · En Aduana · PROVISIÓN INSUFICIENTE (caja propia)
     * ------------------------------------------------------------------ */
    {
      id: 'car-084',
      codigo: 'IMP-2026-084',
      clienteId: 'cli-01',
      via: 'Marítimo FCL',
      bl_awb: 'MAEU-784512396',
      naviera: 'Maersk Line',
      etapa: 'En Aduana',
      eta: '2026-02-01',
      vencimientoDemurrage: '2026-02-09',
      honorarios: 850,
      presupuestoTerceros: 6200,
      provisionRecibida: 4800,
      gastosExtras: [
        { id: 'gx-084-1', concepto: 'Visto bueno naviera (BL Switch)', monto: 120, refacturado: true }
      ],
      pagosProveedorUSD: 5250,
      incoterm: 'FOB',
      proveedor: 'Andes Grains LLC',
      ruta: 'Houston (US) → Callao (PE)',
      contenedor: 'MSKU 441287-3 · 40HC',
      pesoKg: 21500,
      valorFOB: 84500,
      fechaApertura: '2026-01-12',
      observaciones: 'Canal naranja: aforo físico programado. Provisión insuficiente para derechos de aduana; se cubre con caja propia.'
    },

    /* ---------------------------------------------------------------------
     * IMP-2026-085 · En Tránsito · provisión con saldo a favor
     * ------------------------------------------------------------------ */
    {
      id: 'car-085',
      codigo: 'IMP-2026-085',
      clienteId: 'cli-02',
      via: 'Aéreo',
      bl_awb: '045-88712233',
      naviera: 'KLM Cargo',
      etapa: 'En Tránsito',
      eta: '2026-02-07',
      vencimientoDemurrage: null,
      honorarios: 640,
      presupuestoTerceros: 6900,
      provisionRecibida: 7500,
      gastosExtras: [],
      pagosProveedorUSD: 4100,
      incoterm: 'CIF',
      proveedor: 'Siemens Healthineers GmbH',
      ruta: 'Ámsterdam (NL) → Lima (PE)',
      contenedor: '—',
      pesoKg: 420,
      valorFOB: 38200,
      fechaApertura: '2026-01-22',
      observaciones: 'Equipo médico. Requiere visto bueno DIGEMID antes del levante.'
    },

    /* ---------------------------------------------------------------------
     * IMP-2026-086 · En Aduana · PROVISIÓN EN USD 0 (caja propia)
     * ------------------------------------------------------------------ */
    {
      id: 'car-086',
      codigo: 'IMP-2026-086',
      clienteId: 'cli-03',
      via: 'Marítimo LCL',
      bl_awb: 'HLCU-2298471',
      naviera: 'Hapag-Lloyd',
      etapa: 'En Aduana',
      eta: '2026-01-29',
      vencimientoDemurrage: '2026-02-05',
      honorarios: 620,
      presupuestoTerceros: 3450,
      provisionRecibida: 0,
      gastosExtras: [
        { id: 'gx-086-1', concepto: 'Visto bueno naviera', monto: 95, refacturado: true }
      ],
      pagosProveedorUSD: 1180,
      incoterm: 'EXW',
      proveedor: 'Ningbo Fasteners Co.',
      ruta: 'Ningbo (CN) → Callao (PE)',
      contenedor: 'LCL · 6.4 m³',
      pesoKg: 1850,
      valorFOB: 14200,
      fechaApertura: '2026-01-08',
      observaciones: 'El cliente no envió provisión de fondos. Almacenaje y derechos cubiertos íntegramente con caja propia.'
    },

    /* ---------------------------------------------------------------------
     * IMP-2026-087 · Por Rendir · DEMURRAGE USD 480 SIN REFACTURAR
     * ------------------------------------------------------------------ */
    {
      id: 'car-087',
      codigo: 'IMP-2026-087',
      clienteId: 'cli-04',
      via: 'Marítimo FCL',
      bl_awb: 'MSCU-9930117',
      naviera: 'MSC',
      etapa: 'Por Rendir / Facturar',
      eta: '2026-01-26',
      vencimientoDemurrage: '2026-02-01',
      honorarios: 980,
      presupuestoTerceros: 8600,
      provisionRecibida: 9000,
      gastosExtras: [
        { id: 'gx-087-1', concepto: 'Demurrage (estadía de contenedor)', monto: 480, refacturado: false },
        { id: 'gx-087-2', concepto: 'Visto bueno naviera', monto: 150, refacturado: true }
      ],
      pagosProveedorUSD: 8380,
      incoterm: 'CFR',
      proveedor: 'Pacific Fine Foods SpA',
      ruta: 'Valparaíso (CL) → Callao (PE)',
      contenedor: 'MSCU 993011-7 · 40RF',
      pesoKg: 24800,
      valorFOB: 71600,
      fechaApertura: '2025-12-28',
      observaciones: 'Contenedor reefer. Demurrage de 2 días por demora en el retiro; pendiente de refacturar al cliente.'
    },

    /* ---------------------------------------------------------------------
     * IMP-2026-088 · Facturado
     * ------------------------------------------------------------------ */
    {
      id: 'car-088',
      codigo: 'IMP-2026-088',
      clienteId: 'cli-05',
      via: 'Marítimo FCL',
      bl_awb: 'COSU-6612094',
      naviera: 'COSCO Shipping',
      etapa: 'Facturado',
      eta: '2026-01-18',
      vencimientoDemurrage: null,
      honorarios: 1100,
      presupuestoTerceros: 7200,
      provisionRecibida: 7460,
      gastosExtras: [
        { id: 'gx-088-1', concepto: 'Almacenaje extraportuario', monto: 260, refacturado: true }
      ],
      pagosProveedorUSD: 7200,
      incoterm: 'FOB',
      proveedor: 'Jiangsu Textile Group',
      ruta: 'Shanghái (CN) → Callao (PE)',
      contenedor: 'COSU 661209-4 · 40HC',
      pesoKg: 19600,
      valorFOB: 63000,
      fechaApertura: '2025-12-15',
      observaciones: 'Rendición de Gastos emitida. Pendiente de cobro a 60 días.'
    },

    /* ---------------------------------------------------------------------
     * IMP-2026-089 · Cotización / Apertura
     * ------------------------------------------------------------------ */
    {
      id: 'car-089',
      codigo: 'IMP-2026-089',
      clienteId: 'cli-01',
      via: 'Marítimo LCL',
      bl_awb: 'ONEY-1122334',
      naviera: 'Ocean Network Express',
      etapa: 'Cotización / Apertura',
      eta: '2026-02-18',
      vencimientoDemurrage: null,
      honorarios: 590,
      presupuestoTerceros: 2100,
      provisionRecibida: 2500,
      gastosExtras: [],
      pagosProveedorUSD: 0,
      incoterm: 'FOB',
      proveedor: 'Riverina Oils Pty Ltd',
      ruta: 'Melbourne (AU) → Callao (PE)',
      contenedor: 'LCL · 4.1 m³',
      pesoKg: 1200,
      valorFOB: 9800,
      fechaApertura: '2026-02-02',
      observaciones: 'Cotización aprobada. Pendiente de booking con la naviera.'
    },

    /* ---------------------------------------------------------------------
     * IMP-2026-090 · Cerrado / Pagado
     * ------------------------------------------------------------------ */
    {
      id: 'car-090',
      codigo: 'IMP-2026-090',
      clienteId: 'cli-02',
      via: 'Aéreo',
      bl_awb: '016-33445566',
      naviera: 'LATAM Cargo',
      etapa: 'Cerrado / Pagado',
      eta: '2026-01-15',
      vencimientoDemurrage: null,
      honorarios: 480,
      presupuestoTerceros: 2900,
      provisionRecibida: 3380,
      gastosExtras: [
        { id: 'gx-090-1', concepto: 'Almacenaje aeroportuario', monto: 180, refacturado: true }
      ],
      pagosProveedorUSD: 3080,
      incoterm: 'CIP',
      proveedor: 'Medtronic Iberia S.L.',
      ruta: 'Madrid (ES) → Lima (PE)',
      contenedor: '—',
      pesoKg: 260,
      valorFOB: 22400,
      fechaApertura: '2025-12-20',
      observaciones: 'Rendición de Gastos cerrada y pagada. Saldo a favor devuelto al cliente.'
    },

    /* ---------------------------------------------------------------------
     * IMP-2026-091 · Por Rendir · AFORO FÍSICO USD 220 SIN REFACTURAR
     * ------------------------------------------------------------------ */
    {
      id: 'car-091',
      codigo: 'IMP-2026-091',
      clienteId: 'cli-03',
      via: 'Marítimo FCL',
      bl_awb: 'MAEU-778120045',
      naviera: 'Maersk Line',
      etapa: 'Por Rendir / Facturar',
      eta: '2026-01-27',
      vencimientoDemurrage: '2026-02-04',
      honorarios: 1020,
      presupuestoTerceros: 6400,
      provisionRecibida: 6000,
      gastosExtras: [
        { id: 'gx-091-1', concepto: 'Aforo físico (canal rojo)', monto: 220, refacturado: false },
        { id: 'gx-091-2', concepto: 'Almacenaje extraportuario', monto: 340, refacturado: true }
      ],
      pagosProveedorUSD: 5900,
      incoterm: 'FOB',
      proveedor: 'Wuhan Steel Tools Co.',
      ruta: 'Shanghái (CN) → Callao (PE)',
      contenedor: 'MAEU 778120-0 · 40HC',
      pesoKg: 24300,
      valorFOB: 58900,
      fechaApertura: '2026-01-05',
      observaciones: 'Aforo físico no refacturado al cliente. Vencimiento de demurrage en 1 día.'
    }
  ];

  /* ===========================================================================
   * 4. INGRESOS EN TESORERÍA — ABONOS DE CLIENTES (3)
   *    Transferencias globales con asignación por carpeta.
   *    El abono 'abo-003' conserva saldo disponible para imputar en vivo.
   * ======================================================================== */

  const abonosClientes = [
    {
      id: 'abo-001',
      codigo: 'TRF-2026-0141',
      fecha: '2026-01-28',
      clienteId: 'cli-01',
      montoTotal: 7300,
      moneda: 'USD',
      medio: 'Transferencia — BCP',
      referencia: 'BCP-OP-884120',
      asignaciones: [
        { carpetaId: 'car-084', monto: 4800 },
        { carpetaId: 'car-089', monto: 2500 }
      ]
    },
    {
      id: 'abo-002',
      codigo: 'TRF-2026-0142',
      fecha: '2026-01-30',
      clienteId: 'cli-04',
      montoTotal: 9000,
      moneda: 'USD',
      medio: 'Transferencia — Banco de Crédito',
      referencia: 'BCP-OP-885913',
      asignaciones: [
        { carpetaId: 'car-087', monto: 9000 }
      ]
    },
    {
      id: 'abo-003',
      codigo: 'TRF-2026-0143',
      fecha: '2026-02-03',
      clienteId: 'cli-02',
      montoTotal: 14000,
      moneda: 'USD',
      medio: 'Transferencia — BBVA',
      referencia: 'BBVA-OP-2210478',
      asignaciones: [
        { carpetaId: 'car-085', monto: 7500 }
      ]
    }
  ];

  /* ===========================================================================
   * 5. MESA DE CAMBIO (FX) — 3 OPERACIONES
   * ======================================================================== */

  const operacionesFX = [
    {
      id: 'fx-001',
      codigo: 'FX-2026-0031',
      fecha: '2026-01-29',
      banco: 'Banco de Crédito del Perú',
      montoUSD: 15000,
      tcReal: 3.7420,
      tcCobradoCliente: 3.7650,
      proveedorDestino: 'Maersk Line — flete internacional',
      carpetasVinculadas: ['car-084', 'car-087'],
      estado: 'Liquidada'
    },
    {
      id: 'fx-002',
      codigo: 'FX-2026-0032',
      fecha: '2026-01-31',
      banco: 'BBVA Perú',
      montoUSD: 8500,
      tcReal: 3.7285,
      tcCobradoCliente: 3.7290,
      proveedorDestino: 'SUNAT — derechos arancelarios',
      carpetasVinculadas: ['car-086'],
      estado: 'Liquidada'
    },
    {
      id: 'fx-003',
      codigo: 'FX-2026-0033',
      fecha: '2026-02-03',
      banco: 'Interbank',
      montoUSD: 22000,
      tcReal: 3.7150,
      tcCobradoCliente: 3.7480,
      proveedorDestino: 'Aerolíneas / agentes de carga aérea',
      carpetasVinculadas: ['car-085', 'car-090', 'car-088'],
      estado: 'Pendiente de liquidar'
    }
  ];

  /* ===========================================================================
   * 6. ESTADO EN MEMORIA
   * ======================================================================== */

  const state = {
    currentView: 'dashboard',      // dashboard | carpetas | tesoreria | fx | clientes
    userRole: 'finanzas',          // 'finanzas' | 'operaciones'
    carpetasSubView: 'listado',    // 'listado' | 'kanban'
    filtroEtapa: 'todas',
    busqueda: '',
    carpetaSeleccionada: null,
    drawer: null,
    modal: null
  };

  /* ===========================================================================
   * 7. PUB / SUB
   * ======================================================================== */

  const listeners = new Set();

  function subscribe(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.add(fn);
    return function unsubscribe() { listeners.delete(fn); };
  }

  function notify() {
    listeners.forEach(function (fn) {
      try { fn(state); } catch (err) { console.error('[AppStore] listener error:', err); }
    });
  }

  function setState(patch) {
    if (!patch) return state;
    Object.assign(state, patch);
    notify();
    return state;
  }

  /* ===========================================================================
   * 8. SELECTORES BÁSICOS
   * ======================================================================== */

  function getCliente(clienteId) {
    return clientes.find(function (c) { return c.id === clienteId; }) || null;
  }

  function getCarpeta(carpetaId) {
    return carpetas.find(function (c) { return c.id === carpetaId; }) || null;
  }

  function getCarpetaPorCodigo(codigo) {
    return carpetas.find(function (c) { return c.codigo === codigo; }) || null;
  }

function nombreCliente(clienteId) {
  const cli = getCliente(clienteId);
  return cli ? cli.nombre : '—';
}

/** Carpetas de un cliente. */
function carpetasDeCliente(clienteId) {
  return carpetas.filter(function (c) {
    return c.clienteId === clienteId;
  });
}

/* ===========================================================================
 * 9. CÁLCULOS FINANCIEROS POR CARPETA
 * ======================================================================== */

function sumarPor(arr, key) {
    return (arr || []).reduce(function (acc, item) {
      return acc + (Number(item && item[key]) || 0);
    }, 0);
  }

  function calcularCarpeta(carpeta) {
    if (!carpeta) return null;
    const honorarios = Number(carpeta.honorarios) || 0;
    const presupuestoTerceros = Number(carpeta.presupuestoTerceros) || 0;
    const provisionRecibida = Number(carpeta.provisionRecibida) || 0;
    const extras = Array.isArray(carpeta.gastosExtras) ? carpeta.gastosExtras : [];

    const totalGastosExtras = sumarPor(extras, 'monto');
    const gastosExtrasPendientes = extras
      .filter(function (g) { return !g.refacturado; })
      .reduce(function (acc, g) { return acc + (Number(g.monto) || 0); }, 0);
    const gastosExtrasRefacturados = totalGastosExtras - gastosExtrasPendientes;
    const totalGastosTerceros = presupuestoTerceros + totalGastosExtras;
    const deficitProvision = Math.max(0, totalGastosTerceros - provisionRecibida);
    const saldoAFavor = Math.max(0, provisionRecibida - totalGastosTerceros);
    const margenNetoReal = honorarios - gastosExtrasPendientes;

    return {
      honorarios: honorarios,
      presupuestoTerceros: presupuestoTerceros,
      provisionRecibida: provisionRecibida,
      totalGastosExtras: totalGastosExtras,
      gastosExtrasPendientes: gastosExtrasPendientes,
      gastosExtrasRefacturados: gastosExtrasRefacturados,
      totalGastosTerceros: totalGastosTerceros,
      deficitProvision: deficitProvision,
      saldoAFavor: saldoAFavor,
      cajaComprometida: deficitProvision,
      margenNetoReal: margenNetoReal,
      cobertura: totalGastosTerceros > 0 ? Math.min(1, provisionRecibida / totalGastosTerceros) : 1
    };
  }

  function saldosAbonos() {
    return abonosClientes.map(function (abono) {
      const imputado = sumarPor(abono.asignaciones, 'monto');
      const saldoDisponible = Math.max(0, (Number(abono.montoTotal) || 0) - imputado);
      return Object.assign({}, abono, {
        imputado: imputado,
        saldoDisponible: saldoDisponible
      });
    });
  }

  function resumenFX() {
    let volumenUSD = 0;
    let gananciaPEN = 0;
    let gananciaUSD = 0;

    operacionesFX.forEach(function (op) {
      const monto = Number(op.montoUSD) || 0;
      const tcReal = Number(op.tcReal) || 0;
      const tcCli = Number(op.tcCobradoCliente) || 0;
      const spread = tcCli - tcReal;
      volumenUSD += monto;
      gananciaPEN += monto * spread;
      gananciaUSD += tcReal > 0 ? (monto * spread) / tcReal : 0;
    });

    return {
      operaciones: operacionesFX.length,
      volumenUSD: volumenUSD,
      gananciaPEN: gananciaPEN,
      gananciaUSD: gananciaUSD
    };
  }

  function resumen() {
    let honorarios = 0;
    let fugas = 0;
    let cajaComprometida = 0;
    let reembolsables = 0;

    carpetas.forEach(function (c) {
      const f = calcularCarpeta(c);
      honorarios += f.honorarios;
      fugas += f.gastosExtrasPendientes;
      cajaComprometida += f.cajaComprometida;
      reembolsables += f.totalGastosTerceros;
    });

    return {
      totalCarpetas: carpetas.length,
      honorarios: honorarios,
      fugas: fugas,
      cajaComprometida: cajaComprometida,
      reembolsables: reembolsables
    };
  }

  function navigate(viewId) {
    if (!viewId) return;
    if (state.userRole === 'operaciones' && (viewId === 'tesoreria' || viewId === 'fx')) {
      viewId = 'carpetas';
    }
    setState({ currentView: viewId });
  }

  function setRole(role) {
    if (role !== 'finanzas' && role !== 'operaciones') return;
    const patch = { userRole: role };
    if (role === 'operaciones' && (state.currentView === 'tesoreria' || state.currentView === 'fx')) {
      patch.currentView = 'carpetas';
    }
    setState(patch);
  }

  window.AppStore = {
    HOY: HOY,
    ETAPAS: ETAPAS,
    ETAPA_META: ETAPA_META,
    VIAS: VIAS,
    VIEW_META: VIEW_META,
    state: state,
    clientes: clientes,
    carpetas: carpetas,
    abonosClientes: abonosClientes,
    operacionesFX: operacionesFX,
    subscribe: subscribe,
    setState: setState,
    navigate: navigate,
    setRole: setRole,
    getCliente: getCliente,
    getCarpeta: getCarpeta,
    getCarpetaPorCodigo: getCarpetaPorCodigo,
    nombreCliente: nombreCliente,
    carpetasDeCliente: carpetasDeCliente,
    calcularCarpeta: calcularCarpeta,
    resumen: resumen,
    resumenFX: resumenFX,
    saldosAbonos: saldosAbonos
  };

})(window);