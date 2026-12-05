
import { useMemo, useState } from 'react';
import './Reportes.css';

function Reportes({ pacientes = [] }) {

  const [periodo, setPeriodo] = useState('30');

  // ==================================
  // FECHAS Y FILTROS
  // ==================================

  const fechaActual = new Date();
  fechaActual.setHours(0, 0, 0, 0);

  const pacientesFiltrados = useMemo(() => {

    return pacientes.filter(paciente => {

      const fechaTexto = String(paciente.Fecha_Cita || '').slice(0, 10);

      if (!fechaTexto) return false;

      if (periodo === 'todos') return true;

      const fechaCita = new Date(`${fechaTexto}T00:00:00`);

      if (Number.isNaN(fechaCita.getTime())) return false;

      const diferenciaDias = Math.floor(
        (fechaActual.getTime() - fechaCita.getTime()) /
        (1000 * 60 * 60 * 24)
      );

      if (periodo === 'hoy') {
        return fechaTexto === [
          fechaActual.getFullYear(),
          String(fechaActual.getMonth() + 1).padStart(2, '0'),
          String(fechaActual.getDate()).padStart(2, '0')
        ].join('-');
      }

      if (periodo === '7') {
        return diferenciaDias >= 0 && diferenciaDias < 7;
      }

      if (periodo === '30') {
        return diferenciaDias >= 0 && diferenciaDias < 30;
      }

      return true;

    });

  }, [pacientes, periodo]);

  // ==================================
  // ESTADÍSTICAS
  // ==================================

  const totalCitas = pacientesFiltrados.length;

  const totalPendientes = pacientesFiltrados.filter(
    p => (p.Estatus || '').toLowerCase() === 'pendiente'
  ).length;

  const totalCompletadas = pacientesFiltrados.filter(
    p => (p.Estatus || '').toLowerCase() === 'completado'
  ).length;

  const totalCanceladas = pacientesFiltrados.filter(
    p => (p.Estatus || '').toLowerCase() === 'cancelado'
  ).length;

  const porcentajeCompletadas = totalCitas
    ? Math.round((totalCompletadas / totalCitas) * 100)
    : 0;

  // ==================================
  // GRÁFICA DE ACTIVIDAD
  // ==================================

  const datosGrafica = useMemo(() => {

    const cantidadDias = periodo === 'hoy'
      ? 1
      : periodo === '7'
        ? 7
        : periodo === 'todos'
          ? 30
          : 30;

    const dias = Array.from(
      { length: cantidadDias },
      (_, indice) => {

        const fecha = new Date(fechaActual);

        fecha.setDate(
          fecha.getDate() - (cantidadDias - 1 - indice)
        );

        const anio = fecha.getFullYear();
        const mes = String(fecha.getMonth() + 1).padStart(2, '0');
        const dia = String(fecha.getDate()).padStart(2, '0');

        const fechaTexto = `${anio}-${mes}-${dia}`;

        const citasDia = pacientesFiltrados.filter(
          p => String(p.Fecha_Cita || '').slice(0, 10) === fechaTexto
        );

        return {
          fecha: fechaTexto,
          etiqueta: fecha.toLocaleDateString('es-MX', {
            day: '2-digit',
            month: 'short'
          }),
          total: citasDia.length,
          completadas: citasDia.filter(
            p => (p.Estatus || '').toLowerCase() === 'completado'
          ).length,
          pendientes: citasDia.filter(
            p => (p.Estatus || '').toLowerCase() === 'pendiente'
          ).length,
          canceladas: citasDia.filter(
            p => (p.Estatus || '').toLowerCase() === 'cancelado'
          ).length
        };

      }
    );

    return dias;

  }, [pacientesFiltrados, periodo]);

  const maxCitas = Math.max(
    1,
    ...datosGrafica.map(d => d.total)
  );

  // ==================================
  // INTERFAZ
  // ==================================

  return (

    <section className="reportes">

      {/* ENCABEZADO */}

      <div className="reportes-encabezado">

        <div>
          <h2>Mis reportes</h2>
          <p>
            Consulta tus estadísticas y actividad de citas.
          </p>
        </div>

        <div className="reportes-filtro">

          <label htmlFor="periodo-reportes">
            Periodo:
          </label>

          <select
            id="periodo-reportes"
            value={periodo}
            onChange={e => setPeriodo(e.target.value)}
          >
            <option value="hoy">Hoy</option>
            <option value="7">Últimos 7 días</option>
            <option value="30">Últimos 30 días</option>
            <option value="todos">Todas las fechas</option>
          </select>

        </div>

      </div>

      {/* TARJETAS */}

      <div className="reportes-tarjetas">

        <div className="reporte-tarjeta">
          <div className="reporte-icono azul">▤</div>
          <div>
            <span>Total de citas</span>
            <strong>{totalCitas}</strong>
          </div>
        </div>

        <div className="reporte-tarjeta">
          <div className="reporte-icono naranja">◷</div>
          <div>
            <span>Pendientes</span>
            <strong>{totalPendientes}</strong>
          </div>
        </div>

        <div className="reporte-tarjeta">
          <div className="reporte-icono verde">✓</div>
          <div>
            <span>Completadas</span>
            <strong>{totalCompletadas}</strong>
          </div>
        </div>

        <div className="reporte-tarjeta">
          <div className="reporte-icono rojo">×</div>
          <div>
            <span>Canceladas</span>
            <strong>{totalCanceladas}</strong>
          </div>
        </div>

      </div>

      {/* GRÁFICA */}

      <div className="reportes-panel">

        <div className="reportes-panel-titulo">
          <div>
            <h3>Actividad de citas</h3>
            <p>Comportamiento de tus citas durante el periodo seleccionado.</p>
          </div>
        </div>

        {totalCitas === 0 ? (

          <div className="reportes-vacio">
            No hay citas registradas para este periodo.
          </div>

        ) : (

          <>

            <div className="reportes-leyenda">
              <span><i className="leyenda-pendiente"></i>Pendientes</span>
              <span><i className="leyenda-completada"></i>Completadas</span>
              <span><i className="leyenda-cancelada"></i>Canceladas</span>
            </div>

            <div className="reportes-grafica">

              {datosGrafica.map(dia => (

                <div className="reporte-dia" key={dia.fecha}>

                  <div className="reporte-barras">

                    <div
                      className="reporte-barra pendiente"
                      style={{
                        height: `${(dia.pendientes / maxCitas) * 150}px`
                      }}
                      title={`Pendientes: ${dia.pendientes}`}
                    />

                    <div
                      className="reporte-barra completada"
                      style={{
                        height: `${(dia.completadas / maxCitas) * 150}px`
                      }}
                      title={`Completadas: ${dia.completadas}`}
                    />

                    <div
                      className="reporte-barra cancelada"
                      style={{
                        height: `${(dia.canceladas / maxCitas) * 150}px`
                      }}
                      title={`Canceladas: ${dia.canceladas}`}
                    />

                  </div>

                  <strong>{dia.total}</strong>
                  <span>{dia.etiqueta}</span>

                </div>

              ))}

            </div>

          </>

        )}

      </div>

      {/* RESUMEN */}

      <div className="reportes-panel">

        <div className="reportes-panel-titulo">
          <div>
            <h3>Resumen de actividad</h3>
            <p>Distribución de tus citas por estatus.</p>
          </div>
        </div>

        <div className="reportes-resumen">

          <div className="resumen-progreso">

            <div className="resumen-progreso-texto">
              <span>Porcentaje de citas completadas</span>
              <strong>{porcentajeCompletadas}%</strong>
            </div>

            <div className="resumen-barra">
              <div
                className="resumen-barra-valor"
                style={{ width: `${porcentajeCompletadas}%` }}
              />
            </div>

          </div>

          <div className="resumen-detalle">

            <div>
              <span className="punto-pendiente"></span>
              Pendientes
              <strong>{totalPendientes}</strong>
            </div>

            <div>
              <span className="punto-completada"></span>
              Completadas
              <strong>{totalCompletadas}</strong>
            </div>

            <div>
              <span className="punto-cancelada"></span>
              Canceladas
              <strong>{totalCanceladas}</strong>
            </div>

          </div>

        </div>

      </div>

    </section>

  );

}

export default Reportes;
