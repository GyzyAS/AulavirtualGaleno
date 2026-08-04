import {
  Attempt,
  Certificate,
  Recommendation,
  Result,
  Simulation,
  SimulationStudent,
  Subject,
  SubjectResult
} from '../models/index.js';
import { studentRepository } from '../repositories/studentRepository.js';
import { dashboardService } from '../services/dashboardService.js';
import { examService } from '../services/examService.js';
import { HttpError } from '../utils/httpError.js';

const studentFor = async (request) => {
  const student = await studentRepository.findByUserId(request.session.user.id);
  if (!student) throw new HttpError(403, 'No existe un perfil de alumno asociado.', 'STUDENT_PROFILE_REQUIRED');
  return student;
};

const safeAttempt = (attempt) => ({
  publicId: attempt.publicId,
  state: attempt.estado,
  startedAt: attempt.iniciadoEn,
  deadline: attempt.limiteEn,
  simulation: {
    name: attempt.asignacion.simulacro.nombre,
    allowBack: attempt.asignacion.simulacro.permitirRetroceso,
    allowMark: attempt.asignacion.simulacro.permitirMarcar
  },
  questions: attempt.preguntas.map((item) => {
    const byId = new Map(item.snapshot.alternatives.map((alternative) => [alternative.publicId, alternative]));
    return {
      id: item.id,
      order: item.orden,
      marked: item.marcada,
      prompt: item.snapshot.prompt,
      image: item.snapshot.image || null,
      subject: item.snapshot.subject?.name,
      alternatives: item.ordenAlternativas.map((id, index) => ({
        publicId: id,
        letter: String.fromCharCode(65 + index),
        text: byId.get(id)?.text || ''
      })),
      answer: item.respuesta?.alternativaPublicId || null,
      sequence: item.respuesta?.secuenciaCliente || 0
    };
  })
});

export const studentController = {
  async dashboard(request, response) {
    const data = await dashboardService.student(request.session.user.id);
    if (!data) throw new HttpError(403, 'Perfil de alumno no encontrado.', 'STUDENT_NOT_FOUND');
    response.render('student/dashboard', { title: 'Mi inicio', ...data });
  },

  async simulations(request, response) {
    const student = await studentFor(request);
    const assignments = await SimulationStudent.findAll({
      where: { alumnoId: student.id },
      include: [
        { model: Simulation, as: 'simulacro' },
        { model: Attempt, as: 'intentos', include: [{ model: Result, as: 'resultado' }] }
      ],
      order: [[{ model: Simulation, as: 'simulacro' }, 'aperturaEn', 'DESC']]
    });
    response.render('student/simulations/index', { title: 'Mis simulacros', assignments });
  },

  async simulationDetail(request, response) {
    const student = await studentFor(request);
    const assignment = await SimulationStudent.findOne({
      where: { publicId: request.params.id, alumnoId: student.id },
      include: [
        { model: Simulation, as: 'simulacro' },
        { model: Attempt, as: 'intentos', include: [{ model: Result, as: 'resultado' }] }
      ]
    });
    if (!assignment) throw new HttpError(404, 'Simulacro no encontrado.', 'SIMULATION_NOT_FOUND');
    response.render('student/simulations/detail', { title: assignment.simulacro.nombre, assignment });
  },

  async start(request, response) {
    const student = await studentFor(request);
    const attempt = await examService.start(request.params.id, student.id, {
      ip: request.ip,
      userAgent: request.get('user-agent')
    });
    response.redirect(`/alumno/intentos/${attempt.publicId}`);
  },

  async attempt(request, response) {
    const student = await studentFor(request);
    const attempt = await examService.getAttempt(request.params.id, student.id);
    if (attempt.resultado) return response.redirect(`/alumno/resultados/${attempt.resultado.publicId}`);
    response.render('student/exam', {
      title: attempt.asignacion.simulacro.nombre,
      exam: safeAttempt(attempt)
    });
  },

  async saveAnswer(request, response) {
    const student = await studentFor(request);
    const result = await examService.saveAnswer(request.params.id, student.id, request.body, request.ip);
    response.json({ ok: true, data: result, savedAt: new Date().toISOString() });
  },

  async mark(request, response) {
    const student = await studentFor(request);
    const result = await examService.toggleMark(
      request.params.id,
      student.id,
      request.body.questionId,
      request.body.marked,
      request.ip
    );
    response.json({ ok: true, data: result });
  },

  async finalize(request, response) {
    const student = await studentFor(request);
    const result = await examService.finalize(request.params.id, student.id, {
      reason: request.body.reason,
      ip: request.ip
    });
    if (request.accepts('json') && !request.accepts('html')) {
      return response.json({ ok: true, redirect: `/alumno/resultados/${result.publicId}` });
    }
    response.redirect(`/alumno/resultados/${result.publicId}`);
  },

  async result(request, response) {
    const student = await studentFor(request);
    const ownedResult = await Result.findOne({
      where: { publicId: request.params.id },
      include: [
        { model: SubjectResult, as: 'porAsignatura', include: [{ model: Subject, as: 'asignatura' }] },
        { model: Recommendation, as: 'recomendaciones' },
        { model: Certificate, as: 'constancia' }
      ]
    });
    if (!ownedResult) throw new HttpError(404, 'Resultado no encontrado.', 'RESULT_NOT_FOUND');
    const attempt = await Attempt.findByPk(ownedResult.intentoId, {
      include: [{ model: SimulationStudent, as: 'asignacion', where: { alumnoId: student.id }, include: [{ model: Simulation, as: 'simulacro' }] }]
    });
    if (!attempt) throw new HttpError(403, 'No puedes consultar este resultado.', 'FORBIDDEN');
    response.render('student/result', {
      title: 'Resultado del simulacro',
      result: ownedResult,
      simulation: attempt.asignacion.simulacro
    });
  },

  async history(request, response) {
    const student = await studentFor(request);
    const assignments = await SimulationStudent.findAll({
      where: { alumnoId: student.id },
      include: [
        { model: Simulation, as: 'simulacro' },
        { model: Attempt, as: 'intentos', include: [{ model: Result, as: 'resultado' }] }
      ]
    });
    response.render('student/history', { title: 'Mi historial', assignments });
  },

  async certificates(request, response) {
    const student = await studentFor(request);
    const certificates = await Certificate.findAll({
      include: [
        {
          model: Result,
          as: 'resultado',
          include: [
            {
              model: Attempt,
              as: 'intento',
              include: [
                {
                  model: SimulationStudent,
                  as: 'asignacion',
                  where: { alumnoId: student.id },
                  include: [{ model: Simulation, as: 'simulacro' }]
                }
              ]
            }
          ]
        }
      ],
      order: [['emitidoEn', 'DESC']]
    });
    response.render('student/certificates', { title: 'Mis constancias', student, certificates });
  },

  async profile(request, response) {
    const student = await studentFor(request);
    response.render('student/profile', { title: 'Mi perfil', student });
  }
};
