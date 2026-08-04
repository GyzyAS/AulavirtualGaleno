import { DataTypes, Op } from 'sequelize';
import { sequelize } from '../config/database.js';

const baseOptions = { timestamps: true, createdAt: 'creado_en', updatedAt: 'actualizado_en' };
const publicId = {
  type: DataTypes.UUID,
  allowNull: false,
  unique: true,
  defaultValue: DataTypes.UUIDV4,
  field: 'public_id'
};
const state = (defaultValue = 'activo') => ({
  type: DataTypes.STRING(32),
  allowNull: false,
  defaultValue
});
const code = { type: DataTypes.STRING(50), allowNull: false, unique: true };

export const Role = sequelize.define(
  'Role',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    nombre: { type: DataTypes.STRING(40), allowNull: false, unique: true },
    descripcion: DataTypes.STRING(200)
  },
  { ...baseOptions, tableName: 'roles' }
);

export const User = sequelize.define(
  'User',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    rolId: { type: DataTypes.INTEGER, allowNull: false, field: 'rol_id' },
    usuario: { type: DataTypes.STRING(60), allowNull: false, unique: true },
    correo: { type: DataTypes.STRING(160), unique: true },
    dni: { type: DataTypes.STRING(8), unique: true },
    claveHash: { type: DataTypes.STRING(100), allowNull: false, field: 'clave_hash' },
    nombres: { type: DataTypes.STRING(120), allowNull: false },
    apellidos: { type: DataTypes.STRING(160), allowNull: false },
    estado: state(),
    claveTemporal: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'clave_temporal' },
    intentosFallidos: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'intentos_fallidos' },
    bloqueadoHasta: { type: DataTypes.DATE, field: 'bloqueado_hasta' },
    ultimoAcceso: { type: DataTypes.DATE, field: 'ultimo_acceso' }
  },
  {
    ...baseOptions,
    tableName: 'usuarios',
    defaultScope: { attributes: { exclude: ['claveHash'] } },
    scopes: { withPassword: { attributes: { include: ['claveHash'] } } }
  }
);

export const AcademicPeriod = sequelize.define(
  'AcademicPeriod',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    codigo: code,
    nombre: { type: DataTypes.STRING(100), allowNull: false },
    fechaInicio: { type: DataTypes.DATEONLY, allowNull: false, field: 'fecha_inicio' },
    fechaFin: { type: DataTypes.DATEONLY, allowNull: false, field: 'fecha_fin' },
    estado: state()
  },
  { ...baseOptions, tableName: 'periodos_academicos' }
);

export const Grade = sequelize.define(
  'Grade',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    codigo: code,
    nombre: { type: DataTypes.STRING(80), allowNull: false },
    descripcion: DataTypes.STRING(250),
    orden: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    estado: state()
  },
  { ...baseOptions, tableName: 'grados' }
);

export const Section = sequelize.define(
  'Section',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    gradoId: { type: DataTypes.INTEGER, allowNull: false, field: 'grado_id' },
    codigo: code,
    nombre: { type: DataTypes.STRING(80), allowNull: false },
    descripcion: DataTypes.STRING(250),
    orden: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    estado: state()
  },
  { ...baseOptions, tableName: 'secciones' }
);

export const Student = sequelize.define(
  'Student',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    codigo: code,
    dni: { type: DataTypes.STRING(8), allowNull: false, unique: true, validate: { is: /^\d{8}$/ } },
    nombres: { type: DataTypes.STRING(120), allowNull: false },
    apellidoPaterno: { type: DataTypes.STRING(80), allowNull: false, field: 'apellido_paterno' },
    apellidoMaterno: { type: DataTypes.STRING(80), allowNull: false, field: 'apellido_materno' },
    fechaNacimiento: { type: DataTypes.DATEONLY, allowNull: false, field: 'fecha_nacimiento' },
    correo: { type: DataTypes.STRING(160), validate: { isEmail: true } },
    telefono: DataTypes.STRING(20),
    direccion: DataTypes.STRING(250),
    gradoId: { type: DataTypes.INTEGER, allowNull: false, field: 'grado_id' },
    seccionId: { type: DataTypes.INTEGER, allowNull: false, field: 'seccion_id' },
    periodoId: { type: DataTypes.INTEGER, allowNull: false, field: 'periodo_id' },
    apoderadoNombre: { type: DataTypes.STRING(160), allowNull: false, field: 'apoderado_nombre' },
    apoderadoTelefono: { type: DataTypes.STRING(20), allowNull: false, field: 'apoderado_telefono' },
    usuarioId: { type: DataTypes.INTEGER, allowNull: false, unique: true, field: 'usuario_id' },
    estado: state()
  },
  { ...baseOptions, tableName: 'alumnos', paranoid: true, deletedAt: 'eliminado_en' }
);

