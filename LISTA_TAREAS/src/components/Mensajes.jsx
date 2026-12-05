
import { useState, useEffect } from 'react';
import { supabase } from '../../utils/supabase.ts';
import './Mensajes.css';

function Mensajes({ usuario }) {

  const [usuarios, setUsuarios] = useState([]);
  const [mensajes, setMensajes] = useState([]);
  const [vista, setVista] = useState('recibidos');
  const [cargando, setCargando] = useState(true);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);

  const [destinatario, setDestinatario] = useState('');
  const [asunto, setAsunto] = useState('');
  const [contenido, setContenido] = useState('');

  const [mensajeSeleccionado, setMensajeSeleccionado] = useState(null);
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  const authUid = usuario?.auth_uid;

  // Obtener usuarios disponibles
  const obtenerUsuarios = async () => {
    const { data, error } = await supabase
      .from('Usuarios')
      .select('auth_uid, Nombre, Apellido, Tipo_Usuario, Correo')
      .order('Nombre', { ascending: true });

    if (error) {
      setError('No fue posible cargar los usuarios.');
      return;
    }

    setUsuarios(data || []);
  };

  // Obtener mensajes recibidos o enviados
  const obtenerMensajes = async () => {
    if (!authUid) return;

    setCargando(true);

    const { data, error } = await supabase
      .from('Mensajes')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setError('No fue posible cargar los mensajes.');
      setMensajes([]);
    } else {
      setMensajes(data || []);
    }

    setCargando(false);
  };

  useEffect(() => {
    obtenerUsuarios();
    obtenerMensajes();
  }, [authUid]);

  // Enviar mensaje
  const enviarMensaje = async (e) => {
    e.preventDefault();

    setError('');
    setExito('');

    if (!destinatario || !asunto.trim() || !contenido.trim()) {
      setError('Completa todos los campos.');
      return;
    }

    const { error } = await supabase
      .from('Mensajes')
      .insert({
        remitente_uid: authUid,
        destinatario_uid: destinatario,
        asunto: asunto.trim(),
        contenido: contenido.trim()
      });

    if (error) {
      setError('No fue posible enviar el mensaje.');
      return;
    }

    setExito('Mensaje enviado correctamente.');
    setDestinatario('');
    setAsunto('');
    setContenido('');
    setMostrarFormulario(false);

    obtenerMensajes();
  };

  // Marcar mensaje como leído
  const marcarComoLeido = async (mensaje) => {
    setMensajeSeleccionado(mensaje);

    if (mensaje.destinatario_uid !== authUid || mensaje.leido) {
      return;
    }

    const { error } = await supabase
      .from('Mensajes')
      .update({ leido: true })
      .eq('id', mensaje.id);

    if (!error) {
      obtenerMensajes();
    }
  };

  const mensajesFiltrados = mensajes.filter(mensaje => {
    if (vista === 'recibidos') {
      return mensaje.destinatario_uid === authUid;
    }

    return mensaje.remitente_uid === authUid;
  });

  const mensajesNoLeidos = mensajes.filter(
    mensaje =>
      mensaje.destinatario_uid === authUid &&
      !mensaje.leido
  ).length;

  const obtenerNombreUsuario = (uid) => {
    const encontrado = usuarios.find(u => u.auth_uid === uid);

    if (!encontrado) return 'Usuario';

    return `${encontrado.Nombre} ${encontrado.Apellido || ''}`.trim();
  };

  return (
    <section className="mensajes">

      <div className="mensajes-encabezado">
        <div>
          <h2>Mensajes</h2>
          <p>Comunicación interna de Clínica Integral.</p>
        </div>

        <button
          className="btn-nuevo-mensaje"
          onClick={() => {
            setError('');
            setExito('');
            setMostrarFormulario(true);
            setMensajeSeleccionado(null);
          }}
        >
          + Nuevo mensaje
        </button>
      </div>

      {error && <div className="mensajes-alerta error">{error}</div>}
      {exito && <div className="mensajes-alerta exito">{exito}</div>}

      <div className="mensajes-contenedor">

        <aside className="mensajes-menu">

          <button
            className={vista === 'recibidos' ? 'activo' : ''}
            onClick={() => {
              setVista('recibidos');
              setMensajeSeleccionado(null);
            }}
          >
            <span>✉</span>
            Recibidos
            {mensajesNoLeidos > 0 && (
              <strong>{mensajesNoLeidos}</strong>
            )}
          </button>

          <button
            className={vista === 'enviados' ? 'activo' : ''}
            onClick={() => {
              setVista('enviados');
              setMensajeSeleccionado(null);
            }}
          >
            <span>↗</span>
            Enviados
          </button>

        </aside>

        <div className="mensajes-listado">

          {mostrarFormulario ? (

            <form
              className="mensaje-formulario"
              onSubmit={enviarMensaje}
            >

              <h3>Redactar mensaje</h3>

              <label>Destinatario</label>
              <select
                value={destinatario}
                onChange={e => setDestinatario(e.target.value)}
                required
              >
                <option value="">Selecciona un usuario</option>

                {usuarios
                  .filter(u => u.auth_uid !== authUid)
                  .map(u => (
                    <option key={u.auth_uid} value={u.auth_uid}>
                      {u.Nombre} {u.Apellido} - {u.Tipo_Usuario}
                    </option>
                  ))}
              </select>

              <label>Asunto</label>
              <input
                type="text"
                value={asunto}
                onChange={e => setAsunto(e.target.value)}
                placeholder="Escribe el asunto"
                maxLength={150}
                required
              />

              <label>Mensaje</label>
              <textarea
                value={contenido}
                onChange={e => setContenido(e.target.value)}
                placeholder="Escribe tu mensaje..."
                rows={6}
                required
              />

              <div className="mensaje-acciones">
                <button type="button" onClick={() => {
                  setMostrarFormulario(false);
                  setError('');
                }}>
                  Cancelar
                </button>

                <button type="submit">
                  Enviar mensaje
                </button>
              </div>

            </form>

          ) : mensajeSeleccionado ? (

            <div className="mensaje-detalle">

              <button
                className="btn-volver-mensajes"
                onClick={() => setMensajeSeleccionado(null)}
              >
                ← Volver
              </button>

              <h3>{mensajeSeleccionado.asunto}</h3>

              <p>
                <strong>De:</strong>{' '}
                {obtenerNombreUsuario(mensajeSeleccionado.remitente_uid)}
              </p>

              <p>
                <strong>Para:</strong>{' '}
                {obtenerNombreUsuario(mensajeSeleccionado.destinatario_uid)}
              </p>

              <p>
                <strong>Fecha:</strong>{' '}
                {new Date(mensajeSeleccionado.created_at).toLocaleString('es-MX')}
              </p>

              <div className="mensaje-detalle-contenido">
                {mensajeSeleccionado.contenido}
              </div>

            </div>

          ) : cargando ? (

            <div className="mensajes-vacio">
              Cargando mensajes...
            </div>

          ) : mensajesFiltrados.length === 0 ? (

            <div className="mensajes-vacio">
              <span>✉</span>
              <strong>No hay mensajes</strong>
              <p>
                {vista === 'recibidos'
                  ? 'Todavía no has recibido mensajes.'
                  : 'Todavía no has enviado mensajes.'}
              </p>
            </div>

          ) : (

            <div className="mensajes-items">

              {mensajesFiltrados.map(mensaje => (

                <button
                  key={mensaje.id}
                  className={`mensaje-item ${
                    !mensaje.leido && mensaje.destinatario_uid === authUid
                      ? 'no-leido'
                      : ''
                  }`}
                  onClick={() => marcarComoLeido(mensaje)}
                >

                  <div className="mensaje-item-info">

                    <strong>
                      {vista === 'recibidos'
                        ? obtenerNombreUsuario(mensaje.remitente_uid)
                        : obtenerNombreUsuario(mensaje.destinatario_uid)}
                    </strong>

                    <span>
                      {new Date(mensaje.created_at).toLocaleDateString('es-MX')}
                    </span>

                  </div>

                  <strong className="mensaje-item-asunto">
                    {mensaje.asunto}
                  </strong>

                  <p>
                    {mensaje.contenido}
                  </p>

                  {!mensaje.leido && mensaje.destinatario_uid === authUid && (
                    <span className="mensaje-etiqueta">Nuevo</span>
                  )}

                </button>

              ))}

            </div>

          )}

        </div>

      </div>

    </section>
  );
}

export default Mensajes;
