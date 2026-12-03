
import { useState, useEffect } from 'react';
import { supabase } from '../utils/supabase.ts';

import Login from './components/Login.jsx';
import Sistema from './Sistema.jsx';
import EstablecerContrasena from './components/EstablecerContrasena.jsx';

import './App.css';

function App() {

  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);

  // CONSULTAR PERFIL DEL USUARIO AUTENTICADO
  const obtenerPerfil = async (session) => {

    if (!session) {
      setUsuario(null);
      return;
    }

    const { data: perfil, error } = await supabase
      .from('Usuarios')
      .select(`
        id,
        auth_uid,
        Nombre,
        Apellido,
        Tipo_Usuario,
        Correo,
        Ciudad
      `)
      .eq('auth_uid', session.user.id)
      .single();

    if (error || !perfil) {

      console.error('Error obteniendo perfil:', error);

      setUsuario(null);
      await supabase.auth.signOut();

      return;
    }

    setUsuario({
      ...perfil,
      nombre: perfil.Nombre,
      apellido: perfil.Apellido,
      correo: perfil.Correo,
      ciudad: perfil.Ciudad,
      rol: (perfil.Tipo_Usuario || '').toLowerCase()
    });

  };


  useEffect(() => {

    // La pantalla de contraseña tiene su propio flujo.
    if (window.location.pathname === '/establecer-contrasena') {
      setCargando(false);
      return;
    }

    async function verificarSesion() {

      const { data, error } = await supabase.auth.getSession();

      if (error) {
        console.error('Error verificando sesión:', error);
      }

      if (data.session) {
        await obtenerPerfil(data.session);
      }

      setCargando(false);

    }

    verificarSesion();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (event, session) => {

        if (event === 'SIGNED_OUT' || !session) {
          setUsuario(null);
        }

      }
    );

    return () => {
      listener.subscription.unsubscribe();
    };

  }, []);


  const cerrarSesion = async () => {

    await supabase.auth.signOut();

    setUsuario(null);

  };


  // RUTA PARA CREAR CONTRASEÑA
  if (window.location.pathname === '/establecer-contrasena') {
    return <EstablecerContrasena />;
  }


  if (cargando) {
    return <h2>Cargando...</h2>;
  }


  if (!usuario) {
    return <Login onLogin={setUsuario} />;
  }


  return (
    <Sistema
      usuario={usuario}
      cerrarSesion={cerrarSesion}
    />
  );

}

export default App;
