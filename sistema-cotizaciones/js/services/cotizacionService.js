// ============ FILTROS ============
function filtrarDashboard(cotizaciones, filtros) {
    const { dashPeriodo, dashMes, dashEstado, dashCliente } = filtros;
    return cotizaciones.filter(cot => {
        const f = new Date(cot.fecha_creacion);
        if (dashPeriodo !== 'todos' && f.getFullYear().toString() !== dashPeriodo) return false;
        if (dashMes !== 'todos' && f.getMonth() !== parseInt(dashMes)) return false;
        if (dashEstado !== 'todos' && cot.estado !== dashEstado) return false;
        if (dashCliente !== 'todos' && cot.cliente_id !== parseInt(dashCliente)) return false;
        return true;
    });
}

function filtrarTabla(cotizaciones, filtros) {
    const { cotEstado, cotCliente, cotResponsable, cotFechaDesde, cotFechaHasta, cotBusqueda } = filtros;
    return cotizaciones.filter(cot => {
        if (cotEstado !== 'todos' && cot.estado !== cotEstado) return false;
        if (cotCliente !== 'todos' && cot.cliente_id !== parseInt(cotCliente)) return false;
        if (cotResponsable !== 'todos' && cot.responsable_id !== parseInt(cotResponsable)) return false;
        if (cotFechaDesde && cot.fecha_creacion < cotFechaDesde) return false;
        if (cotFechaHasta && cot.fecha_creacion > cotFechaHasta) return false;
        if (cotBusqueda) {
            const b = cotBusqueda;
            if (!(
                cot.id.toString().includes(b) ||
                cot.cliente_nombre.toLowerCase().includes(b) ||
                cot.descripcion.toLowerCase().includes(b) ||
                `v${cot.version_num} ${cot.version_texto}`.toLowerCase().includes(b) ||
                cot.responsable_nombre.toLowerCase().includes(b)
            )) return false;
        }
        return true;
    });
}

// ============ MÉTRICAS ============
function calcularMetricas(cotizaciones) {
    const total = cotizaciones.length;
    const monto = cotizaciones.reduce((s, c) => s + c.monto, 0);
    const grupos = {};
    cotizaciones.forEach(c => {
        const k = `${c.cliente_id}-${c.descripcion}`;
        if (!grupos[k] || c.version_num > grupos[k].version_num) grupos[k] = c;
    });
    const versiones = Object.keys(grupos).length;
    const aprobadas = cotizaciones.filter(c => c.estado === 'aprobada').length;
    const tasaAprobacion = total > 0 ? Math.round((aprobadas / total) * 100) + '%' : '0%';
    return { total, monto, versiones, tasaAprobacion };
}

// ============ CÁLCULO DE COSTOS ============
function calcularSubtotal(items, tipo) {
    return items.reduce((sum, item) => {
        if (tipo === 'personal') return sum + (item.costoHH * item.cantidadHH);
        return sum + (item.costoUnit * item.cantidad * (1 + item.recargo / 100));
    }, 0);
}

function calcularCostoTotal(costos) {
    return (
        calcularSubtotal(costos.insumos, 'insumos') +
        calcularSubtotal(costos.personal, 'personal') +
        calcularSubtotal(costos.otros, 'otros')
    );
}

function calcularPrecioCliente(totalCostos, margen) {
    return totalCostos * (1 + margen / 100);
}

// ============ CRUD ============
function crearCotizacion(datos, cotizaciones, clientes, responsables) {
    const cl = clientes.find(c => c.id === datos.cliente_id);
    const resp = responsables.find(r => r.id === datos.responsable_id);
    const nId = Math.max(...cotizaciones.map(c => c.id), 0) + 1;
    const nueva = {
        id: nId,
        ...datos,
        cliente_nombre: cl?.nombre || '',
        responsable_nombre: resp?.nombre || '',
        detalle: datos.detalle ?? null,
    };
    cotizaciones.push(nueva);
    return nueva;
}

function actualizarCotizacion(id, datos, cotizaciones, clientes, responsables) {
    const idx = cotizaciones.findIndex(c => c.id === id);
    if (idx < 0) return null;
    const cl = clientes.find(c => c.id === datos.cliente_id);
    const resp = responsables.find(r => r.id === datos.responsable_id);
    cotizaciones[idx] = {
        ...cotizaciones[idx],
        ...datos,
        cliente_nombre: cl?.nombre || '',
        responsable_nombre: resp?.nombre || '',
    };
    return cotizaciones[idx];
}

// ============ UTILIDADES ============
function formatearFecha(f) {
    if (!f) return '-';
    const p = f.split('-');
    return `${p[2]}/${p[1]}/${p[0]}`;
}

function debounce(fn, d) {
    let t;
    return (...a) => { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), d); };
}
