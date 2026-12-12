/* =========================================================
   CONSULTA — API encadenable para filtrar, agrupar y agregar
   ---------------------------------------------------------
   consulta(fuente, f)
     fuente: 'ingresos' | 'ots' | 'cotizaciones' | 'facturas' | 'inventario'
     f:      { sucursal, periodo, busqueda, ...filtrosPropios }
             (usa desdeFiltrosGlobales(GlobalFilters.getState()) para armarlo)

   Filtros automáticos (se aplican solos):
     sucursal  'todas' = sin filtro. Solo si la fuente tiene 'sucursal'.
     periodo   'mes-actual' (por defecto) | 'mes-anterior' | 'trimestre' | 'anio'.
               Solo si la fuente tiene 'fecha'. .periodo() elige qué rango usar.
     busqueda  texto; busca sin tildes en los campos de texto de la fuente.
     otros     cualquier clave de f que sea un campo de la fuente
               (p. ej. { linea: 'Venta de productos' } o { responsable: 'Andrés Rojas' }).
               Se ignoran '', null, undefined, 'todas' y 'todos'.

   Métodos encadenables:
     .donde(campo, valor)          valor exacto
     .donde(campo, [v1, v2])       cualquiera de los valores
     .donde(campo, (v, fila) => …) función sobre el valor
     .donde((fila) => …)           función sobre la fila
     .periodo(cual)                'actual' | 'anterior' | 'anioAnterior' | 'todo'
                                   | { inicio: 'dd-mm-aaaa', fin: 'dd-mm-aaaa' }
                                   | { meses: 12 }  (12 meses que terminan en el período)
                                   | { meses: 12, anioAnterior: true }
     .agruparPor(campo)            o 'mes' | 'semana' | 'dia' (derivado de 'fecha')
     .separarPor(campo)            segunda dimensión → varias series
     .ordenar('desc' | 'asc')      por valor (sin ordenar: orden natural de la dimensión)
     .top(n)                       primeros n (si no hay .ordenar, ordena 'desc')

   Terminales:
     .sumar(campo)  .contar()  .promedio(campo)  .contarDistintos(campo)
     .agregar((filas) => número)   cálculo propio por grupo
     .filas()                       filas filtradas (sin agrupar)

   Forma del resultado:
     sin agrupar               → número
     con agruparPor            → { etiquetas: [...], valores: [...], claves: [...] }
     con agruparPor+separarPor → { etiquetas, claves, series: [{ nombre, clave, valores }] }
   'claves' son los valores crudos (p. ej. 'santiago', 'CLI-001'); 'etiquetas' los
   textos para mostrar ('Santiago', nombre del cliente). Los resultados agrupados
   también aceptan .ordenar() y .top() después del terminal.

   Orden natural: meses/semanas/días en orden cronológico y completos (con 0);
   línea, sucursal y estados en su orden de negocio (todos, aunque valgan 0);
   el resto, alfabético. promedio ignora valores nulos y devuelve 0 si no hay datos.
   ========================================================= */
import { normalizeText, OT_ESTADOS } from '../core/formato.js';
import { hechos, infoFuente, SUCURSALES, LINEAS_NEGOCIO_LIST, nombreCliente, nombreSucursal } from './hechos.js';
import { resolverRango, inRange, pasosTiempo, UNIDADES_TIEMPO } from './periodos.js';

const FILTROS_RESERVADOS = ['sucursal', 'periodo', 'busqueda'];
const VALORES_VACIOS = ['', 'todas', 'todos', null, undefined];
const SIN_DATO = 'Sin dato';

// Orden de negocio para dimensiones conocidas (se muestran completas)
const ORDENES = {
  '*': {
    linea: LINEAS_NEGOCIO_LIST,
    sucursal: SUCURSALES,
  },
  ots: {
    estado: OT_ESTADOS,
    tipoServicio: ['Excavación de pozos', 'Instalación de equipos', 'Mantención', 'Reparación', 'Venta de productos'],
  },
  cotizaciones: {
    estado: ['Borrador', 'Enviada', 'En negociación', 'Aprobada', 'Rechazada', 'Vencida'],
  },
  facturas: {
    estado: ['Pagada', 'Parcial', 'Pendiente', 'Vencida'],
  },
  inventario: {
    estadoStock: ['Sin stock', 'Crítico', 'Bajo', 'OK'],
  },
};

function ordenConocido(fuente, campo) {
  return (ORDENES[fuente] && ORDENES[fuente][campo]) || ORDENES['*'][campo] || null;
}

