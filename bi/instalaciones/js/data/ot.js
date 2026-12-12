import { relDateCL } from '../core/formato.js';

/* =========================================================
   CATÁLOGO DE RECURSOS ASIGNABLES — ÓRDENES DE TRABAJO
   (Bloque separado y comentado para fácil reemplazo por API)
   ========================================================= */
const RECURSOS_CATALOGO = [
  // PERSONAL DE TERRENO (2 supervisores por sucursal + técnicos, operadores, ayudantes)
  { id: 'PER-01', nombre: 'Andrés Rojas', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Perforación y Bombeo', sucursal: 'santiago', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-02', nombre: 'Rodrigo Pérez', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Tableros y Automatización', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: null },
  { id: 'PER-03', nombre: 'Luis Morales', categoria: 'Personal', cargo: 'Técnico Senior', especialidad: 'Electrobombas', sucursal: 'santiago', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-04', nombre: 'Jorge Araya', categoria: 'Personal', cargo: 'Operador Maquinaria', especialidad: 'Perforadora Rotativa', sucursal: 'santiago', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-05', nombre: 'Matías Silva', categoria: 'Personal', cargo: 'Ayudante', especialidad: 'Terreno General', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: null },

  { id: 'PER-06', nombre: 'Marcelo Díaz', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Proyectos APR', sucursal: 'valparaiso', estado: 'Disponible', proximaMantencion: null },
  { id: 'PER-07', nombre: 'Cristian Soto', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Hidráulica y Mantención', sucursal: 'valparaiso', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-08', nombre: 'Felipe Navarro', categoria: 'Personal', cargo: 'Técnico', especialidad: 'Telemetría y Dosificación', sucursal: 'valparaiso', estado: 'Disponible', proximaMantencion: null },
  { id: 'PER-09', nombre: 'Bastián Lagos', categoria: 'Personal', cargo: 'Operador Maquinaria', especialidad: 'Perforación y Grúa', sucursal: 'valparaiso', estado: 'Disponible', proximaMantencion: null },

  { id: 'PER-10', nombre: 'Ignacio Vera', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Obras Industriales', sucursal: 'concepcion', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-11', nombre: 'Pedro Alarcón', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Agotamiento y Bombeo', sucursal: 'concepcion', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-12', nombre: 'Daniel Ruiz', categoria: 'Personal', cargo: 'Técnico', especialidad: 'Ósmosis y Bombas', sucursal: 'concepcion', estado: 'Disponible', proximaMantencion: null },
  { id: 'PER-13', nombre: 'Esteban Muñoz', categoria: 'Personal', cargo: 'Ayudante', especialidad: 'Apoyo Faena', sucursal: 'concepcion', estado: 'Disponible', proximaMantencion: null },

  { id: 'PER-14', nombre: 'Paula Araya', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Riego y Solar', sucursal: 'laserena', estado: 'Disponible', proximaMantencion: null },
  { id: 'PER-15', nombre: 'Héctor Gómez', categoria: 'Personal', cargo: 'Supervisor', especialidad: 'Perforación DTH', sucursal: 'laserena', estado: 'En uso', proximaMantencion: null },
  { id: 'PER-16', nombre: 'Claudio Vega', categoria: 'Personal', cargo: 'Operador Maquinaria', especialidad: 'Perforación en Roca', sucursal: 'laserena', estado: 'Disponible', proximaMantencion: null },

  // MAQUINARIA (Perforadoras escasas = cuello de botella)
  { id: 'MAQ-01', nombre: 'Perforadora Rotativa HP-300', categoria: 'Maquinaria', sucursal: 'santiago', estado: 'En uso', proximaMantencion: relDateCL(25) },
  { id: 'MAQ-02', nombre: 'Perforadora DTH HP-220', categoria: 'Maquinaria', sucursal: 'laserena', estado: 'En mantención', proximaMantencion: relDateCL(1), mantencionFechas: { inicio: relDateCL(0), fin: relDateCL(3) } },
  { id: 'MAQ-03', nombre: 'Perforadora HP-180 Sur', categoria: 'Maquinaria', sucursal: 'concepcion', estado: 'En uso', proximaMantencion: relDateCL(18) },
  { id: 'MAQ-04', nombre: 'Perforadora Compacta HP-150', categoria: 'Maquinaria', sucursal: 'valparaiso', estado: 'Disponible', proximaMantencion: relDateCL(32) },
  { id: 'MAQ-05', nombre: 'Camión Grúa Pluma 12T', categoria: 'Maquinaria', sucursal: 'santiago', estado: 'En uso', proximaMantencion: relDateCL(15) },
  { id: 'MAQ-06', nombre: 'Retroexcavadora CAT 420F', categoria: 'Maquinaria', sucursal: 'concepcion', estado: 'Disponible', proximaMantencion: relDateCL(22) },
  { id: 'MAQ-07', nombre: 'Minicargador Bobcat S590', categoria: 'Maquinaria', sucursal: 'valparaiso', estado: 'Disponible', proximaMantencion: relDateCL(28) },
  { id: 'MAQ-08', nombre: 'Compresor Air-Lift 400 CFM', categoria: 'Maquinaria', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: relDateCL(19) },
  { id: 'MAQ-09', nombre: 'Camión Aljibe 10.000 L', categoria: 'Maquinaria', sucursal: 'laserena', estado: 'Disponible', proximaMantencion: relDateCL(12) },

  // VEHÍCULOS (con patente ficticia)
  { id: 'VEH-01', nombre: 'Camioneta 4x4 Hilux (PGRT-42)', categoria: 'Vehículos', patente: 'PGRT-42', sucursal: 'santiago', estado: 'En uso', proximaMantencion: relDateCL(14) },
  { id: 'VEH-02', nombre: 'Camión Apoyo 3/4 (KLWX-88)', categoria: 'Vehículos', patente: 'KLWX-88', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: relDateCL(20) },
  { id: 'VEH-03', nombre: 'Camioneta 4x4 L200 (RTYZ-19)', categoria: 'Vehículos', patente: 'RTYZ-19', sucursal: 'valparaiso', estado: 'En uso', proximaMantencion: relDateCL(11) },
  { id: 'VEH-04', nombre: 'Camioneta 4x4 Ranger (SCDF-55)', categoria: 'Vehículos', patente: 'SCDF-55', sucursal: 'concepcion', estado: 'En uso', proximaMantencion: relDateCL(16) },
  { id: 'VEH-05', nombre: 'Camioneta 4x4 D-Max (TLMN-73)', categoria: 'Vehículos', patente: 'TLMN-73', sucursal: 'laserena', estado: 'Disponible', proximaMantencion: relDateCL(21) },

  // HERRAMIENTAS PUNTUALES
  { id: 'HER-01', nombre: 'Equipo de Aforo y Caudalímetro', categoria: 'Herramientas', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: relDateCL(40) },
  { id: 'HER-02', nombre: 'Bomba de Prueba Sumergible 15 HP', categoria: 'Herramientas', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: relDateCL(30) },
  { id: 'HER-03', nombre: 'Generador Eléctrico 25 kVA', categoria: 'Herramientas', sucursal: 'concepcion', estado: 'En uso', proximaMantencion: relDateCL(17) },
  { id: 'HER-04', nombre: 'Soldadora Inverter Industrial', categoria: 'Herramientas', sucursal: 'valparaiso', estado: 'Disponible', proximaMantencion: null },
  { id: 'HER-05', nombre: 'Geófono / Detector de Napa', categoria: 'Herramientas', sucursal: 'laserena', estado: 'Disponible', proximaMantencion: relDateCL(45) },
  { id: 'HER-06', nombre: 'Cámara de Inspección de Pozos 200m', categoria: 'Herramientas', sucursal: 'santiago', estado: 'Disponible', proximaMantencion: relDateCL(35) },
];

export { RECURSOS_CATALOGO };