export const Group = sequelize.define(
  'Group',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    codigo: code,
    nombre: { type: DataTypes.STRING(120), allowNull: false },
    descripcion: DataTypes.STRING(250),
    estado: state()
  },
  { ...baseOptions, tableName: 'grupos' }
);

export const StudentGroup = sequelize.define(
  'StudentGroup',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    alumnoId: { type: DataTypes.INTEGER, allowNull: false, field: 'alumno_id' },
    grupoId: { type: DataTypes.INTEGER, allowNull: false, field: 'grupo_id' }
  },
  { ...baseOptions, tableName: 'alumnos_grupos' }
);

const academicDefinition = (tableName) =>
  sequelize.define(
    tableName,
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      publicId,
      codigo: code,
      nombre: { type: DataTypes.STRING(160), allowNull: false },
      descripcion: DataTypes.TEXT,
      orden: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      estado: state()
    },
    { ...baseOptions, tableName }
  );

export const Area = academicDefinition('areas');
export const Subject = academicDefinition('asignaturas');
export const Topic = academicDefinition('temas');
export const Subtopic = academicDefinition('subtemas');

Subject.rawAttributes.areaId = { type: DataTypes.INTEGER, allowNull: false, field: 'area_id' };
Subject.refreshAttributes();
Topic.rawAttributes.asignaturaId = { type: DataTypes.INTEGER, allowNull: false, field: 'asignatura_id' };
Topic.refreshAttributes();
Subtopic.rawAttributes.temaId = { type: DataTypes.INTEGER, allowNull: false, field: 'tema_id' };
Subtopic.refreshAttributes();

export const Question = sequelize.define(
  'Question',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    codigo: code,
    asignaturaId: { type: DataTypes.INTEGER, allowNull: false, field: 'asignatura_id' },
    temaId: { type: DataTypes.INTEGER, allowNull: false, field: 'tema_id' },
    subtemaId: { type: DataTypes.INTEGER, field: 'subtema_id' },
    dificultad: { type: DataTypes.ENUM('basico', 'intermedio', 'avanzado'), allowNull: false },
    enunciado: { type: DataTypes.TEXT, allowNull: false },
    imagenRuta: { type: DataTypes.STRING(300), field: 'imagen_ruta' },
    explicacion: { type: DataTypes.TEXT, allowNull: false },
    fuente: DataTypes.STRING(300),
    tiempoEstimadoSegundos: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 120,
      field: 'tiempo_estimado_segundos'
    },
    competencia: { type: DataTypes.STRING(200), allowNull: false },
    estado: state('borrador'),
    autorId: { type: DataTypes.INTEGER, allowNull: false, field: 'autor_id' },
    revisorId: { type: DataTypes.INTEGER, field: 'revisor_id' },
    version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 }
  },
  { ...baseOptions, tableName: 'preguntas', paranoid: true, deletedAt: 'eliminado_en' }
);

export const Alternative = sequelize.define(
  'Alternative',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    preguntaId: { type: DataTypes.INTEGER, allowNull: false, field: 'pregunta_id' },
    letra: { type: DataTypes.STRING(1), allowNull: false },
    texto: { type: DataTypes.TEXT, allowNull: false },
    esCorrecta: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'es_correcta' },
    orden: { type: DataTypes.INTEGER, allowNull: false }
  },
  { ...baseOptions, tableName: 'alternativas' }
);

export const ExamTemplate = sequelize.define(
  'ExamTemplate',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    codigo: code,
    nombre: { type: DataTypes.STRING(200), allowNull: false },
    descripcion: DataTypes.TEXT,
    anio: { type: DataTypes.INTEGER, allowNull: false },
    totalPreguntas: { type: DataTypes.INTEGER, allowNull: false, field: 'total_preguntas' },
    duracionMinutos: { type: DataTypes.INTEGER, allowNull: false, field: 'duracion_minutos' },
    puntajeMaximo: { type: DataTypes.DECIMAL(12, 3), allowNull: false, field: 'puntaje_maximo' },
    modoCalificacion: { type: DataTypes.STRING(30), allowNull: false, field: 'modo_calificacion' },
    puntosCorrecta: { type: DataTypes.DECIMAL(10, 3), allowNull: false, field: 'puntos_correcta' },
    puntosBlanco: { type: DataTypes.DECIMAL(10, 3), allowNull: false, field: 'puntos_blanco' },
    puntosIncorrecta: { type: DataTypes.DECIMAL(10, 3), allowNull: false, field: 'puntos_incorrecta' },
    estado: state()
  },
  { ...baseOptions, tableName: 'plantillas_examen' }
);

