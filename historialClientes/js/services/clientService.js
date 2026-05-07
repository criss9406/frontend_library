const ClientService = (() => {
    function formatRut(rut) {
        const limpio = rut.replace(/[^0-9kK]/g, '');
        if (limpio.length < 2) return rut;
        const dv = limpio.slice(-1);
        const cuerpo = limpio.slice(0, -1);
        let formateado = '';
        for (let i = cuerpo.length - 1, count = 0; i >= 0; i--, count++) {
            if (count > 0 && count % 3 === 0) formateado = '.' + formateado;
            formateado = cuerpo[i] + formateado;
        }
        return formateado + '-' + dv;
    }

    function validateRut(rut) {
        if (!rut) return false;
        const valor = rut.replace(/[^0-9kK]/gi, '');
        if (valor.length < 2) return false;
        
        const cuerpo = valor.slice(0, -1);
        let dv = valor.slice(-1).toLowerCase();
        
        let suma = 0;
        let multiplo = 2;
        
        for (let i = 1; i <= cuerpo.length; i++) {
            let index = multiplo * parseInt(cuerpo.charAt(cuerpo.length - i));
            suma = suma + index;
            if (multiplo < 7) { multiplo = multiplo + 1; } else { multiplo = 2; }
        }
        
        let dvEsperado = 11 - (suma % 11);
        dvEsperado = (dvEsperado === 11) ? 0 : (dvEsperado === 10) ? 'k' : dvEsperado;
        
        return dv.toString() === dvEsperado.toString();
    }

    function searchClient(rut) {
        return MockData.buscarCliente(rut);
    }

    function createClient(datos) {
        return MockData.crearCliente(datos);
    }

    function updateClient(rut, datos) {
        return MockData.actualizarCliente(rut, datos);
    }

    function updateTreatment(rut, tratamientoId, datos) {
        return MockData.actualizarTratamiento(rut, tratamientoId, datos);
    }

    function getTreatments(rut, petFilter, search, filterFecha, filterEstado) {
        let tratamientos = MockData.obtenerTratamientos(rut, petFilter);

        // Búsqueda
        if (search && search.trim()) {
            const q = search.toLowerCase();
            tratamientos = tratamientos.filter(t =>
                t.descripcion.toLowerCase().includes(q) ||
                t.profesional.toLowerCase().includes(q) ||
                t.estado.toLowerCase().includes(q) ||
                t.detalles.toLowerCase().includes(q)
            );
        }

        // Filtro por fecha
        if (filterFecha && filterFecha !== 'all') {
            tratamientos = tratamientos.filter(t => t.fecha === filterFecha);
        }

        // Filtro por estado
        if (filterEstado && filterEstado !== 'all') {
            tratamientos = tratamientos.filter(t => t.estado === filterEstado);
        }

        // Ordenamiento por defecto (fecha desc)
        tratamientos.sort((a, b) => b.fecha.localeCompare(a.fecha));

        return tratamientos;
    }

    function getPet(rut, petId) {
        return MockData.obtenerMascota(rut, petId);
    }

    return {
        formatRut,
        validateRut,
        searchClient,
        createClient,
        updateClient,
        updateTreatment,
        getTreatments,
        getPet
    };
})();
