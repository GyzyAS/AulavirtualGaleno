import { z } from 'zod';
import { sequelize } from '../config/database.js';
import {
  Alternative,
  Attempt,
  ExamTemplate,
  Grade,
  Group,
  Op,
  Question,
  Result,
  Simulation,
  SimulationQuestion,
  SimulationStudent,
  Section,
  Student,
  Subject,
  Subtopic,
  TemplateSubject,
  Topic
} from '../models/index.js';
import { HttpError } from '../utils/httpError.js';
import { auditService } from './auditService.js';

const formBoolean = z.preprocess(
  (value) => value === true || value === 'true' || value === 'on' || value === 'si',
  z.boolean()
);

const schema = z.object({
  codigo: z.string().trim().min(3).max(50),
  nombre: z.string().trim().min(5).max(220),
  descripcion: z.string().trim().min(10),
  universidadReferencia: z.string().trim().max(180).optional().default(''),
  areaObjetivo: z.string().trim().max(150).optional().default(''),
  carreraObjetivo: z.string().trim().max(180).optional().default(''),
  plantillaPublicId: z.string().uuid(),
  instrucciones: z.string().trim().min(20),
  duracionMinutos: z.coerce.number().int().min(15).max(360),
  aperturaEn: z.coerce.date(),
  cierreEn: z.coerce.date(),
  intentosPermitidos: z.coerce.number().int().min(1).max(5),
  notaMinimaPorcentaje: z.coerce.number().min(0).max(100),
  publicar: z.enum(['si', 'no']).default('no'),
  asignarTodos: z.enum(['si', 'no']).default('si'),
  assignmentScope: z.enum(['todos', 'grado', 'seccion', 'grupo', 'seleccionados']).default('todos'),
  assignmentTarget: z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? undefined : value),
    z.string().uuid().optional()
  ),
  studentPublicIds: z.preprocess(
    (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]),
    z.array(z.string().uuid()).max(500)
  ),
  selectionMode: z.enum(['automatica', 'manual']).default('automatica'),
  questionPublicIds: z.preprocess(
    (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]),
    z.array(z.string().uuid()).max(200)
  ),
  barajarPreguntas: formBoolean,
  barajarAlternativas: formBoolean,
  mostrarResultado: formBoolean,
  mostrarRanking: formBoolean
});

class SimulationService {
  catalogs() {
    return Promise.all([
      ExamTemplate.findAll({
        where: { estado: 'activo' },
        include: [
          {
            model: TemplateSubject,
            as: 'distribucion',
            include: [{ model: Subject, as: 'asignatura' }]
          }
        ],
        order: [['anio', 'DESC']]
      }),
      Grade.findAll({ where: { estado: 'activo' }, order: [['orden', 'ASC']] }),
      Section.findAll({ where: { estado: 'activo' }, order: [['orden', 'ASC']] }),
      Group.findAll({ where: { estado: 'activo' }, order: [['nombre', 'ASC']] }),
      Student.findAll({ where: { estado: 'activo' }, order: [['apellidoPaterno', 'ASC']] }),
      Question.findAll({
        where: { estado: 'aprobada' },
        include: [{ model: Subject, as: 'asignatura' }],
        order: [['asignaturaId', 'ASC'], ['codigo', 'ASC']]
      })
    ]).then(([templates, grades, sections, groups, students, approvedQuestions]) => ({
      templates,
      grades,
      sections,
      groups,
      students,
      approvedQuestions
    }));
  }

  async create(input, actor) {
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      throw new HttpError(
        422,
        'Revisa la configuración del simulacro.',
        'VALIDATION_ERROR',
        parsed.error.flatten().fieldErrors
      );
    }
    const data = parsed.data;
    if (data.cierreEn <= data.aperturaEn) {
      throw new HttpError(422, 'La fecha de cierre debe ser posterior a la apertura.', 'INVALID_DATES');
    }