export const TemplateSubject = sequelize.define(
  'TemplateSubject',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    plantillaId: { type: DataTypes.INTEGER, allowNull: false, field: 'plantilla_id' },
    asignaturaId: { type: DataTypes.INTEGER, allowNull: false, field: 'asignatura_id' },
    cantidadPreguntas: { type: DataTypes.INTEGER, allowNull: false, field: 'cantidad_preguntas' },
    ponderacion: { type: DataTypes.DECIMAL(8, 3), allowNull: false },
    orden: { type: DataTypes.INTEGER, allowNull: false }
  },
  { ...baseOptions, tableName: 'plantillas_asignaturas' }
);

export const Simulation = sequelize.define(
  'Simulation',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    codigo: code,
    nombre: { type: DataTypes.STRING(220), allowNull: false },
    descripcion: DataTypes.TEXT,
    universidadReferencia: { type: DataTypes.STRING(180), field: 'universidad_referencia' },
    areaObjetivo: { type: DataTypes.STRING(150), field: 'area_objetivo' },
    carreraObjetivo: { type: DataTypes.STRING(180), field: 'carrera_objetivo' },
    plantillaId: { type: DataTypes.INTEGER, allowNull: false, field: 'plantilla_id' },
    instrucciones: { type: DataTypes.TEXT, allowNull: false },
    portadaRuta: { type: DataTypes.STRING(300), field: 'portada_ruta' },
    duracionMinutos: { type: DataTypes.INTEGER, allowNull: false, field: 'duracion_minutos' },
    aperturaEn: { type: DataTypes.DATE, allowNull: false, field: 'apertura_en' },
    cierreEn: { type: DataTypes.DATE, allowNull: false, field: 'cierre_en' },
    intentosPermitidos: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1, field: 'intentos_permitidos' },
    puntajeMaximo: { type: DataTypes.DECIMAL(12, 3), allowNull: false, field: 'puntaje_maximo' },
    notaMinimaPorcentaje: {
      type: DataTypes.DECIMAL(5, 2),
      allowNull: false,
      defaultValue: 60,
      field: 'nota_minima_porcentaje'
    },
    modoCalificacion: { type: DataTypes.STRING(30), allowNull: false, field: 'modo_calificacion' },
    barajarPreguntas: { type: DataTypes.BOOLEAN, defaultValue: true, field: 'barajar_preguntas' },
    barajarAlternativas: { type: DataTypes.BOOLEAN, defaultValue: true, field: 'barajar_alternativas' },
    mostrarResultado: { type: DataTypes.BOOLEAN, defaultValue: true, field: 'mostrar_resultado' },
    mostrarCorrectas: { type: DataTypes.BOOLEAN, defaultValue: false, field: 'mostrar_correctas' },
    mostrarExplicaciones: { type: DataTypes.BOOLEAN, defaultValue: false, field: 'mostrar_explicaciones' },
    mostrarRanking: { type: DataTypes.BOOLEAN, defaultValue: true, field: 'mostrar_ranking' },
    permitirRetroceso: { type: DataTypes.BOOLEAN, defaultValue: true, field: 'permitir_retroceso' },
    permitirMarcar: { type: DataTypes.BOOLEAN, defaultValue: true, field: 'permitir_marcar' },
    estado: state('borrador'),
    publicadoEn: { type: DataTypes.DATE, field: 'publicado_en' },
    creadoPorId: { type: DataTypes.INTEGER, allowNull: false, field: 'creado_por_id' }
  },
  { ...baseOptions, tableName: 'simulacros', paranoid: true, deletedAt: 'eliminado_en' }
);

