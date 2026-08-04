import {
  Attempt,
  AttemptQuestion,
  ExamTemplate,
  Result,
  Simulation,
  SimulationQuestion,
  SimulationStudent,
  Student,
  StudentAnswer
} from '../models/index.js';

export class SimulationRepository {
  list() {
    return Simulation.findAll({
      include: [
        { model: ExamTemplate, as: 'plantilla', attributes: ['nombre', 'totalPreguntas'] },
        { model: SimulationQuestion, as: 'preguntas', attributes: ['id'] },
        { model: SimulationStudent, as: 'asignaciones', attributes: ['id'] }
      ],
      order: [['aperturaEn', 'DESC']]
    });
  }

  findAssignment(publicId, studentId, transaction, lock) {
    return SimulationStudent.findOne({
      where: { publicId, alumnoId: studentId },
      include: [
        {
          model: Simulation,
          as: 'simulacro',
          include: [
            {
              model: ExamTemplate,
              as: 'plantilla',
              attributes: ['puntosCorrecta', 'puntosBlanco', 'puntosIncorrecta']
            },
            { model: SimulationQuestion, as: 'preguntas' }
          ]
        },
        { model: Attempt, as: 'intentos', include: [{ model: Result, as: 'resultado' }] }
      ],
      transaction,
      lock: lock ? { level: transaction.LOCK['UPDATE'], of: SimulationStudent } : undefined
    });
  }

  findAttempt(publicId, studentId, transaction, lock) {
    return Attempt.findOne({
      where: { publicId },
      include: [
        {
          model: SimulationStudent,
          as: 'asignacion',
          where: { alumnoId: studentId },
          include: [
            { model: Student, as: 'alumno' },
            { model: Simulation, as: 'simulacro' }
          ]
        },
        {
          model: AttemptQuestion,
          as: 'preguntas',
          include: [{ model: StudentAnswer, as: 'respuesta' }]
        },
        { model: Result, as: 'resultado' }
      ],
      order: [[{ model: AttemptQuestion, as: 'preguntas' }, 'orden', 'ASC']],
      transaction,
      lock: lock ? { level: transaction.LOCK['UPDATE'], of: Attempt } : undefined
    });
  }
}

export const simulationRepository = new SimulationRepository();
