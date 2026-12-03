import { useState,useEffect } from 'react'
function TodoApp (props){

  // 1. Estados
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  // 2. Consultar API al cargar el componente
  useEffect(() => {

    const obtenerUsuarios = async () => {

      try {

        const response = await fetch(
          "https://jsonplaceholder.typicode.com/users"
        );

        if (!response.ok) {
          throw new Error("Error al consultar usuarios");
        }

        const data = await response.json();

        setUsuarios(data);

      } catch (error) {

        setError(error.message);

      } finally {

        setCargando(false);

      }
    };

    obtenerUsuarios();

  }, []);

  // 3. Renderizar interfaz
  return (
    <div>

      <h1>Lista de usuarios</h1>

      {cargando && <p>Cargando usuarios...</p>}

      {error && <p>{error}</p>}

      {!cargando && !error && (

        <div>

          {usuarios.map(usuario => (

            <div className="usuario" key={usuario.id}>

              <h3 className="usuario-nombre">{usuario.name}</h3>

              <p className="usuario-email">Correo: {usuario.email}</p>

              <p className="usuario-city">Ciudad: {usuario.address.city}</p>

              <hr />

            </div>

          ))}

        </div>

      )}

    </div>
  );
}



export default TodoApp