export const SimulationQuestion = sequelize.define(
  'SimulationQuestion',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    simulacroId: { type: DataTypes.INTEGER, allowNull: false, field: 'simulacro_id' },
    preguntaId: { type: DataTypes.INTEGER, allowNull: false, field: 'pregunta_id' },
    orden: { type: DataTypes.INTEGER, allowNull: false },
    ponderacion: { type: DataTypes.DECIMAL(8, 3), allowNull: false },
    snapshot: { type: DataTypes.JSONB, allowNull: false }
  },
  { ...baseOptions, tableName: 'simulacros_preguntas' }
);

export const SimulationStudent = sequelize.define(
  'SimulationStudent',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    simulacroId: { type: DataTypes.INTEGER, allowNull: false, field: 'simulacro_id' },
    alumnoId: { type: DataTypes.INTEGER, allowNull: false, field: 'alumno_id' },
    asignadoPorId: { type: DataTypes.INTEGER, allowNull: false, field: 'asignado_por_id' },
    estado: state('asignado')
  },
  { ...baseOptions, tableName: 'simulacros_alumnos' }
);

export const Attempt = sequelize.define(
  'Attempt',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    simulacroAlumnoId: { type: DataTypes.INTEGER, allowNull: false, field: 'simulacro_alumno_id' },
    numero: { type: DataTypes.INTEGER, allowNull: false },
    estado: state('iniciado'),
    iniciadoEn: { type: DataTypes.DATE, allowNull: false, field: 'iniciado_en' },
    limiteEn: { type: DataTypes.DATE, allowNull: false, field: 'limite_en' },
    finalizadoEn: { type: DataTypes.DATE, field: 'finalizado_en' },
    ip: DataTypes.STRING(64),
    userAgent: { type: DataTypes.STRING(500), field: 'user_agent' },
    version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }
  },
  { ...baseOptions, tableName: 'intentos' }
);

export const AttemptQuestion = sequelize.define(
  'AttemptQuestion',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    intentoId: { type: DataTypes.INTEGER, allowNull: false, field: 'intento_id' },
    simulacroPreguntaId: { type: DataTypes.INTEGER, allowNull: false, field: 'simulacro_pregunta_id' },
    orden: { type: DataTypes.INTEGER, allowNull: false },
    snapshot: { type: DataTypes.JSONB, allowNull: false },
    ordenAlternativas: { type: DataTypes.JSONB, allowNull: false, field: 'orden_alternativas' },
    marcada: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false }
  },
  { ...baseOptions, tableName: 'intentos_preguntas' }
);

export const StudentAnswer = sequelize.define(
  'StudentAnswer',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    intentoPreguntaId: { type: DataTypes.INTEGER, allowNull: false, unique: true, field: 'intento_pregunta_id' },
    alternativaPublicId: { type: DataTypes.UUID, allowNull: false, field: 'alternativa_public_id' },
    secuenciaCliente: { type: DataTypes.INTEGER, allowNull: false, field: 'secuencia_cliente' },
    respondidoEn: { type: DataTypes.DATE, allowNull: false, field: 'respondido_en' }
  },
  { ...baseOptions, tableName: 'respuestas_alumno' }
);

export const Result = sequelize.define(
  'Result',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    intentoId: { type: DataTypes.INTEGER, allowNull: false, unique: true, field: 'intento_id' },
    puntaje: { type: DataTypes.DECIMAL(12, 3), allowNull: false },
    puntajeMaximo: { type: DataTypes.DECIMAL(12, 3), allowNull: false, field: 'puntaje_maximo' },
    porcentaje: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
    correctas: { type: DataTypes.INTEGER, allowNull: false },
    incorrectas: { type: DataTypes.INTEGER, allowNull: false },
    enBlanco: { type: DataTypes.INTEGER, allowNull: false, field: 'en_blanco' },
    tiempoSegundos: { type: DataTypes.INTEGER, allowNull: false, field: 'tiempo_segundos' },
    nivel: { type: DataTypes.STRING(30), allowNull: false },
    aprobado: { type: DataTypes.BOOLEAN, allowNull: false }
  },
  { ...baseOptions, tableName: 'resultados', updatedAt: false }
);

const resultBreakdown = (name, tableName, foreignKey) =>
  sequelize.define(
    name,
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      resultadoId: { type: DataTypes.INTEGER, allowNull: false, field: 'resultado_id' },
      [foreignKey]: { type: DataTypes.INTEGER, allowNull: false, field: foreignKey.replace('Id', '_id') },
      puntaje: { type: DataTypes.DECIMAL(12, 3), allowNull: false },
      puntajeMaximo: { type: DataTypes.DECIMAL(12, 3), allowNull: false, field: 'puntaje_maximo' },
      porcentaje: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
      correctas: { type: DataTypes.INTEGER, allowNull: false },
      incorrectas: { type: DataTypes.INTEGER, allowNull: false },
      enBlanco: { type: DataTypes.INTEGER, allowNull: false, field: 'en_blanco' }
    },
    { ...baseOptions, tableName, updatedAt: false }
  );

