
import { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import './Reportes.css';

function Reportes({ pacientes = [], usuario }) {

  const [periodo, setPeriodo] = useState('30');

  // ==================================
  // FECHAS Y FILTROS
  // ==================================

  const fechaActual = new Date();
  fechaActual.setHours(0, 0, 0, 0);

  const rolUsuario = (
  usuario?.rol || usuario?.Tipo_Usuario || ""
).toLowerCase();

const tituloReporte = rolUsuario === "doctor"
  ? "Mis reportes"
  : "Reportes generales";

const descripcionReporte = rolUsuario === "doctor"
  ? "Consulta tus estadísticas y actividad de citas."
  : "Consulta las estadísticas generales de citas y pacientes de la clínica.";


// ==================================
// FILTRO SEGÚN EL ROL
// ==================================

const pacientesVisibles = useMemo(() => {

  if (rolUsuario === "doctor") {
    return pacientes.filter(
      paciente => paciente.Doctor_Auth_UID === usuario?.auth_uid
    );
  }

  return pacientes;

}, [pacientes, rolUsuario, usuario?.auth_uid]);

  const pacientesFiltrados = useMemo(() => {

    return pacientesVisibles.filter(paciente => {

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
// PACIENTES ATENDIDOS
// ==================================

    const pacientesAtendidos = new Set(
      pacientesFiltrados
        .filter(
          p => (p.Estatus || '').toLowerCase() === 'completado'
        )
        .map(p => p.id)
    ).size;

  // ==================================
  // GRÁFICA DE ACTIVIDAD
  // ==================================

  const datosGrafica = useMemo(() => {

    const cantidadDias = periodo === 'hoy'
      ? 1
      : periodo === '7'
        ? 7
        : 30;

      const fechasDisponibles = pacientesFiltrados
    .map(p => String(p.Fecha_Cita || '').slice(0, 10))
    .filter(Boolean)
    .sort();

    const fechaInicio = periodo === 'todos' && fechasDisponibles.length
      ? new Date(`${fechasDisponibles[0]}T00:00:00`)
      : new Date(fechaActual);

    const fechaFin = new Date(fechaActual);

    const cantidadDiasGrafica = periodo === 'todos' && fechasDisponibles.length
      ? Math.floor(
          (fechaFin.getTime() - fechaInicio.getTime()) /
          (1000 * 60 * 60 * 24)
        ) + 1
      : cantidadDias;

    const dias = Array.from(
        { length: Math.min(cantidadDiasGrafica, 365) },
      (_, indice) => {

        const fecha = new Date(fechaInicio);
          fecha.setDate(
            fecha.getDate() + indice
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

  }, [pacientesVisibles, periodo]);

  const maxCitas = Math.max(
    1,
    ...datosGrafica.map(d => d.total)
  );


  // ==================================
  // EXPORTAR A EXCEL
  // ==================================

  const exportarExcel = () => {

    const periodoTexto = {
      hoy: 'Hoy',
      '7': 'Últimos 7 días',
      '30': 'Últimos 30 días',
      todos: 'Todas las fechas'
    }[periodo];

    const fechaGeneracion = new Date().toLocaleString('es-MX');

    // Hoja de estadísticas
    const datosEstadisticas = [
      ['CLÍNICA INTEGRAL'],
      ['Reporte de actividad'],
      [],
      ['Periodo', periodoTexto],
      ['Tipo de reporte', tituloReporte],
      ['Fecha de generación', fechaGeneracion],
      [],
      ['ESTADÍSTICAS'],
      ['Indicador', 'Cantidad'],
      ['Total de citas', totalCitas],
      ['Pendientes', totalPendientes],
      ['Completadas', totalCompletadas],
      ['Canceladas', totalCanceladas],
      ['Pacientes atendidos', pacientesAtendidos],
      ['Porcentaje completadas', `${porcentajeCompletadas}%`]
    ];

    const hojaEstadisticas = XLSX.utils.aoa_to_sheet(
      datosEstadisticas
    );

    hojaEstadisticas['!cols'] = [
      { wch: 28 },
      { wch: 28 }
    ];

    // Hoja de detalle de citas
    const datosCitas = pacientesFiltrados.map(p => ({
      Paciente: `${p.name || ''} ${p.lastname || ''}`.trim(),
      'Doctor encargado': p.Doctor_Encargado || 'Sin asignar',
      Fecha: p.Fecha_Cita || '',
      Hora: p.Hora_Cita || '',
      Estatus: p.Estatus || 'Sin estatus'
    }));

    const hojaCitas = XLSX.utils.json_to_sheet(datosCitas);

    hojaCitas['!cols'] = [
      { wch: 30 },
      { wch: 28 },
      { wch: 16 },
      { wch: 14 },
      { wch: 18 }
    ];

    // Crear libro
    const libro = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
      libro,
      hojaEstadisticas,
      'Estadísticas'
    );

    XLSX.utils.book_append_sheet(
      libro,
      hojaCitas,
      'Detalle de citas'
    );

    // Descargar archivo
    XLSX.writeFile(
      libro,
      `Reporte_Clinica_Integral_${new Date().toISOString().slice(0, 10)}.xlsx`
    );

  };

  // ==================================
  // EXPORTAR A PDF
  // ==================================

  const exportarPDF = () => {

    const documento = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    });

    const periodoTexto = {
      hoy: 'Hoy',
      '7': 'Últimos 7 días',
      '30': 'Últimos 30 días',
      todos: 'Todas las fechas'
    }[periodo];

    const fechaGeneracion = new Date().toLocaleString('es-MX');

    // Encabezado
    documento.setFontSize(20);
    documento.setTextColor(55, 48, 120);
    documento.text('CLÍNICA INTEGRAL', 14, 18);

    documento.setFontSize(13);
    documento.setTextColor(70, 70, 70);
    documento.text(tituloReporte, 14, 27);

    documento.setFontSize(9);
    documento.text(`Periodo: ${periodoTexto}`, 14, 35);
    documento.text(`Generado: ${fechaGeneracion}`, 14, 41);

    // Estadísticas
    autoTable(documento, {
      startY: 48,
      head: [['Indicador', 'Cantidad']],
      body: [
        ['Total de citas', totalCitas],
        ['Pendientes', totalPendientes],
        ['Completadas', totalCompletadas],
        ['Canceladas', totalCanceladas],
        ['Pacientes atendidos', pacientesAtendidos],
        ['Porcentaje completadas', `${porcentajeCompletadas}%`]
      ],
      theme: 'grid',
      headStyles: {
        fillColor: [102, 88, 211]
      },
      styles: {
        fontSize: 9
      },
      tableWidth: 110
    });

    // Detalle de citas
    const filasCitas = pacientesFiltrados.map(p => [
      `${p.name || ''} ${p.lastname || ''}`.trim(),
      p.Doctor_Encargado || 'Sin asignar',
      p.Fecha_Cita || '',
      p.Hora_Cita || '',
      p.Estatus || 'Sin estatus'
    ]);

    const posicionTabla = documento.lastAutoTable.finalY + 10;

    documento.setFontSize(12);
    documento.setTextColor(40, 40, 40);
    documento.text('Detalle de citas', 14, posicionTabla);

    autoTable(documento, {
      startY: posicionTabla + 5,
      head: [[
        'Paciente',
        'Doctor encargado',
        'Fecha',
        'Hora',
        'Estatus'
      ]],
      body: filasCitas.length > 0
        ? filasCitas
        : [['Sin citas registradas', '', '', '', '']],
      theme: 'striped',
      headStyles: {
        fillColor: [102, 88, 211]
      },
      styles: {
        fontSize: 9,
        cellPadding: 3
      },
      margin: {
        left: 14,
        right: 14
      }
    });

    // Número de página
    const totalPaginas = documento.internal.getNumberOfPages();

    for (let pagina = 1; pagina <= totalPaginas; pagina++) {

      documento.setPage(pagina);
      documento.setFontSize(8);
      documento.setTextColor(120, 120, 120);

      documento.text(
        `Clínica Integral | Página ${pagina} de ${totalPaginas}`,
        14,
        documento.internal.pageSize.getHeight() - 8
      );

    }

    documento.save(
      `Reporte_Clinica_Integral_${new Date().toISOString().slice(0, 10)}.pdf`
    );

  };


  // ==================================
  // INTERFAZ
  // ==================================

  return (

    <section className="reportes">

      {/* ENCABEZADO */}

      <div className="reportes-encabezado">
        <div>
          <h2>{tituloReporte}</h2>
          <p>{descripcionReporte}</p>
        </div>

        <div className="reportes-controles">
          <div className="reportes-filtro">
            <label htmlFor="periodo-reportes">Periodo:</label>

            <select
              id="periodo-reportes"
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value)}
            >
              <option value="hoy">Hoy</option>
              <option value="7">Últimos 7 días</option>
              <option value="30">Últimos 30 días</option>
              <option value="todos">Todas las fechas</option>
            </select>
          </div>

          <div className="reportes-exportar">
            <button
              type="button"
              className="btn-exportar excel"
              onClick={exportarExcel}
            >
              <span>↓</span> Exportar Excel
            </button>

            <button
              type="button"
              className="btn-exportar pdf"
              onClick={exportarPDF}
            >
              <span>↓</span> Exportar PDF
            </button>
          </div>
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
        
        <div className="reporte-tarjeta">
          <div className="reporte-icono morado">♙</div>
          <div>
            <span>Pacientes atendidos</span>
            <strong>{pacientesAtendidos}</strong>
          </div>
        </div>

      </div>

      {/* GRÁFICA */}

      <div className="reportes-panel">

        <div className="reportes-panel-titulo">
          <div>
            <h3>Actividad de citas</h3>
            <p>
              {rolUsuario === "doctor"
                ? "Comportamiento de tus citas durante el periodo seleccionado."
                : "Comportamiento de las citas de la clínica durante el periodo seleccionado."}
            </p>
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
            <p>
              {rolUsuario === "doctor"
                ? "Distribución de tus citas por estatus."
                : "Distribución de las citas de la clínica por estatus."}
            </p>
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
