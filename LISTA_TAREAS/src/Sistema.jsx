
import { useState, useEffect } from 'react';
import { supabase } from '../utils/supabase.ts';
import Usuarios from './components/Usuarios.jsx';
import DetalleConsulta from './components/DetalleConsulta.jsx';
import './App.css';

const horariosCita = [
  '10:00', '11:00', '12:00', '13:00',
  '14:00', '15:00', '16:00', '17:00',
  '18:00', '19:00', '20:00', '21:00'
];

const formatearHora = (hora) => {
  if (!hora) return '';

  const [horas, minutos] = hora.split(':');

  const h = Number(horas);
  const periodo = h >= 12 ? 'PM' : 'AM';
  const hora12 = h % 12 || 12;

  return `${String(hora12).padStart(2, '0')}:${minutos} ${periodo}`;
};

function Sistema({ usuario, cerrarSesion }) {

  const [pacientes, setPacientes] = useState([]);
  const [doctores, setDoctores] = useState([]);

  const [vista, setVista] = useState("pacientes");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);

  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [doctorEncargado, setDoctorEncargado] = useState("");
  const [fechaCita, setFechaCita] = useState("");
  const [horaCita, setHoraCita] = useState("");

  const [horariosOcupados, setHorariosOcupados] = useState([]);

  const [cargandoHorarios, setCargandoHorarios] = useState(false);
  const [errorHorarios, setErrorHorarios] = useState("");

  const [idEditar, setIdEditar] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [pestanaPacientes, setPestanaPacientes] = useState("pendientes");
  const [cancelandoId, setCancelandoId] = useState(null);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState(null);

  const rol = (
    usuario.rol || usuario.Tipo_Usuario || ""
  ).toLowerCase();

  const rolUsuario = (
    usuario.rol || usuario.Tipo_Usuario || ""
  ).toLowerCase();

  const nombreUsuario = usuario.nombre || usuario.Nombre || "";


  // Abrir CONSULTA de paciente seleccionado
  const abrirConsulta = (paciente) => {
    if (paciente.Estatus?.toLowerCase() !== "pendiente") {
    return;
  }
  setPacienteSeleccionado(paciente);
};

  // ==================================
  // CONSULTAR PACIENTES
  // ==================================

  const obtenerPacientes = async () => {

    setCargando(true);
    setError("");

    let consulta = supabase
      .from('todos')
      .select('*')
      .order('Fecha_Cita', { ascending: false })
      .order('created_at', { ascending: false });

    if (rol === 'doctor') {
      consulta = consulta.eq(
        'Doctor_Encargado',
        nombreUsuario
      );
    }

    const { data, error } = await consulta;

    if (error) {

      console.error("Error consultando pacientes:", error);
      setError(error.message);
      setPacientes([]);

    } else {

      setPacientes(data || []);

    }

    setCargando(false);

  };

  // ==================================
  // CONSULTAR DOCTORES
  // ==================================

  const obtenerDoctores = async () => {

    const { data, error } = await supabase
      .from('Usuarios')
      .select('Nombre, Apellido')
      .eq('Tipo_Usuario', 'Doctor')
      .order('Nombre');

    if (error) {

      console.error("Error consultando doctores:", error);
      setError("No se pudieron cargar los doctores: " + error.message);

    } else {

      setDoctores(data || []);

    }

  };

  // ==================================
  // CONSULTAR HORARIOS OCUPADOS
  // ==================================

  useEffect(() => {

    let activo = true;

    const obtenerHorariosOcupados = async () => {

      if (!mostrarFormulario || !doctorEncargado || !fechaCita) {

        setHorariosOcupados([]);
        setHoraCita('');
        return;

      }

      setCargandoHorarios(true);
      setErrorHorarios('');

      const { data, error } = await supabase
        .from('todos')
        .select('id, Hora_Cita, Estatus')
        .eq('Doctor_Encargado', doctorEncargado)
        .eq('Fecha_Cita', fechaCita)
        .not('Hora_Cita', 'is', null);

      if (!activo) return;

      if (error) {

        console.error("Error consultando horarios:", error);
        setErrorHorarios(
          "No se pudieron consultar los horarios disponibles: " + error.message
        );

        setHorariosOcupados([]);

      } else {

        const ocupados = (data || [])
          .filter(p => {
            const estado = (p.Estatus || '').toLowerCase();

            // Las citas canceladas liberan su horario
            if (estado === 'cancelado') return false;

            // Al editar, no contamos la propia cita como ocupada
            if (idEditar !== null && p.id === idEditar) return false;

            return true;
          })
          .map(p => p.Hora_Cita?.slice(0, 5))
          .filter(Boolean);

        setHorariosOcupados(ocupados);

      }

      setCargandoHorarios(false);

    };

    obtenerHorariosOcupados();

    return () => {
      activo = false;
    };

  }, [
    mostrarFormulario,
    doctorEncargado,
    fechaCita,
    idEditar
  ]);

  // ==================================
  // CARGA INICIAL
  // ==================================

  useEffect(() => {

    obtenerPacientes();

    if (rol === 'admin' || rol === 'recepcion') {
      obtenerDoctores();
    }

  }, [usuario.auth_uid, rol]);

  // ==================================
  // LIMPIAR FORMULARIO
  // ==================================

  const limpiarFormulario = () => {

    setNombre("");
    setApellido("");
    setDoctorEncargado("");
    setFechaCita("");
    setHoraCita("");

    setHorariosOcupados([]);
    setErrorHorarios("");

    setIdEditar(null);

  };

  // ==================================
  // NUEVO PACIENTE
  // ==================================

  const nuevoPaciente = () => {

    limpiarFormulario();
    setError("");
    setMostrarFormulario(true);

  };

  // ==================================
  // EDITAR PACIENTE
  // ==================================

  const editarPaciente = (paciente) => {

    setNombre(paciente.name || "");
    setApellido(paciente.lastname || "");
    setDoctorEncargado(paciente.Doctor_Encargado || "");
    setFechaCita(paciente.Fecha_Cita || "");
    setHoraCita(paciente.Hora_Cita?.slice(0, 5) || '');

    setIdEditar(paciente.id);

    setError("");
    setErrorHorarios("");
    setMostrarFormulario(true);

  };

  // ==================================
  // CAMBIAR DOCTOR
  // ==================================

  const cambiarDoctor = (e) => {

    setDoctorEncargado(e.target.value);
    setHoraCita('');

  };

  // ==================================
  // CAMBIAR FECHA
  // ==================================

  const cambiarFecha = (e) => {

    setFechaCita(e.target.value);
    setHoraCita('');

  };

  // ==================================
  // GUARDAR PACIENTE
  // ==================================

  const guardarPaciente = async (e) => {

    e.preventDefault();

    if (
      !nombre.trim() ||
      !apellido.trim() ||
      !doctorEncargado ||
      !fechaCita ||
      !horaCita
    ) {

      setError("Completa todos los campos y selecciona un horario.");
      return;

    }

    setError("");

    const paciente = {
      name: nombre.trim(),
      lastname: apellido.trim(),
      Doctor_Encargado: doctorEncargado,
      Fecha_Cita: fechaCita,
      Hora_Cita: horaCita
    };

    let resultado;

    if (idEditar !== null) {

      resultado = await supabase
        .from('todos')
        .update(paciente)
        .eq('id', idEditar)
        .select();

    } else {

      resultado = await supabase
        .from('todos')
        .insert([{
          ...paciente,
          Estatus: 'Pendiente'
        }])
        .select();

    }

    if (resultado.error) {

      console.error("Error al guardar:", resultado.error);

      if (resultado.error.code === '23505') {

        setError(
          "Ese horario acaba de ser reservado. Selecciona otro horario disponible."
        );

        // Volver a consultar disponibilidad
        setFechaCita(fechaCita);

      } else {

        setError("No se pudo guardar: " + resultado.error.message);

      }

      return;

    }

    limpiarFormulario();
    setMostrarFormulario(false);

    await obtenerPacientes();

  };

  // ==================================
  // ELIMINAR PACIENTE
  // ==================================

  const eliminarPaciente = async (id) => {

    const confirmar = window.confirm(
      "¿Deseas eliminar este paciente?"
    );

    if (!confirmar) return;

    const { error } = await supabase
      .from('todos')
      .delete()
      .eq('id', id);

    if (error) {

      setError(error.message);

    } else {

      await obtenerPacientes();

    }

  };

  // ==================================
