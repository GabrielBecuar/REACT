
import { useState, useEffect } from 'react';
import { supabase } from '../../utils/supabase.ts';
import './Usuarios.css';

function Usuarios() {

  const [usuarios, setUsuarios] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [filtroRol, setFiltroRol] = useState("todos");
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [exito, setExito] = useState("");

  // MODAL
  const [mostrarModal, setMostrarModal] = useState(false);
  const [registrando, setRegistrando] = useState(false);

  // FORMULARIO
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [correo, setCorreo] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [tipoUsuario, setTipoUsuario] = useState("doctor");
  const [cedula, setCedula] = useState("");


  // CONSULTAR USUARIOS
  const obtenerUsuarios = async () => {

    setCargando(true);
    setError("");

    const { data, error } = await supabase
      .from('Usuarios')
      .select(`
        id,
        ID_DR_Encargado,
        Nombre,
        Apellido,
        Tipo_Usuario,
        Correo,
        Ciudad,
        Cedula
      `)
      .order('Nombre', { ascending: true });

    if (error) {

      setError(error.message);
      setUsuarios([]);

    } else {

      setUsuarios(data || []);

    }

    setCargando(false);
  };


  useEffect(() => {
    obtenerUsuarios();
  }, []);


  // LIMPIAR FORMULARIO
  const limpiarFormulario = () => {

    setNombre("");
    setApellido("");
    setCorreo("");
    setCiudad("");
    setTipoUsuario("doctor");
    setCedula("");
  };


  // ABRIR MODAL
  const abrirModal = () => {

    limpiarFormulario();
    setError("");
    setExito("");
    setMostrarModal(true);

  };


  // CERRAR MODAL
  const cerrarModal = () => {

    if (registrando) return;

    setMostrarModal(false);
    limpiarFormulario();
    setError("");

  };


  // REGISTRAR USUARIO
  const registrarUsuario = async (e) => {

    e.preventDefault();

    setError("");
    setExito("");

    if (
      !nombre.trim() ||
      !apellido.trim() ||
      !correo.trim() ||
      !ciudad.trim()
    ) {

      setError("Completa todos los campos.");
      return;

    }
    if (tipoUsuario === "doctor" && !cedula.trim()) {
      setError("La cédula profesional es obligatoria para los doctores.");
      return;
    }

    setRegistrando(true);

    try {

      // Invocar Edge Function
      const { data, error } = await supabase.functions.invoke(
        'crear-usuario',
        {
          body: {
            nombre: nombre.trim(),
            apellido: apellido.trim(),
            correo: correo.trim().toLowerCase(),
            ciudad: ciudad.trim(),
            tipoUsuario: tipoUsuario,
            cedula: tipoUsuario === "doctor" ? cedula.trim() : null
          }
        }
      );

      

      if (error) {

        let mensaje = error.message;

        // Intentar obtener el mensaje del servidor
        try {

          const respuesta = await error.context.json();

          mensaje = respuesta.error || mensaje;

        } catch (_) {}

        throw new Error(mensaje);

      }

      if (!data || !data.success) {

        throw new Error(
          data?.error || "No se pudo registrar el usuario."
        );

      }

      // Registro exitoso
      setExito(
        "Usuario registrado. Se envió una invitación al correo electrónico."
      );

      limpiarFormulario();

      // Actualizar tabla
      await obtenerUsuarios();

      // Cerrar modal después del registro
      setMostrarModal(false);

    } catch (error) {

      console.error("Error registrando usuario:", error);

      setError(
        error.message || "Ocurrió un error al registrar el usuario."
      );

    } finally {

      setRegistrando(false);

    }

  };


// ==================================
// ROLES DISPONIBLES
// ==================================

const rolesDisponibles = [
  ...new Set(
    usuarios
      .map(u => (u.Tipo_Usuario || "").toLowerCase().trim())
      .filter(Boolean)
  )
].sort();

// ==================================
// CONTADORES POR ROL
// ==================================

const totalPorRol = (rol) => {
  return usuarios.filter(
    u => (u.Tipo_Usuario || "").toLowerCase().trim() === rol
  ).length;
};

// ==================================
// BUSCAR Y FILTRAR USUARIOS
// ==================================

const usuariosFiltrados = usuarios.filter(u => {

  const texto = busqueda.toLowerCase();

  const coincideBusqueda =
    (u.Nombre || "").toLowerCase().includes(texto) ||
    (u.Apellido || "").toLowerCase().includes(texto) ||
    (u.Correo || "").toLowerCase().includes(texto) ||
    (u.Tipo_Usuario || "").toLowerCase().includes(texto) ||
    (u.Ciudad || "").toLowerCase().includes(texto);

  const coincideRol =
    filtroRol === "todos" ||
    (u.Tipo_Usuario || "").toLowerCase().trim() === filtroRol;

  return coincideBusqueda && coincideRol;

});


  // COLOR SEGÚN ROL
  const obtenerClaseRol = (rol) => {

    switch ((rol || "").toLowerCase()) {

      case 'admin':
        return 'rol-admin';

      case 'doctor':
        return 'rol-doctor';

      case 'recepcion':
        return 'rol-recepcion';

      default:
        return 'rol-default';

    }

  };


  return (

    <section className="usuarios-section">

      {/* ENCABEZADO */}

      <div className="usuarios-header">

        <div>
          <h2>Usuarios del sistema</h2>
          <p>
            Administra los usuarios y roles registrados en el sistema.
          </p>
        </div>

        <div className="usuarios-total">
          <strong>{usuarios.length}</strong>
          <span>Usuarios registrados</span>
        </div>

      </div>


      {/* CONTENIDO */}

      <div className="usuarios-contenido">

        <div className="usuarios-titulo-fila">

          <div>
            <h2>Lista de usuarios</h2>
            <p>Consulta y administra los usuarios registrados.</p>
          </div>

          <button
            className="btn-agregar-usuario"
            onClick={abrirModal}
          >
            <span>+</span> Agregar usuario
          </button>

        </div>


        {/* MENSAJE DE ÉXITO */}

        {exito && (

          <div className="usuarios-exito">
            {exito}
          </div>

        )}


        {/* CONTROLES */}

        <div className="usuarios-controles">

          <input
            type="text"
            placeholder="Buscar por nombre, correo o rol..."
            value={busqueda}
            onChange={e => setBusqueda(e.target.value)}
          />

          <button
            className="btn-recargar"
            onClick={obtenerUsuarios}
            disabled={cargando}
          >
            {cargando ? 'Cargando...' : 'Actualizar lista'}
          </button>

        </div>


          {/* FILTROS Y CONTADORES POR ROL */}

          <div className="usuarios-filtros-roles">

            <button
              type="button"
              className={`filtro-rol ${filtroRol === "todos" ? "activo" : ""}`}
              onClick={() => setFiltroRol("todos")}
            >
              Todos
              <span>{usuarios.length}</span>
            </button>

            {rolesDisponibles.map(rol => (

              <button
                key={rol}
                type="button"
                className={`filtro-rol ${obtenerClaseRol(rol)} ${
                  filtroRol === rol ? "activo" : ""
                }`}
                onClick={() => setFiltroRol(rol)}
              >
                {rol.charAt(0).toUpperCase() + rol.slice(1)}
                <span>{totalPorRol(rol)}</span>
              </button>

            ))}

          </div>


        {/* ERROR */}

        {error && !mostrarModal && (

          <div className="usuarios-error">
            {error}
          </div>

        )}


        {/* TABLA */}

        {cargando ? (

          <p className="usuarios-mensaje">
            Cargando usuarios...
          </p>

        ) : (

          <div className="usuarios-tabla-container">

            <table className="usuarios-tabla">

              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Apellido</th>
                  <th>Correo electrónico</th>
                  <th>Tipo de usuario</th>
                  <th>Ciudad</th>
                  <th>Cédula profesional</th>
                </tr>
              </thead>

              <tbody>

                {usuariosFiltrados.length > 0 ? (

                  usuariosFiltrados.map(u => (

                    <tr key={u.id}>

                      <td className="usuario-nombre">
                        {u.Nombre}
                      </td>

                      <td>
                        {u.Apellido}
                      </td>

                      <td>
                        {u.Correo}
                      </td>

                      <td>
                        <span className={`rol-badge ${obtenerClaseRol(u.Tipo_Usuario)}`}>
                          {u.Tipo_Usuario}
                        </span>
                      </td>

                      <td>
                        {u.Ciudad || 'No especificada'}
                      </td>
                      <td>
                        {u.Tipo_Usuario?.toLowerCase() === "doctor"
                          ? u.Cedula || "No registrada"
                          : "—"}
                      </td>
                    </tr>

                  ))

                ) : (

                  <tr>
                    <td colSpan="6" className="usuarios-vacio">
                      No se encontraron usuarios.
                    </td>
                  </tr>

                )}

              </tbody>

            </table>

          </div>

        )}


        <div className="usuarios-pie">
          Mostrando {usuariosFiltrados.length} de {usuarios.length} usuarios
        </div>

      </div>


      {/* MODAL DE REGISTRO */}

      {mostrarModal && (

        <div
          className="modal-usuarios-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              cerrarModal();
            }
          }}
        >

          <div
            className="modal-usuarios"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-usuario"
          >

            <div className="modal-usuarios-header">

              <div>
                <h2 id="titulo-modal-usuario">
                  Agregar usuario
                </h2>

                <p>
                  Registra un nuevo integrante de la clínica.
                </p>
              </div>

              <button
                type="button"
                className="btn-cerrar-modal"
                onClick={cerrarModal}
                disabled={registrando}
                aria-label="Cerrar"
              >
                ×
              </button>

            </div>


            <form
              className="form-usuario"
              onSubmit={registrarUsuario}
            >

              <div className="form-usuario-grid">

                <div className="campo-usuario">

                  <label>Nombre</label>

                  <input
                    type="text"
                    placeholder="Nombre"
                    value={nombre}
                    onChange={e => setNombre(e.target.value)}
                    required
                  />

                </div>


                <div className="campo-usuario">

                  <label>Apellido</label>

                  <input
                    type="text"
                    placeholder="Apellido"
                    value={apellido}
                    onChange={e => setApellido(e.target.value)}
                    required
                  />

                </div>


                <div className="campo-usuario campo-completo">

                  <label>Correo electrónico</label>

                  <input
                    type="email"
                    placeholder="correo@ejemplo.com"
                    value={correo}
                    onChange={e => setCorreo(e.target.value)}
                    required
                  />

                </div>


                <div className="campo-usuario campo-completo">

                  <label>Ciudad</label>

                  <input
                    type="text"
                    placeholder="Ej. Hermosillo"
                    value={ciudad}
                    onChange={e => setCiudad(e.target.value)}
                    required
                  />

                </div>


                <div className="campo-usuario campo-completo">

                  <label>Tipo de usuario</label>

                  <select
                    value={tipoUsuario}
                    onChange={e => setTipoUsuario(e.target.value)}
                    required
                  >
                    <option value="admin">
                      Administrador
                    </option>

                    <option value="doctor">
                      Doctor
                    </option>

                    <option value="recepcion">
                      Recepción
                    </option>
                  </select>

                </div>
                
                {tipoUsuario === "doctor" && (
                <div className="campo-usuario campo-completo">
                  <label>Cédula profesional</label>

                  <input
                    type="text"
                    placeholder="Ingresa la cédula profesional"
                    value={cedula}
                    onChange={e => setCedula(e.target.value)}
                    required
                  />

                  <small>
                    Este dato se utilizará en los registros de consulta médica.
                  </small>
                </div>
              )}
            </div>

              <div className="aviso-invitacion">

                <span className="aviso-icono">✉</span>

                <div>
                  <strong>Invitación por correo</strong>

                  <p>
                    Se enviará un enlace al correo registrado
                    para que el usuario establezca su propia
                    contraseña.
                  </p>
                </div>

              </div>


              {error && (

                <div className="usuarios-error">
                  {error}
                </div>

              )}


              <div className="modal-usuarios-acciones">

                <button
                  type="button"
                  className="btn-cancelar-modal"
                  onClick={cerrarModal}
                  disabled={registrando}
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  className="btn-guardar-usuario"
                  disabled={registrando}
                >
                  {registrando
                    ? 'Registrando...'
                    : 'Enviar invitación'}
                </button>

              </div>

            </form>

          </div>

        </div>

      )}

    </section>

  );

}

export default Usuarios;
