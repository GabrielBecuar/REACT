import { useEffect, useRef, useState } from 'react';
import { supabase } from '../../utils/supabase.ts';

import './MiPerfil.css';

function MiPerfil({ onAvatarChange, tema, onTemaChange }) {
  const [perfil, setPerfil] = useState({
    Nombre: '',
    Apellido: '',
    Correo: '',
    Ciudad: '',
    Cedula: '',
    Tipo_Usuario: ''
  });

  const [authUser, setAuthUser] = useState(null);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [archivoAvatar, setArchivoAvatar] = useState(null);
  const [previewAvatar, setPreviewAvatar] = useState('');

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [subiendoAvatar, setSubiendoAvatar] = useState(false);
  const [eliminandoAvatar, setEliminandoAvatar] = useState(false);

  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  const [passwordActual, setPasswordActual] = useState('');
  const [passwordNuevo, setPasswordNuevo] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [cambiandoPassword, setCambiandoPassword] = useState(false);

  const inputAvatarRef = useRef(null);

  useEffect(() => {
    obtenerPerfil();
  }, []);

  useEffect(() => {
    return () => {
      if (previewAvatar) {
        URL.revokeObjectURL(previewAvatar);
      }
    };
  }, [previewAvatar]);

  const obtenerPerfil = async () => {
    setCargando(true);
    setError('');

    try {
      const { data, error: authError } = await supabase.auth.getUser();

      if (authError) throw authError;

      const usuarioAuth = data.user;

      if (!usuarioAuth) {
        throw new Error('No se encontró una sesión activa.');
      }

      setAuthUser(usuarioAuth);

      const { data: datosPerfil, error: perfilError } = await supabase
        .from('Usuarios')
        .select('Nombre, Apellido, Correo, Ciudad, Cedula, Tipo_Usuario')
        .eq('auth_uid', usuarioAuth.id)
        .single();

      if (perfilError) throw perfilError;

      setPerfil({
        Nombre: datosPerfil.Nombre || '',
        Apellido: datosPerfil.Apellido || '',
        Correo: datosPerfil.Correo || usuarioAuth.email || '',
        Ciudad: datosPerfil.Ciudad || '',
        Cedula: datosPerfil.Cedula || '',
        Tipo_Usuario: datosPerfil.Tipo_Usuario || ''
      });

      // Obtener fotografía desde el bucket privado.
      const rutaAvatar = `${usuarioAuth.id}/avatar`;

      const { data: avatarData, error: avatarError } = await supabase
        .storage
        .from('avatars')
        .createSignedUrl(rutaAvatar, 3600);

      if (avatarError) {
        setAvatarUrl('');
      } else {
        setAvatarUrl(avatarData.signedUrl);
        onAvatarChange?.(avatarData.signedUrl);
      }

    } catch (err) {
      console.error('Error al obtener perfil:', err);
      setError(err.message || 'No fue posible cargar tu perfil.');
    } finally {
      setCargando(false);
    }
  };

  const manejarCambio = (e) => {
    const { name, value } = e.target;

    setPerfil((previo) => ({
      ...previo,
      [name]: value
    }));
  };

  const seleccionarAvatar = (e) => {
    setMensaje('');
    setError('');

    const archivo = e.target.files?.[0];

    if (!archivo) return;

    const tiposPermitidos = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!tiposPermitidos.includes(archivo.type)) {
      setError('Selecciona una imagen JPG, PNG o WebP.');
      e.target.value = '';
      return;
    }

    if (archivo.size > 2 * 1024 * 1024) {
      setError('La imagen no debe superar los 2 MB.');
      e.target.value = '';
      return;
    }

    setArchivoAvatar(archivo);
    setPreviewAvatar(URL.createObjectURL(archivo));
  };

  const subirAvatar = async () => {
    if (!archivoAvatar || !authUser) return;

    setMensaje('');
    setError('');
    setSubiendoAvatar(true);

    try {
      const rutaAvatar = `${authUser.id}/avatar`;

      const { error: uploadError } = await supabase
        .storage
        .from('avatars')
        .upload(rutaAvatar, archivoAvatar, {
          upsert: true,
          contentType: archivoAvatar.type,
          cacheControl: '3600'
        });

      if (uploadError) throw uploadError;

      const { data: avatarData, error: urlError } = await supabase
        .storage
        .from('avatars')
        .createSignedUrl(rutaAvatar, 3600);

      if (urlError) throw urlError;

      setAvatarUrl(avatarData.signedUrl);
      onAvatarChange?.(avatarData.signedUrl);
      setArchivoAvatar(null);
      setPreviewAvatar('');

      if (inputAvatarRef.current) {
        inputAvatarRef.current.value = '';
      }

      setMensaje('Tu fotografía se actualizó correctamente.');

    } catch (err) {
      console.error('Error al subir fotografía:', err);
      setError(err.message || 'No fue posible subir la fotografía.');
    } finally {
      setSubiendoAvatar(false);
    }
  };

  const cancelarSeleccionAvatar = () => {
    setArchivoAvatar(null);
    setPreviewAvatar('');

    if (inputAvatarRef.current) {
      inputAvatarRef.current.value = '';
    }
  };

  const eliminarAvatar = async () => {
    if (!authUser) return;

    const confirmar = window.confirm(
      '¿Estás seguro de que deseas eliminar tu fotografía?'
    );

    if (!confirmar) return;

    setMensaje('');
    setError('');
    setEliminandoAvatar(true);

    try {
      const rutaAvatar = `${authUser.id}/avatar`;

      const { error: deleteError } = await supabase
        .storage
        .from('avatars')
        .remove([rutaAvatar]);

      if (deleteError) throw deleteError;

      setAvatarUrl('');
      onAvatarChange?.('');
      setArchivoAvatar(null);
      setPreviewAvatar('');

      if (inputAvatarRef.current) {
        inputAvatarRef.current.value = '';
      }

      setMensaje('Tu fotografía fue eliminada correctamente.');

    } catch (err) {
      console.error('Error al eliminar fotografía:', err);
      setError(err.message || 'No fue posible eliminar la fotografía.');
    } finally {
      setEliminandoAvatar(false);
    }
  };

  const guardarPerfil = async (e) => {
    e.preventDefault();

    setMensaje('');
    setError('');

    if (!perfil.Nombre.trim() || !perfil.Apellido.trim()) {
      setError('El nombre y el apellido son obligatorios.');
      return;
    }

    if (!authUser) {
      setError('No se encontró el usuario autenticado.');
      return;
    }

    setGuardando(true);

    try {
      const { data, error: updateError } = await supabase
        .from('Usuarios')
        .update({
          Nombre: perfil.Nombre.trim(),
          Apellido: perfil.Apellido.trim(),
          Ciudad: perfil.Ciudad.trim(),
          Cedula: perfil.Cedula.trim()
        })
        .eq('auth_uid', authUser.id)
        .select('Nombre, Apellido, Correo, Ciudad, Cedula, Tipo_Usuario')
        .single();

      if (updateError) throw updateError;

      setPerfil((previo) => ({
        ...previo,
        ...data
      }));

      setMensaje('Tus datos se actualizaron correctamente.');

    } catch (err) {
      console.error('Error al guardar perfil:', err);
      setError(err.message || 'No fue posible guardar los cambios.');
    } finally {
      setGuardando(false);
    }
  };

  const cambiarPassword = async (e) => {
    e.preventDefault();

    setMensaje('');
    setError('');

    if (!passwordActual || !passwordNuevo || !confirmarPassword) {
      setError('Completa todos los campos de contraseña.');
      return;
    }

    if (passwordNuevo.length < 8) {
      setError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (passwordNuevo !== confirmarPassword) {
      setError('Las contraseñas nuevas no coinciden.');
      return;
    }

    if (passwordActual === passwordNuevo) {
      setError('La nueva contraseña debe ser diferente a la actual.');
      return;
    }

    setCambiandoPassword(true);

    try {
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: authUser.email,
        password: passwordActual
      });

      if (loginError) {
        throw new Error('La contraseña actual es incorrecta.');
      }

      const { error: passwordError } = await supabase.auth.updateUser({
        password: passwordNuevo
      });

      if (passwordError) throw passwordError;

      setPasswordActual('');
      setPasswordNuevo('');
      setConfirmarPassword('');
      setMensaje('Tu contraseña se actualizó correctamente.');

    } catch (err) {
      console.error('Error al cambiar contraseña:', err);
      setError(err.message || 'No fue posible cambiar la contraseña.');
    } finally {
      setCambiandoPassword(false);
    }
  };

  if (cargando) {
    return <div className="perfil-cargando">Cargando tu perfil...</div>;
  }

  if (error && !authUser) {
    return (
      <div className="perfil-contenedor">
        <div className="perfil-mensaje error">{error}</div>
        <button type="button" onClick={obtenerPerfil}>
          Intentar nuevamente
        </button>
      </div>
    );
  }

  const iniciales = `${perfil.Nombre?.charAt(0) || ''}${perfil.Apellido?.charAt(0) || ''}`;

  return (
    <div className="perfil-contenedor">
      <div className="perfil-encabezado">
        <div>
          <h2>Mi perfil</h2>
          <p>Consulta y administra tu información personal.</p>
        </div>
      </div>

      {mensaje && (
        <div className="perfil-mensaje exito">{mensaje}</div>
      )}

      {error && (
        <div className="perfil-mensaje error">{error}</div>
      )}

      <section className="perfil-tarjeta perfil-foto-tarjeta">
        <div className="perfil-tarjeta-encabezado">
          <h3>Fotografía de perfil</h3>
          <p>Personaliza tu cuenta con una fotografía.</p>
        </div>

        <div className="perfil-foto-contenido">
          <div className="perfil-foto">
            {previewAvatar || avatarUrl ? (
              <img
                src={previewAvatar || avatarUrl}
                alt="Fotografía de perfil"
              />
            ) : (
              <span>{iniciales || 'U'}</span>
            )}
          </div>

          <div className="perfil-foto-controles">
            <input
              ref={inputAvatarRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={seleccionarAvatar}
              hidden
            />

            <button
              type="button"
              className="perfil-btn-secundario"
              onClick={() => inputAvatarRef.current?.click()}
            >
              Seleccionar fotografía
            </button>

            <small>JPG, PNG o WebP. Tamaño máximo: 2 MB.</small>

            {archivoAvatar && (
              <div className="perfil-foto-acciones">
                <button
                  type="button"
                  onClick={subirAvatar}
                  disabled={subiendoAvatar}
                >
                  {subiendoAvatar ? 'Subiendo...' : 'Guardar fotografía'}
                </button>

                <button
                  type="button"
                  className="perfil-btn-cancelar"
                  onClick={cancelarSeleccionAvatar}
                  disabled={subiendoAvatar}
                >
                  Cancelar
                </button>
              </div>
            )}

            {avatarUrl && !archivoAvatar && (
              <button
                type="button"
                className="perfil-btn-eliminar"
                onClick={eliminarAvatar}
                disabled={eliminandoAvatar}
              >
                {eliminandoAvatar ? 'Eliminando...' : 'Eliminar fotografía'}
              </button>
            )}
          </div>
        </div>
      </section>

      <form className="perfil-tarjeta" onSubmit={guardarPerfil}>
        <div className="perfil-tarjeta-encabezado">
          <h3>Información personal</h3>
          <p>Actualiza tus datos personales.</p>
        </div>

        <div className="perfil-grid">
          <div className="perfil-campo">
            <label>Nombre</label>
            <input
              type="text"
              name="Nombre"
              value={perfil.Nombre}
              onChange={manejarCambio}
              required
            />
          </div>

          <div className="perfil-campo">
            <label>Apellido</label>
            <input
              type="text"
              name="Apellido"
              value={perfil.Apellido}
              onChange={manejarCambio}
              required
            />
          </div>

          <div className="perfil-campo">
            <label>Correo electrónico</label>
            <input
              type="email"
              value={perfil.Correo}
              disabled
            />
            <small>El correo no se modifica desde esta sección.</small>
          </div>

          <div className="perfil-campo">
            <label>Ciudad</label>
            <input
              type="text"
              name="Ciudad"
              value={perfil.Ciudad}
              onChange={manejarCambio}
            />
          </div>

          <div className="perfil-campo">
            <label>Cédula profesional</label>
            <input
              type="text"
              name="Cedula"
              value={perfil.Cedula}
              onChange={manejarCambio}
            />
          </div>

          <div className="perfil-campo">
            <label>Tipo de usuario</label>
            <input
              type="text"
              value={perfil.Tipo_Usuario}
              disabled
            />
            <small>El rol es administrado por el sistema.</small>
          </div>
        </div>

        <div className="perfil-acciones">
          <button type="submit" disabled={guardando}>
            {guardando ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </form>

      <form className="perfil-tarjeta" onSubmit={cambiarPassword}>
        <div className="perfil-tarjeta-encabezado">
          <h3>Seguridad</h3>
          <p>Cambia la contraseña de acceso a tu cuenta.</p>
        </div>

        <div className="perfil-grid">
          <div className="perfil-campo perfil-campo-completo">
            <label>Contraseña actual</label>
            <input
              type="password"
              autoComplete="current-password"
              value={passwordActual}
              onChange={(e) => setPasswordActual(e.target.value)}
            />
          </div>

          <div className="perfil-campo">
            <label>Nueva contraseña</label>
            <input
              type="password"
              autoComplete="new-password"
              value={passwordNuevo}
              onChange={(e) => setPasswordNuevo(e.target.value)}
            />
          </div>

          <div className="perfil-campo">
            <label>Confirmar nueva contraseña</label>
            <input
              type="password"
              autoComplete="new-password"
              value={confirmarPassword}
              onChange={(e) => setConfirmarPassword(e.target.value)}
            />
          </div>
        </div>

        <div className="perfil-acciones">
          <button type="submit" disabled={cambiandoPassword}>
            {cambiandoPassword ? 'Actualizando...' : 'Cambiar contraseña'}
          </button>
        </div>
      </form>
      <section className="preferencias-seccion">

  <div className="preferencias-encabezado">
    <div>
      <h2>Preferencias de apariencia</h2>
      <p>Personaliza cómo visualizas Clínica Integral.</p>
    </div>
  </div>

  <div className="preferencias-opciones">

    <button
      type="button"
      className={`preferencia-tema ${tema === 'claro' ? 'seleccionado' : ''}`}
      onClick={() => onTemaChange('claro')}
    >
      <span className="preferencia-icono">☀️</span>

      <div>
        <strong>Tema claro</strong>
        <p>Apariencia luminosa y tradicional.</p>
      </div>

      {tema === 'claro' && <span className="preferencia-check">✓</span>}
    </button>

    <button
      type="button"
      className={`preferencia-tema ${tema === 'oscuro' ? 'seleccionado' : ''}`}
      onClick={() => onTemaChange('oscuro')}
    >
      <span className="preferencia-icono">🌙</span>

      <div>
        <strong>Tema oscuro</strong>
        <p>Apariencia oscura para reducir el brillo.</p>
      </div>

      {tema === 'oscuro' && <span className="preferencia-check">✓</span>}
    </button>

  </div>

</section>
    </div>
  );
}

export default MiPerfil;