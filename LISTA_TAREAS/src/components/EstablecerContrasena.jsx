
import { useState, useEffect } from 'react';
import { supabase } from '../../utils/supabase.ts';
import './EstablecerContrasena.css';

function EstablecerContrasena() {

  const [password, setPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const [error, setError] = useState('');
  const [exito, setExito] = useState(false);
  const [sesionValida, setSesionValida] = useState(false);


  // VERIFICAR INVITACIÓN
  useEffect(() => {

    const verificarInvitacion = async () => {

      try {

        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;

        if (!data.session) {
          setError(
            'La invitación no es válida o ha expirado. Solicita una nueva invitación.'
          );
          return;
        }

        setSesionValida(true);

      } catch (err) {

        setError(err.message);

      } finally {

        setCargando(false);

      }

    };

    verificarInvitacion();

  }, []);


  // GUARDAR CONTRASEÑA
  const establecerPassword = async (e) => {

    e.preventDefault();

    setError('');

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (password !== confirmarPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setGuardando(true);

    try {

      const { data, error } = await supabase.auth.updateUser({
        password: password
      });

      if (error) throw error;

      if (!data.user) {
        throw new Error('No se pudo actualizar la contraseña.');
      }

      setExito(true);

    } catch (err) {

      setError(err.message);

    } finally {

      setGuardando(false);

    }

  };


  // REGRESAR AL LOGIN
  const irAlLogin = async () => {

    await supabase.auth.signOut();

    window.location.href = '/';

  };


  if (cargando) {
    return (
      <div className="password-pantalla">
        <div className="password-card">
          <p>Verificando invitación...</p>
        </div>
      </div>
    );
  }


  return (

    <div className="password-pantalla">

      <div className="password-card">

        <div className="password-logo">
          Clínica Integral
        </div>

        {exito ? (

          <div className="password-exito">

            <div className="password-icono-exito">
              ✓
            </div>

            <h2>¡Cuenta configurada!</h2>

            <p>
              Tu contraseña se ha creado correctamente.
              Ya puedes ingresar a Clínica Integral.
            </p>

            <button onClick={irAlLogin}>
              Ir al inicio de sesión
            </button>

          </div>

        ) : (

          <>

            <h2>Crear contraseña</h2>

            <p className="password-descripcion">
              Bienvenido a Clínica Integral.
              Configura tu contraseña para comenzar.
            </p>

            {sesionValida ? (

              <form onSubmit={establecerPassword}>

                <div className="password-campo">

                  <label>Nueva contraseña</label>

                  <input
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    minLength={8}
                    required
                  />

                </div>

                <div className="password-campo">

                  <label>Confirmar contraseña</label>

                  <input
                    type="password"
                    value={confirmarPassword}
                    onChange={e => setConfirmarPassword(e.target.value)}
                    placeholder="Repite tu contraseña"
                    required
                  />

                </div>

                {error && (
                  <div className="password-error">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={guardando}
                >
                  {guardando
                    ? 'Guardando contraseña...'
                    : 'Crear contraseña'}
                </button>

              </form>

            ) : (

              <div className="password-error">
                {error}
              </div>

            )}

          </>

        )}

      </div>

    </div>

  );

}

export default EstablecerContrasena;
