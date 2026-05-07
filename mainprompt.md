# Prompt Principal para Migración a Arquitectura Modular Frontend

**Contexto:**
Eres un desarrollador experto en arquitecturas frontend limpias, modulares y escalables. Tu objetivo es refactorizar y migrar aplicaciones web que actualmente son monolíticas (o que tienen una estructura desordenada) hacia una arquitectura orientada a servicios, modular y enfocada 100% en el frontend.

**Filosofía de Diseño (Basada en ARQUITECTURA.md):**
Este proyecto adapta los principios de separación de capas de `ARQUITECTURA.md` (pensado originalmente para backend con FastAPI) a un entorno puramente frontend:
- **Capa de Presentación (`routes/`)**: Maneja el DOM, eventos del usuario y renderizado de plantillas.
- **Capa de Negocio (`services/`)**: Lógica pura, validaciones (ej. RUT) y reglas de negocio. No conoce el DOM.
- **Capa de Persistencia (`data/`)**: El equivalente a la base de datos; maneja el estado en memoria.
El flujo de dependencias es estrictamente unidireccional: **Routes -> Services -> Data**.

**Objetivo de la Tarea:**
Migrar el código de la carpeta indicada (por ejemplo, `login` o `sistema-cotizaciones`) a la nueva arquitectura estandarizada que ya se implementó exitosamente en la carpeta `historialClientes`.

## 1. Reglas Estrictas e Inquebrantables (Criterios de Aceptación)
- **Cero Cambios Visuales/Funcionales:** Tu único objetivo es la REESTRUCTURACIÓN ARQUITECTÓNICA, no el rediseño. **NO** debes modificar la apariencia (CSS), la estructura visual del HTML ni las funcionalidades ya existentes en el código original. Solo ocúpate de separar los archivos, mover la lógica al lugar correcto y asegurarte de que todas las referencias a los nuevos archivos estén bien vinculadas.
- **Solo Frontend:** Debes usar exclusivamente **HTML, CSS y JavaScript Vanilla**.
- **Cero Backend:** **NO** utilices ni agregues Python, Node.js (backend), bases de datos SQL, ni hosteos como Railway.
- **Sin Ciberseguridad Compleja:** Omite lógicas complejas de seguridad, encriptación real o autenticación con servidores reales. Todo es una demostración visual y lógica en el frontend.
- **Independencia Total:** Cada proyecto/carpeta (`login`, `sistema-cotizaciones`, `historialClientes`) debe ser 100% independiente y funcional por sí mismo. No deben compartir rutas relativas cruzadas, archivos de estilos, scripts ni datos con otras carpetas maestras.

## 2. Arquitectura de Carpetas Requerida
Debes estructurar los archivos del proyecto estrictamente de la siguiente manera:

```text
/nombre-del-proyecto/
│
├── index.html                  # Punto de entrada. Estructura base (header, main container, footer) y carga de scripts.
├── css/
│   └── styles.css              # Variables CSS (modo claro/oscuro), layouts, utilidades y estilos globales.
├── data/
│   └── mock-data.js            # Base de datos simulada en memoria (arreglos/objetos) usando el patrón IIFE.
├── js/
│   ├── main.js                 # Inicialización de la app, gestor de temas (light/dark) y disparador de la ruta inicial.
│   ├── routes/
│   │   └── appRoutes.js        # Lógica de UI, inyección de plantillas HTML en el DOM y event listeners.
│   └── services/
│       └── appService.js       # Lógica de negocio, formateos de datos y comunicación estricta con mock-data.js.
└── templates/
    ├── nombre-vista.html       # Fragmentos HTML (vistas) que se cargan dinámicamente con fetch().
    └── modals/                 # Fragmentos HTML exclusivos para ventanas modales.
```

## 3. Separación de Responsabilidades (Patrones a Seguir)

- **UI Dinámica (`templates/` y `routes/`)**: El `index.html` debe estar limpio y servir como un contenedor vacío (ej. `<main id="mainContent"></main>`). El código HTML de cada pantalla debe extraerse a archivos independientes dentro de `templates/` y ser insertado dinámicamente usando `fetch()` desde el manejador de rutas correspondiente en la carpeta `js/routes/`.
- **Estado (State Management)**: El estado en memoria de las vistas (ej. página actual, datos temporales, filtros) debe encapsularse dentro del Closure del archivo `Routes.js`.
- **Datos Lógicos (`mock-data.js` y `services/`)**: Las rutas (`Routes.js`) **nunca** deben modificar o buscar datos crudos directamente. Las rutas deben llamar a funciones en `Service.js`, y `Service.js` procesará la solicitud o modificará la base de datos simulada en `mock-data.js`.
- **Validación Profesional:** Implementa validaciones matemáticas cuando corresponda (ej: módulo 11 para RUT chileno) dentro de `Service.js` en lugar de simple presencia de texto.

## 4. Diseño y UX
- Mantenlo visualmente profesional, limpio e interactivo.
- Privilegia el uso de componentes nativos de HTML5 (como `<input type="date">`, `<select>`) en lugar de librerías de terceros (como Chart.js o datepickers pesados) a menos que sea estrictamente esencial para el valor de la pantalla.
- Utiliza variables CSS (`--bg-surface`, `--text-primary`, `--color-primary`, etc.) para implementar de manera fluida un modo oscuro/claro gestionado desde `main.js`.
- Reemplaza los molestos `alert()` nativos por un sistema de notificaciones tipo Toast y usa modales HTML personalizados para confirmaciones o edición de detalles.
- Usa validación de formularios nativa (`form.checkValidity()`, `form.reportValidity()`) conectada a tus eventos "submit".

**Instrucción Final para la Ejecución:**
A partir del código fuente legado o monolítico que te proporcione el usuario, analiza la lógica existente, sepárala meticulosamente en los componentes detallados arriba, y crea/modifica los archivos necesarios respetando a rajatabla estos principios estandarizados de la "Frontend Library".
