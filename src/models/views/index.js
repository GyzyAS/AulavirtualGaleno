import { DataTypes } from 'sequelize';
import { sequelize } from '../../config/database.js';

const readOnlyHooks = {
  beforeCreate: () => {
    throw new Error('Las vistas PostgreSQL son de solo lectura.');
  },
  beforeUpdate: () => {
    throw new Error('Las vistas PostgreSQL son de solo lectura.');
  },
  beforeDestroy: () => {
    throw new Error('Las vistas PostgreSQL son de solo lectura.');
  },
  beforeBulkCreate: () => {
    throw new Error('Las vistas PostgreSQL son de solo lectura.');
  },
  beforeBulkUpdate: () => {
    throw new Error('Las vistas PostgreSQL son de solo lectura.');
  },
  beforeBulkDestroy: () => {
    throw new Error('Las vistas PostgreSQL son de solo lectura.');
  }
};

const view = (name, attributes) =>
  sequelize.define(name, attributes, {
    tableName: name,
    timestamps: false,
    freezeTableName: true,
    hooks: readOnlyHooks
  });

const integerKey = { type: DataTypes.INTEGER, primaryKey: true };
const uuid = { type: DataTypes.UUID };
const decimal = () => ({ type: DataTypes.DECIMAL });

export const StudentListView = view('vw_alumnos_listado', {
  id: integerKey,
  publicId: { ...uuid, field: 'public_id' },
  codigo: DataTypes.STRING,
  dni: DataTypes.STRING,
  nombreCompleto: { type: DataTypes.STRING, field: 'nombre_completo' },
  grado: DataTypes.STRING,
  seccion: DataTypes.STRING,
  periodo: DataTypes.STRING,
  estado: DataTypes.STRING
});
export const ActiveStudentView = view('vw_alumnos_activos', StudentListView.getAttributes());
export const AdminDashboardView = view('vw_dashboard_administrador', {
  totalAlumnos: { type: DataTypes.INTEGER, primaryKey: true, field: 'total_alumnos' },
  simulacrosActivos: { type: DataTypes.INTEGER, field: 'simulacros_activos' },
  evaluacionesRendidas: { type: DataTypes.INTEGER, field: 'evaluaciones_rendidas' },
  promedioPorcentaje: { ...decimal(), field: 'promedio_porcentaje' },
  alumnosRequierenApoyo: { type: DataTypes.INTEGER, field: 'alumnos_requieren_apoyo' }
});
export const StudentDashboardView = view('vw_dashboard_alumno', {
  alumnoId: { ...integerKey, field: 'alumno_id' },
  alumnoPublicId: { ...uuid, field: 'alumno_public_id' },
  simulacrosRendidos: { type: DataTypes.INTEGER, field: 'simulacros_rendidos' },
  promedio: decimal(),
  mejorPorcentaje: { ...decimal(), field: 'mejor_porcentaje' },
  ultimoPorcentaje: { ...decimal(), field: 'ultimo_porcentaje' }
});
export const SimulationSummaryView = view('vw_simulacros_resumen', {
  id: integerKey,
  publicId: { ...uuid, field: 'public_id' },
  codigo: DataTypes.STRING,
  nombre: DataTypes.STRING,
  estado: DataTypes.STRING,
  totalPreguntas: { type: DataTypes.INTEGER, field: 'total_preguntas' },
  totalAsignados: { type: DataTypes.INTEGER, field: 'total_asignados' },
  totalFinalizados: { type: DataTypes.INTEGER, field: 'total_finalizados' },
  promedio: decimal()
});
export const AvailableSimulationView = view('vw_simulacros_disponibles_alumno', {
  asignacionId: { ...integerKey, field: 'asignacion_id' },
  asignacionPublicId: { ...uuid, field: 'asignacion_public_id' },
  alumnoId: { type: DataTypes.INTEGER, field: 'alumno_id' },
  simulacroPublicId: { ...uuid, field: 'simulacro_public_id' },
  nombre: DataTypes.STRING,
  intentosUsados: { type: DataTypes.INTEGER, field: 'intentos_usados' }
});
export const GeneralResultView = view('vw_resultados_generales', {
  id: integerKey,
  publicId: { ...uuid, field: 'public_id' },
  alumnoId: { type: DataTypes.INTEGER, field: 'alumno_id' },
  alumno: DataTypes.STRING,
  simulacroId: { type: DataTypes.INTEGER, field: 'simulacro_id' },
  simulacro: DataTypes.STRING,
  puntaje: decimal(),
  porcentaje: decimal(),
  nivel: DataTypes.STRING
});
export const StudentResultDetailView = view(
  'vw_resultado_detalle_alumno',
  GeneralResultView.getAttributes()
);
export const SubjectResultView = view('vw_resultados_por_asignatura', {
  resultadoId: { type: DataTypes.INTEGER, primaryKey: true, field: 'resultado_id' },
  asignaturaId: { type: DataTypes.INTEGER, field: 'asignatura_id' },
  asignatura: DataTypes.STRING,
  porcentaje: decimal()
});
export const TopicResultView = view('vw_resultados_por_tema', {
  resultadoId: { type: DataTypes.INTEGER, primaryKey: true, field: 'resultado_id' },
  temaId: { type: DataTypes.INTEGER, field: 'tema_id' },
  tema: DataTypes.STRING,
  porcentaje: decimal()
});
export const RankingView = view('vw_ranking_simulacro', {
  id: integerKey,
  alumno: DataTypes.STRING,
  simulacroId: { type: DataTypes.INTEGER, field: 'simulacro_id' },
  porcentaje: decimal(),
  posicion: DataTypes.INTEGER
});
export const SupportStudentView = view('vw_alumnos_requieren_apoyo', {
  alumnoId: { ...integerKey, field: 'alumno_id' },
  alumno: DataTypes.STRING,
  promedio: decimal(),
  nivel: DataTypes.STRING
});
export const FailedQuestionView = view('vw_preguntas_mas_falladas', {
  preguntaId: { ...integerKey, field: 'pregunta_id' },
  codigo: DataTypes.STRING,
  asignatura: DataTypes.STRING,
  vecesPresentada: { type: DataTypes.INTEGER, field: 'veces_presentada' },
  erroresOBlancos: { type: DataTypes.INTEGER, field: 'errores_o_blancos' }
});
export const ObservedDifficultyView = view(
  'vw_dificultad_observada_preguntas',
  {
    ...FailedQuestionView.getAttributes(),
    dificultadObservada: { type: DataTypes.STRING, field: 'dificultad_observada' }
  }
);
export const StudentEvolutionView = view('vw_evolucion_alumno', {
  alumnoId: { ...integerKey, field: 'alumno_id' },
  simulacro: DataTypes.STRING,
  porcentaje: decimal(),
  creadoEn: { type: DataTypes.DATE, field: 'creado_en' },
  mediaMovilTres: { ...decimal(), field: 'media_movil_tres' }
});
export const IssuedCertificateView = view('vw_constancias_emitidas', {
  id: integerKey,
  publicId: { ...uuid, field: 'public_id' },
  codigo: DataTypes.STRING,
  alumno: DataTypes.STRING,
  simulacro: DataTypes.STRING,
  porcentaje: decimal()
});
export const CertificateVerificationView = view('vw_verificacion_constancia', {
  codigo: { type: DataTypes.STRING, primaryKey: true },
  estado: DataTypes.STRING,
  alumno: DataTypes.STRING,
  simulacro: DataTypes.STRING,
  porcentaje: decimal(),
  nivel: DataTypes.STRING
});