    return sequelize.transaction(async (transaction) => {
      const template = await ExamTemplate.findOne({
        where: { publicId: data.plantillaPublicId, estado: 'activo' },
        include: [
          {
            model: TemplateSubject,
            as: 'distribucion',
            include: [{ model: Subject, as: 'asignatura' }]
          }
        ],
        transaction
      });
      if (!template) throw new HttpError(404, 'Plantilla no encontrada.', 'TEMPLATE_NOT_FOUND');

      const selected = [];
      const orderedRules = template.distribucion.sort((left, right) => left.orden - right.orden);
      if (data.selectionMode === 'manual') {
        const questions = await Question.findAll({
          where: { publicId: { [Op.in]: data.questionPublicIds }, estado: 'aprobada' },
          include: [
            { model: Subject, as: 'asignatura' },
            { model: Topic, as: 'tema' },
            { model: Subtopic, as: 'subtema' },
            { model: Alternative, as: 'alternativas' }
          ],
          transaction
        });
        if (questions.length !== template.totalPreguntas || questions.length !== data.questionPublicIds.length) {
          throw new HttpError(
            422,
            `La selección manual debe contener ${template.totalPreguntas} preguntas aprobadas y sin duplicados.`,
            'INVALID_MANUAL_SELECTION'
          );
        }
        const byPublicId = new Map(questions.map((question) => [question.publicId, question]));
        for (const rule of orderedRules) {
          const subjectQuestions = data.questionPublicIds
            .map((publicId) => byPublicId.get(publicId))
            .filter((question) => question?.asignaturaId === rule.asignaturaId);
          if (subjectQuestions.length !== rule.cantidadPreguntas) {
            throw new HttpError(
              422,
              `La selección manual no respeta las ${rule.cantidadPreguntas} preguntas de ${rule.asignatura.nombre}.`,
              'INVALID_MANUAL_DISTRIBUTION'
            );
          }
          selected.push(
            ...subjectQuestions.map((question) => ({ question, weight: Number(rule.ponderacion) }))
          );
        }
      } else {
        for (const rule of orderedRules) {
          const questions = await Question.findAll({
            where: { asignaturaId: rule.asignaturaId, estado: 'aprobada' },
            include: [
              { model: Subject, as: 'asignatura' },
              { model: Topic, as: 'tema' },
              { model: Subtopic, as: 'subtema' },
              { model: Alternative, as: 'alternativas' }
            ],
            order: [['id', 'ASC']],
            limit: rule.cantidadPreguntas,
            transaction
          });
          if (questions.length !== rule.cantidadPreguntas) {
            throw new HttpError(
              409,
              `Faltan preguntas aprobadas en ${rule.asignatura.nombre}.`,
              'INSUFFICIENT_APPROVED_QUESTIONS'
            );
          }
          selected.push(...questions.map((question) => ({ question, weight: Number(rule.ponderacion) })));
        }
      }
      if (selected.length !== template.totalPreguntas) {
        throw new HttpError(409, 'La distribución no coincide con el total de la plantilla.', 'INVALID_DISTRIBUTION');
      }
      const expectedMaximum = selected.reduce(
        (sum, item) => sum + Number(template.puntosCorrecta) * item.weight,
        0
      );
      if (Math.abs(expectedMaximum - Number(template.puntajeMaximo)) > 0.001) {
        throw new HttpError(409, 'El puntaje esperado no coincide con la plantilla.', 'INVALID_MAXIMUM_SCORE');
      }

      const publish = data.publicar === 'si';
      const simulation = await Simulation.create(
        {
          codigo: data.codigo,
          nombre: data.nombre,
          descripcion: data.descripcion,
          universidadReferencia: data.universidadReferencia,
          areaObjetivo: data.areaObjetivo,
          carreraObjetivo: data.carreraObjetivo,
          plantillaId: template.id,
          instrucciones: data.instrucciones,
          duracionMinutos: data.duracionMinutos,
          aperturaEn: data.aperturaEn,
          cierreEn: data.cierreEn,
          intentosPermitidos: data.intentosPermitidos,
          puntajeMaximo: template.puntajeMaximo,
          notaMinimaPorcentaje: data.notaMinimaPorcentaje,
          modoCalificacion: template.modoCalificacion,
          barajarPreguntas: data.barajarPreguntas,
          barajarAlternativas: data.barajarAlternativas,
          mostrarResultado: data.mostrarResultado,
          mostrarCorrectas: false,
          mostrarExplicaciones: false,
          mostrarRanking: data.mostrarRanking,
          permitirRetroceso: true,
          permitirMarcar: true,
          estado: publish ? 'publicado' : 'borrador',
          publicadoEn: publish ? new Date() : null,
          creadoPorId: actor.userId
        },
        { transaction }
      );
      await SimulationQuestion.bulkCreate(
        selected.map(({ question, weight }, index) => ({
          simulacroId: simulation.id,
          preguntaId: question.id,
          orden: index + 1,
          ponderacion: weight,
          snapshot: {
            publicId: question.publicId,
            code: question.codigo,
            prompt: question.enunciado,
            explanation: question.explicacion,
            image: question.imagenRuta,
            subject: { id: question.asignatura.id, name: question.asignatura.nombre },
            topic: { id: question.tema.id, name: question.tema.nombre },
            subtopic: question.subtema
              ? { id: question.subtema.id, name: question.subtema.nombre }
              : null,
            scoring: {
              correct: Number(template.puntosCorrecta),
              blank: Number(template.puntosBlanco),
              incorrect: Number(template.puntosIncorrecta)
            },
            alternatives: question.alternativas
              .sort((left, right) => left.orden - right.orden)
              .map((alternative) => ({
                publicId: alternative.publicId,
                letter: alternative.letra,
                text: alternative.texto,
                isCorrect: alternative.esCorrecta
              }))
          }
        })),
        { transaction }
      );
      let students;
      if (data.assignmentScope === 'todos') {
        students = await Student.findAll({ where: { estado: 'activo' }, transaction });
      } else if (data.assignmentScope === 'grado') {
        const grade = await Grade.findOne({
          where: { publicId: data.assignmentTarget, estado: 'activo' },
          transaction
        });
        if (!grade) throw new HttpError(422, 'Selecciona un grado válido.', 'INVALID_ASSIGNMENT_TARGET');
        students = await Student.findAll({ where: { gradoId: grade.id, estado: 'activo' }, transaction });
      } else if (data.assignmentScope === 'seccion') {
        const section = await Section.findOne({
          where: { publicId: data.assignmentTarget, estado: 'activo' },
          transaction
        });
        if (!section) throw new HttpError(422, 'Selecciona una sección válida.', 'INVALID_ASSIGNMENT_TARGET');
        students = await Student.findAll({ where: { seccionId: section.id, estado: 'activo' }, transaction });
      } else if (data.assignmentScope === 'grupo') {
        const group = await Group.findOne({
          where: { publicId: data.assignmentTarget, estado: 'activo' },
          include: [{ model: Student, as: 'alumnos', where: { estado: 'activo' }, required: false }],
          transaction
        });
        if (!group) throw new HttpError(422, 'Selecciona un grupo válido.', 'INVALID_ASSIGNMENT_TARGET');
        students = group.alumnos;
      } else {
        students = await Student.findAll({
          where: { publicId: { [Op.in]: data.studentPublicIds }, estado: 'activo' },
          transaction
        });
      }
      if (!students.length) {
        throw new HttpError(422, 'El alcance seleccionado no contiene alumnos activos.', 'EMPTY_ASSIGNMENT');
      }
      await SimulationStudent.bulkCreate(
        students.map((student) => ({
          simulacroId: simulation.id,
          alumnoId: student.id,
          asignadoPorId: actor.userId,
          estado: 'asignado'
        })),
        { transaction }
      );
      await auditService.register(
        {
          userId: actor.userId,
          action: publish ? 'publicacion' : 'alta',
          entity: 'simulacro',
          entityId: simulation.publicId,
          ip: actor.ip,
          data: { codigo: simulation.codigo, preguntas: selected.length, estado: simulation.estado }
        },
        transaction
      );
      return simulation;
    });
  }

  async findDetail(publicId) {
    const simulation = await Simulation.findOne({
      where: { publicId },
      include: [
        {
          model: ExamTemplate,
          as: 'plantilla',
          include: [
            {
              model: TemplateSubject,
              as: 'distribucion',
              include: [{ model: Subject, as: 'asignatura' }]
            }
          ]
        },
        {
          model: SimulationQuestion,
          as: 'preguntas',
          include: [
            {
              model: Question,
              as: 'pregunta',
              include: [{ model: Subject, as: 'asignatura' }]
            }
          ]
        },
        {
          model: SimulationStudent,
          as: 'asignaciones',
          include: [
            { model: Student, as: 'alumno' },
            { model: Attempt, as: 'intentos', include: [{ model: Result, as: 'resultado' }] }
          ]
        }
      ],
      order: [
        [{ model: SimulationQuestion, as: 'preguntas' }, 'orden', 'ASC'],
        [{ model: SimulationStudent, as: 'asignaciones' }, 'creado_en', 'ASC']
      ]
    });
    if (!simulation) throw new HttpError(404, 'Simulacro no encontrado.', 'SIMULATION_NOT_FOUND');
    return simulation;
  }

  async changeState(publicId, nextState, actor) {
    const transitions = {
      borrador: ['programado', 'publicado', 'anulado'],
      programado: ['publicado', 'anulado'],
      publicado: ['en_desarrollo', 'finalizado', 'anulado'],
      en_desarrollo: ['finalizado', 'anulado'],
      finalizado: [],
      anulado: []
    };
    return sequelize.transaction(async (transaction) => {
      const simulation = await Simulation.findOne({
        where: { publicId },
        include: [
          { model: ExamTemplate, as: 'plantilla' },
          { model: SimulationQuestion, as: 'preguntas' },
          { model: SimulationStudent, as: 'asignaciones' }
        ],
        transaction,
        lock: transaction.LOCK['UPDATE']
      });
      if (!simulation) throw new HttpError(404, 'Simulacro no encontrado.', 'SIMULATION_NOT_FOUND');
      if (!transitions[simulation.estado]?.includes(nextState)) {
        throw new HttpError(409, 'La transición de estado del simulacro no está permitida.', 'INVALID_STATE_TRANSITION');
      }
      if (['programado', 'publicado'].includes(nextState)) {
        if (simulation.cierreEn <= simulation.aperturaEn || simulation.duracionMinutos < 15) {
          throw new HttpError(409, 'Las fechas o la duración del simulacro no son válidas.', 'INVALID_SIMULATION_CONFIGURATION');
        }
        if (simulation.preguntas.length !== simulation.plantilla.totalPreguntas) {
          throw new HttpError(409, 'La cantidad de preguntas no coincide con la plantilla.', 'INVALID_QUESTION_COUNT');
        }
        if (!simulation.asignaciones.length) {
          throw new HttpError(409, 'El simulacro debe tener al menos un alumno asignado.', 'EMPTY_ASSIGNMENT');
        }
        const invalidSnapshot = simulation.preguntas.some((item) => {
          const alternatives = item.snapshot?.alternatives || [];
          return alternatives.length !== 5 || alternatives.filter((alternative) => alternative.isCorrect).length !== 1;
        });
        if (invalidSnapshot) {
          throw new HttpError(409, 'Una o más preguntas no tienen cinco alternativas y una correcta.', 'INVALID_QUESTION_SNAPSHOT');
        }
      }
      await simulation.update(
        {
          estado: nextState,
          publicadoEn: nextState === 'publicado' && !simulation.publicadoEn ? new Date() : simulation.publicadoEn
        },
        { transaction }
      );
      await auditService.register(
        {
          userId: actor.userId,
          action: nextState === 'publicado' ? 'publicacion' : nextState === 'anulado' ? 'anulacion' : 'cambio_estado',
          entity: 'simulacro',
          entityId: simulation.publicId,
          ip: actor.ip,
          data: { estado: nextState }
        },
        transaction
      );
      return simulation;
    });
  }
}

export const simulationService = new SimulationService();