function etiquetaDe(campo, valor) {
  if (valor === SIN_DATO) return SIN_DATO;
  if (campo === 'sucursal') return nombreSucursal(valor);
  if (campo === 'clienteId') return nombreCliente(valor);
  if (valor === true) return 'Sí';
  if (valor === false) return 'No';
  return String(valor);
}

function claveCampo(fila, campo) {
  const v = fila[campo];
  return v === null || v === undefined || v === '' ? SIN_DATO : v;
}

/* ---------- Dimensión: lista ordenada de { clave, etiqueta } + función de clave por fila ---------- */
function construirDimension(fuente, campo, filas, rango) {
  if (UNIDADES_TIEMPO[campo]) {
    const u = UNIDADES_TIEMPO[campo];
    let desde = rango && rango.start;
    let hasta = rango && rango.end;
    if (!rango) {
      const fechas = filas.map((r) => r.fecha).filter(Boolean);
      if (!fechas.length) return { pasos: [], claveDe: () => null };
      desde = new Date(Math.min(...fechas));
      hasta = new Date(Math.max(...fechas));
    }
    return {
      pasos: pasosTiempo(campo, desde, hasta),
      claveDe: (r) => (r.fecha ? u.clave(r.fecha) : null),
    };
  }

  const conocido = ordenConocido(fuente, campo);
  const presentes = [...new Set(filas.map((r) => claveCampo(r, campo)))];
  let claves;
  if (conocido) {
    claves = [...conocido, ...presentes.filter((v) => !conocido.includes(v))];
  } else {
    claves = presentes.sort((a, b) => {
      if (a === SIN_DATO) return 1;
      if (b === SIN_DATO) return -1;
      if (typeof a === 'number' && typeof b === 'number') return a - b;
      return String(etiquetaDe(campo, a)).localeCompare(String(etiquetaDe(campo, b)), 'es');
    });
  }
  return {
    pasos: claves.map((c) => ({ clave: c, etiqueta: etiquetaDe(campo, c) })),
    claveDe: (r) => claveCampo(r, campo),
  };
}

/* ---------- Agregadores ---------- */
const AGREGADORES = {
  sumar: (campo) => (filas) => filas.reduce((s, r) => s + (Number(r[campo]) || 0), 0),
  contar: () => (filas) => filas.length,
  promedio: (campo) => (filas) => {
    const vals = filas.map((r) => r[campo]).filter((v) => v !== null && v !== undefined && !Number.isNaN(Number(v)));
    return vals.length ? vals.reduce((s, v) => s + Number(v), 0) / vals.length : 0;
  },
  contarDistintos: (campo) => (filas) => new Set(filas.map((r) => r[campo]).filter((v) => v !== null && v !== undefined)).size,
};

/* ---------- Resultado agrupado con .ordenar() / .top() ---------- */
function totalesDe(res) {
  if (res.series) return res.etiquetas.map((_, i) => res.series.reduce((s, se) => s + (se.valores[i] || 0), 0));
  return res.valores;
}

function reindexar(res, idx) {
  const out = {
    etiquetas: idx.map((i) => res.etiquetas[i]),
    claves: idx.map((i) => res.claves[i]),
  };
  if (res.series) {
    out.series = res.series.map((se) => ({ ...se, valores: idx.map((i) => se.valores[i]) }));
  } else {
    out.valores = idx.map((i) => res.valores[i]);
  }
  return conMetodos(out);
}

function conMetodos(res) {
  Object.defineProperty(res, 'ordenar', {
    enumerable: false,
    value: (dir = 'desc') => {
      const tot = totalesDe(res);
      const idx = tot.map((_, i) => i);
      // sort estable: empates mantienen el orden natural
      idx.sort((a, b) => (dir === 'asc' ? tot[a] - tot[b] : tot[b] - tot[a]));
      const out = reindexar(res, idx);
      Object.defineProperty(out, '_ordenado', { value: true, enumerable: false });
      return out;
    },
  });
  Object.defineProperty(res, 'top', {
    enumerable: false,
    value: (n) => {
      const base = res._ordenado ? res : res.ordenar('desc');
      const out = reindexar(base, base.etiquetas.slice(0, n).map((_, i) => i));
      Object.defineProperty(out, '_ordenado', { value: true, enumerable: false });
      return out;
    },
  });
  return res;
}

/* ---------- Clase Consulta ---------- */
class Consulta {
  constructor(fuente, f = {}) {
    if (!infoFuente(fuente)) throw new Error(`Fuente desconocida: '${fuente}'`);
    this._fuente = fuente;
    this._f = f || {};
    this._condiciones = [];
    this._periodo = 'actual';
    this._grupo = null;
    this._serie = null;
    this._orden = null;
    this._top = null;
  }

