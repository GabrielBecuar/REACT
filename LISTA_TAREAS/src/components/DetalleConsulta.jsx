import { useEffect, useState } from 'react';
import { supabase } from '../../utils/supabase.ts';
import './DetalleConsulta.css';
import logo from '../img/Logo.png';
const formularioInicial = {
  Peso: '',
  Altura: '',
  Alergias: '',
  Presion: '',
  Oximetria: '',
  MotivoConsulta: '',
  Padecimientos: '',
  Antecedentes: '',
  ExploracionFisica: '',
  Diagnostico: '',
  Tratamiento: ''
};

function DetalleConsulta({ paciente, usuario, onVolver, onActualizar }) {

  const [formulario, setFormulario] = useState(formularioInicial);
  const [consultaExistente, setConsultaExistente] = useState(null);

  const [nombreMedico, setNombreMedico] = useState('');
  const [cedula, setCedula] = useState('');

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

    const imprimirConsulta = () => {
    window.print();
  };

  const rol = (
    usuario.rol || usuario.Tipo_Usuario || ''
  ).toLowerCase();

  // ==================================
  // CARGAR DATOS DEL MÉDICO Y CONSULTA
  // ==================================

  useEffect(() => {

    const cargarDatos = async () => {

      setCargando(true);
      setError('');

      try {

        // Obtener información del médico
        const { data: medico, error: errorMedico } = await supabase
          .from('Usuarios')
          .select('Nombre, Apellido, Cedula')
          .eq('auth_uid', usuario.auth_uid)
          .maybeSingle();

        if (errorMedico) throw errorMedico;

        const nombre = medico
          ? `${medico.Nombre || ''} ${medico.Apellido || ''}`.trim()
          : `${usuario.Nombre || usuario.nombre || ''} ${usuario.Apellido || usuario.apellido || ''}`.trim();

        setNombreMedico(nombre);
        setCedula(medico?.Cedula || '');

        // Buscar la última consulta pendiente del paciente
        const { data: consulta, error: errorConsulta } = await supabase
          .from('Consultas')
          .select('*')
          .eq('paciente_id', paciente.id)
          .eq('Estado', 'Pendiente')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (errorConsulta) throw errorConsulta;

        if (consulta) {

          setConsultaExistente(consulta);

          setFormulario({
            Peso: consulta.Peso || '',
            Altura: consulta.Altura || '',
            Alergias: consulta.Alergias || '',
            Presion: consulta.Presion || '',
            Oximetria: consulta.Oximetria || '',
            MotivoConsulta: consulta.MotivoConsulta || '',
            Padecimientos: consulta.Padecimientos || '',
            Antecedentes: consulta.Antecedentes || '',
            ExploracionFisica: consulta.ExploracionFisica || '',
            Diagnostico: consulta.Diagnostico || '',
            Tratamiento: consulta.Tratamiento || ''
          });

          // Si ya existe una consulta pendiente,
          // mostramos los datos del médico que la inició.
          setNombreMedico(consulta.NombreMedico || nombre);
          setCedula(consulta.Cedula || medico?.Cedula || '');

        }

      } catch (err) {

        console.error('Error cargando consulta:', err);
        setError(err.message || 'No se pudo cargar la información.');

      } finally {

        setCargando(false);

      }

    };

    cargarDatos();

  }, [paciente.id, usuario.auth_uid]);

  // ==================================
  // MANEJAR CAMPOS
  // ==================================

  const cambiarCampo = (e) => {

    const { name, value } = e.target;

    setFormulario(prev => ({
      ...prev,
      [name]: value
    }));

  };

  // ==================================
  // GUARDAR CONSULTA
  // ==================================

  const guardarConsulta = async (finalizar = false) => {

    setError('');

    if (finalizar) {

      const confirmar = window.confirm(
        '¿Estás seguro de finalizar la consulta? Una vez finalizada quedará registrada como completada.'
      );

      if (!confirmar) return;

    }

    setGuardando(true);

    try {

      const ahora = new Date().toISOString();

      const datos = {
        paciente_id: paciente.id,
        ...formulario,
        Estado: finalizar ? 'Finalizada' : 'Pendiente',
        updated_at: ahora,
        finalizada_at: finalizar ? ahora : null
      };

      let resultado;

      if (consultaExistente) {

        // Actualizar la consulta pendiente existente
        resultado = await supabase
          .from('Consultas')
          .update(datos)
          .eq('id', consultaExistente.id)
          .select()
          .single();

      } else {

        // Crear una consulta nueva
        resultado = await supabase
          .from('Consultas')
          .insert([{
            ...datos,
            medico_auth_uid: usuario.auth_uid,
            NombreMedico: nombreMedico,
            Cedula: cedula || null
          }])
          .select()
          .single();

      }

      if (resultado.error) throw resultado.error;

      // Si se finalizó, actualizar también el estatus de la cita
      if (finalizar) {

        const { error: errorPaciente } = await supabase
          .from('todos')
          .update({ Estatus: 'Completado' })
          .eq('id', paciente.id);

        if (errorPaciente) {
          throw new Error(
            'La consulta se finalizó, pero no se pudo actualizar el estado del paciente: ' +
            errorPaciente.message
          );
        }

      }

      window.alert(
        finalizar
          ? 'La consulta se finalizó correctamente.'
          : 'La consulta se guardó como pendiente.'
      );

      if (onActualizar) {
        await onActualizar();
      }

      onVolver();

    } catch (err) {

      console.error('Error guardando consulta:', err);
      setError(err.message || 'No se pudo guardar la consulta.');

    } finally {

      setGuardando(false);

    }

  };

  // ==================================
  // CANCELAR SIN GUARDAR
  // ==================================

  const cancelarConsulta = () => {

    const confirmar = window.confirm(
      '¿Deseas cancelar esta operación? Los cambios que no hayas guardado se perderán.'
    );

    if (confirmar) {
      onVolver();
    }

  };

  if (cargando) {

    return (
      <div className="consulta-cargando">
        Cargando expediente del paciente...
      </div>
    );

  }

  if (error && !nombreMedico) {

    return (
      <div className="consulta-panel">
        <div className="consulta-error">{error}</div>
        <button className="consulta-btn-secundario" onClick={onVolver}>
          Regresar
        </button>
      </div>
    );

  }

  return (

   <div className="consulta-panel">

      {/* ENCABEZADO */}

      {/* ENCABEZADO */}

<div className="consulta-encabezado no-imprimir">

  <div>
    <span className="consulta-subtitulo">
      EXPEDIENTE CLÍNICO
    </span>

    <h2>Consulta médica</h2>

    <p>Registro de atención del paciente</p>
  </div>

  <div className="consulta-encabezado-derecha">

    <span className="consulta-estado pendiente">
      {consultaExistente ? 'Consulta pendiente' : 'Nueva consulta'}
    </span>

    <button
      type="button"
      className="consulta-btn-imprimir"
      onClick={imprimirConsulta}
    >
      Imprimir consulta
    </button>

  </div>

</div>

{/* ENCABEZADO EXCLUSIVO PARA IMPRESIÓN */}

<div className="consulta-impresion-encabezado">

  <img src={logo} alt="Clínica Integral" />

  <div>
    <h1>Clínica Integral</h1>
    <h2>Expediente de consulta médica</h2>
    <p>Documento de atención médica</p>
  </div>

      </div>

      {/* INFORMACIÓN DEL PACIENTE */}

      <section className="consulta-seccion">

        <h3>Información del paciente</h3>

        <div className="consulta-datos-paciente">

          <div>
            <label>Nombre del paciente</label>
            <strong>{paciente.name} {paciente.lastname}</strong>
          </div>

          <div>
            <label>Doctor encargado</label>
            <strong>{paciente.Doctor_Encargado}</strong>
          </div>

          <div>
            <label>Fecha de cita</label>
            <strong>
              {paciente.Fecha_Cita
                ? new Date(
                    paciente.Fecha_Cita + 'T00:00:00'
                  ).toLocaleDateString('es-MX')
                : 'Sin fecha'}
            </strong>
          </div>

          <div>
            <label>Estado de la cita</label>
            <strong>{paciente.Estatus}</strong>
          </div>

        </div>

      </section>

      <form onSubmit={e => e.preventDefault()}>

        {/* SIGNOS VITALES */}

        <section className="consulta-seccion">

          <h3>Signos vitales</h3>

          <div className="consulta-grid">

            <div className="consulta-campo">
              <label>Peso (kg)</label>
              <input
                type="number"
                name="Peso"
                step="0.01"
                min="0"
                value={formulario.Peso}
                onChange={cambiarCampo}
                placeholder="Ej. 75"
              />
            </div>

            <div className="consulta-campo">
              <label>Altura (cm)</label>
              <input
                type="number"
                name="Altura"
                step="0.1"
                min="0"
                value={formulario.Altura}
                onChange={cambiarCampo}
                placeholder="Ej. 175"
              />
            </div>

            <div className="consulta-campo">
              <label>Presión arterial</label>
              <input
                type="text"
                name="Presion"
                value={formulario.Presion}
                onChange={cambiarCampo}
                placeholder="Ej. 120/80"
              />
            </div>

            <div className="consulta-campo">
              <label>Oximetría (%) · Opcional</label>
              <input
                type="number"
                name="Oximetria"
                min="0"
                max="100"
                value={formulario.Oximetria}
                onChange={cambiarCampo}
                placeholder="Ej. 98"
              />
            </div>

          </div>

        </section>

        {/* INFORMACIÓN CLÍNICA */}

        <section className="consulta-seccion">

          <h3>Información clínica</h3>

          <div className="consulta-campo">
            <label>Alergias</label>
            <textarea
              name="Alergias"
              value={formulario.Alergias}
              onChange={cambiarCampo}
              placeholder="Registrar alergias conocidas..."
              rows="3"
            />
          </div>

          <div className="consulta-campo">
            <label>Motivo de consulta</label>
            <textarea
              name="MotivoConsulta"
              value={formulario.MotivoConsulta}
              onChange={cambiarCampo}
              placeholder="¿Cuál es el motivo de la consulta?"
              rows="3"
            />
          </div>

          <div className="consulta-campo">
            <label>Padecimientos</label>
            <textarea
              name="Padecimientos"
              value={formulario.Padecimientos}
              onChange={cambiarCampo}
              placeholder="Registrar padecimientos..."
              rows="3"
            />
          </div>

          <div className="consulta-campo">
            <label>Antecedentes</label>
            <textarea
              name="Antecedentes"
              value={formulario.Antecedentes}
              onChange={cambiarCampo}
              placeholder="Antecedentes médicos y familiares..."
              rows="3"
            />
          </div>

          <div className="consulta-campo">
            <label>Exploración física</label>
            <textarea
              name="ExploracionFisica"
              value={formulario.ExploracionFisica}
              onChange={cambiarCampo}
              placeholder="Describir los hallazgos de la exploración..."
              rows="4"
            />
          </div>

        </section>

        {/* DIAGNÓSTICO Y TRATAMIENTO */}

        <section className="consulta-seccion">

          <h3>Diagnóstico y tratamiento</h3>

          <div className="consulta-campo">
            <label>Diagnóstico</label>
            <textarea
              name="Diagnostico"
              value={formulario.Diagnostico}
              onChange={cambiarCampo}
              placeholder="Registrar diagnóstico..."
              rows="4"
            />
          </div>

          <div className="consulta-campo">
            <label>Tratamiento</label>
            <textarea
              name="Tratamiento"
              value={formulario.Tratamiento}
              onChange={cambiarCampo}
              placeholder="Registrar tratamiento indicado..."
              rows="4"
            />
          </div>

        </section>

        {/* INFORMACIÓN DEL MÉDICO */}

        <section className="consulta-seccion">

          <h3>Información del médico</h3>

          <div className="consulta-grid">

            <div className="consulta-campo">
              <label>Nombre del médico</label>
              <input
                type="text"
                value={nombreMedico}
                readOnly
              />
            </div>

            <div className="consulta-campo">
              <label>Cédula profesional</label>
              <input
                type="text"
                value={cedula || 'No registrada'}
                readOnly
              />
            </div>

          </div>

         <div className="consulta-firmas">
            <h3>Firmas de conformidad</h3>
            <p>
              Las firmas deberán realizarse físicamente en el documento impreso.
            </p>

            <div className="consulta-firmas-grid">

              <div className="consulta-firma">
                <div className="consulta-linea-firma"></div>
                <strong>{nombreMedico || 'Médico tratante'}</strong>
                <span>Médico tratante</span>
                <span>Cédula profesional: {cedula || 'No registrada'}</span>
              </div>

              <div className="consulta-firma">
                <div className="consulta-linea-firma"></div>
                <strong>{paciente.name} {paciente.lastname}</strong>
                <span>Firma del paciente o responsable</span>
              </div>

            </div>

          </div>

        </section>

        {error && (
          <div className="consulta-error no-imprimir">
            {error}
          </div>
        )}

        {/* ACCIONES */}

        <div className="consulta-acciones no-imprimir">
          <button
            type="button"
            className="consulta-btn-cancelar"
            onClick={cancelarConsulta}
            disabled={guardando}
          >
            Cancelar
          </button>

          <button
          type="button"
          className="consulta-btn-secundario consulta-btn-imprimir"
          onClick={imprimirConsulta}
        >
          Imprimir consulta
        </button>

          <button
            type="button"
            className="consulta-btn-finalizar"
            onClick={() => guardarConsulta(true)}
            disabled={guardando}
          >
            {guardando ? 'Procesando...' : 'Finalizar consulta'}
          </button>

        </div>

      </form>

    </div>

  );

}

export default DetalleConsulta;