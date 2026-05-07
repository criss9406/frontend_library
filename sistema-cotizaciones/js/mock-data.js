const CLIENTES = [
    { id: 1, nombre: 'TechSolutions SpA', rut: '76.123.456-7' },
    { id: 2, nombre: 'Constructora Norte Sur', rut: '77.987.654-3' },
    { id: 3, nombre: 'Minería Andina Ltda.', rut: '78.456.789-0' },
    { id: 4, nombre: 'Logística Express SA', rut: '79.321.098-1' },
    { id: 5, nombre: 'AgroIndustrias del Valle', rut: '80.654.321-9' },
    { id: 6, nombre: 'Telecomunicaciones Global', rut: '81.111.222-3' },
    { id: 7, nombre: 'Energía Sustentable Chile', rut: '82.444.555-6' },
];

const RESPONSABLES = [
    { id: 1, nombre: 'Carlos Muñoz', cargo: 'Ingeniero de Proyectos' },
    { id: 2, nombre: 'María González', cargo: 'Coordinadora Comercial' },
    { id: 3, nombre: 'Pedro Soto', cargo: 'Jefe de Operaciones' },
    { id: 4, nombre: 'Ana Torres', cargo: 'Analista de Cotizaciones' },
];

const ESTADOS = ['borrador', 'enviada', 'aprobada', 'rechazada', 'vencida'];

function generarDatosDetalle() {
    return {
        insumos: [
            { descripcion: 'Tubería PVC 2" x 6m', costoUnit: 12500, cantidad: 8, recargo: 15 },
            { descripcion: 'Válvula de bola 2"', costoUnit: 18500, cantidad: 4, recargo: 15 },
            { descripcion: 'Conectores rápidos', costoUnit: 3200, cantidad: 12, recargo: 10 },
            { descripcion: 'Sellador de roscas', costoUnit: 4500, cantidad: 3, recargo: 10 },
            { descripcion: 'Manómetro 0-100 PSI', costoUnit: 22000, cantidad: 1, recargo: 15 },
        ],
        personal: [
            { descripcion: 'Técnico especialista', costoHH: 18000, cantidadHH: 16 },
            { descripcion: 'Ayudante', costoHH: 12000, cantidadHH: 16 },
            { descripcion: 'Supervisor', costoHH: 25000, cantidadHH: 4 },
        ],
        otros: [
            { descripcion: 'Flete y transporte', costoUnit: 45000, cantidad: 2, recargo: 0 },
            { descripcion: 'Andamios (arriendo)', costoUnit: 28000, cantidad: 5, recargo: 0 },
            { descripcion: 'Herramientas especiales', costoUnit: 15000, cantidad: 1, recargo: 20 },
        ],
        margen: 20,
        textos: {
            antecedentes: 'El condominio requiere la implementación de mejoras en el sistema de bombeo de agua, constituido por bombas centrífugas que alimentan estanques hidroneumáticos.',
            objetivo: 'Presentar valorización económica para solicitud de implementación de mejoras en el sistema de bombeo, sobre la base de los requerimientos listados:\n\n- Implementación de manifold para circuito de aspiración de bombas de agua desde toma en pozo.\n- Implementación de manifold para circuito de descarga de bombas.\n- Instalación de un segundo estanque hidroneumático de 300L.',
            planActividades: '- Desmontaje de circuitos de alimentación y descarga de agua para bombas centrífugas.\n- Fabricación de base de concreto para bombas de agua.\n- Dimensionamiento e instalación de tuberías y accesorios del circuito de agua.\n- Pruebas hidráulicas y puesta en marcha.',
            entregables: 'Reporte de actividades realizadas con registro fotográfico.\nPruebas de funcionamiento firmadas por el cliente.',
            plazo: 'Las actividades se coordinarán posteriormente al envío de orden de compra. Se consideran 5 días hábiles para la realización de actividades.',
            formaPago: 'Se requiere un pago previo del 50% del monto indicado previo al inicio de actividades. Vigencia del presupuesto 30 días.',
            condiciones: '- Suministro eléctrico 220V constantes durante las jornadas de trabajo.\n- Ingreso expedito del personal a las instalaciones.\n- Disponibilidad de mantener equipos detenidos durante jornadas acordadas.',
            exclusiones: '- Todas aquellas actividades no descritas en el plan de actividades.\n- Reparaciones adicionales a las detalladas.\n- Gestión de compras o viajes adicionales.',
            aceptacion: 'En caso de aceptación, enviar Orden de Compra con datos del cliente: nombre/razón social, RUT, dirección, teléfono, correo electrónico.',
        }
    };
}

function generarCotizaciones() {
    const cotizaciones = [];
    let id = 1;
    const descripciones = [
        'Servicio de consultoría en transformación digital',
        'Desarrollo de software a medida - Módulo ERP',
        'Mantención preventiva de equipos industriales',
        'Instalación de red de fibra óptica',
        'Capacitación en seguridad laboral',
        'Suministro de equipos de protección personal',
        'Auditoría de sistemas de gestión',
        'Diseño e implementación de red LAN',
        'Servicio de soporte técnico 24/7',
        'Consultoría en eficiencia energética',
        'Mejoras sistema de bombeo condominio',
    ];
    const versionesTexto = ['solo HH', 'incluye materiales', 'con equipos', 'versión completa'];

    for (let año = 2024; año <= 2026; año++) {
        for (let mes = 0; mes < 12; mes++) {
            if (año === 2026 && mes > 4) continue;
            const numCot = Math.floor(Math.random() * 6) + 1;
            for (let c = 0; c < numCot; c++) {
                const cliente = CLIENTES[Math.floor(Math.random() * CLIENTES.length)];
                const responsable = RESPONSABLES[Math.floor(Math.random() * RESPONSABLES.length)];
                const estado = ESTADOS[Math.floor(Math.random() * ESTADOS.length)];
                const dia = Math.floor(Math.random() * 25) + 1;
                cotizaciones.push({
                    id: id,
                    cliente_id: cliente.id,
                    cliente_nombre: cliente.nombre,
                    descripcion: descripciones[Math.floor(Math.random() * descripciones.length)],
                    version_num: Math.floor(Math.random() * 5) + 1,
                    version_texto: versionesTexto[Math.floor(Math.random() * versionesTexto.length)],
                    monto: Math.floor(Math.random() * 50000000) + 500000,
                    responsable_id: responsable.id,
                    responsable_nombre: responsable.nombre,
                    estado: estado,
                    fecha_creacion: new Date(año, mes, Math.min(dia, 28)).toISOString().split('T')[0],
                    notas: '',
                    detalle: null, // Se genera bajo demanda
                });
                id++;
            }
        }
    }
    return cotizaciones;
}

const COTIZACIONES_DATA = generarCotizaciones();