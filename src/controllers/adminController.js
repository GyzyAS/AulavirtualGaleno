import {
  Audit,
  Attempt,
  Certificate,
  ExamTemplate,
  Result,
  Recommendation,
  Simulation,
  SimulationStudent,
  Student,
  Subject,
  SubjectResult,
  Subtopic,
  SubtopicResult,
  Topic,
  TopicResult,
  User
} from '../models/index.js';
import { academicService } from '../services/academicService.js';
import { dashboardService } from '../services/dashboardService.js';
import { questionService } from '../services/questionService.js';
import { settingsService } from '../services/settingsService.js';
import { studentService } from '../services/studentService.js';
import { simulationService } from '../services/simulationService.js';
import { templateService } from '../services/templateService.js';
import { HttpError } from '../utils/httpError.js';

const actor = (request) => ({ userId: request.session.user.id, ip: request.ip });

export const adminController = {
  async dashboard(_request, response) {
    const data = await dashboardService.admin();
    response.render('admin/dashboard', { title: 'Panel administrativo', ...data });
  },

  async students(request, response) {
    const page = Math.max(1, Number(request.query.page || 1));
    const result = await studentService.list({
      search: request.query.search || '',
      state: request.query.state || '',
      page,
      limit: 20
    });
    response.render('admin/students/index', {
      title: 'Alumnos',
      students: result.rows,
      total: result.count,
      summary: result.summary,
      page,
      totalPages: Math.max(1, Math.ceil(result.count / 20)),
      filters: request.query
    });
  },

  async studentForm(request, response) {
    const catalogs = await studentService.catalogs();
    response.render('admin/students/form', {
      title: 'Nuevo alumno',
      ...catalogs,
      values: request.body || {},
      formAction: '/admin/alumnos',
      submitLabel: 'Registrar alumno',
      mode: 'create'
    });
  },

  async createStudent(request, response) {
    const result = await studentService.create(request.body, actor(request));
    request.flash(
      'success',
      `Alumno registrado. Contraseña temporal: ${result.temporaryPassword} (muéstrala una sola vez).`
    );
    response.redirect('/admin/alumnos');
  },

  async studentDetail(request, response) {
    const data = await studentService.detail(request.params.id);
    response.render('admin/students/detail', { title: 'Perfil académico del alumno', ...data });
  },

  async studentEditForm(request, response) {
    const [data, catalogs] = await Promise.all([
      studentService.detail(request.params.id),
      studentService.catalogs()
    ]);
    response.render('admin/students/form', {
      title: 'Editar alumno',
      ...catalogs,
      values: { ...data.student.toJSON(), usuario: data.student.usuario.usuario },
      formAction: `/admin/alumnos/${data.student.publicId}`,
      submitLabel: 'Guardar cambios',
      mode: 'edit'
    });
  },

  async updateStudent(request, response) {
    const student = await studentService.update(request.params.id, request.body, actor(request));
    request.flash('success', 'Datos del alumno actualizados.');
    response.redirect(`/admin/alumnos/${student.publicId}`);
  },

  async changeStudentState(request, response) {
    await studentService.changeState(request.params.id, request.body.state, actor(request));
    request.flash('success', 'Estado del alumno actualizado.');
    response.redirect('/admin/alumnos');
  },

  async resetStudentPassword(request, response) {
    const temporaryPassword = await studentService.resetPassword(request.params.id, actor(request));
    request.flash(
      'success',
      `Contraseña temporal generada: ${temporaryPassword}. Comunícala una sola vez al alumno.`
    );
    response.redirect('/admin/alumnos');
  },

  async questions(request, response) {
    const page = Math.max(1, Number(request.query.page || 1));
    const [result, catalogs] = await Promise.all([
      questionService.list({
        page,
        search: request.query.search || '',
        state: request.query.state || '',
        subjectId: request.query.subjectId || '',
        difficulty: request.query.difficulty || ''
      }),
      questionService.catalogs()
    ]);
    response.render('admin/questions/index', {
      title: 'Banco de preguntas',
      questions: result.rows,
      total: result.count,
      subjects: catalogs.subjects,
      filters: request.query,
      page,
      totalPages: Math.max(1, Math.ceil(result.count / 20))
    });
  },

  async questionForm(request, response) {
    const catalogs = await questionService.catalogs();
    response.render('admin/questions/form', {
      title: 'Nueva pregunta',
      ...catalogs,
      values: {},
      alternatives: [],
      formAction: '/admin/preguntas',
      submitLabel: 'Crear pregunta',
      mode: 'create'
    });
  },

  async questionPreview(request, response) {
    const question = await questionService.find(request.params.id);
    response.render('admin/questions/preview', { title: 'Vista previa de pregunta', question });
  },

  async duplicateQuestion(request, response) {
    const question = await questionService.duplicate(request.params.id, actor(request));
    request.flash('success', `Pregunta duplicada como ${question.codigo}.`);
    response.redirect(`/admin/preguntas/${question.publicId}`);
  },

  async changeQuestionState(request, response) {
    await questionService.changeState(request.params.id, request.body.state, actor(request));
    request.flash('success', 'Estado de la pregunta actualizado.');
    response.redirect(`/admin/preguntas/${request.params.id}`);
  },

  async createQuestion(request, response) {
    await questionService.createWithImage(request.body, request.file, actor(request));
    request.flash('success', 'Pregunta creada correctamente.');
    response.redirect('/admin/preguntas');
  },

  async questionEditForm(request, response) {
    const [question, catalogs] = await Promise.all([
      questionService.find(request.params.id),
      questionService.catalogs()
    ]);
    response.render('admin/questions/form', {
      title: 'Editar pregunta',
      ...catalogs,
      values: question.toJSON(),
      alternatives: [...question.alternativas].sort((left, right) => left.orden - right.orden),
      formAction: `/admin/preguntas/${question.publicId}`,
      submitLabel: 'Guardar nueva versión',
      mode: 'edit'
    });
  },

  async updateQuestion(request, response) {
    const question = await questionService.update(request.params.id, request.body, request.file, actor(request));
    request.flash('success', `Pregunta actualizada a la versión ${question.version}.`);
    response.redirect(`/admin/preguntas/${question.publicId}`);
  },

  async academic(_request, response) {
    const data = await academicService.overview();
    response.render('admin/academic/index', { title: 'Estructura académica', ...data });
  },

  async school(_request, response) {
    const data = await academicService.schoolOverview();
    response.render('admin/school/index', { title: 'Organización escolar', ...data });
  },

  async createSchool(request, response) {
    await academicService.createSchool(request.params.entity, request.body, actor(request));
    request.flash('success', 'Registro escolar creado correctamente.');
    response.redirect('/admin/estructura-escolar');
  },

  async changeSchoolState(request, response) {
    await academicService.changeSchoolState(
      request.params.entity,
      request.params.id,
      request.body.state,
      actor(request)
    );
    request.flash('success', 'Estado del registro escolar actualizado.');
    response.redirect('/admin/estructura-escolar');
  },

  async createAcademic(request, response) {
    await academicService.create(request.params.entity, request.body, actor(request));
    request.flash('success', 'Registro académico creado correctamente.');
    response.redirect('/admin/asignaturas');
  },

  async changeAcademicState(request, response) {
    await academicService.changeState(request.params.entity, request.params.id, request.body.state, actor(request));
    request.flash('success', 'Estado académico actualizado.');
    response.redirect('/admin/asignaturas');
  },

  async templates(_request, response) {
    const templates = await templateService.list();
    response.render('admin/templates/index', { title: 'Plantillas de examen', templates });
  },

  async duplicateTemplate(request, response) {
    const template = await templateService.duplicate(request.params.id, request.body, actor(request));
    request.flash('success', `Plantilla ${template.codigo} creada para ${template.anio}.`);
    response.redirect('/admin/plantillas');
  },

  async simulations(_request, response) {
    const simulations = await Simulation.findAll({
      include: [{ model: ExamTemplate, as: 'plantilla' }],
      order: [['aperturaEn', 'DESC']]
    });
    response.render('admin/simulations/index', { title: 'Simulacros', simulations });
  },

  async simulationForm(_request, response) {
    const catalogs = await simulationService.catalogs();
    response.render('admin/simulations/form', { title: 'Crear simulacro', ...catalogs });
  },

  async createSimulation(request, response) {
    const simulation = await simulationService.create(request.body, actor(request));
    request.flash('success', `Simulacro ${simulation.codigo} creado con 60 preguntas congeladas.`);
    response.redirect('/admin/simulacros');
  },

  async simulationDetail(request, response) {
    const simulation = await simulationService.findDetail(request.params.id);
    response.render('admin/simulations/detail', { title: 'Detalle del simulacro', simulation });
  },

  async changeSimulationState(request, response) {
    const simulation = await simulationService.changeState(request.params.id, request.body.state, actor(request));
    request.flash('success', `Simulacro actualizado al estado ${simulation.estado.replaceAll('_', ' ')}.`);
    response.redirect(`/admin/simulacros/${simulation.publicId}`);
  },

  async results(_request, response) {
    const results = await Result.findAll({
      include: [
        {
          model: Attempt,
          as: 'intento',
          include: [
            {
              model: SimulationStudent,
              as: 'asignacion',
              include: [
                { model: Student, as: 'alumno' },
                { model: Simulation, as: 'simulacro' }
              ]
            }
          ]
        },
        { model: Certificate, as: 'constancia', required: false }
      ],
      order: [['creado_en', 'DESC']],
      limit: 100
    });
    response.render('admin/results/index', { title: 'Resultados generales', results });
  },

  async resultDetail(request, response) {
    const result = await Result.findOne({
      where: { publicId: request.params.id },
      include: [
        {
          model: Attempt,
          as: 'intento',
          include: [
            {
              model: SimulationStudent,
              as: 'asignacion',
              include: [
                { model: Student, as: 'alumno' },
                { model: Simulation, as: 'simulacro' }
              ]
            }
          ]
        },
        {
          model: SubjectResult,
          as: 'porAsignatura',
          include: [{ model: Subject, as: 'asignatura' }]
        },
        { model: TopicResult, as: 'porTema', include: [{ model: Topic, as: 'tema' }] },
        { model: SubtopicResult, as: 'porSubtema', include: [{ model: Subtopic, as: 'subtema' }] },
        { model: Recommendation, as: 'recomendaciones' },
        { model: Certificate, as: 'constancia', required: false }
      ]
    });
    if (!result) {
      throw new HttpError(404, 'Resultado no encontrado.', 'RESULT_NOT_FOUND');
    }
    response.render('admin/results/detail', { title: 'Análisis individual', result });
  },

  async risk(_request, response) {
    const criteria = await settingsService.supportCriteria();
    const results = await Result.findAll({
      where: { porcentaje: { [Result.sequelize.Sequelize.Op.lt]: criteria.promedioMenor } },
      include: [
        {
          model: Attempt,
          as: 'intento',
          include: [
            {
              model: SimulationStudent,
              as: 'asignacion',
              include: [
                { model: Student, as: 'alumno' },
                { model: Simulation, as: 'simulacro' }
              ]
            }
          ]
        }
      ],
      order: [['porcentaje', 'ASC']]
    });
    response.render('admin/risk', { title: 'Alumnos que requieren apoyo', results, criteria });
  },

  async reports(_request, response) {
    const [students, results, breakdowns] = await Promise.all([
      Student.count(),
      Result.findAll({ order: [['creado_en', 'DESC']] }),
      SubjectResult.findAll({ order: [['porcentaje', 'ASC']], limit: 10 })
    ]);
    response.render('admin/reports', { title: 'Reportes', students, results, breakdowns });
  },

  async certificates(_request, response) {
    const certificates = await Certificate.findAll({ order: [['emitidoEn', 'DESC']] });
    response.render('admin/certificates', { title: 'Constancias', certificates });
  },

  async settings(_request, response) {
    const settings = await settingsService.get();
    response.render('admin/settings', { title: 'Configuración institucional', settings });
  },

  async updateSettings(request, response) {
    await settingsService.updateSupportCriteria(request.body, actor(request));
    request.flash('success', 'Umbrales académicos actualizados.');
    response.redirect('/admin/configuracion');
  },

  async updatePerformanceLevels(request, response) {
    await settingsService.updateLevels(request.body, actor(request));
    request.flash('success', 'Niveles de rendimiento actualizados.');
    response.redirect('/admin/configuracion');
  },

  async audit(_request, response) {
    const events = await Audit.findAll({
      include: [{ model: User, as: 'usuario', attributes: ['nombres', 'apellidos', 'usuario'] }],
      order: [['creado_en', 'DESC']],
      limit: 100
    });
    response.render('admin/audit', { title: 'Auditoría', events });
  }
};
