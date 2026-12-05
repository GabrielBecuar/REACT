
import { useState, useEffect } from 'react';
import { supabase } from '../utils/supabase.ts';
import Usuarios from './components/Usuarios.jsx';
import DetalleConsulta from './components/DetalleConsulta.jsx';
import Disponibilidad from './components/Disponibilidad.jsx';
import MiPerfil from './components/MiPerfil.jsx';
import Reportes from './components/Reportes.jsx';
import Mensajes from './components/Mensajes.jsx';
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

  const [vista, setVista] = useState("citas");
  const [mostrarFormulario, setMostrarFormulario] = useState(false);

  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [doctorEncargado, setDoctorEncargado] = useState("");
  const [doctorAuthUid, setDoctorAuthUid] = useState("");
  const [fechaCita, setFechaCita] = useState("");
  const [horaCita, setHoraCita] = useState("");

  const [horariosOcupados, setHorariosOcupados] = useState([]);
  const [horariosDisponibles, setHorariosDisponibles] = useState([]);
  const [mensajeDisponibilidad, setMensajeDisponibilidad] = useState("");

  const [cargandoHorarios, setCargandoHorarios] = useState(false);
  const [errorHorarios, setErrorHorarios] = useState("");

  const [idEditar, setIdEditar] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [pestanaPacientes, setPestanaPacientes] = useState("pendientes");
  const [filtroDashboard, setFiltroDashboard] = useState(null);
  const [cancelandoId, setCancelandoId] = useState(null);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState(null);

  

  const [tema, setTema] = useState(() => {
  const temaGuardado = localStorage.getItem(
    `tema-${usuario?.auth_uid}`
  );

  return temaGuardado || 'claro';
});


  const [avatarUrl, setAvatarUrl] = useState('');
    useEffect(() => {
      const obtenerAvatar = async () => {
        if (!usuario?.auth_uid) return;

        const { data, error } = await supabase
          .storage
          .from('avatars')
          .createSignedUrl(`${usuario.auth_uid}/avatar`, 3600);

        if (error) {
          setAvatarUrl('');
          return;
        }

        setAvatarUrl(data.signedUrl);
      };

      obtenerAvatar();
    }, [usuario?.auth_uid]);


  const rol = (
    usuario.rol || usuario.Tipo_Usuario || ""
  ).toLowerCase();

  const rolUsuario = (
    usuario.rol || usuario.Tipo_Usuario || ""
  ).toLowerCase();

  const nombreUsuario = usuario.nombre || usuario.Nombre || "";

// ==================================
// FECHA ACTUAL
// ==================================

const fechaHoy = new Date();

const fechaHoyFiltro = [
  fechaHoy.getFullYear(),
  String(fechaHoy.getMonth() + 1).padStart(2, '0'),
  String(fechaHoy.getDate()).padStart(2, '0')
].join('-');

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
        'Doctor_Auth_UID',
        usuario.auth_uid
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
      .select('auth_uid, Nombre, Apellido')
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

  
// ==================================
// CONSULTAR DISPONIBILIDAD Y HORARIOS OCUPADOS
// ==================================

