
import { useEffect, useState } from 'react';
import { supabase } from '../../utils/supabase.ts';
import './Disponibilidad.css';

const diasSemana = [
  { numero: 1, nombre: 'Lunes' },
  { numero: 2, nombre: 'Martes' },
  { numero: 3, nombre: 'Miércoles' },
  { numero: 4, nombre: 'Jueves' },
  { numero: 5, nombre: 'Viernes' },
  { numero: 6, nombre: 'Sábado' },
  { numero: 0, nombre: 'Domingo' }
];

const crearHorarioInicial = () =>
  diasSemana.map(dia => ({
    dia_semana: dia.numero,
    activo: dia.numero >= 1 && dia.numero <= 5,
    hora_inicio: '10:00',
    hora_fin: '18:00'
  }));

function Disponibilidad() {

  const [doctores, setDoctores] = useState([]);
  const [doctorSeleccionado, setDoctorSeleccionado] = useState('');
  const [horarios, setHorarios] = useState(crearHorarioInicial());

  const [cargandoDoctores, setCargandoDoctores] = useState(true);
  const [cargandoHorarios, setCargandoHorarios] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  // ==================================
  // CONSULTAR DOCTORES
  // ==================================

  useEffect(() => {

    const obtenerDoctores = async () => {

      setCargandoDoctores(true);
      setError('');

      const { data, error } = await supabase
        .from('Usuarios')
        .select('auth_uid, Nombre, Apellido')
        .eq('Tipo_Usuario', 'Doctor')
        .order('Nombre');

      if (error) {
        console.error('Error consultando doctores:', error);
        setError('No se pudieron cargar los doctores: ' + error.message);
      } else {
        setDoctores(data || []);

        if (data?.length > 0) {
          setDoctorSeleccionado(data[0].auth_uid);
        }
      }

      setCargandoDoctores(false);
    };

    obtenerDoctores();

  }, []);

  // ==================================
  // CONSULTAR HORARIOS DEL DOCTOR
  // ==================================

  useEffect(() => {

    if (!doctorSeleccionado) {
      setHorarios(crearHorarioInicial());
      return;
    }

    let activo = true;

    const obtenerHorarios = async () => {

      setCargandoHorarios(true);
      setMensaje('');
      setError('');

      const { data, error } = await supabase
        .from('Disponibilidad_Doctor')
        .select('*')
        .eq('doctor_auth_uid', doctorSeleccionado);

      if (!activo) return;

      if (error) {

        console.error('Error consultando disponibilidad:', error);
        setError('No se pudieron cargar los horarios: ' + error.message);

      } else {

        const horariosGuardados = crearHorarioInicial();

        (data || []).forEach(registro => {

          const indice = horariosGuardados.findIndex(
            horario => horario.dia_semana === registro.dia_semana
          );

          if (indice !== -1) {
            horariosGuardados[indice] = {
              dia_semana: registro.dia_semana,
              activo: registro.activo,
              hora_inicio: registro.hora_inicio?.slice(0, 5) || '10:00',
              hora_fin: registro.hora_fin?.slice(0, 5) || '18:00'
            };
          }

        });

        setHorarios(horariosGuardados);

      }

      setCargandoHorarios(false);

    };

    obtenerHorarios();

    return () => {
      activo = false;
    };

  }, [doctorSeleccionado]);

  // ==================================
  // CAMBIAR HORARIO
  // ==================================

  const cambiarHorario = (dia, campo, valor) => {

    setHorarios(actuales =>
      actuales.map(horario =>
        horario.dia_semana === dia
          ? { ...horario, [campo]: valor }
          : horario
      )
    );

    setMensaje('');
    setError('');

  };

  // ==================================
  // GUARDAR DISPONIBILIDAD
  // ==================================

  const guardarDisponibilidad = async () => {

    if (!doctorSeleccionado) {
      setError('Selecciona un doctor.');
      return;
    }

    const horariosInvalidos = horarios.filter(
      horario =>
        horario.activo &&
        (
          !horario.hora_inicio ||
          !horario.hora_fin ||
          horario.hora_fin <= horario.hora_inicio
        )
    );

    if (horariosInvalidos.length > 0) {
      setError('Verifica los horarios: la hora final debe ser posterior a la hora inicial.');
      return;
    }

    setGuardando(true);
    setMensaje('');
    setError('');

    const registros = horarios.map(horario => ({
      doctor_auth_uid: doctorSeleccionado,
      dia_semana: horario.dia_semana,
      hora_inicio: horario.hora_inicio,
      hora_fin: horario.hora_fin,
      activo: horario.activo
    }));

    const { error } = await supabase
      .from('Disponibilidad_Doctor')
      .upsert(registros, {
        onConflict: 'doctor_auth_uid,dia_semana'
      });

    if (error) {

      console.error('Error guardando disponibilidad:', error);
      setError('No se pudo guardar la disponibilidad: ' + error.message);

    } else {

      setMensaje('La disponibilidad se guardó correctamente.');

    }

    setGuardando(false);

  };

  // ==================================
  // INTERFAZ
  // ==================================

  return (

    <section className="disponibilidad">

      <div className="disponibilidad-encabezado">
        <div>
          <h2>Disponibilidad de doctores</h2>
          <p>
            Configura los días y horarios en los que cada doctor puede recibir pacientes.
          </p>
        </div>
      </div>

      {cargandoDoctores ? (

        <div className="cargando">
          Cargando doctores...
        </div>

      ) : doctores.length === 0 ? (

        <div className="disponibilidad-vacia">
          No hay doctores registrados.
        </div>

      ) : (

        <div className="disponibilidad-panel">

          <div className="disponibilidad-campo">
            <label htmlFor="doctor-disponibilidad">
              Seleccionar doctor
            </label>

            <select
              id="doctor-disponibilidad"
              value={doctorSeleccionado}
              onChange={e => setDoctorSeleccionado(e.target.value)}
            >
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

          <div className="disponibilidad-titulo">
            <h3>Horario semanal</h3>
            <p>Activa los días laborales y establece la jornada de cada día.</p>
          </div>

          {cargandoHorarios ? (

            <div className="cargando">
              Consultando disponibilidad...
            </div>

          ) : (

            <div className="disponibilidad-lista">

              {horarios.map(horario => {

                const dia = diasSemana.find(
                  d => d.numero === horario.dia_semana
                );

                return (

                  <div
                    className={`disponibilidad-dia ${
                      horario.activo ? 'dia-activo' : ''
                    }`}
                    key={horario.dia_semana}
                  >

                    <div className="disponibilidad-dia-nombre">
                      <input
                        type="checkbox"
                        checked={horario.activo}
                        onChange={e =>
                          cambiarHorario(
                            horario.dia_semana,
                            'activo',
                            e.target.checked
                          )
                        }
                      />

                      <strong>{dia.nombre}</strong>
                    </div>

                    <div className="disponibilidad-horas">

                      <div>
                        <label>Desde</label>
                        <input
                          type="time"
                          value={horario.hora_inicio}
                          disabled={!horario.activo}
                          onChange={e =>
                            cambiarHorario(
                              horario.dia_semana,
                              'hora_inicio',
                              e.target.value
                            )
                          }
                        />
                      </div>

                      <span className="disponibilidad-separador">
                        hasta
                      </span>

                      <div>
                        <label>Hasta</label>
                        <input
                          type="time"
                          value={horario.hora_fin}
                          disabled={!horario.activo}
                          onChange={e =>
                            cambiarHorario(
                              horario.dia_semana,
                              'hora_fin',
                              e.target.value
                            )
                          }
                        />
                      </div>

                    </div>

                    <span className={
                      horario.activo
                        ? 'disponibilidad-estado activo'
                        : 'disponibilidad-estado inactivo'
                    }>
                      {horario.activo ? 'Disponible' : 'No trabaja'}
                    </span>

                  </div>

                );

              })}

            </div>

          )}

          {error && (
            <div className="mensaje-error">
              {error}
            </div>
          )}

          {mensaje && (
            <div className="disponibilidad-exito">
              {mensaje}
            </div>
          )}

          <div className="disponibilidad-acciones">
            <button
              type="button"
              className="btn-agregar"
              onClick={guardarDisponibilidad}
              disabled={guardando || cargandoHorarios}
            >
              {guardando ? 'Guardando...' : 'Guardar disponibilidad'}
            </button>
          </div>

        </div>

      )}

    </section>

  );

}

export default Disponibilidad;
