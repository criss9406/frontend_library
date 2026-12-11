# Migración modular — bi/instalaciones

Maqueta sin backend (CRM + inventario + dashboards) de una empresa chilena del rubro aguas. Se prueba con Live Server. Comportamiento, diseño y datos se mantienen.

## Objetivo

Pasar de `index.html`, `styles.css` y `app.js` a módulos ES (`<script type="module">`) y a la estructura de abajo. En esta migración solo se reubica y se convierte a módulos. El Dashboard no se parte en widgets; eso queda para una fase posterior.

## Estructura destino

```
bi/instalaciones/
  index.html
  css/          base.css · layout.css · componentes.css · dashboards.css
  js/main.js
  js/core/      estado-filtros.js · utilidades.js · navegacion.js
  js/data/      un archivo por módulo (clientes, cotizaciones, ot, bodega, dashboard)
  js/modulos/   clientes/ · cotizaciones/ · ot/ · bodega/
  js/dashboards/  registro.js · motor.js · widgets/ · agregaciones/ · variantes/
```

`app.js` y `styles.css` originales se conservan hasta la Etapa 6.

## Decisiones de esta etapa

- El repositorio es `frontend_library`. No hay un git aparte dentro de `bi/instalaciones`.
- Se permanece en `master`. No se crea la rama `migracion-modular` (indicación del 2026-12-11).
- El respaldo lo hizo el usuario: commit `7d9b7a8`, mensaje `creación carpeta BI`. Incluye `bi/instalaciones` y también otros caminos del repo (importaciones, calendario, login, sistema-cotizaciones, historialClientes, README y el renombre de la arquitectura).
- El tag `pre-migracion` apunta a `7d9b7a8`, antes del `.gitignore` y de este archivo.
- `.gitignore` quedó en la raíz de `frontend_library`. No ignora código fuente.

## Tamaño de partida

| Archivo | Líneas | Bytes |
|---|---:|---:|
| `index.html` | 1.768 | 95.946 |
| `styles.css` | 2.844 | 68.080 |
| `app.js` | 8.463 | 406.107 |

No hay más archivos en `bi/instalaciones` aparte de estos tres y este registro.

## Etapas

| Etapa | Qué es | Estado |
|---|---|---|
| 0 | Respaldo y seguridad (git, `.gitignore`, este archivo). Sin cambios de código. | Hecha |
| 1 a 5 | Las indica el usuario. Hasta entonces no se avanza. | Pendiente |
| 6 | Retirar `app.js` y `styles.css` originales. | Pendiente |

## Cómo volver atrás

El tag `pre-migracion` es el commit `7d9b7a8`.

Ver ese estado sin mover la rama:

```
git checkout pre-migracion
```

Volver `master` a ese commit y descartar lo posterior:

```
git reset --hard pre-migracion
```

Ese reset también deshace, en este repo, lo que ese commit ya contenía de otras carpetas si se hiciera desde un commit anterior. No borra el tag.

## Hecho en la Etapa 0

- Árbol de `bi/instalaciones` revisado: solo `index.html`, `styles.css`, `app.js`.
- Repo existente en `frontend_library`, rama `master`. No se ejecutó `git init`.
- `.gitignore` creado en la raíz.
- Tag `pre-migracion` en `7d9b7a8`.
- Este archivo creado.
- No se modificó HTML, CSS ni JS de la maqueta.

## Archivos tocados

- `frontend_library/.gitignore` (nuevo)
- `frontend_library/bi/instalaciones/MIGRACION.md` (nuevo)

## Pendiente

- Etapas 1 a 6, cuando el usuario las pida.
- Al retomar en otro chat: leer este archivo y contrastar con `git status` y `git log`.

## Bugs detectados

Ninguno. No se revisó la lógica de la maqueta en esta etapa; un bug existente se anota aquí y no se corrige durante la migración.