// CANCELAR REGISTRO DE PACIENTE
// ==================================

const cancelarPaciente = async (paciente) => {

  const confirmar = window.confirm(
    `¿Estás seguro de cancelar el registro de ${paciente.name} ${paciente.lastname}?`
  );

  if (!confirmar) return;

  setCancelandoId(paciente.id);
  setError("");

  const { error } = await supabase
    .from('todos')
    .update({
      Estatus: 'Cancelado'
    })
    .eq('id', paciente.id)
    .eq('Estatus', 'Pendiente');

  if (error) {

    console.error("Error al cancelar registro:", error);
    setError("No se pudo cancelar el registro: " + error.message);

  } else {

    await obtenerPacientes();

  }

  setCancelandoId(null);

};

  // ==================================
// FILTRAR PACIENTES POR PESTAÑA
// ==================================

const pacientesFiltrados = pacientes.filter(p => {

  const estado = (p.Estatus || "").toLowerCase();

  // Pestaña pendientes
  if (pestanaPacientes === "pendientes" && estado !== "pendiente") {
    return false;
  }

  // Pestaña todos: completados y cancelados
  if (
    pestanaPacientes === "todos" &&
    estado !== "completado" &&
    estado !== "cancelado"
  ) {
    return false;
  }

  // Búsqueda
  const texto = busqueda.toLowerCase();

  return (
    (p.name || "").toLowerCase().includes(texto) ||
    (p.lastname || "").toLowerCase().includes(texto) ||
    (p.Doctor_Encargado || "").toLowerCase().includes(texto)
  );

});

  if (pacienteSeleccionado) {
  return (
    <DetalleConsulta
      paciente={pacienteSeleccionado}
      usuario={usuario}
      onVolver={() => setPacienteSeleccionado(null)}
      onActualizar={obtenerPacientes}
    />
  );
}

  // ==================================
  // INTERFAZ
  // ==================================

  return (

    <div className="sistema">

      <header className="topbar">

        <div className="marca">
          <img
            className="imgSistema"
            src="./src/img/LogoBanner.png"
            alt="Icono de salud"
          />
          <div className="marca-texto"></div>
        </div>

        <div className="usuario-info">

          <div className="avatar">
            {nombreUsuario.charAt(0).toUpperCase()}
          </div>

          <div className="usuario-datos">
            <strong>{nombreUsuario}</strong>
            <span>{rolUsuario.toUpperCase()}</span>
          </div>

          <button className="btn-salir" onClick={cerrarSesion}>
            Cerrar sesión
          </button>

        </div>

      </header>

      <main className="contenido">

        <div className="bienvenida">
          <div>
            <h1>Panel de control</h1>
            <p>
              Bienvenido, {nombreUsuario}. Administra los registros de pacientes.
            </p>
          </div>
        </div>

        <nav className="menu">

          <button
            className={vista === "pacientes" ? "menu-activo" : ""}
            onClick={() => {
              setVista("pacientes");
              setMostrarFormulario(false);
              limpiarFormulario();
            }}
          >
            <span>▤</span> Pacientes
          </button>

          {rolUsuario === "admin" && (

            <button
              className={vista === "usuarios" ? "menu-activo" : ""}
              onClick={() => {
                setVista("usuarios");
                setMostrarFormulario(false);
                limpiarFormulario();
              }}
            >
              <span>♙</span> Usuarios
            </button>

          )}

        </nav>

        {/* VISTA PACIENTES */}

        {vista === "pacientes" && (

          <section className="panel">

            <div className="panel-titulo">

              <div>
                <h2>Listado de pacientes</h2>
                <p>Consulta y administra los registros de pacientes.</p>
              </div>

              {(rolUsuario === "admin" || rolUsuario === "recepcion") && (

                <button
                  className="btn-agregar"
                  onClick={nuevoPaciente}
                >
                  + Nuevo paciente
                </button>

              )}

            </div>
          
          {/* //Barra de búsqueda */}
            <div className="barra-busqueda">
              <span>⌕</span>
              <input
                placeholder="Buscar por nombre o doctor..."
                value={busqueda}
                onChange={e => setBusqueda(e.target.value)}
              />
            </div>

              {/* PESTAÑAS */}
              <div className="pestanas-pacientes">

                <button
                  type="button"
                  className={
                    pestanaPacientes === "pendientes"
                      ? "pestana-paciente activa"
                      : "pestana-paciente"
                  }
                  onClick={() => setPestanaPacientes("pendientes")}
                >
                  Pendientes
                  <span>
                    {pacientes.filter(
                      p => p.Estatus?.toLowerCase() === "pendiente"
                    ).length}
                  </span>
                </button>

                <button
                  type="button"
                  className={
                    pestanaPacientes === "todos"
                      ? "pestana-paciente activa"
                      : "pestana-paciente"
                  }
                  onClick={() => setPestanaPacientes("todos")}
                >
                  Todos
                </button>

              </div>


            {error && (
              <div className="mensaje-error">{error}</div>
            )}

            {cargando ? (

              <div className="cargando">
                Cargando pacientes...
              </div>

            ) : (

              <div className="tabla-contenedor">
                <table className="tabla-pacientes">
                  <thead>
                    <tr>
                      <th>Paciente</th>
                      <th>Doctor encargado</th>
                      <th>Estatus</th>
                      <th>Fecha de cita</th>
                      <th>Hora</th>

                      {pestanaPacientes === "pendientes" &&
                        ["admin", "recepcion"].includes(rolUsuario) && (
                          <th>Acciones</th>
                        )}

                      {pestanaPacientes === "pendientes" &&
                        ["admin", "recepcion", "doctor"].includes(rolUsuario) && (
                          <th>Cancelar</th>
                        )}
                    </tr>
                  </thead>
                  <tbody>

                    {pacientesFiltrados.map(p => (

                      <tr key={p.id}>

                        <td>
                          <div className="paciente-celda">

                            <div className="paciente-avatar">
                              {p.name.charAt(0).toUpperCase()}
                            </div>

                            <div>
                              {pestanaPacientes === "pendientes" ? (

                                <button
                                  type="button"
                                  className="btn-nombre-paciente"
                                  onClick={() => abrirConsulta(p)}
                                >
                                  {p.name} {p.lastname}
                                </button>

                              ) : (

                                <strong>
                                  {p.name} {p.lastname}
                                </strong>

                              )}

                            </div>

                          </div>
                        </td>

                        <td>{p.Doctor_Encargado}</td>

                        <td>
                          <span className={`estatus ${
                            p.Estatus?.toLowerCase() === "pendiente"
                              ? "pendiente"
                              : p.Estatus?.toLowerCase() === "completado"
                                ? "completado"
                                : "cancelado"
                          }`}>
                            {p.Estatus}
                          </span>
                        </td>

                        <td>
                          {p.Fecha_Cita
                            ? new Date(
                                p.Fecha_Cita + "T00:00:00"
                              ).toLocaleDateString("es-MX")
                            : "Sin fecha"}
                        </td>

                        <td>
                          {p.Hora_Cita
                            ? formatearHora(p.Hora_Cita.slice(0, 5))
                            : "Sin horario"}
                        </td>

                        {(pestanaPacientes === "pendientes" && rolUsuario === "admin" || pestanaPacientes === "pendientes" && rolUsuario === "recepcion") && (

                          <td>
                            <div className="acciones">

                              <button
                                className="btn-editar"
                                onClick={() => editarPaciente(p)}
                              >
                                Editar
                              </button>

                              <button
                                className="btn-eliminar"
                                onClick={() => eliminarPaciente(p.id)}
                              >
                                Eliminar
                              </button>

                            </div>
                          </td>
                        
                        )}
                          <td>
                            {p.Estatus?.toLowerCase() === "pendiente" && (
                              <button
                                type="button"
                                className="btn-cancelar-registro"
                                onClick={() => cancelarPaciente(p)}
                                disabled={cancelandoId === p.id}
                              >
                                {cancelandoId === p.id ? "Cancelando..." : "Cancelar"}
                              </button>
                            )}
                          </td>
                      </tr>

                    ))}

                    {pacientesFiltrados.length === 0 && (

                      <tr>
                        <td
                          colSpan={
                            rolUsuario === "admin" || rolUsuario === "recepcion"
                              ? 7 : 5
                          }
                          className="sin-resultados"
                        >
                          No se encontraron pacientes.
                        </td>
                      </tr>

                    )}

                  </tbody>

                </table>

              </div>

            )}

          </section>

        )}

        {/* VISTA USUARIOS */}

        {vista === "usuarios" && usuario.rol === 'admin' && (
          <Usuarios />
        )}

      </main>

      {/* MODAL AGREGAR / EDITAR */}

      {mostrarFormulario && (

        <div
          className="modal-fondo"
          onClick={() => {
            limpiarFormulario();
            setMostrarFormulario(false);
            setError("");
          }}
        >

          <div
            className="modal-contenido"
            onClick={e => e.stopPropagation()}
          >

            <div className="modal-header">

              <div>
                <h2>
                  {idEditar !== null
                    ? "Editar paciente"
                    : "Nuevo paciente"}
                </h2>

                <p>
                  {idEditar !== null
                    ? "Modifica los datos del paciente."
                    : "Completa la información para registrar un paciente."}
                </p>
              </div>

              <button
                type="button"
                className="modal-cerrar"
                onClick={() => {
                  limpiarFormulario();
                  setMostrarFormulario(false);
                  setError("");
                }}
              >
                ×
              </button>

            </div>

            <form onSubmit={guardarPaciente}>

              <div className="campo">
                <label>Nombre</label>
                <input
                  type="text"
                  placeholder="Nombre del paciente"
                  value={nombre}
                  onChange={e => setNombre(e.target.value)}
                  required
                />
              </div>

              <div className="campo">
                <label>Apellido</label>
                <input
                  type="text"
                  placeholder="Apellido del paciente"
                  value={apellido}
                  onChange={e => setApellido(e.target.value)}
                  required
                />
              </div>

              <div className="campo">
                <label>Doctor encargado</label>

                <select
                  value={doctorEncargado}
                  onChange={cambiarDoctor}
                  required
                >
                  <option value="">
                    Seleccionar doctor
                  </option>

                  {doctores.map((doctor, index) => (

                    <option
                      key={index}
                      value={doctor.Nombre}
                    >
                      {doctor.Nombre} {doctor.Apellido}
                    </option>

                  ))}

                </select>
              </div>

              <div className="campo">
                <label>Fecha de cita</label>

                <input
                  type="date"
                  value={fechaCita}
                  onChange={cambiarFecha}
                  required
                />
              </div>

              {/* HORARIOS DISPONIBLES */}

              {doctorEncargado && fechaCita && (

                <div className="campo">

                  <label>Seleccionar horario de cita</label>

                  {cargandoHorarios ? (

                    <p className="horarios-mensaje">
                      Consultando horarios disponibles...
                    </p>

                  ) : errorHorarios ? (

                    <div className="mensaje-error">
                      {errorHorarios}
                    </div>

                  ) : (

                    <>

                      <div className="horarios-grid">

                        {horariosCita
                          .filter(hora => (
                            !horariosOcupados.includes(hora)
                          ))
                          .map(hora => (

                            <button
                              type="button"
                              key={hora}
                              className={
                                horaCita === hora
                                  ? "horario-card horario-seleccionado"
                                  : "horario-card"
                              }
                              onClick={() => setHoraCita(hora)}
                            >

                              <span>
                                {formatearHora(hora)}
                              </span>

                              <small>60 min</small>

                            </button>

                          ))}

                      </div>

                      {horariosCita.every(hora =>
                        horariosOcupados.includes(hora)
                      ) && (

                        <p className="horarios-sin-disponibilidad">
                          No hay horarios disponibles para este doctor en la fecha seleccionada.
                        </p>

                      )}

                      {horaCita && (

                        <p className="horario-confirmado">
                          Horario seleccionado: <strong>{formatearHora(horaCita)}</strong>
                        </p>

                      )}

                    </>

                  )}

                </div>

              )}

              {error && (
                <div className="mensaje-error">{error}</div>
              )}

              <div className="modal-acciones">

                <button
                  type="button"
                  className="btn-cancelar"
                  onClick={() => {
                    limpiarFormulario();
                    setMostrarFormulario(false);
                    setError("");
                  }}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="btn-agregar"
                  disabled={cargandoHorarios || Boolean(errorHorarios)}
                >
                  {idEditar !== null
                    ? "Guardar cambios"
                    : "Registrar paciente"}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </div>

  );

}

export default Sistema;
