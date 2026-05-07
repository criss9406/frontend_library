        const MockData = (() => {
            const clientes = [{
                rut: '12345678-5',
                nombre: 'Juan Pérez González',
                direccion: 'Av. Los Leones 1245, Providencia',
                telefono: '+56 9 5632 1478',
                email: 'juan.perez@email.com',
                fechaRegistro: '2023-03-15',
                notas: 'Cliente regular, prefiere atención en horario AM.',
                mascotas: [
                    { id: 'm1', nombre: 'Rex', especie: 'Perro', raza: 'Labrador', edad: '5 años',
                        sexo: 'Macho', color: 'Dorado', peso: '32 kg', microchip: 'MC-2020-001' },
                    { id: 'm2', nombre: 'Michi', especie: 'Gato', raza: 'Siamés', edad: '3 años',
                        sexo: 'Hembra', color: 'Cream point', peso: '4.5 kg', microchip: 'MC-2022-045' },
                ],
                tratamientos: [
                    { id: 't1', mascotaId: 'm1', fecha: '2025-05-10', descripcion: 'Control general y vacuna séxtuple',
                        profesional: 'Dra. Carolina Muñoz', estado: 'completado',
                        detalles: 'Se aplicó vacuna séxtuple anual. Revisión general sin novedades. Peso: 32 kg. Temperatura: 38.5°C. Se recomienda control dental en próxima visita.',
                        costo: '$35.000' },
                    { id: 't2', mascotaId: 'm2', fecha: '2025-04-22', descripcion: 'Limpieza dental y revisión',
                        profesional: 'Dr. Felipe Rojas', estado: 'completado',
                        detalles: 'Limpieza dental con ultrasonido. Se extrajo sarro moderado. Sin caries. Se aplicó flúor tópico.',
                        costo: '$48.000' },
                    { id: 't3', mascotaId: 'm1', fecha: '2025-06-01', descripcion: 'Control post-vacuna y desparasitación',
                        profesional: 'Dra. Carolina Muñoz', estado: 'pendiente',
                        detalles: 'Pendiente: desparasitación interna trimestral y control de peso.',
                        costo: '$18.000' },
                    { id: 't4', mascotaId: 'm2', fecha: '2025-01-08', descripcion: 'Esterilización',
                        profesional: 'Dr. Andrés Valdivia', estado: 'completado',
                        detalles: 'Cirugía de ovariohisterectomía exitosa. Recuperación completa en 10 días. Sin complicaciones.',
                        costo: '$120.000' },
                    { id: 't5', mascotaId: 'm1', fecha: '2025-03-18',
                        descripcion: 'Radiografía de cadera por cojera', profesional: 'Dra. Carolina Muñoz',
                        estado: 'completado',
                        detalles: 'Se detecta displasia leve en cadera derecha. Se recomienda suplemento de glucosamina y control de peso.',
                        costo: '$55.000' },
                    { id: 't6', mascotaId: 'm1', fecha: '2025-07-20',
                        descripcion: 'Próximo control dental programado', profesional: 'Dr. Felipe Rojas',
                        estado: 'en-curso', detalles: 'En espera de confirmación de hora por parte del cliente.',
                        costo: '$40.000' },
                ],
            }, {
                rut: '23456789-6',
                nombre: 'María González Rivas',
                direccion: 'Calle Merced 890, Depto 32, Las Condes',
                telefono: '+56 9 8876 5432',
                email: 'maria.gonzalez@email.com',
                fechaRegistro: '2024-01-20',
                notas: 'Primera mascota. Atenta a recomendaciones.',
                mascotas: [
                    { id: 'm3', nombre: 'Luna', especie: 'Perro', raza: 'Golden Retriever', edad: '2 años',
                        sexo: 'Hembra', color: 'Crema', peso: '28 kg', microchip: 'MC-2023-120' },
                ],
                tratamientos: [
                    { id: 't7', mascotaId: 'm3', fecha: '2025-05-25', descripcion: 'Vacuna rabia y control general',
                        profesional: 'Dra. Carolina Muñoz', estado: 'completado',
                        detalles: 'Vacuna antirrábica aplicada. Peso: 28 kg. Revisión general óptima.',
                        costo: '$22.000' },
                    { id: 't8', mascotaId: 'm3', fecha: '2025-06-15', descripcion: 'Corte de uñas y limpieza de oídos',
                        profesional: 'Técnico Veterinario Pablo Sáez', estado: 'pendiente',
                        detalles: 'Procedimiento estético y de higiene programado.', costo: '$12.000' },
                ],
            }, {
                rut: '34567890-5',
                nombre: 'Carlos Rodríguez Méndez',
                direccion: 'Pasaje Los Pinos 45, La Florida',
                telefono: '+56 9 4455 6677',
                email: 'carlos.rod@email.com',
                fechaRegistro: '2022-11-05',
                notas: 'Tiene múltiples mascotas. Buen historial de pagos.',
                mascotas: [
                    { id: 'm4', nombre: 'Max', especie: 'Perro', raza: 'Pastor Alemán', edad: '7 años',
                        sexo: 'Macho', color: 'Negro y fuego', peso: '38 kg', microchip: 'MC-2018-330' },
                    { id: 'm5', nombre: 'Simba', especie: 'Gato', raza: 'Persa', edad: '4 años', sexo: 'Macho',
                        color: 'Naranja', peso: '5.2 kg', microchip: 'MC-2021-078' },
                    { id: 'm6', nombre: 'Bunny', especie: 'Conejo', raza: 'Mini Lop', edad: '1 año',
                        sexo: 'Hembra', color: 'Blanco y gris', peso: '1.8 kg', microchip: 'N/A' },
                ],
                tratamientos: [
                    { id: 't9', mascotaId: 'm4', fecha: '2025-04-10', descripcion: 'Control geriátrico completo',
                        profesional: 'Dra. Carolina Muñoz', estado: 'completado',
                        detalles: 'Análisis de sangre, control cardíaco y articular. Todo dentro de rangos normales para su edad.',
                        costo: '$65.000' },
                    { id: 't10', mascotaId: 'm5', fecha: '2025-03-28',
                        descripcion: 'Tratamiento por dermatitis', profesional: 'Dr. Felipe Rojas',
                        estado: 'completado',
                        detalles: 'Se diagnosticó dermatitis alérgica. Se recetó champú medicado y antihistamínico.',
                        costo: '$30.000' },
                    { id: 't11', mascotaId: 'm6', fecha: '2025-05-30', descripcion: 'Revisión general conejo',
                        profesional: 'Dra. Carolina Muñoz', estado: 'pendiente',
                        detalles: 'Control de peso, revisión dental y corte de uñas.', costo: '$15.000' },
                    { id: 't12', mascotaId: 'm4', fecha: '2025-07-05',
                        descripcion: 'Suplemento articular trimestral', profesional: 'Técnico Veterinario Pablo Sáez',
                        estado: 'en-curso', detalles: 'Aplicación de suplemento inyectable para articulaciones.',
                        costo: '$20.000' },
                ],
            }, {
                rut: '45678901-3',
                nombre: 'Ana Lucía Fernández',
                direccion: 'Av. Vitacura 3200, Vitacura',
                telefono: '+56 9 3322 1100',
                email: 'ana.fernandez@email.com',
                fechaRegistro: '2024-09-10',
                notas: 'Nueva cliente, derivada por recomendación.',
                mascotas: [
                    { id: 'm7', nombre: 'Copito', especie: 'Perro', raza: 'Caniche Toy', edad: '8 meses',
                        sexo: 'Macho', color: 'Blanco', peso: '3.2 kg', microchip: 'MC-2024-555' },
                ],
                tratamientos: [
                    { id: 't13', mascotaId: 'm7', fecha: '2025-05-18', descripcion: 'Primera vacuna y revisión',
                        profesional: 'Dr. Felipe Rojas', estado: 'completado',
                        detalles: 'Primera dosis de vacuna séxtuple. Cachorro sano y activo.',
                        costo: '$28.000' },
                ],
            }];

            /**
             * Busca cliente por RUT exacto.
             */
            function buscarCliente(rut) {
                const limpio = rut.replace(/[\s\.]+/g, '').toLowerCase();
                return clientes.find(c => c.rut.replace(/[\s\.]+/g, '').toLowerCase() === limpio) || null;
            }

            /**
             * Obtiene tratamientos de un cliente, opcionalmente filtrados por mascota.
             */
            function obtenerTratamientos(clienteRut, mascotaIdFiltro = null) {
                const cliente = buscarCliente(clienteRut);
                if (!cliente) return [];
                let tratamientos = [...cliente.tratamientos];
                if (mascotaIdFiltro && mascotaIdFiltro !== 'all') {
                    tratamientos = tratamientos.filter(t => t.mascotaId === mascotaIdFiltro);
                }
                return tratamientos;
            }

            /**
             * Obtiene una mascota por ID dentro de un cliente.
             */
            function obtenerMascota(clienteRut, mascotaId) {
                const cliente = buscarCliente(clienteRut);
                if (!cliente) return null;
                return cliente.mascotas.find(m => m.id === mascotaId) || null;
            }

            /**
             * Actualiza datos de un cliente.
             */
            function actualizarCliente(rut, nuevosDatos) {
                const cliente = buscarCliente(rut);
                if (!cliente) return false;
                Object.assign(cliente, nuevosDatos);
                return true;
            }

            /**
             * Actualiza datos de un tratamiento.
             */
            function actualizarTratamiento(clienteRut, tratamientoId, nuevosDatos) {
                const cliente = buscarCliente(clienteRut);
                if (!cliente) return false;
                const tratamiento = cliente.tratamientos.find(t => t.id === tratamientoId);
                if (!tratamiento) return false;
                Object.assign(tratamiento, nuevosDatos);
                return true;
            }

            /**
             * Crea un nuevo cliente con el RUT dado.
             */
            function crearCliente(datos) {
                const existe = buscarCliente(datos.rut);
                if (existe) return null;
                const nuevo = {
                    rut: datos.rut,
                    nombre: datos.nombre || '',
                    direccion: datos.direccion || '',
                    telefono: datos.telefono || '',
                    email: datos.email || '',
                    fechaRegistro: new Date().toISOString().split('T')[0],
                    notas: datos.notas || '',
                    mascotas: [],
                    tratamientos: [],
                };
                clientes.push(nuevo);
                return nuevo;
            }

            return {
                clientes,
                buscarCliente,
                obtenerTratamientos,
                obtenerMascota,
                actualizarCliente,
                actualizarTratamiento,
                crearCliente,
            };
        })();