  donde(campo, valor) {
    if (typeof campo === 'function') {
      this._condiciones.push(campo);
    } else if (typeof valor === 'function') {
      this._condiciones.push((r) => valor(r[campo], r));
    } else if (Array.isArray(valor)) {
      this._condiciones.push((r) => valor.includes(r[campo]));
    } else {
      this._condiciones.push((r) => r[campo] === valor);
    }
    return this;
  }

  periodo(cual) {
    this._periodo = cual;
    return this;
  }

  agruparPor(campo) {
    this._grupo = campo;
    return this;
  }

  separarPor(campo) {
    this._serie = campo;
    return this;
  }

  ordenar(dir = 'desc') {
    this._orden = dir;
    return this;
  }

  top(n) {
    this._top = n;
    return this;
  }

  /* Rango de fechas efectivo (null = sin filtro de fecha) */
  rango() {
    return resolverRango(this._f.periodo || 'mes-actual', this._periodo);
  }

  filas() {
    const info = infoFuente(this._fuente);
    const f = this._f;
    let filas = hechos(this._fuente, f);

    if (info.campos.includes('sucursal') && !VALORES_VACIOS.includes(f.sucursal)) {
      filas = filas.filter((r) => r.sucursal === f.sucursal);
    }

    if (info.campos.includes('fecha')) {
      const rango = this.rango();
      if (rango) filas = filas.filter((r) => inRange(r.fecha, rango));
    }

    const q = normalizeText(f.busqueda || '').trim();
    if (q && info.busqueda && info.busqueda.length) {
      filas = filas.filter((r) => info.busqueda.some((c) => normalizeText(r[c]).includes(q)));
    }

    Object.keys(f).forEach((k) => {
      if (FILTROS_RESERVADOS.includes(k) || !info.campos.includes(k)) return;
      const v = f[k];
      if (VALORES_VACIOS.includes(v)) return;
      filas = Array.isArray(v) ? filas.filter((r) => v.includes(r[k])) : filas.filter((r) => r[k] === v);
    });

    this._condiciones.forEach((cond) => {
      filas = filas.filter(cond);
    });
    return filas;
  }

  sumar(campo) { return this._ejecutar(AGREGADORES.sumar(campo)); }
  contar() { return this._ejecutar(AGREGADORES.contar()); }
  promedio(campo) { return this._ejecutar(AGREGADORES.promedio(campo)); }
  contarDistintos(campo) { return this._ejecutar(AGREGADORES.contarDistintos(campo)); }
  agregar(fn) { return this._ejecutar(fn); }

  _ejecutar(agg) {
    const filas = this.filas();
    if (!this._grupo) return agg(filas);

    const rango = this.rango();
    const dimG = construirDimension(this._fuente, this._grupo, filas, rango);
    const idxG = new Map(dimG.pasos.map((p, i) => [p.clave, i]));

    let res;
    if (!this._serie) {
      const cubos = dimG.pasos.map(() => []);
      filas.forEach((r) => {
        const i = idxG.get(dimG.claveDe(r));
        if (i !== undefined) cubos[i].push(r);
      });
      res = conMetodos({
        etiquetas: dimG.pasos.map((p) => p.etiqueta),
        valores: cubos.map(agg),
        claves: dimG.pasos.map((p) => p.clave),
      });
    } else {
      const dimS = construirDimension(this._fuente, this._serie, filas, rango);
      const idxS = new Map(dimS.pasos.map((p, i) => [p.clave, i]));
      const cubos = dimS.pasos.map(() => dimG.pasos.map(() => []));
      filas.forEach((r) => {
        const i = idxG.get(dimG.claveDe(r));
        const s = idxS.get(dimS.claveDe(r));
        if (i !== undefined && s !== undefined) cubos[s][i].push(r);
      });
      res = conMetodos({
        etiquetas: dimG.pasos.map((p) => p.etiqueta),
        claves: dimG.pasos.map((p) => p.clave),
        series: dimS.pasos.map((p, s) => ({ nombre: p.etiqueta, clave: p.clave, valores: cubos[s].map(agg) })),
      });
    }

    if (this._orden) res = res.ordenar(this._orden);
    if (this._top) res = res.top(this._top);
    return res;
  }
}

function consulta(fuente, f) {
  return new Consulta(fuente, f);
}

/* Traduce el estado de GlobalFilters (branch/period/search) a f */
function desdeFiltrosGlobales(gf = {}, extra = {}) {
  return { sucursal: gf.branch || 'todas', periodo: gf.period || 'mes-actual', busqueda: gf.search || '', ...extra };
}

export { consulta, desdeFiltrosGlobales, Consulta };
