
import { useState, useEffect } from 'react';
import { supabase } from '../../utils/supabase.ts';
import './Mensajes.css';

function Mensajes({ usuario }) {

  const [usuarios, setUsuarios] = useState([]);
  const [conversaciones, setConversaciones] = useState([]);
  const [mensajes, setMensajes] = useState([]);

  const [conversacionSeleccionada, setConversacionSeleccionada] = useState(null);

  const [cargando, setCargando] = useState(true);
  const [cargandoMensajes, setCargandoMensajes] = useState(false);

  const [mostrarFormulario, setMostrarFormulario] = useState(false);

  const [destinatario, setDestinatario] = useState('');
  const [asunto, setAsunto] = useState('');
  const [contenido, setContenido] = useState('');

  const [nuevoMensaje, setNuevoMensaje] = useState('');

  const [busqueda, setBusqueda] = useState('');

  const [error, setError] = useState('');
  const [exito, setExito] = useState('');

  const authUid = usuario?.auth_uid;

  // ==========================================
  // USUARIOS
  // ==========================================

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

  const obtenerNombreUsuario = (uid) => {

    const encontrado = usuarios.find(
      u => u.auth_uid === uid
    );

    if (!encontrado) return 'Usuario';

    return `${encontrado.Nombre} ${encontrado.Apellido || ''}`.trim();
  };

  const obtenerIniciales = (uid) => {

    const nombre = obtenerNombreUsuario(uid);

    return nombre
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(palabra => palabra[0].toUpperCase())
      .join('');
  };

  // ==========================================
  // CONVERSACIONES
  // ==========================================

  const obtenerConversaciones = async () => {

    if (!authUid) return;

    const { data: conversacionesData, error } = await supabase
      .from('Conversaciones')
      .select('*')
      .or(
        `participante_1_uid.eq.${authUid},participante_2_uid.eq.${authUid}`
      );

    if (error) {
      setError('No fue posible cargar las conversaciones.');
      setCargando(false);
      return;
    }

    const lista = conversacionesData || [];

    if (lista.length === 0) {
      setConversaciones([]);
      setCargando(false);
      return;
    }

    const ids = lista.map(c => c.id);

    const { data: mensajesData, error: errorMensajes } = await supabase
      .from('Mensajes')
      .select('*')
      .in('conversacion_id', ids)
      .order('created_at', { ascending: false });

    if (errorMensajes) {
      setError('No fue posible cargar los mensajes.');
      setCargando(false);
      return;
    }

    const mensajesLista = mensajesData || [];

    const conversacionesConInfo = lista.map(conversacion => {

      const mensajesConversacion = mensajesLista.filter(
        m => m.conversacion_id === conversacion.id
      );

      const ultimoMensaje = mensajesConversacion[0] || null;

      const noLeidos = mensajesConversacion.filter(
        m =>
          m.destinatario_uid === authUid &&
          !m.leido
      ).length;

      return {
        ...conversacion,
        ultimoMensaje,
        noLeidos,
        ultimaActividad: ultimoMensaje?.created_at || conversacion.created_at
      };

    });

    conversacionesConInfo.sort(
      (a, b) =>
        new Date(b.ultimaActividad) - new Date(a.ultimaActividad)
    );

    setConversaciones(conversacionesConInfo);
    setCargando(false);
  };

  // ==========================================
  // HISTORIAL DE MENSAJES
  // ==========================================

  const obtenerMensajes = async (conversacionId) => {

    if (!conversacionId) return;

    setCargandoMensajes(true);

    const { data, error } = await supabase
      .from('Mensajes')
      .select('*')
      .eq('conversacion_id', conversacionId)
      .order('created_at', { ascending: true });

    if (error) {
      setError('No fue posible cargar el historial.');
      setCargandoMensajes(false);
      return;
    }

    const lista = data || [];

    setMensajes(lista);

    const idsNoLeidos = lista
      .filter(
        m =>
          m.destinatario_uid === authUid &&
          !m.leido
      )
      .map(m => m.id);

    if (idsNoLeidos.length > 0) {

      const { error: errorLectura } = await supabase
        .from('Mensajes')
        .update({ leido: true })
        .in('id', idsNoLeidos)
        .eq('destinatario_uid', authUid);

      if (!errorLectura) {
        setMensajes(actuales =>
          actuales.map(m =>
            idsNoLeidos.includes(m.id)
              ? { ...m, leido: true }
              : m
          )
        );

        obtenerConversaciones();
      }
    }

    setCargandoMensajes(false);
  };

  // ==========================================
  // INICIALIZACIÓN
  // ==========================================

  useEffect(() => {

    if (!authUid) return;

    obtenerUsuarios();
    obtenerConversaciones();

  }, [authUid]);

  // ==========================================
  // REALTIME: MENSAJES RECIBIDOS
  // ==========================================

  useEffect(() => {

    if (!authUid) return;

    const canal = supabase
      .channel(`mensajes-recibidos-${authUid}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'Mensajes',
          filter: `destinatario_uid=eq.${authUid}`
        },
        () => {
          obtenerConversaciones();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };

  }, [authUid]);

  // ==========================================
  // REALTIME: CONVERSACIÓN ACTIVA
  // ==========================================

  useEffect(() => {

    if (!conversacionSeleccionada?.id) return;

    const canal = supabase
      .channel(`conversacion-${conversacionSeleccionada.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'Mensajes',
          filter: `conversacion_id=eq.${conversacionSeleccionada.id}`
        },
        () => {
          obtenerMensajes(conversacionSeleccionada.id);
          obtenerConversaciones();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };

  }, [conversacionSeleccionada?.id]);

  // ==========================================
  // ABRIR CONVERSACIÓN
  // ==========================================

  const abrirConversacion = (conversacion) => {

    setConversacionSeleccionada(conversacion);

    setMostrarFormulario(false);
    setError('');
    setExito('');

    obtenerMensajes(conversacion.id);
  };

  // ==========================================
  // CREAR O RECUPERAR CONVERSACIÓN
  // ==========================================

  const obtenerOCrearConversacion = async (uidDestino, asuntoNuevo) => {

    const participante1 = authUid < uidDestino
      ? authUid
      : uidDestino;

    const participante2 = authUid < uidDestino
      ? uidDestino
      : authUid;

    const { data: existente, error: errorBusqueda } = await supabase
      .from('Conversaciones')
      .select('*')
      .eq('participante_1_uid', participante1)
      .eq('participante_2_uid', participante2)
      .maybeSingle();

    if (errorBusqueda) {
      throw new Error('No fue posible consultar la conversación.');
    }

    if (existente) return existente;

    const { data: nueva, error: errorCrear } = await supabase
      .from('Conversaciones')
      .insert({
        participante_1_uid: participante1,
        participante_2_uid: participante2,
        asunto: asuntoNuevo
      })
      .select()
      .single();

    if (errorCrear) {
      throw new Error('No fue posible crear la conversación.');
    }

    return nueva;
  };

  // ==========================================
  // NUEVA CONVERSACIÓN
  // ==========================================

  const iniciarConversacion = async (e) => {

    e.preventDefault();

    setError('');
    setExito('');

    if (!destinatario || !asunto.trim() || !contenido.trim()) {
      setError('Completa todos los campos.');
      return;
    }

    try {

      const conversacion = await obtenerOCrearConversacion(
        destinatario,
        asunto.trim()
      );

      const { error: errorEnvio } = await supabase
        .from('Mensajes')
        .insert({
          conversacion_id: conversacion.id,
          remitente_uid: authUid,
          destinatario_uid: destinatario,
          asunto: asunto.trim(),
          contenido: contenido.trim()
        });

      if (errorEnvio) {
        throw new Error('No fue posible enviar el mensaje.');
      }

      setDestinatario('');
      setAsunto('');
      setContenido('');
      setMostrarFormulario(false);

      await obtenerConversaciones();

      setConversacionSeleccionada(conversacion);
      await obtenerMensajes(conversacion.id);

      setExito('Mensaje enviado correctamente.');

    } catch (error) {

      setError(error.message);

    }
  };

  // ==========================================
  // RESPONDER CONVERSACIÓN
  // ==========================================

  const enviarRespuesta = async (e) => {

    e.preventDefault();

    if (!nuevoMensaje.trim() || !conversacionSeleccionada) {
      return;
    }

    setError('');

    const destinatarioUid =
      conversacionSeleccionada.participante_1_uid === authUid
        ? conversacionSeleccionada.participante_2_uid
        : conversacionSeleccionada.participante_1_uid;

    const { error } = await supabase
      .from('Mensajes')
      .insert({
        conversacion_id: conversacionSeleccionada.id,
        remitente_uid: authUid,
        destinatario_uid: destinatarioUid,
        asunto: conversacionSeleccionada.asunto,
        contenido: nuevoMensaje.trim()
      });

    if (error) {
      setError('No fue posible enviar la respuesta.');
      return;
    }

    setNuevoMensaje('');

    await obtenerMensajes(conversacionSeleccionada.id);
    await obtenerConversaciones();
  };

  // ==========================================
  // FILTRO DE CONVERSACIONES
  // ==========================================

  const conversacionesFiltradas = conversaciones.filter(c => {

    const otroParticipante =
      c.participante_1_uid === authUid
        ? c.participante_2_uid
        : c.participante_1_uid;

    const nombre = obtenerNombreUsuario(otroParticipante);

    return (
      nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      (c.asunto || '').toLowerCase().includes(busqueda.toLowerCase()) ||
      (c.ultimoMensaje?.contenido || '')
        .toLowerCase()
        .includes(busqueda.toLowerCase())
    );

  });

  const totalNoLeidos = conversaciones.reduce(
    (total, c) => total + c.noLeidos,
    0
  );

  // ==========================================
  // INTERFAZ
  // ==========================================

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
            setMostrarFormulario(true);
            setConversacionSeleccionada(null);
            setError('');
            setExito('');
          }}
        >
          + Nuevo mensaje
        </button>

      </div>

      {error && (
        <div className="mensajes-alerta error">{error}</div>
      )}

      {exito && (
        <div className="mensajes-alerta exito">{exito}</div>
      )}

      <div className="mensajes-chat">

        {/* LISTA DE CONVERSACIONES */}

        <aside className="mensajes-sidebar">

          <div className="mensajes-sidebar-encabezado">
            <h3>Conversaciones</h3>

            {totalNoLeidos > 0 && (
              <span>{totalNoLeidos}</span>
            )}
          </div>

          <div className="mensajes-busqueda">
            <input
              type="text"
              placeholder="Buscar conversación..."
              value={busqueda}
              onChange={e => setBusqueda(e.target.value)}
            />
          </div>

          <div className="mensajes-conversaciones">

            {cargando ? (

              <div className="mensajes-vacio">
                Cargando conversaciones...
              </div>

            ) : conversacionesFiltradas.length === 0 ? (

              <div className="mensajes-vacio">
                <strong>No hay conversaciones</strong>
                <p>Inicia una conversación nueva.</p>
              </div>

            ) : (

              conversacionesFiltradas.map(c => {

                const otroParticipante =
                  c.participante_1_uid === authUid
                    ? c.participante_2_uid
                    : c.participante_1_uid;

                return (

                  <button
                    key={c.id}
                    className={`conversacion-item ${
                      conversacionSeleccionada?.id === c.id
                        ? 'seleccionada'
                        : ''
                    }`}
                    onClick={() => abrirConversacion(c)}
                  >

                    <div className="conversacion-avatar">
                      {obtenerIniciales(otroParticipante)}
                    </div>

                    <div className="conversacion-info">

                      <div className="conversacion-info-superior">
                        <strong>
                          {obtenerNombreUsuario(otroParticipante)}
                        </strong>

                        {c.ultimaActividad && (
                          <span>
                            {new Date(c.ultimaActividad)
                              .toLocaleDateString('es-MX')}
                          </span>
                        )}
                      </div>

                      <span className="conversacion-asunto">
                        {c.asunto}
                      </span>

                      <div className="conversacion-info-inferior">

                        <p>
                          {c.ultimoMensaje?.contenido ||
                            'Inicia la conversación'}
                        </p>

                        {c.noLeidos > 0 && (
                          <strong className="conversacion-no-leidos">
                            {c.noLeidos}
                          </strong>
                        )}

                      </div>

                    </div>

                  </button>

                );

              })

            )}

          </div>

        </aside>

        {/* ÁREA PRINCIPAL */}

        <main className="mensajes-chat-principal">

          {mostrarFormulario ? (

            <form
              className="mensaje-formulario"
              onSubmit={iniciarConversacion}
            >

              <h3>Nuevo mensaje</h3>

              <label>Destinatario</label>

              <select
                value={destinatario}
                onChange={e => setDestinatario(e.target.value)}
                required
              >

                <option value="">Selecciona un usuario</option>

                {usuarios
                  .filter(u => u.auth_uid && u.auth_uid !== authUid)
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

                <button
                  type="button"
                  onClick={() => {
                    setMostrarFormulario(false);
                    setError('');
                  }}
                >
                  Cancelar
                </button>

                <button type="submit">
                  Enviar mensaje
                </button>

              </div>

            </form>

          ) : conversacionSeleccionada ? (

            <>

              <div className="chat-encabezado">

                <div className="conversacion-avatar">
                  {obtenerIniciales(
                    conversacionSeleccionada.participante_1_uid === authUid
                      ? conversacionSeleccionada.participante_2_uid
                      : conversacionSeleccionada.participante_1_uid
                  )}
                </div>

                <div>
                  <strong>
                    {obtenerNombreUsuario(
                      conversacionSeleccionada.participante_1_uid === authUid
                        ? conversacionSeleccionada.participante_2_uid
                        : conversacionSeleccionada.participante_1_uid
                    )}
                  </strong>

                  <span>{conversacionSeleccionada.asunto}</span>
                </div>

              </div>

              <div className="chat-mensajes">

                {cargandoMensajes ? (

                  <div className="mensajes-vacio">
                    Cargando mensajes...
                  </div>

                ) : mensajes.length === 0 ? (

                  <div className="mensajes-vacio">
                    Todavía no hay mensajes.
                  </div>

                ) : (

                  mensajes.map(m => (

                    <div
                      key={m.id}
                      className={`chat-mensaje ${
                        m.remitente_uid === authUid
                          ? 'propio'
                          : 'recibido'
                      }`}
                    >

                      <div className="chat-mensaje-contenido">
                        {m.contenido}
                      </div>

                      <span>
                        {new Date(m.created_at).toLocaleTimeString(
                          'es-MX',
                          {
                            hour: '2-digit',
                            minute: '2-digit'
                          }
                        )}
                      </span>

                    </div>

                  ))

                )}

              </div>

              <form
                className="chat-escribir"
                onSubmit={enviarRespuesta}
              >

                <textarea
                  value={nuevoMensaje}
                  onChange={e => setNuevoMensaje(e.target.value)}
                  placeholder="Escribe un mensaje..."
                  rows={2}
                />

                <button
                  type="submit"
                  disabled={!nuevoMensaje.trim()}
                >
                  Enviar
                </button>

              </form>

            </>

          ) : (

            <div className="mensajes-bienvenida">

              <div className="mensajes-bienvenida-icono">✉</div>

              <h3>Tu espacio de comunicación</h3>

              <p>
                Selecciona una conversación para ver los mensajes
                o inicia una nueva conversación.
              </p>

              <button
                onClick={() => setMostrarFormulario(true)}
              >
                Nuevo mensaje
              </button>

            </div>

          )}

        </main>

      </div>

    </section>

  );

}

export default Mensajes;
