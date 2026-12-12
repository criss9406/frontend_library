import { SUCURSALES_MAP, formatCLP, parseChileanDate, formatDateTodayCL, normalizeText, normalizeRut, isDateInPeriod, formatDateObjCL, relDateCL, isoToCL, clToIso, OT_ESTADOS, normalizeOtEstado, getOtEstadoClass, getOtEstadoBadge, isOtOverdue, refreshIcons } from '../core/formato.js';
import { GlobalFilters } from '../core/filtros-globales.js';
import { CLIENTES_MOCK_DATA } from '../data/clientes.js';
import { COTIZACIONES_MOCK_DATA } from '../data/cotizaciones.js';
import { RECURSOS_CATALOGO } from '../data/ot.js';
import { ClientesModule } from './clientes.js';
import { CotizacionesModule } from './cotizaciones.js';
import { BodegaModule } from './bodega.js';

/* =========================================================
   MÓDULO ÓRDENES DE TRABAJO (OPERATIVO + PANEL UNIFICADO)
   ========================================================= */
const OrdenesModule = (() => {
  const state = {
    activeView: 'calendario', // 'calendario' | 'historial' | 'kanban' | 'recursos'
    calMode: 'mes', // 'mes' | 'semana'
    calAnchor: new Date(),
    sortCol: 'fecha',
    sortDir: 'desc',
    drawerOtId: null,
    drawerTab: 'resumen',
    pendingConflictAction: null,
    pendingPausaOtId: null,
    pendingChecklistOtId: null,
  };

  const els = {};

  /* -------------------------------------------------------
     1. Preparación de datos: enriquece OT existentes + agrega
        OT operativas relativas a la fecha actual (~40 en total)
     ------------------------------------------------------- */
  function buildDefaultChecklist(tipo, completada) {
    const base = [
      { id: 'chk-1', texto: 'Verificación de seguridad y charla 5 min en terreno', done: completada },
      { id: 'chk-2', texto: 'Inspección de equipos y medición eléctrica/hidráulica', done: completada },
      { id: 'chk-3', texto: 'Ejecución técnica principal según protocolo', done: completada },
      { id: 'chk-4', texto: 'Pruebas de funcionamiento y orden de faena', done: completada },
    ];
    return base;
  }

  function mapTipoServicioCanon(rawTipo) {
    const t = normalizeText(rawTipo);
    if (t.includes('excav') || t.includes('perfor')) return 'Excavación de pozos';
    if (t.includes('instal') || t.includes('telemetr') || t.includes('montaje')) return 'Instalación de equipos';
    if (t.includes('repar') || t.includes('extrac') || t.includes('cambio')) return 'Reparación';
    if (t.includes('compra') || t.includes('venta') || t.includes('producto')) return 'Venta de productos';
    return 'Mantención';
  }

  function prepareData() {
    const clientes = CLIENTES_MOCK_DATA;

    // 1A. Normalizar y enriquecer OT ya existentes en CLIENTES_MOCK_DATA
    clientes.forEach((cli) => {
      cli.ots.forEach((ot) => {
        ot.estado = normalizeOtEstado(ot.estado);
        ot.tipoServicioCanon = mapTipoServicioCanon(ot.tipo);
        ot.responsable = ot.responsable || ot.supervisor || 'Andrés Rojas';
        ot.prioridad = ot.prioridad || 'Normal';
        ot.origen = ot.origen || (ot.cotizacionId ? (ot.cotizacionId.startsWith('PRY') ? 'Proyecto' : 'Cotización') : 'Directa');
        ot.fechaInicioReal = ot.fechaInicioReal || (ot.estado !== 'Programada' ? ot.fecha : '');
        ot.fechaTerminoReal = ot.fechaTerminoReal || (ot.estado === 'Completada' || ot.estado === 'Cerrada/Facturada' ? ot.fechaTermino : '');
        ot.recursos = ot.recursos || [];
        ot.checklist = ot.checklist || buildDefaultChecklist(ot.tipo, ot.estado === 'Completada' || ot.estado === 'Cerrada/Facturada');
        ot.horas = ot.horas || [{ persona: ot.responsable, horas: 6, fecha: ot.fecha }];
        ot.evidencias = ot.evidencias || [
          { id: 'EV-1', momento: 'Antes', leyenda: 'Estado inicial del punto de intervención', fecha: ot.fecha },
        ];
        ot.incidencias = ot.incidencias || [];
        ot.conformidad = ot.conformidad !== undefined ? ot.conformidad : null;
        ot.tieneConflicto = Boolean(ot.tieneConflicto);
        ot.motivoPausa = ot.motivoPausa || '';
      });
    });

    // Vincular origen en OT que ya estaban referenciadas desde COTIZACIONES_MOCK_DATA
    COTIZACIONES_MOCK_DATA.forEach((doc) => {
      (doc.otIds || []).forEach((otId) => {
        const found = findOtWithClient(otId);
        if (found) {
          found.ot.origen = doc.tipoDoc;
          found.ot.cotizacionId = doc.id;
          if (doc.tipoDoc === 'Proyecto') {
            const st = doc.etapas.find((e) => e.otId === otId);
            if (st) found.ot.etapaNombre = st.nombre;
          }
        }
      });
    });

    // 1B. Agregar ~26 OT operativas con fechas relativas a HOY (para llegar a ~40 OT)
    const nuevasOtsSeed = [
      // 3 OT ATRASADAS (fechaTermino < hoy, no completadas)
      { cli: 'CLI-001', id: 'OT-2026-0420', offIni: -5, offFin: -2, tipo: 'Excavación de pozos', ubi: 'Fundo Santa Rosa - Pozo 2', eq: 'Perforadora Rotativa HP-300', est: 'En ejecución', suc: 'santiago', resp: 'Andrés Rojas', rec: ['PER-01', 'PER-04', 'MAQ-01', 'VEH-01'], monto: 4200000, prio: 'Urgente', ori: 'Proyecto' },
      { cli: 'CLI-003', id: 'OT-2026-0421', offIni: -4, offFin: -1, tipo: 'Reparación', ubi: 'Planta Áridos Coronel', eq: 'Bomba centrífuga KSB 15 HP', est: 'En ejecución', suc: 'concepcion', resp: 'Pedro Alarcón', rec: ['PER-11', 'PER-12', 'VEH-04'], monto: 780000, prio: 'Urgente', ori: 'Directa' },
      { cli: 'CLI-009', id: 'OT-2026-0422', offIni: -3, offFin: -1, tipo: 'Mantención', ubi: 'Sede Comunitaria', eq: 'Bomba sumergible 3 HP', est: 'Programada', suc: 'valparaiso', resp: 'Cristian Soto', rec: ['PER-07', 'VEH-03'], monto: 310000, prio: 'Normal', ori: 'Directa' },

      // 1 OT EN PAUSA CON MOTIVO
      { cli: 'CLI-005', id: 'OT-2026-0423', offIni: -2, offFin: 2, tipo: 'Instalación de equipos', ubi: 'Planta Tratamiento RILES', eq: 'Planta ósmosis inversa 20 m³/h', est: 'En pausa', suc: 'concepcion', resp: 'Ignacio Vera', rec: ['PER-10', 'HER-03'], monto: 1950000, prio: 'Normal', ori: 'Cotización', motivoPausa: 'Espera de válvula motorizada de importación retenida en aduana.' },

      // PAR DE OT CON CHOQUE REAL DE RECURSOS (MAQ-01 solapada del +1 al +3)
      { cli: 'CLI-007', id: 'OT-2026-0424', offIni: 0, offFin: 3, tipo: 'Excavación de pozos', ubi: 'Pozo Principal', eq: 'Perforadora Rotativa HP-300', est: 'En ejecución', suc: 'santiago', resp: 'Andrés Rojas', rec: ['PER-01', 'PER-04', 'MAQ-01', 'MAQ-05'], monto: 5100000, prio: 'Urgente', ori: 'Proyecto', tieneConflicto: true },
      { cli: 'CLI-006', id: 'OT-2026-0425', offIni: 1, offFin: 4, tipo: 'Excavación de pozos', ubi: 'Parcela Chicureo', eq: 'Perforadora Rotativa HP-300', est: 'Programada', suc: 'santiago', resp: 'Rodrigo Pérez', rec: ['PER-02', 'MAQ-01', 'VEH-02'], monto: 3600000, prio: 'Normal', ori: 'Directa', tieneConflicto: true },

      // 1 OT COMPLETADA SIN CONFORMIDAD
      { cli: 'CLI-002', id: 'OT-2026-0426', offIni: -3, offFin: -2, tipo: 'Mantención', ubi: 'Estación de Bombeo Norte', eq: 'Bomba Grundfos SP 15 HP', est: 'Completada', suc: 'valparaiso', resp: 'Cristian Soto', rec: ['PER-07', 'PER-08', 'VEH-03'], monto: 490000, prio: 'Normal', ori: 'Directa', conf: null },

      // 2 OT CERRADAS/FACTURADAS CON CONFORMIDAD REGISTRADA
      { cli: 'CLI-004', id: 'OT-2026-0427', offIni: -8, offFin: -7, tipo: 'Mantención', ubi: 'Sector Cuartel 4', eq: 'Bomba solar Lorentz 7.5 HP', est: 'Cerrada/Facturada', suc: 'laserena', resp: 'Héctor Gómez', rec: ['PER-15', 'VEH-05'], monto: 580000, prio: 'Normal', ori: 'Directa', conf: { nombre: 'Patricio Contreras (Jefe Riego)', fecha: relDateCL(-7), firmaDataUrl: '' } },
      { cli: 'CLI-008', id: 'OT-2026-0428', offIni: -6, offFin: -5, tipo: 'Instalación de equipos', ubi: 'Sala de Bombas Subterráneo', eq: 'Grupo presión constante 3 bombas', est: 'Cerrada/Facturada', suc: 'laserena', resp: 'Paula Araya', rec: ['PER-14', 'PER-15', 'VEH-05'], monto: 1290000, prio: 'Normal', ori: 'Cotización', conf: { nombre: 'Lorena Méndez (Gerenta Ops.)', fecha: relDateCL(-5), firmaDataUrl: '' } },

      // ACTIVIDAD ESTA SEMANA Y PRÓXIMAS 3 SEMANAS EN LAS 4 SUCURSALES
      { cli: 'CLI-001', id: 'OT-2026-0429', offIni: 0, offFin: 1, tipo: 'Mantención', ubi: 'Packing Central', eq: 'Sistema hidroneumático doble 5 HP', est: 'En ejecución', suc: 'santiago', resp: 'Luis Morales', rec: ['PER-03', 'VEH-01', 'HER-01'], monto: 420000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-002', id: 'OT-2026-0430', offIni: 1, offFin: 2, tipo: 'Instalación de equipos', ubi: 'Estanque Elevado Sector Alto', eq: 'Dosificador de cloro Grundfos DDA', est: 'Programada', suc: 'valparaiso', resp: 'Marcelo Díaz', rec: ['PER-06', 'PER-08', 'HER-04'], monto: 650000, prio: 'Normal', ori: 'Cotización' },
      { cli: 'CLI-003', id: 'OT-2026-0431', offIni: 2, offFin: 5, tipo: 'Excavación de pozos', ubi: 'Obra Loteo San Pedro', eq: 'Perforadora HP-180 Sur', est: 'Programada', suc: 'concepcion', resp: 'Ignacio Vera', rec: ['PER-10', 'PER-13', 'MAQ-03', 'MAQ-06'], monto: 4850000, prio: 'Urgente', ori: 'Proyecto' },
      { cli: 'CLI-004', id: 'OT-2026-0432', offIni: 3, offFin: 4, tipo: 'Venta de productos', ubi: 'Sector Cuartel 4', eq: 'Estanque hidroneumático 500L', est: 'Programada', suc: 'laserena', resp: 'Paula Araya', rec: ['PER-14', 'VEH-05'], monto: 1120000, prio: 'Normal', ori: 'Cotización' },
      { cli: 'CLI-010', id: 'OT-2026-0433', offIni: 4, offFin: 6, tipo: 'Instalación de equipos', ubi: 'Condominio Los Aromos', eq: 'Sistema presurización 2x7.5 HP', est: 'Programada', suc: 'valparaiso', resp: 'Marcelo Díaz', rec: ['PER-06', 'PER-09', 'MAQ-07'], monto: 2300000, prio: 'Normal', ori: 'Proyecto' },
      { cli: 'CLI-011', id: 'OT-2026-0434', offIni: 2, offFin: 2, tipo: 'Venta de productos', ubi: 'Casa Parcela Antuco', eq: 'Ablandador de agua 45L', est: 'Programada', suc: 'concepcion', resp: 'Daniel Ruiz', rec: ['PER-12', 'VEH-04'], monto: 195000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-005', id: 'OT-2026-0435', offIni: 6, offFin: 7, tipo: 'Mantención', ubi: 'Planta Tratamiento RILES', eq: 'Planta ósmosis inversa 20 m³/h', est: 'Programada', suc: 'concepcion', resp: 'Pedro Alarcón', rec: ['PER-11', 'PER-12', 'HER-03'], monto: 890000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-006', id: 'OT-2026-0436', offIni: 7, offFin: 7, tipo: 'Reparación', ubi: 'Parcela Chicureo', eq: 'Tablero de control con variador 10 HP', est: 'Programada', suc: 'santiago', resp: 'Rodrigo Pérez', rec: ['PER-02', 'VEH-02'], monto: 540000, prio: 'Normal', ori: 'Cotización' },
      { cli: 'CLI-008', id: 'OT-2026-0437', offIni: 8, offFin: 9, tipo: 'Instalación de equipos', ubi: 'Sala de Bombas Subterráneo', eq: 'Bomba sumergible Pedrollo 7.5 HP', est: 'Programada', suc: 'laserena', resp: 'Héctor Gómez', rec: ['PER-15', 'PER-16', 'HER-05'], monto: 1620000, prio: 'Normal', ori: 'Cotización' },
      { cli: 'CLI-001', id: 'OT-2026-0438', offIni: 9, offFin: 10, tipo: 'Mantención', ubi: 'Fundo Santa Rosa - Pozo 1', eq: 'Bomba sumergible Pedrollo 7.5 HP', est: 'Programada', suc: 'santiago', resp: 'Luis Morales', rec: ['PER-03', 'PER-05', 'MAQ-08', 'HER-06'], monto: 710000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-009', id: 'OT-2026-0439', offIni: 10, offFin: 11, tipo: 'Mantención', ubi: 'Sede Comunitaria', eq: 'Bomba sumergible 3 HP', est: 'Programada', suc: 'valparaiso', resp: 'Cristian Soto', rec: ['PER-07', 'VEH-03'], monto: 380000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-007', id: 'OT-2026-0440', offIni: 12, offFin: 13, tipo: 'Reparación', ubi: 'Pozo Principal', eq: 'Bomba 12.5 HP', est: 'Programada', suc: 'santiago', resp: 'Andrés Rojas', rec: ['PER-01', 'MAQ-05', 'HER-02'], monto: 1180000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-004', id: 'OT-2026-0441', offIni: 14, offFin: 17, tipo: 'Excavación de pozos', ubi: 'Sector Cuartel 4', eq: 'Perforadora DTH HP-220', est: 'Programada', suc: 'laserena', resp: 'Héctor Gómez', rec: ['PER-15', 'PER-16', 'MAQ-02', 'MAQ-09'], monto: 6200000, prio: 'Normal', ori: 'Proyecto' },
      { cli: 'CLI-010', id: 'OT-2026-0442', offIni: 15, offFin: 18, tipo: 'Excavación de pozos', ubi: 'Condominio Los Aromos', eq: 'Perforadora Compacta HP-150', est: 'Programada', suc: 'valparaiso', resp: 'Marcelo Díaz', rec: ['PER-06', 'PER-09', 'MAQ-04'], monto: 4400000, prio: 'Normal', ori: 'Proyecto' },
      { cli: 'CLI-003', id: 'OT-2026-0443', offIni: 18, offFin: 19, tipo: 'Mantención', ubi: 'Planta Áridos Coronel', eq: 'Bomba centrífuga KSB 15 HP', est: 'Programada', suc: 'concepcion', resp: 'Pedro Alarcón', rec: ['PER-11', 'VEH-04'], monto: 640000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-002', id: 'OT-2026-0444', offIni: -10, offFin: -9, tipo: 'Reparación', ubi: 'Estación de Bombeo Norte', eq: 'Sensor de nivel ultrasónico', est: 'Completada', suc: 'valparaiso', resp: 'Felipe Navarro', rec: ['PER-08', 'VEH-03'], monto: 290000, prio: 'Normal', ori: 'Directa' },
      { cli: 'CLI-001', id: 'OT-2026-0445', offIni: -12, offFin: -11, tipo: 'Venta de productos', ubi: 'Packing Central', eq: 'Filtro de anillas 2" 120 mesh', est: 'Cerrada/Facturada', suc: 'santiago', resp: 'Camila Fuentes', rec: ['VEH-02'], monto: 410000, prio: 'Normal', ori: 'Directa', conf: { nombre: 'Juan Carlos Tapia', fecha: relDateCL(-11), firmaDataUrl: '' } },
    ];

    nuevasOtsSeed.forEach((s) => {
      const cli = clientes.find((c) => c.id === s.cli);
      if (!cli || cli.ots.some((o) => o.id === s.id)) return;
      const done = s.est === 'Completada' || s.est === 'Cerrada/Facturada';
      cli.ots.push({
        id: s.id,
        fecha: relDateCL(s.offIni),
        fechaTermino: relDateCL(s.offFin),
        fechaInicioReal: s.est !== 'Programada' ? relDateCL(s.offIni) : '',
        fechaTerminoReal: done ? relDateCL(s.offFin) : '',
        categoria: s.tipo === 'Venta de productos' ? 'productos' : 'servicios',
        tipo: s.tipo,
        tipoServicioCanon: s.tipo,
        ubicacion: s.ubi,
        equipo: s.eq,
        estado: s.est,
        monto: s.monto,
        sucursal: s.suc,
        responsable: s.resp,
        tecnicos: s.resp,
        supervisor: s.resp,
        prioridad: s.prio,
        origen: s.ori,
        cotizacionId: null,
        etapaNombre: null,
        recursos: s.rec,
        tieneConflicto: Boolean(s.tieneConflicto),
        motivoPausa: s.motivoPausa || '',
        descripcion: `Trabajo operativo de ${s.tipo.toLowerCase()} en ${s.ubi} (${s.eq}).`,
        materiales: [
          { nombre: `Insumos y repuestos — ${s.eq}`, cantidad: 1, precioUnitario: Math.round(s.monto * 0.4) },
          { nombre: 'Mano de obra y operación en terreno', cantidad: 1, precioUnitario: Math.round(s.monto * 0.6) },
        ],
        checklist: buildDefaultChecklist(s.tipo, done),
        horas: [{ persona: s.resp, horas: 8, fecha: relDateCL(s.offIni) }],
        evidencias: [
          { id: `EV-${s.id}-1`, momento: 'Antes', leyenda: 'Condición inicial en terreno', fecha: relDateCL(s.offIni) },
          ...(done ? [{ id: `EV-${s.id}-2`, momento: 'Después', leyenda: 'Equipo operando tras pruebas', fecha: relDateCL(s.offFin) }] : []),
        ],
        incidencias: s.est === 'En pausa' ? [{ id: 'INC-1', descripcion: s.motivoPausa, gravedad: 'Alta', fecha: relDateCL(s.offIni + 1), resuelta: false }] : [],
        conformidad: s.conf || null,
        notas: s.motivoPausa ? [{ fecha: relDateCL(0), autor: s.resp, texto: `Pausada: ${s.motivoPausa}` }] : [],
      });
    });
  }

  /* -------------------------------------------------------
     2. Acceso unificado a TODAS las OT (sin duplicar datos)
     ------------------------------------------------------- */
  function getAllOtsFlat() {
    const list = [];
    ClientesModule.getClientes().forEach((cli) => {
      (cli.ots || []).forEach((ot) => {
        list.push({ ot, cliente: cli });
      });
    });
    return list;
  }

  function findOtWithClient(otId) {
    for (const cli of ClientesModule.getClientes()) {
      const ot = (cli.ots || []).find((o) => o.id === otId);
      if (ot) return { ot, cliente: cli };
    }
    return null;
  }

  function getRecursoById(resId) {
    return RECURSOS_CATALOGO.find((r) => r.id === resId);
  }

  /* -------------------------------------------------------
     3. Función reutilizable de validación de conflictos
     ------------------------------------------------------- */
  function rangesOverlap(startA, endA, startB, endB) {
    const a1 = parseChileanDate(startA);
    const a2 = parseChileanDate(endA || startA);
    const b1 = parseChileanDate(startB);
    const b2 = parseChileanDate(endB || startB);
    return a1 <= b2 && b1 <= a2;
  }

  function validateResourceAssignment({ otId, resourceIds, fechaInicio, fechaTermino, sucursal }) {
    const conflicts = [];
    const allOts = getAllOtsFlat();

    (resourceIds || []).forEach((resId) => {
      const res = getRecursoById(resId);
      if (!res) return;

      // 1) Recurso en mantención
      if (res.estado === 'En mantención') {
        if (!res.mantencionFechas || rangesOverlap(fechaInicio, fechaTermino, res.mantencionFechas.inicio, res.mantencionFechas.fin)) {
          conflicts.push(`${res.nombre} (${res.id}) está en mantención (${res.mantencionFechas ? `del ${res.mantencionFechas.inicio} al ${res.mantencionFechas.fin}` : 'bloqueado'}).`);
        }
      }

      // 2) Sucursal distinta
      if (sucursal && res.sucursal !== sucursal) {
        conflicts.push(`${res.nombre} (${res.id}) pertenece a ${SUCURSALES_MAP[res.sucursal]} (distinta a ${SUCURSALES_MAP[sucursal]}).`);
      }

      // 3) Superposición con otra OT activa
      allOts.forEach(({ ot }) => {
        if (ot.id === otId) return;
        const est = normalizeOtEstado(ot.estado);
        if (est === 'Completada' || est === 'Cerrada/Facturada') return;
        if (!(ot.recursos || []).includes(resId)) return;
        if (rangesOverlap(fechaInicio, fechaTermino, ot.fecha, ot.fechaTermino || ot.fecha)) {
          conflicts.push(`${res.nombre} (${res.id}) ya está asignado a ${ot.id} del ${ot.fecha} al ${ot.fechaTermino || ot.fecha}.`);
        }
      });
    });

    return conflicts;
  }

  function showConflictModal(conflicts, onForce) {
    state.pendingConflictAction = onForce;
    els.conflictoList.innerHTML = conflicts.map((c) => `<li>${c}</li>`).join('');
    els.modalConflicto.classList.remove('hidden');
    refreshIcons();
  }

  /* -------------------------------------------------------
     4. Cache DOM y filtros compartidos entre las 4 vistas
     ------------------------------------------------------- */
  function cacheDom() {
    els.viewTabs = document.getElementById('otViewTabs');
    els.btnNuevaOt = document.getElementById('btnNuevaOt');

    els.fEstado = document.getElementById('filterOtEstado');
    els.fServicio = document.getElementById('filterOtServicio');
    els.fResponsable = document.getElementById('filterOtResponsable');
    els.fRecurso = document.getElementById('filterOtRecurso');
    els.fAtrasadas = document.getElementById('filterOtAtrasadas');

    els.vCalendario = document.getElementById('otViewCalendario');
    els.vHistorial = document.getElementById('otViewHistorial');
    els.vKanban = document.getElementById('otViewKanban');

    // Calendario
    els.btnCalPrev = document.getElementById('btnCalPrev');
    els.btnCalToday = document.getElementById('btnCalToday');
    els.btnCalNext = document.getElementById('btnCalNext');
    els.calPeriodLabel = document.getElementById('calPeriodLabel');
    els.calModeTabs = document.getElementById('calModeTabs');
    els.calGrid = document.getElementById('calGridContainer');

    // Historial
    els.histTable = document.getElementById('otHistorialTable');
    els.histBody = document.getElementById('otHistorialBody');
    els.histEmpty = document.getElementById('otHistorialEmpty');

    // Kanban
    els.kanbanBoard = document.getElementById('otKanbanBoard');
    els.kanbanEmpty = document.getElementById('otKanbanEmpty');

    // Panel lateral compartido
    els.drawerOverlay = document.getElementById('otDrawerOverlay');
    els.drawer = document.getElementById('otDrawer');
    els.drawerHeader = document.getElementById('otDrawerHeader');
    els.drawerTabs = document.getElementById('otDrawerTabs');
    els.drawerBody = document.getElementById('otDrawerBody');
    els.btnCloseDrawer = document.getElementById('btnCloseOtDrawer');

    // Modales
    els.modalNuevaOt = document.getElementById('modalNuevaOt');
    els.formNuevaOt = document.getElementById('formNuevaOt');
    els.btnCerrarModalNuevaOt = document.getElementById('btnCerrarModalNuevaOt');
    els.btnCancelarNuevaOt = document.getElementById('btnCancelarNuevaOt');
    els.notClienteSearch = document.getElementById('notClienteSearch');
    els.notClienteSelect = document.getElementById('notClienteSelect');
    els.notUbicacionSelect = document.getElementById('notUbicacionSelect');
    els.notUbicacionNuevaWrap = document.getElementById('notUbicacionNuevaWrap');
    els.notUbicacionNueva = document.getElementById('notUbicacionNueva');
    els.notSucursal = document.getElementById('notSucursal');
    els.notResponsable = document.getElementById('notResponsable');
    els.notRecursosChecklist = document.getElementById('notRecursosChecklist');

    els.modalConflicto = document.getElementById('modalOtConflicto');
    els.conflictoList = document.getElementById('otConflictoList');
    els.btnCerrarConflicto = document.getElementById('btnCerrarModalConflicto');
    els.btnConflictoCancelar = document.getElementById('btnConflictoCancelar');
    els.btnConflictoForzar = document.getElementById('btnConflictoForzar');

    els.modalPausa = document.getElementById('modalOtPausa');
    els.formPausa = document.getElementById('formOtPausa');
    els.inputMotivoPausa = document.getElementById('inputMotivoPausa');
    els.btnCerrarPausa = document.getElementById('btnCerrarModalPausa');
    els.btnCancelarPausa = document.getElementById('btnCancelarPausa');

    els.modalChecklist = document.getElementById('modalOtChecklistWarn');
    els.checklistWarnMsg = document.getElementById('otChecklistWarnMsg');
    els.btnCerrarChecklist = document.getElementById('btnCerrarModalChecklist');
    els.btnChecklistCancelar = document.getElementById('btnChecklistCancelar');
    els.btnChecklistContinuar = document.getElementById('btnChecklistContinuar');
  }

  function populateLocalFilters() {
    const responsables = [...new Set(getAllOtsFlat().map(({ ot }) => ot.responsable))].sort((a, b) => a.localeCompare(b, 'es'));
    const curResp = els.fResponsable.value;
    els.fResponsable.innerHTML =
      '<option value="todos">Todos los responsables</option>' +
      responsables.map((r) => `<option value="${r}">${r}</option>`).join('');
    if (responsables.includes(curResp)) els.fResponsable.value = curResp;

    const curRec = els.fRecurso.value;
    els.fRecurso.innerHTML =
      '<option value="todos">Todos los recursos</option>' +
      RECURSOS_CATALOGO.map((r) => `<option value="${r.id}">${r.nombre} (${r.categoria})</option>`).join('');
    if (curRec) els.fRecurso.value = curRec;
  }

  function getFilteredOts(applyPeriod = true) {
    const gf = GlobalFilters.getState();
    const q = normalizeText(gf.search);

    const fEst = els.fEstado.value;
    const fSrv = els.fServicio.value;
    const fResp = els.fResponsable.value;
    const fRec = els.fRecurso.value;
    const fAtr = els.fAtrasadas.checked;

    return getAllOtsFlat().filter(({ ot, cliente }) => {
      // Filtros globales
      if (gf.branch !== 'todas' && ot.sucursal !== gf.branch) return false;
      if (applyPeriod && !isDateInPeriod(ot.fecha, gf.period)) return false;
      if (q) {
        const mId = normalizeText(ot.id).includes(q);
        const mCli = normalizeText(cliente.nombre).includes(q);
        const mUbi = normalizeText(ot.ubicacion).includes(q);
        if (!mId && !mCli && !mUbi) return false;
      }

      // Filtros propios de OT
      if (fEst !== 'todos' && normalizeOtEstado(ot.estado) !== fEst) return false;
      if (fSrv !== 'todos' && (ot.tipoServicioCanon || mapTipoServicioCanon(ot.tipo)) !== fSrv) return false;
      if (fResp !== 'todos' && ot.responsable !== fResp) return false;
      if (fRec !== 'todos' && !(ot.recursos || []).includes(fRec)) return false;
      if (fAtr && !isOtOverdue(ot)) return false;

      return true;
    });
  }

function renderActiveView() {
    els.vCalendario.classList.toggle('hidden', state.activeView !== 'calendario');
    els.vHistorial.classList.toggle('hidden', state.activeView !== 'historial');
    els.vKanban.classList.toggle('hidden', state.activeView !== 'kanban');

    if (state.activeView === 'calendario') renderCalendario();
    if (state.activeView === 'historial') renderHistorial();
    if (state.activeView === 'kanban') renderKanban();
    refreshIcons();
  }

  /* -------------------------------------------------------
     5A. VISTA CALENDARIO (Mes y Semana + Drag & Drop)
     ------------------------------------------------------- */
  function getMondayOfWeek(d) {
    const copy = new Date(d);
    copy.setHours(0, 0, 0, 0);
    const day = copy.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    copy.setDate(copy.getDate() + diff);
    return copy;
  }

  function renderCalendario() {
    const items = getFilteredOts(true);
    const todayStr = formatDateTodayCL();
    const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    let days = [];

    if (state.calMode === 'mes') {
      const y = state.calAnchor.getFullYear();
      const m = state.calAnchor.getMonth();
      els.calPeriodLabel.textContent = state.calAnchor.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
      const firstDay = new Date(y, m, 1);
      const start = getMondayOfWeek(firstDay);
      for (let i = 0; i < 42; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        days.push({ date: d, otherMonth: d.getMonth() !== m });
      }
    } else {
      const start = getMondayOfWeek(state.calAnchor);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      els.calPeriodLabel.textContent = `Semana ${formatDateObjCL(start)} al ${formatDateObjCL(end)}`;
      for (let i = 0; i < 7; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        days.push({ date: d, otherMonth: false });
      }
    }

    const headHtml = weekdays.map((w) => `<div class="cal-weekday-head">${w}</div>`).join('');
    const cellsHtml = days
      .map(({ date, otherMonth }) => {
        const dStr = formatDateObjCL(date);
        const dayOts = items.filter(({ ot }) => rangesOverlap(dStr, dStr, ot.fecha, ot.fechaTermino || ot.fecha));
        const pills = dayOts
          .map(({ ot, cliente }) => {
            const overdue = isOtOverdue(ot);
            const cls = [
              'cal-event-pill',
              getOtEstadoClass(ot.estado),
              overdue ? 'is-overdue' : '',
              ot.tieneConflicto ? 'has-conflict' : '',
            ].join(' ');
            const label = state.calMode === 'semana'
              ? `<strong>${ot.id}</strong><br>${cliente.nombre}<br><span style="opacity:0.8;">${ot.responsable}</span>`
              : `${overdue ? '⚠ ' : ''}<strong>${ot.id}</strong> ${cliente.nombre}`;
            return `<div class="${cls}" draggable="true" data-ot-id="${ot.id}" title="${ot.id} — ${cliente.nombre} (${ot.estado})">${label}</div>`;
          })
          .join('');

        return `
          <div class="cal-day-cell ${otherMonth ? 'other-month' : ''} ${dStr === todayStr ? 'is-today' : ''}" data-cal-date="${dStr}">
            <div class="cal-day-num">${date.getDate()}</div>
            ${pills}
          </div>
        `;
      })
      .join('');

    els.calGrid.innerHTML = `<div class="${state.calMode === 'mes' ? 'cal-grid-month' : 'cal-grid-week'}">${headHtml}${cellsHtml}</div>`;
    bindCalendarioDragEvents();
  }

  function bindCalendarioDragEvents() {
    els.calGrid.querySelectorAll('.cal-event-pill').forEach((el) => {
      el.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', el.dataset.otId);
      });
    });

    els.calGrid.querySelectorAll('.cal-day-cell').forEach((cell) => {
      cell.addEventListener('dragover', (e) => {
        e.preventDefault();
        cell.classList.add('drag-over');
      });
      cell.addEventListener('dragleave', () => cell.classList.remove('drag-over'));
      cell.addEventListener('drop', (e) => {
        e.preventDefault();
        cell.classList.remove('drag-over');
        const otId = e.dataTransfer.getData('text/plain');
        const targetDate = cell.dataset.calDate;
        if (otId && targetDate) rescheduleOt(otId, targetDate);
      });
    });
  }

  function rescheduleOt(otId, newStartStr) {
    const found = findOtWithClient(otId);
    if (!found) return;
    const { ot } = found;
    const oldStart = parseChileanDate(ot.fecha);
    const oldEnd = parseChileanDate(ot.fechaTermino || ot.fecha);
    const durationDays = Math.max(0, Math.round((oldEnd - oldStart) / 86400000));

    const newEndDate = parseChileanDate(newStartStr);
    newEndDate.setDate(newEndDate.getDate() + durationDays);
    const newEndStr = formatDateObjCL(newEndDate);

    const conflicts = validateResourceAssignment({
      otId: ot.id,
      resourceIds: ot.recursos,
      fechaInicio: newStartStr,
      fechaTermino: newEndStr,
      sucursal: ot.sucursal,
    });

    const applyMove = (markConflict) => {
      ot.fecha = newStartStr;
      ot.fechaTermino = newEndStr;
      ot.tieneConflicto = markConflict;
      syncAllModules();
      CotizacionesModule.showToast(`${ot.id} reprogramada del ${newStartStr} al ${newEndStr}.`);
    };

    if (conflicts.length > 0) {
      showConflictModal(conflicts, () => applyMove(true));
    } else {
      applyMove(false);
    }
  }

  /* -------------------------------------------------------
     5B. VISTA HISTORIAL (Tabla ordenable)
     ------------------------------------------------------- */
  function renderHistorial() {
    const items = getFilteredOts(true);

    // Actualizar indicadores visuales de orden
    els.histTable.querySelectorAll('.sortable-th').forEach((th) => {
      th.classList.remove('sort-asc', 'sort-desc');
      if (th.dataset.sort === state.sortCol) {
        th.classList.add(state.sortDir === 'asc' ? 'sort-asc' : 'sort-desc');
      }
    });

    if (items.length === 0) {
      els.histBody.innerHTML = '';
      els.histEmpty.classList.remove('hidden');
      return;
    }

    els.histEmpty.classList.add('hidden');
    const dir = state.sortDir === 'asc' ? 1 : -1;
    items.sort((a, b) => {
      const col = state.sortCol;
      if (col === 'fecha') return (parseChileanDate(a.ot.fecha) - parseChileanDate(b.ot.fecha)) * dir;
      if (col === 'monto') return ((a.ot.monto || 0) - (b.ot.monto || 0)) * dir;
      const valA = col === 'cliente' ? a.cliente.nombre : String(a.ot[col] || '');
      const valB = col === 'cliente' ? b.cliente.nombre : String(b.ot[col] || '');
      return valA.localeCompare(valB, 'es') * dir;
    });

    els.histBody.innerHTML = items
      .map(({ ot, cliente }) => {
        const overdue = isOtOverdue(ot);
        return `
          <tr class="clickable-row" data-ot-id="${ot.id}">
            <td>
              <strong>${ot.id}</strong>
              ${overdue ? '<span class="vigencia-alerta vencida">Atrasada</span>' : ''}
            </td>
            <td>${ot.fecha}</td>
            <td>${cliente.nombre}</td>
            <td>${ot.tipo}</td>
            <td>${ot.ubicacion}</td>
            <td>${SUCURSALES_MAP[ot.sucursal] || ot.sucursal}</td>
            <td>${ot.responsable}</td>
            <td>${getOtEstadoBadge(ot.estado)}</td>
            <td><span class="badge">${ot.origen}</span></td>
            <td class="text-right"><strong>${formatCLP(ot.monto)}</strong></td>
          </tr>
        `;
      })
      .join('');
  }

  /* -------------------------------------------------------
     5C. VISTA KANBAN (5 columnas + reglas de transición)
     ------------------------------------------------------- */
  function renderKanban() {
    const items = getFilteredOts(true);
    if (items.length === 0) {
      els.kanbanBoard.innerHTML = '';
      els.kanbanEmpty.classList.remove('hidden');
      return;
    }

    els.kanbanEmpty.classList.add('hidden');
    els.kanbanBoard.innerHTML = OT_ESTADOS.map((estado) => {
      const colItems = items.filter(({ ot }) => normalizeOtEstado(ot.estado) === estado);
      const cards = colItems
        .map(({ ot, cliente }) => {
          const overdue = isOtOverdue(ot);
          return `
            <div class="kanban-card ${overdue ? 'is-overdue' : ''}" draggable="true" data-ot-id="${ot.id}">
              <div class="kanban-card-top">
                <span class="kanban-card-id">${ot.id}</span>
                ${overdue ? '<span class="badge badge-danger">Atrasada</span>' : `<span class="badge">${ot.origen}</span>`}
              </div>
              <div class="kanban-card-client">${cliente.nombre}</div>
              <div class="text-muted" style="font-size:12px;">${ot.tipo}</div>
              ${ot.tieneConflicto ? '<span class="badge badge-danger">Conflicto recurso</span>' : ''}
              <div class="kanban-card-meta">
                <span>${ot.responsable}</span>
                <span>${ot.fecha}</span>
              </div>
            </div>
          `;
        })
        .join('');

      return `
        <div class="kanban-column" data-ot-estado="${estado}">
          <div class="kanban-col-header">
            <div class="kanban-col-top">
              <span class="kanban-col-title">${estado}</span>
              <span class="kanban-col-count">${colItems.length}</span>
            </div>
          </div>
          <div class="kanban-col-body">${cards}</div>
        </div>
      `;
    }).join('');

    bindOtKanbanDrag();
  }

  function bindOtKanbanDrag() {
    els.kanbanBoard.querySelectorAll('.kanban-card').forEach((card) => {
      card.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', card.dataset.otId);
        card.classList.add('dragging');
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        els.kanbanBoard.querySelectorAll('.kanban-column').forEach((c) => c.classList.remove('drag-over'));
      });
    });

    els.kanbanBoard.querySelectorAll('.kanban-column').forEach((col) => {
      col.addEventListener('dragover', (e) => {
        e.preventDefault();
        col.classList.add('drag-over');
      });
      col.addEventListener('dragleave', (e) => {
        if (!col.contains(e.relatedTarget)) col.classList.remove('drag-over');
      });
      col.addEventListener('drop', (e) => {
        e.preventDefault();
        col.classList.remove('drag-over');
        const otId = e.dataTransfer.getData('text/plain');
        const targetEstado = col.dataset.otEstado;
        if (otId && targetEstado) requestOtEstadoChange(otId, targetEstado);
      });
    });
  }

  function requestOtEstadoChange(otId, targetEstado) {
    const found = findOtWithClient(otId);
    if (!found) return;
    const { ot } = found;
    if (normalizeOtEstado(ot.estado) === targetEstado) return;

    // Regla 1: En pausa -> motivo obligatorio
    if (targetEstado === 'En pausa') {
      state.pendingPausaOtId = otId;
      els.inputMotivoPausa.value = '';
      els.modalPausa.classList.remove('hidden');
      refreshIcons();
      return;
    }

    // Regla 2: Completada -> advertir si checklist incompleto
    if (targetEstado === 'Completada') {
      const pendingTasks = (ot.checklist || []).filter((t) => !t.done).length;
      if (pendingTasks > 0) {
        state.pendingChecklistOtId = otId;
        els.checklistWarnMsg.textContent = `La orden ${ot.id} aún tiene ${pendingTasks} tarea(s) pendiente(s) en su checklist de ejecución. ¿Deseas marcarla como Completada de todas formas?`;
        els.modalChecklist.classList.remove('hidden');
        refreshIcons();
        return;
      }
    }

// Regla 3: Cerrada/Facturada -> exige conformidad del cliente
    if (targetEstado === 'Cerrada/Facturada' && !ot.conformidad) {
      CotizacionesModule.showToast(`Para cerrar ${ot.id} primero debes registrar la conformidad del cliente en la pestaña Cierre.`);
      return;
    }

    applyOtEstadoChange(ot, targetEstado);
  }

  function applyOtEstadoChange(ot, newEstado) {
    ot.estado = newEstado;
    if (newEstado === 'En ejecución' && !ot.fechaInicioReal) ot.fechaInicioReal = formatDateTodayCL();
    if ((newEstado === 'Completada' || newEstado === 'Cerrada/Facturada') && !ot.fechaTerminoReal) {
      ot.fechaTerminoReal = formatDateTodayCL();
    }
    CotizacionesModule.syncStageFromOt(ot);
    syncAllModules();
  }

  /* -------------------------------------------------------
     5D. VISTA RECURSOS (Línea de tiempo 7 o 14 días)
     ------------------------------------------------------- */
  function renderRecursosTimeline() {
    const gf = GlobalFilters.getState();
    const ots = getFilteredOts(true);
    const catFilter = els.fRecCat.value;
    const sucFilter = els.fRecSuc.value !== 'todas' ? els.fRecSuc.value : gf.branch;

    const start = getMondayOfWeek(state.recAnchor);
    const days = [];
    for (let i = 0; i < state.recDays; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      days.push(d);
    }
    const todayStr = formatDateTodayCL();
    els.recPeriodLabel.textContent = `${formatDateObjCL(days[0])} al ${formatDateObjCL(days[days.length - 1])}`;

    const resources = RECURSOS_CATALOGO.filter((r) => {
      if (catFilter !== 'todas' && r.categoria !== catFilter) return false;
      if (sucFilter !== 'todas' && r.sucursal !== sucFilter) return false;
      return true;
    });

    const headCols = days
      .map((d) => {
        const dStr = formatDateObjCL(d);
        const wd = d.toLocaleDateString('es-CL', { weekday: 'short' });
        return `<th class="${dStr === todayStr ? 'is-today-col' : ''}">${wd} ${d.getDate()}/${d.getMonth() + 1}</th>`;
      })
      .join('');

    const rowsHtml = resources
      .map((res) => {
        const estBadge =
          res.estado === 'En mantención'
            ? '<span class="badge badge-danger">En mantención</span>'
            : res.estado === 'En uso'
              ? '<span class="badge badge-primary">En uso</span>'
              : '<span class="badge badge-accent">Disponible</span>';
        const mantInfo =
          (res.categoria === 'Maquinaria' || res.categoria === 'Vehículos') && res.proximaMantencion
            ? `<span class="cell-secondary">Próx. mant: ${res.proximaMantencion}</span>`
            : '';

        const dayCells = days
          .map((d) => {
            const dStr = formatDateObjCL(d);
            const inMant = res.mantencionFechas && rangesOverlap(dStr, dStr, res.mantencionFechas.inicio, res.mantencionFechas.fin);
            if (inMant) return '<td class="timeline-cell-blocked">MANT.</td>';

            const dayOts = ots.filter(({ ot }) => (ot.recursos || []).includes(res.id) && rangesOverlap(dStr, dStr, ot.fecha, ot.fechaTermino || ot.fecha));
            const isConflictDay = dayOts.length > 1;
            const bars = dayOts
              .map(({ ot, cliente }) => {
                const conflictCls = isConflictDay || ot.tieneConflicto ? 'is-conflict' : '';
                return `<button type="button" class="timeline-bar cal-event-pill ${getOtEstadoClass(ot.estado)} ${conflictCls}" data-ot-id="${ot.id}" title="${ot.id} — ${cliente.nombre}">${ot.id}</button>`;
              })
              .join('');

            return `<td>${bars}</td>`;
          })
          .join('');

        return `
          <tr>
            <td class="timeline-res-col">
              <span class="cell-primary">${res.nombre}</span>
              <div style="display:flex; gap:6px; align-items:center; margin-top:3px; flex-wrap:wrap;">
                <span class="badge">${res.categoria}</span>
                ${estBadge}
              </div>
              ${mantInfo}
            </td>
            ${dayCells}
          </tr>
        `;
      })
      .join('');

    els.recTimeline.innerHTML = `
      <table class="timeline-table">
        <thead>
          <tr>
            <th class="timeline-res-col">Recurso</th>
            ${headCols}
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  /* -------------------------------------------------------
     6. PANEL LATERAL UNIFICADO DE DETALLE DE OT (9 pestañas)
     ------------------------------------------------------- */
  function openDrawer(otId) {
    const found = findOtWithClient(otId);
    if (!found) return;
    state.drawerOtId = otId;
    state.drawerTab = 'resumen';

    els.drawerOverlay.classList.remove('hidden');
    els.drawer.classList.add('open');
    els.drawer.setAttribute('aria-hidden', 'false');

    setDrawerTab('resumen');
    renderDrawerHeader();
    refreshIcons();
  }

  function closeDrawer() {
    state.drawerOtId = null;
    els.drawer.classList.remove('open');
    els.drawer.setAttribute('aria-hidden', 'true');
    els.drawerOverlay.classList.add('hidden');
  }

  function setDrawerTab(tabKey) {
    state.drawerTab = tabKey;
    els.drawerTabs.querySelectorAll('.drawer-tab-btn').forEach((btn) => {
      const active = btn.dataset.drawerTab === tabKey;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    renderDrawerBody();
  }

  function renderDrawerHeader() {
    const found = findOtWithClient(state.drawerOtId);
    if (!found) return;
    const { ot, cliente } = found;
    const overdue = isOtOverdue(ot);
    const estOpts = OT_ESTADOS.map((e) => `<option value="${e}" ${normalizeOtEstado(ot.estado) === e ? 'selected' : ''}>${e}</option>`).join('');

    els.drawerHeader.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
        <span class="drawer-ot-code">${ot.id}</span>
        <span class="badge badge-primary">${ot.tipo}</span>
        ${overdue ? '<span class="badge badge-danger">Atrasada</span>' : ''}
        ${ot.tieneConflicto ? '<span class="badge badge-danger">Conflicto</span>' : ''}
      </div>
      <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        <button type="button" class="link-action" data-drawer-open-cli="${cliente.id}">${cliente.nombre}</button>
        <select id="drawerOtEstadoSelect" class="select-control" style="height:30px; font-size:12px;">${estOpts}</select>
      </div>
    `;

    const sel = document.getElementById('drawerOtEstadoSelect');
    if (sel) {
      sel.addEventListener('change', (e) => {
        const target = e.target.value;
        e.target.value = normalizeOtEstado(ot.estado);
        requestOtEstadoChange(ot.id, target);
      });
    }
  }

// Conectado al módulo Bodega / Inventario
  function registrarConsumoBodega(otId) {
    const found = findOtWithClient(otId);
    if (!found || typeof BodegaModule === 'undefined') return;
    BodegaModule.registrarConsumoOT(found.ot, () => {
      syncAllModules();
    });
  }

function renderDrawerBody() {
    const found = findOtWithClient(state.drawerOtId);
    if (!found) return;
    const { ot, cliente } = found;

    // 1. RESUMEN (Datos generales + Notas técnicas)
    if (state.drawerTab === 'resumen') {
      const origenHtml = ot.cotizacionId
        ? `<button type="button" class="link-action" data-drawer-open-doc="${ot.cotizacionId}">${ot.cotizacionId}${ot.etapaNombre ? ` (${ot.etapaNombre})` : ''}</button>`
        : ot.origen;

      const notasHtml = (ot.notas || []).length
        ? ot.notas
            .map(
              (n) => `
                <div class="nota-item">
                  <div class="nota-item-header"><strong>${n.autor}</strong><span class="nota-date">${n.fecha}</span></div>
                  <p class="nota-text">${n.texto}</p>
                </div>
              `
            )
            .join('')
        : '<p class="text-muted">Sin notas técnicas registradas en esta OT.</p>';

      els.drawerBody.innerHTML = `
        ${ot.estado === 'En pausa' && ot.motivoPausa ? `<div class="cot-reject-banner"><strong>Motivo de pausa:</strong> ${ot.motivoPausa}</div>` : ''}
        <div class="drawer-info-grid">
          <div class="meta-item"><span class="meta-label">Inicio programado</span><span class="meta-value">${ot.fecha}</span></div>
          <div class="meta-item"><span class="meta-label">Término programado</span><span class="meta-value">${ot.fechaTermino || ot.fecha}</span></div>
          <div class="meta-item"><span class="meta-label">Inicio real</span><span class="meta-value">${ot.fechaInicioReal || 'Pendiente'}</span></div>
          <div class="meta-item"><span class="meta-label">Término real</span><span class="meta-value">${ot.fechaTerminoReal || 'Pendiente'}</span></div>
          <div class="meta-item"><span class="meta-label">Sucursal</span><span class="meta-value">${SUCURSALES_MAP[ot.sucursal] || ot.sucursal}</span></div>
          <div class="meta-item"><span class="meta-label">Responsable</span><span class="meta-value">${ot.responsable}</span></div>
          <div class="meta-item"><span class="meta-label">Ubicación</span><span class="meta-value">${ot.ubicacion}</span></div>
          <div class="meta-item"><span class="meta-label">Origen</span><span class="meta-value">${origenHtml}</span></div>
          <div class="meta-item" style="grid-column:span 2;"><span class="meta-label">Equipo</span><span class="meta-value">${ot.equipo}</span></div>
        </div>
        <div>
          <h4 class="drawer-section-title">Descripción</h4>
          <p>${ot.descripcion}</p>
        </div>
        <div class="drawer-total-bar">
          <span>Monto total OT</span>
          <span>${formatCLP(ot.monto)}</span>
        </div>

        <hr class="drawer-divider" />

        <div>
          <h4 class="drawer-section-title">Notas de la orden de trabajo</h4>
          <form id="formAddOtNota" style="display:flex; gap:8px; margin-bottom:12px;">
            <input type="text" id="otNotaTexto" class="input-control" style="flex:1;" placeholder="Agregar nota técnica..." required />
            <button type="submit" class="btn btn-primary">Agregar</button>
          </form>
          <div class="notas-list">${notasHtml}</div>
        </div>
      `;
    }

    // 2. EJECUCIÓN (Checklist + Horas por persona + Incidencias)
    else if (state.drawerTab === 'ejecucion') {
      const done = (ot.checklist || []).filter((t) => t.done).length;
      const total = (ot.checklist || []).length;
      const pct = total ? Math.round((done / total) * 100) : 0;

      const chkHtml = (ot.checklist || [])
        .map(
          (t, idx) => `
            <label class="checklist-item ${t.done ? 'done' : ''}">
              <input type="checkbox" data-chk-idx="${idx}" ${t.done ? 'checked' : ''} />
              <span>${t.texto}</span>
            </label>
          `
        )
        .join('');

      const horasRows = (ot.horas || [])
        .map((h) => `<tr><td>${h.persona}</td><td class="text-right">${h.horas} h</td><td>${h.fecha}</td></tr>`)
        .join('');

      const incListHtml = (ot.incidencias || []).length
        ? ot.incidencias
            .map(
              (inc, idx) => `
                <div class="drawer-card-item">
                  <div class="drawer-card-row">
                    <span class="badge ${inc.gravedad === 'Alta' ? 'badge-danger' : inc.gravedad === 'Media' ? 'badge-warning' : 'badge-primary'}">Gravedad ${inc.gravedad}</span>
                    <label style="font-size:12px; display:flex; align-items:center; gap:5px; cursor:pointer;">
                      <input type="checkbox" data-inc-toggle="${idx}" ${inc.resuelta ? 'checked' : ''} />
                      <span>${inc.resuelta ? 'Resuelta' : 'Abierta'}</span>
                    </label>
                  </div>
                  <p style="font-size:13px;">${inc.descripcion}</p>
                  <span class="text-muted" style="font-size:11px;">Fecha: ${inc.fecha}</span>
                </div>
              `
            )
            .join('')
        : '<p class="text-muted">Sin incidencias registradas.</p>';

      els.drawerBody.innerHTML = `
        <div>
          <h4 class="drawer-section-title">Checklist de ejecución</h4>
          <div class="progress-wrap">
            <div class="progress-header"><span>Avance</span><span>${done}/${total} (${pct}%)</span></div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px;">${chkHtml}</div>
        </div>

        <hr class="drawer-divider" />

        <div>
          <h4 class="drawer-section-title">Registro de horas por persona</h4>
          <div class="table-responsive mb-3" style="border:1px solid var(--border-color); border-radius:var(--radius-md);">
            <table class="data-table">
              <thead><tr><th>Persona</th><th class="text-right">Horas</th><th>Fecha</th></tr></thead>
              <tbody>${horasRows}</tbody>
            </table>
          </div>
          <form id="formAddHoraOt" style="display:grid; grid-template-columns:1.5fr 80px 120px auto; gap:8px;">
            <input type="text" id="hrPersona" class="input-control" placeholder="Nombre persona" required />
            <input type="number" id="hrCant" class="input-control" min="0.5" step="0.5" value="4" required />
            <input type="text" id="hrFecha" class="input-control" value="${formatDateTodayCL()}" required />
            <button type="submit" class="btn btn-primary">+</button>
          </form>
        </div>

        <hr class="drawer-divider" />

        <div>
          <h4 class="drawer-section-title">Incidencias en terreno</h4>
          <form id="formAddIncidencia" class="drawer-card-item mb-3" style="background:var(--bg-app);">
            <div style="display:grid; grid-template-columns:130px 1fr; gap:8px;">
              <select id="incGravedad" class="select-control">
                <option value="Baja">Baja</option>
                <option value="Media">Media</option>
                <option value="Alta">Alta</option>
              </select>
              <input type="text" id="incDesc" class="input-control" placeholder="Describe la incidencia en terreno..." required />
            </div>
            <div style="text-align:right;"><button type="submit" class="btn btn-primary">Registrar incidencia</button></div>
          </form>
          <div style="display:flex; flex-direction:column; gap:10px;">${incListHtml}</div>
        </div>
      `;
    }

    // 3. RECURSOS Y MATERIALES
    else if (state.drawerTab === 'recursos-materiales') {
      const cats = ['Personal', 'Maquinaria', 'Vehículos', 'Herramientas'];
      const assigned = (ot.recursos || []).map(getRecursoById).filter(Boolean);
      const groupsHtml = cats
        .map((cat) => {
          const list = assigned.filter((r) => r.categoria === cat);
          const itemsHtml = list.length
            ? list
                .map(
                  (r) => `
                    <div class="imputacion-item">
                      <span><strong>${r.nombre}</strong> <span class="text-muted">(${SUCURSALES_MAP[r.sucursal]})</span></span>
                      <button type="button" class="link-action" data-remove-ot-res="${r.id}">Quitar</button>
                    </div>
                  `
                )
                .join('')
            : '<span class="text-muted" style="font-size:12px;">Sin recursos asignados.</span>';
          return `<div><h4 class="drawer-section-title">${cat}</h4><div class="imputaciones-list">${itemsHtml}</div></div>`;
        })
        .join('');

      const availOpts = RECURSOS_CATALOGO.filter((r) => !(ot.recursos || []).includes(r.id))
        .map((r) => `<option value="${r.id}">[${r.categoria}] ${r.nombre} — ${SUCURSALES_MAP[r.sucursal]}</option>`)
        .join('');

      const matRows = (ot.materiales || [])
        .map((m) => {
          const estadoStock = m.consumido
            ? '<span class="badge badge-stock-ok">Consumido</span>'
            : (typeof BodegaModule !== 'undefined'
              ? BodegaModule.getItemStockBadge(m.nombre, ot.sucursal, m.cantidad, ot.id)
              : '<span class="badge">N/A</span>');
          return `<tr><td>${m.nombre}</td><td class="text-right">${m.cantidad}</td><td>${estadoStock}</td><td class="text-right">${formatCLP(m.cantidad * m.precioUnitario)}</td></tr>`;
        })
        .join('');

      els.drawerBody.innerHTML = `
        <div>
          <h4 class="drawer-section-title">Asignar recurso</h4>
          <form id="formAddOtRecurso" style="display:flex; gap:8px; margin-bottom:16px;">
            <select id="selectAddOtRecurso" class="select-control" style="flex:1;">${availOpts}</select>
            <button type="submit" class="btn btn-primary">Asignar</button>
          </form>
          <div style="display:flex; flex-direction:column; gap:14px;">${groupsHtml}</div>
        </div>

        <hr class="drawer-divider" />

        <div>
          <h4 class="drawer-section-title">Materiales y productos consumidos</h4>
          <div class="table-responsive mb-3" style="border:1px solid var(--border-color); border-radius:var(--radius-md);">
            <table class="data-table">
              <thead><tr><th>Material / Producto</th><th class="text-right">Cant.</th><th>Estado stock</th><th class="text-right">Subtotal</th></tr></thead>
              <tbody>${matRows}</tbody>
            </table>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <span class="text-muted" style="font-size:12px;">Descuenta del inventario de ${SUCURSALES_MAP[ot.sucursal] || ot.sucursal} y consume reservas activas.</span>
            <button type="button" class="btn btn-accent" id="btnRegistrarConsumo" ${(ot.materiales || []).every((m) => m.consumido) ? 'disabled' : ''}>Registrar consumo</button>
          </div>
        </div>
      `;
    }

    // 4. CIERRE (Evidencia fotográfica + Conformidad del cliente)
    else if (state.drawerTab === 'cierre') {
      const evCards = (ot.evidencias || [])
        .map(
          (ev) => `
            <div class="evidencia-card">
              <div class="evidencia-placeholder">
                <i data-lucide="image"></i>
                <span>Foto ${ev.momento}</span>
              </div>
              <div class="evidencia-caption">
                <div><span class="badge badge-primary">${ev.momento}</span> <span class="text-muted">${ev.fecha}</span></div>
                <span>${ev.leyenda}</span>
              </div>
            </div>
          `
        )
        .join('');

      const conformidadHtml = ot.conformidad
        ? `
          <div class="drawer-card-item" style="background-color:#E3F6EE; border-color:#137A54;">
            <strong style="color:#137A54;">Conformidad registrada</strong>
            <span><strong>Recibido por:</strong> ${ot.conformidad.nombre}</span>
            <span><strong>Fecha:</strong> ${ot.conformidad.fecha}</span>
            ${ot.conformidad.firmaDataUrl ? `<img src="${ot.conformidad.firmaDataUrl}" alt="Firma cliente" style="max-height:110px; background:#fff; border:1px solid var(--border-color); border-radius:6px; margin-top:6px;" />` : '<span class="text-muted" style="font-size:12px;">(Firma registrada en acta física)</span>'}
          </div>
        `
        : `
          <form id="formOtConformidad" style="display:flex; flex-direction:column; gap:12px;">
            <div class="form-grid-2">
              <div class="filter-group">
                <label class="filter-label" for="confNombre">Nombre receptor cliente *</label>
                <input type="text" id="confNombre" class="input-control" required placeholder="Ej: Juan Pérez (Administrador)" />
              </div>
              <div class="filter-group">
                <label class="filter-label" for="confFecha">Fecha recepción *</label>
                <input type="text" id="confFecha" class="input-control" required value="${formatDateTodayCL()}" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Registrar conformidad</button>
          </form>
        `;

      els.drawerBody.innerHTML = `
        <div>
          <h4 class="drawer-section-title">Evidencia fotográfica</h4>
          <form id="formAddEvidencia" style="display:grid; grid-template-columns:120px 1fr auto; gap:8px; margin-bottom:12px;">
            <select id="evMomento" class="select-control">
              <option value="Antes">Antes</option>
              <option value="Durante">Durante</option>
              <option value="Después">Después</option>
            </select>
            <input type="text" id="evLeyenda" class="input-control" placeholder="Leyenda de la foto..." required />
            <button type="submit" class="btn btn-primary">Agregar foto</button>
          </form>
          <div class="evidencia-grid">${evCards}</div>
        </div>

        <hr class="drawer-divider" />

        <div>
          <h4 class="drawer-section-title">Conformidad del cliente</h4>
          ${conformidadHtml}
        </div>
      `;

      if (!ot.conformidad) initSignatureCanvas();
    }

    // 5. FACTURACIÓN (Facturas y pagos)
    else if (state.drawerTab === 'facturacion') {
      const otFacturas = (cliente.facturas || []).filter((f) => f.otIds.includes(ot.id));
      const otFacturaIds = new Set(otFacturas.map((f) => f.id));
      const otPagos = (cliente.pagos || []).filter((p) => p.imputaciones.some((i) => otFacturaIds.has(i.facturaId)));

      const facturasHtml = otFacturas.length
        ? otFacturas
            .map((f) => {
              const pagado = ClientesModule.getFacturaPaidAmount(cliente, f.id);
              const saldo = Math.max(0, f.monto - pagado);
              return `
                <div class="drawer-card-item">
                  <div class="drawer-card-row">
                    <strong>${f.id}</strong>
                    ${ClientesModule.getEstadoFacturaBadge(f.estado)}
                  </div>
                  <div class="drawer-card-row text-muted" style="font-size:12px;">
                    <span>Fecha: ${f.fecha}</span>
                    <span>Monto: ${formatCLP(f.monto)} · Saldo: ${formatCLP(saldo)}</span>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<p class="text-muted">Esta OT aún no tiene facturas asociadas.</p>';

      const pagosHtml = otPagos.length
        ? otPagos
            .map((p) => {
              const aplicado = p.imputaciones.filter((i) => otFacturaIds.has(i.facturaId)).reduce((s, i) => s + i.monto, 0);
              return `
                <div class="drawer-card-item">
                  <div class="drawer-card-row">
                    <strong>${p.id} · ${p.medio}</strong>
                    <strong>${formatCLP(aplicado)}</strong>
                  </div>
                  <div class="drawer-card-row" style="font-size:12px;">
                    <span class="text-muted">Fecha: ${p.fecha} (Total pago: ${formatCLP(p.monto)})</span>
                    <button type="button" class="link-action" data-drawer-ver-pago="${p.id}" data-drawer-cli="${cliente.id}">Ver pago completo</button>
                  </div>
                </div>
              `;
            })
            .join('')
        : '<p class="text-muted">No hay pagos aplicados a las facturas de esta OT.</p>';

      els.drawerBody.innerHTML = `
        <div><h4 class="drawer-section-title">Facturas asociadas</h4><div style="display:flex; flex-direction:column; gap:10px;">${facturasHtml}</div></div>
        <div><h4 class="drawer-section-title">Pagos aplicados</h4><div style="display:flex; flex-direction:column; gap:10px;">${pagosHtml}</div></div>
      `;
    }

    refreshIcons();
  }

  function initSignatureCanvas() {
    const canvas = document.getElementById('signatureCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#0B3C5D';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    let drawing = false;

    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      return {
        x: (pt.clientX - rect.left) * (canvas.width / rect.width),
        y: (pt.clientY - rect.top) * (canvas.height / rect.height),
      };
    };

    const start = (e) => {
      drawing = true;
      const p = getPos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    };
    const move = (e) => {
      if (!drawing) return;
      e.preventDefault();
      const p = getPos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    };
    const stop = () => { drawing = false; };

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', stop);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', stop);

    const btnClear = document.getElementById('btnLimpiarFirma');
    if (btnClear) btnClear.addEventListener('click', () => ctx.clearRect(0, 0, canvas.width, canvas.height));
  }

  /* -------------------------------------------------------
     7. MODAL "+ NUEVA OT" (Directa)
     ------------------------------------------------------- */
  function openModalNuevaOt() {
    els.formNuevaOt.reset();
    els.notClienteSearch.value = '';
    populateNuevaOtClientes('');
    populateNuevaOtUbicaciones();

    const personal = RECURSOS_CATALOGO.filter((r) => r.categoria === 'Personal');
    els.notResponsable.innerHTML = personal.map((p) => `<option value="${p.nombre}">${p.nombre} (${p.cargo})</option>`).join('');

    const todayIso = clToIso(formatDateTodayCL());
    document.getElementById('notFechaInicio').value = todayIso;
    document.getElementById('notFechaTermino').value = todayIso;

    els.notRecursosChecklist.innerHTML = RECURSOS_CATALOGO.map(
      (r) => `
        <label class="recurso-pick-item">
          <input type="checkbox" value="${r.id}" name="notRecursos" />
          <span>[${r.categoria.slice(0, 3)}] ${r.nombre}</span>
        </label>
      `
    ).join('');

    els.modalNuevaOt.classList.remove('hidden');
    refreshIcons();
  }

  function closeModalNuevaOt() {
    els.modalNuevaOt.classList.add('hidden');
  }

  function populateNuevaOtClientes(term) {
    const q = normalizeText(term);
    const qRut = normalizeRut(term);
    const list = ClientesModule.getClientes().filter((c) => !q || normalizeText(c.nombre).includes(q) || (qRut && normalizeRut(c.rut).includes(qRut)));
    els.notClienteSelect.innerHTML = list.map((c) => `<option value="${c.id}">${c.nombre} (${c.rut})</option>`).join('');
  }

  function populateNuevaOtUbicaciones() {
    const cli = ClientesModule.getClienteById(els.notClienteSelect.value);
    const ubis = new Set();
    if (cli) {
      Object.keys(cli.ubicacionesMeta || {}).forEach((u) => ubis.add(u));
      (cli.ots || []).forEach((o) => ubis.add(o.ubicacion));
      els.notSucursal.value = cli.sucursal;
    }
    els.notUbicacionSelect.innerHTML = [...ubis].map((u) => `<option value="${u}">${u}</option>`).join('') + '<option value="__nueva__">+ Nueva ubicación...</option>';
    const isNew = els.notUbicacionSelect.value === '__nueva__';
    els.notUbicacionNuevaWrap.classList.toggle('hidden', !isNew);
    els.notUbicacionNueva.required = isNew;
  }

  function handleSaveNuevaOt(e) {
    e.preventDefault();
    const clienteId = els.notClienteSelect.value;
    const ubicacion = els.notUbicacionSelect.value === '__nueva__' ? els.notUbicacionNueva.value.trim() : els.notUbicacionSelect.value;
    const fechaIni = isoToCL(document.getElementById('notFechaInicio').value);
    const fechaFin = isoToCL(document.getElementById('notFechaTermino').value);
    const sucursal = els.notSucursal.value;
    const tipoServicio = document.getElementById('notTipoServicio').value;
    const responsable = els.notResponsable.value;
    const recursos = [...els.notRecursosChecklist.querySelectorAll('input:checked')].map((i) => i.value);

    const conflicts = validateResourceAssignment({ otId: null, resourceIds: recursos, fechaInicio: fechaIni, fechaTermino: fechaFin, sucursal });

    const createOt = (markConflict) => {
      const otId = ClientesModule.getNextOtId();
      const monto = Number(document.getElementById('notMonto').value) || 0;
      const otObj = {
        id: otId,
        fecha: fechaIni,
        fechaTermino: fechaFin,
        fechaInicioReal: '',
        fechaTerminoReal: '',
        categoria: tipoServicio === 'Venta de productos' ? 'productos' : 'servicios',
        tipo: tipoServicio,
        tipoServicioCanon: tipoServicio,
        ubicacion,
        equipo: document.getElementById('notEquipo').value.trim(),
        estado: 'Programada',
        monto,
        sucursal,
        responsable,
        tecnicos: responsable,
        supervisor: responsable,
        prioridad: document.getElementById('notPrioridad').value,
        origen: 'Directa',
        cotizacionId: null,
        etapaNombre: null,
        recursos,
        tieneConflicto: markConflict,
        motivoPausa: '',
        descripcion: document.getElementById('notDescripcion').value.trim(),
        materiales: [{ nombre: 'Servicio / insumos presupuestados', cantidad: 1, precioUnitario: monto }],
        checklist: buildDefaultChecklist(tipoServicio, false),
        horas: [],
        evidencias: [],
        incidencias: [],
        conformidad: null,
        notas: [],
      };
      ClientesModule.addOtToCliente(clienteId, otObj);
      closeModalNuevaOt();
      syncAllModules();
      CotizacionesModule.showToast(`OT <strong>${otId}</strong> creada y programada.`);
    };

    if (conflicts.length > 0) {
      showConflictModal(conflicts, () => createOt(true));
    } else {
      createOt(false);
    }
  }

  function syncAllModules() {
    populateLocalFilters();
    renderActiveView();
    ClientesModule.refreshView();
    if (state.drawerOtId) {
      renderDrawerHeader();
      renderDrawerBody();
    }
  }

  function openOtFromExternal(otId) {
    if (window.AppNav) window.AppNav.activateSection('ordenes', 'Órdenes de Trabajo');
    openDrawer(otId);
  }

  /* -------------------------------------------------------
     8. Eventos e inicialización
     ------------------------------------------------------- */
  function bindEvents() {
    GlobalFilters.subscribe((gf) => {
      if (gf.activeSection === 'ordenes') renderActiveView();
    });

    // Cambio entre las 4 vistas
    els.viewTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn[data-ot-view]');
      if (!btn) return;
      state.activeView = btn.dataset.otView;
      els.viewTabs.querySelectorAll('.tab-btn').forEach((b) => {
        const active = b.dataset.otView === state.activeView;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderActiveView();
    });

    // Filtros propios compartidos
    [els.fEstado, els.fServicio, els.fResponsable, els.fRecurso, els.fAtrasadas].forEach((el) => {
      el.addEventListener('change', renderActiveView);
    });

    // Calendario navegación y modo
    els.calModeTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cal-mode]');
      if (!btn) return;
      state.calMode = btn.dataset.calMode;
      els.calModeTabs.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.calMode === state.calMode));
      renderCalendario();
    });
    els.btnCalPrev.addEventListener('click', () => {
      if (state.calMode === 'mes') state.calAnchor.setMonth(state.calAnchor.getMonth() - 1);
      else state.calAnchor.setDate(state.calAnchor.getDate() - 7);
      renderCalendario();
    });
    els.btnCalNext.addEventListener('click', () => {
      if (state.calMode === 'mes') state.calAnchor.setMonth(state.calAnchor.getMonth() + 1);
      else state.calAnchor.setDate(state.calAnchor.getDate() + 7);
      renderCalendario();
    });
    els.btnCalToday.addEventListener('click', () => {
      state.calAnchor = new Date();
      renderCalendario();
    });

    // Historial ordenamiento
    els.histTable.querySelector('thead').addEventListener('click', (e) => {
      const th = e.target.closest('.sortable-th');
      if (!th) return;
      const col = th.dataset.sort;
      if (state.sortCol === col) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
      else { state.sortCol = col; state.sortDir = 'asc'; }
      renderHistorial();
    });


// Abrir drawer desde cualquiera de las 3 vistas
    [els.calGrid, els.histBody, els.kanbanBoard].forEach((container) => {
      container.addEventListener('click', (e) => {
        const target = e.target.closest('[data-ot-id]');
        if (target) openDrawer(target.dataset.otId);
      });
    });

    // Drawer controles y delegación interna
    els.btnCloseDrawer.addEventListener('click', closeDrawer);
    els.drawerOverlay.addEventListener('click', closeDrawer);
    els.drawerTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-drawer-tab]');
      if (btn) setDrawerTab(btn.dataset.drawerTab);
    });

    els.drawerHeader.addEventListener('click', (e) => {
      const cliBtn = e.target.closest('[data-drawer-open-cli]');
      if (cliBtn) {
        closeDrawer();
        ClientesModule.openClienteFromExternal(cliBtn.dataset.drawerOpenCli);
      }
    });

    els.drawerBody.addEventListener('click', (e) => {
      const found = findOtWithClient(state.drawerOtId);
      if (!found) return;
      const { ot } = found;

      const docBtn = e.target.closest('[data-drawer-open-doc]');
      if (docBtn) { closeDrawer(); CotizacionesModule.openDocFromExternal(docBtn.dataset.drawerOpenDoc); return; }

      const pagoBtn = e.target.closest('[data-drawer-ver-pago]');
      if (pagoBtn) { closeDrawer(); ClientesModule.navigateToFullPaymentFromExternal(pagoBtn.dataset.drawerCli, pagoBtn.dataset.drawerVerPago); return; }

      const remRes = e.target.closest('[data-remove-ot-res]');
      if (remRes) {
        ot.recursos = (ot.recursos || []).filter((id) => id !== remRes.dataset.removeOtRes);
        syncAllModules();
        return;
      }

      if (e.target.id === 'btnRegistrarConsumo') {
        registrarConsumoBodega(ot.id, ot.materiales);
      }
    });

    els.drawerBody.addEventListener('change', (e) => {
      const found = findOtWithClient(state.drawerOtId);
      if (!found) return;
      const { ot } = found;

      if (e.target.dataset.chkIdx !== undefined) {
        ot.checklist[Number(e.target.dataset.chkIdx)].done = e.target.checked;
        renderDrawerBody();
      }
      if (e.target.dataset.incToggle !== undefined) {
        ot.incidencias[Number(e.target.dataset.incToggle)].resuelta = e.target.checked;
        renderDrawerBody();
      }
    });

    els.drawerBody.addEventListener('submit', (e) => {
      e.preventDefault();
      const found = findOtWithClient(state.drawerOtId);
      if (!found) return;
      const { ot } = found;

      if (e.target.id === 'formAddHoraOt') {
        ot.horas.push({
          persona: document.getElementById('hrPersona').value.trim(),
          horas: Number(document.getElementById('hrCant').value) || 0,
          fecha: document.getElementById('hrFecha').value.trim(),
        });
        renderDrawerBody();
      } else if (e.target.id === 'formAddOtRecurso') {
        const resId = document.getElementById('selectAddOtRecurso').value;
        if (!resId) return;
        const conflicts = validateResourceAssignment({
          otId: ot.id,
          resourceIds: [resId],
          fechaInicio: ot.fecha,
          fechaTermino: ot.fechaTermino || ot.fecha,
          sucursal: ot.sucursal,
        });
        const doAdd = (markConflict) => {
          ot.recursos.push(resId);
          if (markConflict) ot.tieneConflicto = true;
          syncAllModules();
        };
        if (conflicts.length > 0) showConflictModal(conflicts, () => doAdd(true));
        else doAdd(false);
      } else if (e.target.id === 'formAddEvidencia') {
        ot.evidencias.unshift({
          id: `EV-${Date.now()}`,
          momento: document.getElementById('evMomento').value,
          leyenda: document.getElementById('evLeyenda').value.trim(),
          fecha: formatDateTodayCL(),
        });
        renderDrawerBody();
      } else if (e.target.id === 'formAddIncidencia') {
        ot.incidencias.unshift({
          id: `INC-${Date.now()}`,
          gravedad: document.getElementById('incGravedad').value,
          descripcion: document.getElementById('incDesc').value.trim(),
          fecha: formatDateTodayCL(),
          resuelta: false,
        });
        renderDrawerBody();
      } else if (e.target.id === 'formOtConformidad') {
        const canvas = document.getElementById('signatureCanvas');
        ot.conformidad = {
          nombre: document.getElementById('confNombre').value.trim(),
          fecha: document.getElementById('confFecha').value.trim(),
          firmaDataUrl: canvas ? canvas.toDataURL() : '',
        };
        CotizacionesModule.showToast(`Conformidad registrada para ${ot.id}.`);
        renderDrawerBody();
      } else if (e.target.id === 'formAddOtNota') {
        ot.notas.unshift({
          fecha: formatDateTodayCL(),
          autor: 'Andrés Rojas',
          texto: document.getElementById('otNotaTexto').value.trim(),
        });
        renderDrawerBody();
      }
    });

    // Modal Nueva OT
    els.btnNuevaOt.addEventListener('click', openModalNuevaOt);
    els.btnCerrarModalNuevaOt.addEventListener('click', closeModalNuevaOt);
    els.btnCancelarNuevaOt.addEventListener('click', closeModalNuevaOt);
    els.notClienteSearch.addEventListener('input', (e) => { populateNuevaOtClientes(e.target.value); populateNuevaOtUbicaciones(); });
    els.notClienteSelect.addEventListener('change', populateNuevaOtUbicaciones);
    els.notUbicacionSelect.addEventListener('change', () => {
      const isNew = els.notUbicacionSelect.value === '__nueva__';
      els.notUbicacionNuevaWrap.classList.toggle('hidden', !isNew);
      els.notUbicacionNueva.required = isNew;
    });
    els.formNuevaOt.addEventListener('submit', handleSaveNuevaOt);

    // Modal Conflicto
    const closeConf = () => { els.modalConflicto.classList.add('hidden'); state.pendingConflictAction = null; };
    els.btnCerrarConflicto.addEventListener('click', closeConf);
    els.btnConflictoCancelar.addEventListener('click', closeConf);
    els.btnConflictoForzar.addEventListener('click', () => {
      const fn = state.pendingConflictAction;
      closeConf();
      if (fn) fn();
    });

    // Modal Pausa
    const closePausa = () => { els.modalPausa.classList.add('hidden'); state.pendingPausaOtId = null; };
    els.btnCerrarPausa.addEventListener('click', closePausa);
    els.btnCancelarPausa.addEventListener('click', closePausa);
    els.formPausa.addEventListener('submit', (e) => {
      e.preventDefault();
      const found = findOtWithClient(state.pendingPausaOtId);
      const motivo = els.inputMotivoPausa.value.trim();
      if (!found || !motivo) return;
      found.ot.motivoPausa = motivo;
      found.ot.notas.unshift({ fecha: formatDateTodayCL(), autor: 'Andrés Rojas', texto: `Pausada: ${motivo}` });
      applyOtEstadoChange(found.ot, 'En pausa');
      closePausa();
    });

    // Modal Checklist incompleto
    const closeChk = () => { els.modalChecklist.classList.add('hidden'); state.pendingChecklistOtId = null; };
    els.btnCerrarChecklist.addEventListener('click', closeChk);
    els.btnChecklistCancelar.addEventListener('click', closeChk);
    els.btnChecklistContinuar.addEventListener('click', () => {
      const found = findOtWithClient(state.pendingChecklistOtId);
      closeChk();
      if (found) applyOtEstadoChange(found.ot, 'Completada');
    });
  }

  function init() {
    cacheDom();
    populateLocalFilters();
    bindEvents();
    renderActiveView();
  }

  return {
    prepareData,
    init,
    openDrawer,
    openOtFromExternal,
    validateResourceAssignment,
  };
})();

export { OrdenesModule };
