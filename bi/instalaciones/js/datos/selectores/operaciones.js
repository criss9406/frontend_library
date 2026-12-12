/* =========================================================
   SELECTORES — dashboard «Operaciones»
   ---------------------------------------------------------
   (f) => resultado. Las OT se filtran por período según su
   fecha de inicio programada ('fecha'); los indicadores que
   son una foto de hoy (atrasadas, backlog, stock) usan 'todo'.
   ========================================================= */
import { BodegaModule } from '../../modulos/bodega.js';
import { consulta } from '../consulta.js';
import { LINEAS_NEGOCIO_LIST } from '../hechos.js';

const ots = (f) => consulta('ots', f);

function getOtPorEstado(f = {}) {
  return ots(f).agruparPor('estado').contar();
}

/* OT atrasadas hoy (misma regla que isOtOverdue), sin filtro de período */
function getOtAtrasadas(f = {}) {
  const filas = ots(f).periodo('todo').donde('atrasada', true).filas();
  return { cantidad: filas.length, filas };
}

/* Duración promedio programada (fecha → fechaTermino), en días con 1 decimal */
function getDuracionPromedio(f = {}) {
  return Math.round(ots(f).promedio('duracionDias') * 10) / 10;
}

/* Backlog: OT abiertas por semana de inicio programado (todas las fechas) */
function getBacklogPorSemana(f = {}) {
  return ots(f).periodo('todo').donde('abierta', true).agruparPor('semana').contar();
}

/* Carga por responsable: horas registradas y cantidad de OT */
function getCargaPorResponsable(f = {}) {
  const horas = ots(f).agruparPor('responsable').sumar('horasTotales').ordenar('desc');
  const cantidad = ots(f).agruparPor('responsable').contar();
  return {
    etiquetas: horas.etiquetas,
    claves: horas.claves,
    series: [
      { nombre: 'Horas', valores: horas.valores },
      { nombre: 'OT', valores: horas.claves.map((c) => cantidad.valores[cantidad.claves.indexOf(c)]) },
    ],
  };
}

function getOtPorTipo(f = {}) {
  return ots(f).agruparPor('tipoServicio').contar();
}

function getOtPorPrioridad(f = {}) {
  return ots(f).agruparPor('prioridad').contar();
}

function getOtPorOrigen(f = {}) {
  return ots(f).agruparPor('origen').contar();
}

/* OT con incidencias o conflicto de recursos (todas, sin filtro de período) */
function getOtConIncidencias(f = {}) {
  const filas = ots(f).periodo('todo').donde('conIncidenciaOConflicto', true).filas();
  return {
    cantidad: filas.length,
    conIncidencias: filas.filter((o) => o.conIncidencias).length,
    conConflicto: filas.filter((o) => o.tieneConflicto).length,
    filas,
  };
}

/* Margen por línea (mismo cálculo de costo y utilidad del Dashboard actual) */
function getMargenPorLinea(f = {}) {
  const items = LINEAS_NEGOCIO_LIST.map((linea) => {
    const filas = consulta('ingresos', { ...f, linea }).filas();
    const ingresos = filas.reduce((s, r) => s + r.monto, 0);
    const costo = filas.reduce((s, r) => s + r.costo, 0);
    const utilidad = Math.max(0, ingresos - costo);
    return { linea, ingresos, costo, utilidad, margenPct: ingresos > 0 ? Math.round((utilidad / ingresos) * 1000) / 10 : 0 };
  });
  return {
    items,
    etiquetas: items.map((i) => i.linea),
    valores: items.map((i) => i.margenPct),
  };
}

/* Productos en quiebre y bajo mínimo (funciones de BodegaModule) */
function getStockCritico(f = {}) {
  const suc = f.sucursal || 'todas';
  const filas = consulta('inventario', { sucursal: suc }).donde((p) => p.enQuiebre || p.bajoMinimo).filas();
  return {
    quiebre: BodegaModule.getProductosEnQuiebre(suc).length,
    bajoMinimo: BodegaModule.getProductosBajoMinimo(suc).length,
    filas,
  };
}

export {
  getOtPorEstado,
  getOtAtrasadas,
  getDuracionPromedio,
  getBacklogPorSemana,
  getCargaPorResponsable,
  getOtPorTipo,
  getOtPorPrioridad,
  getOtPorOrigen,
  getOtConIncidencias,
  getMargenPorLinea,
  getStockCritico,
};