export const SubjectResult = resultBreakdown(
  'SubjectResult',
  'resultados_asignaturas',
  'asignaturaId'
);
export const TopicResult = resultBreakdown('TopicResult', 'resultados_temas', 'temaId');
export const SubtopicResult = resultBreakdown('SubtopicResult', 'resultados_subtemas', 'subtemaId');

export const Recommendation = sequelize.define(
  'Recommendation',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    resultadoId: { type: DataTypes.INTEGER, allowNull: false, field: 'resultado_id' },
    tipo: { type: DataTypes.STRING(40), allowNull: false },
    titulo: { type: DataTypes.STRING(180), allowNull: false },
    detalle: { type: DataTypes.TEXT, allowNull: false },
    prioridad: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 }
  },
  { ...baseOptions, tableName: 'recomendaciones', updatedAt: false }
);

export const Certificate = sequelize.define(
  'Certificate',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    publicId,
    resultadoId: { type: DataTypes.INTEGER, allowNull: false, field: 'resultado_id' },
    codigo: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    archivoRuta: { type: DataTypes.STRING(400), allowNull: false, field: 'archivo_ruta' },
    emitidoEn: { type: DataTypes.DATE, allowNull: false, field: 'emitido_en' },
    emitidoPorId: { type: DataTypes.INTEGER, allowNull: false, field: 'emitido_por_id' },
    estado: state()
  },
  { ...baseOptions, tableName: 'constancias' }
);

export const Audit = sequelize.define(
  'Audit',
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    usuarioId: { type: DataTypes.INTEGER, field: 'usuario_id' },
    accion: { type: DataTypes.STRING(60), allowNull: false },
    entidad: { type: DataTypes.STRING(80), allowNull: false },
    entidadId: { type: DataTypes.STRING(80), field: 'entidad_id' },
    ip: DataTypes.STRING(64),
    datos: DataTypes.JSONB
  },
  { ...baseOptions, tableName: 'auditorias', updatedAt: false }
);

export const AttemptEvent = sequelize.define(
  'AttemptEvent',
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    intentoId: { type: DataTypes.INTEGER, allowNull: false, field: 'intento_id' },
    tipo: { type: DataTypes.STRING(60), allowNull: false },
    datos: DataTypes.JSONB,
    ip: DataTypes.STRING(64)
  },
  { ...baseOptions, tableName: 'eventos_intento', updatedAt: false }
);

export const AppSetting = sequelize.define(
  'AppSetting',
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    clave: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    valor: { type: DataTypes.JSONB, allowNull: false },
    descripcion: DataTypes.STRING(300)
  },
  { ...baseOptions, tableName: 'configuraciones' }
);

