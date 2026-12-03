
import { useState } from 'react';
import { supabase } from '../../utils/supabase.ts';
import './Login.css';

function Login({ onLogin }) {

  const [correo, setCorreo] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const [mostrarPassword, setMostrarPassword] = useState(false);

  const iniciarSesion = async (e) => {

    e.preventDefault();

    setError("");
    setCargando(true);

    try {

      const { data, error } = await supabase.auth.signInWithPassword({
        email: correo.trim(),
        password: password
      });

      if (error) throw error;

      const { data: perfil, error: errorPerfil } = await supabase
        .from('Usuarios')
        .select('*')
        .eq('auth_uid', data.user.id)
        .maybeSingle();

      if (errorPerfil) throw errorPerfil;

      if (!perfil) {
        await supabase.auth.signOut();
        throw new Error("No existe un perfil asociado a esta cuenta.");
      }

      const rol = perfil.Tipo_Usuario?.toLowerCase();

      if (!['admin', 'doctor', 'recepcion'].includes(rol)) {
        await supabase.auth.signOut();
        throw new Error("Tu cuenta no tiene un rol autorizado.");
      }

      onLogin({
        ...perfil,
        rol: rol,
        nombre: perfil.Nombre
      });

    } catch (error) {

      setError(error.message || "Error al iniciar sesión.");

    } finally {

      setCargando(false);

    }

  };

  return (

    <div className="login-page">

      <div className="login-card">

        <div className="login-header">

            <img className="imgLogin" src="././src/img/LogoLogin.png" alt="Icono de salud" />

          <p>Sistema de administración clínica</p>

        </div>

        <div className="login-divider"></div>

        <div className="login-welcome">
          <h2>Bienvenido</h2>
          <p>Ingresa tus credenciales para continuar.</p>
        </div>

        <form onSubmit={iniciarSesion}>

          <div className="login-field">

            <label>Correo electrónico</label>

            <input
              type="email"
              placeholder="correo@ejemplo.com"
              value={correo}
              onChange={e => setCorreo(e.target.value)}
              required
            />

          </div>

          <div className="login-field">

            <label>Contraseña</label>

            <div className="password-container">

              <input
                type={mostrarPassword ? "text" : "password"}
                placeholder="Ingresa tu contraseña"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />

              <button
                type="button"
                className="toggle-password"
                onClick={() => setMostrarPassword(!mostrarPassword)}
              >
                {mostrarPassword ? "Ocultar" : "Ver"}
              </button>

            </div>

          </div>

          {error && (
            <div className="login-error">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="login-button"
            disabled={cargando}
          >
            {cargando ? "Verificando acceso..." : "Iniciar sesión"}
          </button>

        </form>

        <div className="login-footer">
          Sistema de acceso exclusivo para personal autorizado
        </div>

      </div>

    </div>

  );

}

export default Login;