useEffect(() => {

  let activo = true;

  const obtenerHorarios = async () => {

    if (!mostrarFormulario || !doctorAuthUid || !fechaCita) {
      setHorariosOcupados([]);
      setHorariosDisponibles([]);
      setMensajeDisponibilidad("");
      setHoraCita('');
      return;
    }

    const doctor = doctores.find(
      d => d.auth_uid === doctorAuthUid
    );

    if (!doctor?.auth_uid) {
      setHorariosDisponibles([]);
      setMensajeDisponibilidad(
        "No se pudo identificar al doctor seleccionado."
      );
      return;
    }

    setCargandoHorarios(true);
    setErrorHorarios('');
    setMensajeDisponibilidad('');

    // Obtener el día de la semana de la fecha seleccionada
    const diaSemana = new Date(
      `${fechaCita}T00:00:00`
    ).getDay();

    // Consultar disponibilidad del doctor
    const { data: disponibilidad, error: errorDisponibilidad } =
      await supabase
        .from('Disponibilidad_Doctor')
        .select('hora_inicio, hora_fin, activo')
        .eq('doctor_auth_uid', doctorAuthUid)
        .eq('dia_semana', diaSemana)
        .eq('activo', true)
        .maybeSingle();

    if (!activo) return;

    if (errorDisponibilidad) {
      console.error(
        "Error consultando disponibilidad:",
        errorDisponibilidad
      );

      setErrorHorarios(
        "No se pudo consultar la disponibilidad del doctor."
      );

      setCargandoHorarios(false);
      return;
    }

    if (!disponibilidad) {
      setHorariosDisponibles([]);
      setHorariosOcupados([]);
      setHoraCita('');

      setMensajeDisponibilidad(
        "El doctor no tiene disponibilidad configurada para este día."
      );

      setCargandoHorarios(false);
      return;
    }

    // Consultar citas existentes del doctor
    const { data, error } = await supabase
      .from('todos')
      .select('id, Hora_Cita, Estatus')
      .eq('Doctor_Auth_UID', doctorAuthUid)
      .eq('Fecha_Cita', fechaCita)
      .not('Hora_Cita', 'is', null);

    if (!activo) return;

    if (error) {

      console.error("Error consultando horarios:", error);

      setErrorHorarios(
        "No se pudieron consultar los horarios ocupados: " + error.message
      );

      setHorariosOcupados([]);
      setHorariosDisponibles([]);

    } else {

      const ocupados = (data || [])
        .filter(p => {
          const estado = (p.Estatus || '').toLowerCase();

          if (estado === 'cancelado') return false;

          if (idEditar !== null && p.id === idEditar) return false;

          return true;
        })
        .map(p => p.Hora_Cita?.slice(0, 5))
        .filter(Boolean);

      // Solo permitir citas completas dentro de la jornada
      const inicio = disponibilidad.hora_inicio.slice(0, 5);
      const fin = disponibilidad.hora_fin.slice(0, 5);

      const disponibles = horariosCita.filter(hora => {

        const [horas, minutos] = hora.split(':').map(Number);

        const inicioMinutos = horas * 60 + minutos;
        const finMinutos = inicioMinutos + 60;

        const jornadaInicio =
          Number(inicio.slice(0, 2)) * 60 +
          Number(inicio.slice(3, 5));

        const jornadaFin =
          Number(fin.slice(0, 2)) * 60 +
          Number(fin.slice(3, 5));

        return (
          inicioMinutos >= jornadaInicio &&
          finMinutos <= jornadaFin
        );

      });

      setHorariosOcupados(ocupados);
      setHorariosDisponibles(disponibles);

      if (disponibles.length === 0) {
        setMensajeDisponibilidad(
          "No hay horarios dentro de la jornada configurada para este día."
        );
      }

      if (horaCita && !disponibles.includes(horaCita)) {
        setHoraCita('');
      }

    }

    setCargandoHorarios(false);

  };

  obtenerHorarios();

  return () => {
    activo = false;
  };

}, [
  mostrarFormulario,
  doctorAuthUid,
  fechaCita,
  idEditar,
  doctores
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
    setDoctorAuthUid("");
    setFechaCita("");
    setHoraCita("");

    setHorariosOcupados([]);
    setHorariosDisponibles([]);
    setMensajeDisponibilidad("");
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
    setDoctorAuthUid(paciente.Doctor_Auth_UID || "");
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

  const doctorUid = e.target.value;

  const doctor = doctores.find(
    d => d.auth_uid === doctorUid
  );

  setDoctorAuthUid(doctorUid);
  setDoctorEncargado(doctor?.Nombre || "");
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
      Doctor_Auth_UID: doctorAuthUid,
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
// FILTRAR PACIENTES
// ==================================

const pacientesFiltrados = pacientes.filter(p => {

  const estado = (p.Estatus || "").trim().toLowerCase();
  const texto = busqueda.toLowerCase();

  // Filtro de citas de hoy
  if (
    filtroDashboard === "hoy" &&
    String(p.Fecha_Cita || '').slice(0, 10) !== fechaHoyFiltro
  ) {
    return false;
  }

  // Filtros por estatus del Dashboard
  if (
    filtroDashboard &&
    filtroDashboard !== "hoy" &&
    estado !== filtroDashboard
  ) {
    return false;
  }

  // Pestañas normales cuando no hay filtro del Dashboard
  if (!filtroDashboard) {

    if (
      pestanaPacientes === "pendientes" &&
      estado !== "pendiente"
    ) {
      return false;
    }

    if (
      pestanaPacientes === "todos" &&
      estado !== "completado" &&
      estado !== "cancelado"
    ) {
      return false;
    }

  }

  // Búsqueda
  return (
    (p.name || "").toLowerCase().includes(texto) ||
    (p.lastname || "").toLowerCase().includes(texto) ||
    (p.Doctor_Encargado || "").toLowerCase().includes(texto)
  );

});

const abrirCitasConFiltro = (filtro) => {

  setVista("citas");
  setFiltroDashboard(filtro);
  setMostrarFormulario(false);
  limpiarFormulario();

  if (filtro === "pendiente") {
    setPestanaPacientes("pendientes");
  } else {
    setPestanaPacientes("todos");
  }

};

// ==================================
// QUITAR FILTRO DEL DASHBOARD
// ==================================

const quitarFiltroDashboard = () => {

  setFiltroDashboard(null);
  setPestanaPacientes("pendientes");
  setBusqueda("");

};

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
// DATOS DEL DASHBOARD
// ==================================

const citasHoy = pacientes
  .filter(p => p.Fecha_Cita === fechaHoyFiltro)
  .sort((a, b) => (a.Hora_Cita || '').localeCompare(b.Hora_Cita || ''));

const totalPendientes = pacientes.filter(
  p => p.Estatus?.toLowerCase() === 'pendiente'
).length;

const totalCompletadas = pacientes.filter(
  p => p.Estatus?.toLowerCase() === 'completado'
).length;

const totalCanceladas = pacientes.filter(
  p => p.Estatus?.toLowerCase() === 'cancelado'
).length;

// ==================================
// GRÁFICA DE CITAS - ÚLTIMOS 7 DÍAS
// ==================================

const citasUltimos7Dias = Array.from({ length: 7 }, (_, indice) => {
  const fecha = new Date();
  fecha.setHours(0, 0, 0, 0);
  fecha.setDate(fecha.getDate() - (6 - indice));

  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');

  const fechaTexto = `${anio}-${mes}-${dia}`;

  const citasDelDia = pacientes.filter(
    p => p.Fecha_Cita === fechaTexto
  );

  return {
    fecha: fechaTexto,
    etiqueta: fecha.toLocaleDateString('es-MX', {
      weekday: 'short'
    }).replace('.', ''),
    pendientes: citasDelDia.filter(
      p => p.Estatus?.toLowerCase() === 'pendiente'
    ).length,
    completadas: citasDelDia.filter(
      p => p.Estatus?.toLowerCase() === 'completado'
    ).length,
    canceladas: citasDelDia.filter(
      p => p.Estatus?.toLowerCase() === 'cancelado'
    ).length
  };
});

const maxCitasSemana = Math.max(
  1,
  ...citasUltimos7Dias.map(d =>
    d.pendientes + d.completadas + d.canceladas
  )
);

// Cargar la preferencia del usuario
useEffect(() => {
  if (!usuario?.auth_uid) return;

  const temaGuardado = localStorage.getItem(
    `tema-${usuario.auth_uid}`
  );

  setTema(temaGuardado === 'oscuro' ? 'oscuro' : 'claro');
}, [usuario?.auth_uid]);

// Aplicar el tema seleccionado
useEffect(() => {
  document.documentElement.setAttribute('data-tema', tema);
}, [tema]);

// Guardar la preferencia
const seleccionarTema = (nuevoTema) => {
  setTema(nuevoTema);

  if (usuario?.auth_uid) {
    localStorage.setItem(`tema-${usuario.auth_uid}`, nuevoTema);
  }
};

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
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Foto de perfil"
                className="avatar-imagen"
              />
            ) : (
              nombreUsuario.charAt(0).toUpperCase()
            )}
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

          {/* DASHBOARD: ADMIN Y RECEPCIÓN */}
          {rolUsuario !== "doctor" && (
            <button
              className={vista === "dashboard" ? "menu-activo" : ""}
              onClick={() => {
                setVista("dashboard");
                setMostrarFormulario(false);
                limpiarFormulario();
              }}
            >
              <span>▦</span>
              Dashboard
            </button>
          )}

          {/* CITAS: TODOS LOS ROLES */}
          <button
            className={vista === "citas" ? "menu-activo" : ""}
            onClick={() => {
              setVista("citas");
              setMostrarFormulario(false);
              limpiarFormulario();
            }}
          >
            <span>▣</span>
            Citas
          </button>

          {/* DISPONIBILIDAD: SOLO ADMIN */}
          {rolUsuario === "admin" && (
            <button
              className={vista === "disponibilidad" ? "menu-activo" : ""}
              onClick={() => {
                setVista("disponibilidad");
                setMostrarFormulario(false);
                limpiarFormulario();
              }}
            >
              <span>◷</span>
              Disponibilidad
            </button>
          )}

          {/* USUARIOS: SOLO ADMIN */}
          {rolUsuario === "admin" && (
            <button
              className={vista === "usuarios" ? "menu-activo" : ""}
              onClick={() => {
                setVista("usuarios");
                setMostrarFormulario(false);
                limpiarFormulario();
              }}
            >
              <span>♙</span>
              Usuarios
            </button>
          )}

          {/* MÓDULOS DEL DOCTOR */}
          {rolUsuario === "doctor" && (
            <>
              <button
                className={vista === "reportes" && rolUsuario === "doctor" && (
                  <Reportes pacientes={pacientes} />
                )}
              >
                <span>▤</span>
                Reportes
              </button>

              <button
                className={vista === "mensajes" ? "menu-activo" : ""}
                onClick={() => {
                  setVista("mensajes");
                  setMostrarFormulario(false);
                  limpiarFormulario();
                }}
              >
                <span>✉</span>
                Mensajes
              </button>

            </>
          )}
          {/* CONFIGURACIÓN: TODOS LOS ROLES */}

          <button
            className={vista === "configuracion" ? "menu-activo" : ""}
            onClick={() => {
              setVista("configuracion");
              setMostrarFormulario(false);
              limpiarFormulario();
            }}
          >
            <span>⚙</span>
            Configuración
          </button>

        </nav>


  {/* VISTA DASHBOARD */}

  {vista === "dashboard" && rolUsuario !== "doctor" && (

    <section className="dashboard">

      <div className="dashboard-encabezado">
        <div>
          <h2>Resumen general</h2>
          <p>Bienvenido, {nombreUsuario}. Aquí tienes el resumen de tu clínica.</p>
        </div>

        <span>
          {fechaHoy.toLocaleDateString('es-MX', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
          })}
        </span>
      </div>

      {/* TARJETAS DE RESUMEN */}

      <div className="dashboard-tarjetas">

        <div className="dashboard-tarjeta" 
            onClick={() => abrirCitasConFiltro("pendiente")}
            role="button"
            tabIndex={0}>
          <div className="dashboard-icono azul">▣</div>
          <div>
            <span>Citas pendientes</span>
            <strong>{totalPendientes}</strong>
          </div>
        </div>

        <div className="dashboard-tarjeta" 
            onClick={() => abrirCitasConFiltro("completado")}
            role="button"
            tabIndex={0}>
          <div className="dashboard-icono verde">✓</div>
          <div>
            <span>Citas completadas</span>
            <strong>{totalCompletadas}</strong>
          </div>
        </div>

        <div className="dashboard-tarjeta" 
            onClick={() => abrirCitasConFiltro("cancelado")}
            role="button"
            tabIndex={0}>
          <div className="dashboard-icono rojo">×</div>
          <div>
            <span>Citas canceladas</span>
            <strong>{totalCanceladas}</strong>
          </div>
        </div>

        <div className="dashboard-tarjeta" 
            onClick={() => abrirCitasConFiltro("hoy")}
            role="button"
            tabIndex={0}>
          <div className="dashboard-icono naranja">◷</div>
          <div>
            <span>Citas de hoy</span>
            <strong>{citasHoy.length}</strong>
          </div>
        </div>

      </div>

      {/* CITAS DEL DÍA */}

      <section className="dashboard-panel">

        <div className="dashboard-panel-titulo">
          <div>
            <h3>Citas de hoy</h3>
            <p>Agenda de pacientes programados para hoy.</p>
          </div>

          <button
            type="button"
            onClick={() => abrirCitasConFiltro("hoy")}>
            Ver todas
          </button>
        </div>

        {cargando ? (

          <div className="cargando">Cargando citas...</div>

        ) : citasHoy.length === 0 ? (

          <div className="dashboard-vacio">
            <span>▣</span>
            <strong>No hay citas programadas para hoy</strong>
            <p>Cuando registres una cita para hoy, aparecerá aquí.</p>
          </div>

        ) : (

          <div className="tabla-contenedor">
            <table className="tabla-pacientes dashboard-tabla">
              <thead>
                <tr>
                  <th>Paciente</th>
                  <th>Doctor encargado</th>
                  <th>Hora</th>
                  <th>Estatus</th>
                </tr>
              </thead>

              <tbody>
                {citasHoy.slice(0, 8).map(p => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.name} {p.lastname}</strong>
                    </td>

                    <td>{p.Doctor_Encargado}</td>

                    <td>
                      {p.Hora_Cita
                        ? formatearHora(p.Hora_Cita.slice(0, 5))
                        : 'Sin horario'}
                    </td>

                    <td>
                      <span className={`estatus ${
                        p.Estatus?.toLowerCase() === 'pendiente'
                          ? 'pendiente'
                          : p.Estatus?.toLowerCase() === 'completado'
                            ? 'completado'
                            : 'cancelado'
                      }`}>
                        {p.Estatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        )}

      </section>

      {/* GRÁFICA SEMANAL */}

      <section className="dashboard-panel">

        <div className="dashboard-panel-titulo">
          <div>
            <h3>Actividad de citas</h3>
            <p>Resumen de citas de los últimos 7 días.</p>
          </div>
        </div>

        <div className="dashboard-leyenda">
          <span>
            <i className="leyenda-pendiente"></i>
            Pendientes
          </span>

          <span>
            <i className="leyenda-completada"></i>
            Completadas
          </span>

          <span>
            <i className="leyenda-cancelada"></i>
            Canceladas
          </span>
        </div>

        <div className="grafica-citas">

          {citasUltimos7Dias.map(dia => {

            const totalDia =
              dia.pendientes + dia.completadas + dia.canceladas;

            return (
              <div className="grafica-dia" key={dia.fecha}>

                <div className="grafica-barras">

                  <div
                    className="barra-grupo"
                    title={`Pendientes: ${dia.pendientes}`}
                  >
                    <div
                      className="barra pendiente"
                      style={{
                        height: `${(dia.pendientes / maxCitasSemana) * 150}px`
                      }}
                    />
                  </div>

                  <div
                    className="barra-grupo"
                    title={`Completadas: ${dia.completadas}`}
                  >
                    <div
                      className="barra completada"
                      style={{
                        height: `${(dia.completadas / maxCitasSemana) * 150}px`
                      }}
                    />
                  </div>

                  <div
                    className="barra-grupo"
                    title={`Canceladas: ${dia.canceladas}`}
                  >
                    <div
                      className="barra cancelada"
                      style={{
                        height: `${(dia.canceladas / maxCitasSemana) * 150}px`
                      }}
                    />
                  </div>

                </div>

                <strong className="grafica-total">{totalDia}</strong>

                <span className="grafica-etiqueta">
                  {dia.etiqueta}
                </span>

              </div>
            );

          })}

        </div>

      </section>

    </section>

  )}
        {/* VISTA CITAS */}

        {vista === "citas" && (

          <section className="panel">

            <div className="panel-titulo">

              <div>
                <h2>Agenda de citas</h2>
                <p>Consulta y administra las citas de tus pacientes.</p>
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
            {filtroDashboard && (
            <div className="filtro-activo">
              <span>
                Mostrando: {
                  filtroDashboard === "hoy"
                    ? "Citas de hoy"
                    : filtroDashboard === "pendiente"
                      ? "Citas pendientes"
                      : filtroDashboard === "completado"
                        ? "Citas completadas"
                        : "Citas canceladas"
                }
              </span>

              <button
                type="button"
                onClick={quitarFiltroDashboard}
              >
                Quitar filtro ×
              </button>
            </div>
          )}

              {/* PESTAÑAS */}
              <div className="pestanas-pacientes">

                <button
                  type="button"
                  className={
                    pestanaPacientes === "pendientes"
                      ? "pestana-paciente activa"
                      : "pestana-paciente"
                  }
                  onClick={() => {
                    setFiltroDashboard(null);
                    setPestanaPacientes("pendientes");
                  }}>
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
                  onClick={() => {
                    setFiltroDashboard(null);
                    setPestanaPacientes("todos");
                  }}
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
                          {pestanaPacientes === "pendientes" &&
                            ["admin", "recepcion", "doctor"].includes(rolUsuario) && (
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
                          )}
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


{/* VISTA REPORTES */}

{vista === "reportes" && rolUsuario === "doctor" && (
  <section className="panel">
    <div className="panel-titulo">
      <div>
        <h2>Mis reportes</h2>
        <p>Consulta estadísticas de tus citas y pacientes.</p>
      </div>
    </div>

    <div className="dashboard-vacio">
      <span>▤</span>
      <Reportes pacientes={pacientes} />
      <p>Aquí podrás consultar tus reportes de actividad.</p>
    </div>
  </section>
)}

{/* VISTA MENSAJES */}

{vista === "mensajes" && rolUsuario === "doctor" && (
  <section className="panel">
    <div className="panel-titulo">
      <div>
        <h2>Mensajes</h2>
        <p>Comunicación con recepción y administración.</p>
      </div>
    </div>

    <div className="dashboard-vacio">
      <span>✉</span>
      <Mensajes usuario={usuario} />
      <p>Aquí podrás consultar y enviar mensajes.</p>
    </div>
  </section>
)}

{/* VISTA CONFIGURACIÓN */}

{vista === "configuracion" && rolUsuario === "doctor" && (
  <section className="panel">
    <div className="panel-titulo">
      <div>
        <h2>Configuración</h2>
        <p>Personaliza tu cuenta y administra tu información personal.</p>
      </div>
    </div>

    <div className="dashboard-vacio">
      <span>⚙</span>
      <strong>Próximamente</strong>
      <p>Aquí podrás personalizar tu perfil y tus preferencias.</p>
    </div>
  </section>
)}


        {/* VISTA USUARIOS */}

        {vista === "usuarios" && rolUsuario === "admin" && (
          <Usuarios />
        )}

        {/* VISTA CONFIGURACIÓN */}

        {vista === "configuracion" && (
          <MiPerfil
            onAvatarChange={setAvatarUrl}
            tema={tema}
            onTemaChange={seleccionarTema}
          />
        )}

        {/* VISTA DISPONIBILIDAD */}

        {vista === "disponibilidad" && rolUsuario === "admin" && (
          <Disponibilidad />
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
                  value={doctorAuthUid}
                  onChange={cambiarDoctor}
                  required
                >
                  <option value="">
                    Seleccionar doctor
                  </option>

                  {doctores.map(doctor => (

                    <option
                      key={doctor.auth_uid}
                      value={doctor.auth_uid}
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

                  {/* NUEVO: Mensaje de disponibilidad del doctor */}
                  {mensajeDisponibilidad && (
                    <p className="horarios-sin-disponibilidad">
                      {mensajeDisponibilidad}
                    </p>
                  )}

                  <div className="horarios-grid">

                    {horariosDisponibles
                      .filter(hora => !horariosOcupados.includes(hora))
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

                  {horariosDisponibles.length > 0 &&
                    horariosDisponibles.every(hora =>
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