Role.hasMany(User, { foreignKey: 'rolId', as: 'usuarios' });
User.belongsTo(Role, { foreignKey: 'rolId', as: 'rol' });
Grade.hasMany(Section, { foreignKey: 'gradoId', as: 'secciones' });
Section.belongsTo(Grade, { foreignKey: 'gradoId', as: 'grado' });
Student.belongsTo(User, { foreignKey: 'usuarioId', as: 'usuario' });
Student.belongsTo(Grade, { foreignKey: 'gradoId', as: 'grado' });
Student.belongsTo(Section, { foreignKey: 'seccionId', as: 'seccion' });
Student.belongsTo(AcademicPeriod, { foreignKey: 'periodoId', as: 'periodo' });
Student.belongsToMany(Group, {
  through: StudentGroup,
  foreignKey: 'alumnoId',
  otherKey: 'grupoId',
  as: 'grupos'
});
Group.belongsToMany(Student, {
  through: StudentGroup,
  foreignKey: 'grupoId',
  otherKey: 'alumnoId',
  as: 'alumnos'
});
Area.hasMany(Subject, { foreignKey: 'areaId', as: 'asignaturas' });
Subject.belongsTo(Area, { foreignKey: 'areaId', as: 'area' });
Subject.hasMany(Topic, { foreignKey: 'asignaturaId', as: 'temas' });
Topic.belongsTo(Subject, { foreignKey: 'asignaturaId', as: 'asignatura' });
Topic.hasMany(Subtopic, { foreignKey: 'temaId', as: 'subtemas' });
Subtopic.belongsTo(Topic, { foreignKey: 'temaId', as: 'tema' });
Question.belongsTo(Subject, { foreignKey: 'asignaturaId', as: 'asignatura' });
Question.belongsTo(Topic, { foreignKey: 'temaId', as: 'tema' });
Question.belongsTo(Subtopic, { foreignKey: 'subtemaId', as: 'subtema' });
Question.hasMany(Alternative, { foreignKey: 'preguntaId', as: 'alternativas' });
Alternative.belongsTo(Question, { foreignKey: 'preguntaId', as: 'pregunta' });
ExamTemplate.hasMany(TemplateSubject, { foreignKey: 'plantillaId', as: 'distribucion' });
TemplateSubject.belongsTo(Subject, { foreignKey: 'asignaturaId', as: 'asignatura' });
Simulation.belongsTo(ExamTemplate, { foreignKey: 'plantillaId', as: 'plantilla' });
Simulation.hasMany(SimulationQuestion, { foreignKey: 'simulacroId', as: 'preguntas' });
SimulationQuestion.belongsTo(Question, { foreignKey: 'preguntaId', as: 'pregunta' });
Simulation.hasMany(SimulationStudent, { foreignKey: 'simulacroId', as: 'asignaciones' });
SimulationStudent.belongsTo(Student, { foreignKey: 'alumnoId', as: 'alumno' });
SimulationStudent.belongsTo(Simulation, { foreignKey: 'simulacroId', as: 'simulacro' });
Student.hasMany(SimulationStudent, { foreignKey: 'alumnoId', as: 'asignaciones' });
SimulationStudent.hasMany(Attempt, { foreignKey: 'simulacroAlumnoId', as: 'intentos' });
Attempt.belongsTo(SimulationStudent, { foreignKey: 'simulacroAlumnoId', as: 'asignacion' });
Attempt.hasMany(AttemptQuestion, { foreignKey: 'intentoId', as: 'preguntas' });
AttemptQuestion.belongsTo(SimulationQuestion, {
  foreignKey: 'simulacroPreguntaId',
  as: 'simulacroPregunta'
});
AttemptQuestion.hasOne(StudentAnswer, { foreignKey: 'intentoPreguntaId', as: 'respuesta' });
Attempt.hasOne(Result, { foreignKey: 'intentoId', as: 'resultado' });
Result.belongsTo(Attempt, { foreignKey: 'intentoId', as: 'intento' });
Result.hasMany(SubjectResult, { foreignKey: 'resultadoId', as: 'porAsignatura' });
Result.hasMany(TopicResult, { foreignKey: 'resultadoId', as: 'porTema' });
Result.hasMany(SubtopicResult, { foreignKey: 'resultadoId', as: 'porSubtema' });
SubjectResult.belongsTo(Subject, { foreignKey: 'asignaturaId', as: 'asignatura' });
TopicResult.belongsTo(Topic, { foreignKey: 'temaId', as: 'tema' });
SubtopicResult.belongsTo(Subtopic, { foreignKey: 'subtemaId', as: 'subtema' });
Result.hasMany(Recommendation, { foreignKey: 'resultadoId', as: 'recomendaciones' });
Result.hasOne(Certificate, { foreignKey: 'resultadoId', as: 'constancia' });
Certificate.belongsTo(Result, { foreignKey: 'resultadoId', as: 'resultado' });
User.hasMany(Audit, { foreignKey: 'usuarioId', as: 'auditorias' });
Audit.belongsTo(User, { foreignKey: 'usuarioId', as: 'usuario' });

export const models = Object.freeze({
  Role,
  User,
  AcademicPeriod,
  Grade,
  Section,
  Student,
  Group,
  StudentGroup,
  Area,
  Subject,
  Topic,
  Subtopic,
  Question,
  Alternative,
  ExamTemplate,
  TemplateSubject,
  Simulation,
  SimulationQuestion,
  SimulationStudent,
  Attempt,
  AttemptQuestion,
  StudentAnswer,
  Result,
  SubjectResult,
  TopicResult,
  SubtopicResult,
  Recommendation,
  Certificate,
  Audit,
  AttemptEvent,
  AppSetting
});

export { Op };
