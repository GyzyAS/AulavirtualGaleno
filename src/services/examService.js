import { Transaction } from 'sequelize';
import { sequelize } from '../config/database.js';
import {
  Attempt,
  AttemptEvent,
  AttemptQuestion,
  AppSetting,
  Recommendation,
  Result,
  StudentAnswer,
  SubjectResult,
  SubtopicResult,
  TopicResult
} from '../models/index.js';
import { simulationRepository } from '../repositories/simulationRepository.js';
import { HttpError } from '../utils/httpError.js';
import { secureShuffle } from '../utils/shuffle.js';
import { scoreAttempt } from './scoringService.js';

const openStates = new Set(['iniciado', 'en_progreso']);

class ExamService {
  async start(assignmentPublicId, studentId, context) {
    return sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE },
      async (transaction) => {
        const assignment = await simulationRepository.findAssignment(
          assignmentPublicId,
          studentId,
          transaction,
          transaction.LOCK['UPDATE']
        );
        if (!assignment) throw new HttpError(404, 'Asignación no encontrada.', 'ASSIGNMENT_NOT_FOUND');
        const simulation = assignment.simulacro;
        const now = new Date();
        if (!['publicado', 'en_desarrollo'].includes(simulation.estado)) {
          throw new HttpError(409, 'El simulacro no está publicado.', 'SIMULATION_NOT_PUBLISHED');
        }
        if (now < simulation.aperturaEn || now > simulation.cierreEn) {
          throw new HttpError(409, 'El simulacro no se encuentra dentro de su vigencia.', 'OUTSIDE_WINDOW');
        }
        const active = assignment.intentos.find((attempt) => openStates.has(attempt.estado));
        if (active && active.limiteEn > now) return active;
        if (assignment.intentos.length >= simulation.intentosPermitidos) {
          throw new HttpError(409, 'No tienes intentos disponibles.', 'NO_ATTEMPTS_AVAILABLE');
        }
        if (!simulation.preguntas.length) {
          throw new HttpError(409, 'El simulacro todavía no contiene preguntas.', 'EMPTY_SIMULATION');
        }

        const attempt = await Attempt.create(
          {
            simulacroAlumnoId: assignment.id,
            numero: assignment.intentos.length + 1,
            estado: 'iniciado',
            iniciadoEn: now,
            limiteEn: new Date(now.getTime() + simulation.duracionMinutos * 60 * 1000),
            ip: context.ip,
            userAgent: context.userAgent
          },
          { transaction }
        );
        const orderedQuestions = simulation.barajarPreguntas
          ? secureShuffle(simulation.preguntas)
          : [...simulation.preguntas].sort((left, right) => left.orden - right.orden);
        await AttemptQuestion.bulkCreate(
          orderedQuestions.map((item, index) => {
            const snapshot = {
              ...item.snapshot,
              weight: Number(item.ponderacion),
              scoring: item.snapshot.scoring || {
                correct: Number(simulation.plantilla.puntosCorrecta),
                blank: Number(simulation.plantilla.puntosBlanco),
                incorrect: Number(simulation.plantilla.puntosIncorrecta)
              }
            };
            const alternativeIds = snapshot.alternatives.map((alternative) => alternative.publicId);
            return {
              intentoId: attempt.id,
              simulacroPreguntaId: item.id,
              orden: index + 1,
              snapshot,
              ordenAlternativas: simulation.barajarAlternativas
                ? secureShuffle(alternativeIds)
                : alternativeIds
            };
          }),
          { transaction }
        );
        await AttemptEvent.create(
          { intentoId: attempt.id, tipo: 'inicio', ip: context.ip, datos: { numero: attempt.numero } },
          { transaction }
        );
        return attempt;
      }
    );
  }

  async getAttempt(publicId, studentId) {
    const attempt = await simulationRepository.findAttempt(publicId, studentId);
    if (!attempt) throw new HttpError(404, 'Intento no encontrado.', 'ATTEMPT_NOT_FOUND');
    if (openStates.has(attempt.estado) && attempt.limiteEn <= new Date()) {
      await this.finalize(publicId, studentId, { reason: 'timeout', ip: null });
      return simulationRepository.findAttempt(publicId, studentId);
    }
    return attempt;
  }

  async saveAnswer(publicId, studentId, input, ip) {
    const questionId = Number(input.questionId);
    const sequence = Number(input.sequence);
    if (!Number.isInteger(questionId) || !Number.isInteger(sequence) || sequence < 1) {
      throw new HttpError(422, 'La respuesta enviada no es válida.', 'INVALID_ANSWER');
    }
    return sequelize.transaction(async (transaction) => {
      const attempt = await simulationRepository.findAttempt(
        publicId,
        studentId,
        transaction,
        transaction.LOCK['UPDATE']
      );
      if (!attempt) throw new HttpError(404, 'Intento no encontrado.', 'ATTEMPT_NOT_FOUND');
      if (!openStates.has(attempt.estado) || attempt.limiteEn <= new Date()) {
        throw new HttpError(409, 'El tiempo del intento ha finalizado.', 'ATTEMPT_CLOSED');
      }
      const question = attempt.preguntas.find((item) => item.id === questionId);
      if (!question) throw new HttpError(404, 'Pregunta no encontrada en el intento.', 'QUESTION_NOT_FOUND');
      const validAlternative = question.snapshot.alternatives.some(
        (alternative) => alternative.publicId === input.alternativePublicId
      );
      if (!validAlternative) throw new HttpError(422, 'La alternativa no pertenece a la pregunta.', 'INVALID_ALTERNATIVE');

      let answer = await StudentAnswer.findOne({
        where: { intentoPreguntaId: question.id },
        transaction,
        lock: transaction.LOCK['UPDATE']
      });
      if (answer && sequence <= answer.secuenciaCliente) {
        return { saved: true, ignoredAsStale: true, sequence: answer.secuenciaCliente };
      }
      if (answer) {
        await answer.update(
          {
            alternativaPublicId: input.alternativePublicId,
            secuenciaCliente: sequence,
            respondidoEn: new Date()
          },
          { transaction }
        );
      } else {
        answer = await StudentAnswer.create(
          {
            intentoPreguntaId: question.id,
            alternativaPublicId: input.alternativePublicId,
            secuenciaCliente: sequence,
            respondidoEn: new Date()
          },
          { transaction }
        );
      }
      if (attempt.estado === 'iniciado') await attempt.update({ estado: 'en_progreso' }, { transaction });
      await AttemptEvent.create(
        {
          intentoId: attempt.id,
          tipo: 'respuesta_guardada',
          ip,
          datos: { preguntaId: question.id, secuencia: sequence }
        },
        { transaction }
      );
      return { saved: true, ignoredAsStale: false, sequence: answer.secuenciaCliente };
    });
  }

  async toggleMark(publicId, studentId, questionId, marked, ip) {
    return sequelize.transaction(async (transaction) => {
      const attempt = await simulationRepository.findAttempt(
        publicId,
        studentId,
        transaction,
        transaction.LOCK['UPDATE']
      );
      if (!attempt || !openStates.has(attempt.estado) || attempt.limiteEn <= new Date()) {
        throw new HttpError(409, 'El intento ya no admite cambios.', 'ATTEMPT_CLOSED');
      }
      const question = attempt.preguntas.find((item) => item.id === Number(questionId));
      if (!question) throw new HttpError(404, 'Pregunta no encontrada.', 'QUESTION_NOT_FOUND');
      await question.update({ marcada: Boolean(marked) }, { transaction });
      await AttemptEvent.create(
        { intentoId: attempt.id, tipo: 'pregunta_marcada', ip, datos: { questionId, marked: Boolean(marked) } },
        { transaction }
      );
      return { marked: question.marcada };
    });
  }

  async finalize(publicId, studentId, context = {}) {
    return sequelize.transaction(
      { isolationLevel: Transaction.ISOLATION_LEVELS.SERIALIZABLE },
      async (transaction) => {
        const attempt = await simulationRepository.findAttempt(
          publicId,
          studentId,
          transaction,
          transaction.LOCK['UPDATE']
        );
        if (!attempt) throw new HttpError(404, 'Intento no encontrado.', 'ATTEMPT_NOT_FOUND');
        if (attempt.resultado) return attempt.resultado;
        if (!openStates.has(attempt.estado)) {
          throw new HttpError(409, 'El intento ya está cerrado.', 'ATTEMPT_CLOSED');
        }

        const now = new Date();
        const expired = now >= attempt.limiteEn;
        const closedAt = expired ? attempt.limiteEn : now;
        await attempt.update(
          { estado: expired ? 'tiempo_agotado' : 'finalizado', finalizadoEn: closedAt },
          { transaction }
        );
        const answers = attempt.preguntas.map((item) => item.respuesta).filter(Boolean);
        const levelSetting = await AppSetting.findOne({
          where: { clave: 'niveles_rendimiento' },
          transaction
        });
        const scoring = scoreAttempt(attempt.preguntas, answers, {
          mode: attempt.asignacion.simulacro.modoCalificacion === 'simple' ? 'simple' : 'weighted',
          levels: levelSetting?.valor
        });
        const elapsed = Math.max(
          0,
          Math.min(
            Math.round((closedAt.getTime() - attempt.iniciadoEn.getTime()) / 1000),
            attempt.asignacion.simulacro.duracionMinutos * 60
          )
        );
        const result = await Result.create(
          {
            intentoId: attempt.id,
            puntaje: scoring.score,
            puntajeMaximo: scoring.maximum,
            porcentaje: scoring.percentage,
            correctas: scoring.correct,
            incorrectas: scoring.incorrect,
            enBlanco: scoring.blank,
            tiempoSegundos: elapsed,
            nivel: scoring.level,
            aprobado: scoring.percentage >= Number(attempt.asignacion.simulacro.notaMinimaPorcentaje)
          },
          { transaction }
        );
        const breakdownRows = (items, dimensionKey) =>
          items.map((item) => ({
            resultadoId: result.id,
            [dimensionKey]: item.dimensionId,
            puntaje: item.score,
            puntajeMaximo: item.maximum,
            porcentaje: item.percentage,
            correctas: item.correct,
            incorrectas: item.incorrect,
            enBlanco: item.blank
          }));
        await SubjectResult.bulkCreate(breakdownRows(scoring.subjects, 'asignaturaId'), { transaction });
        await TopicResult.bulkCreate(breakdownRows(scoring.topics, 'temaId'), { transaction });
        await SubtopicResult.bulkCreate(breakdownRows(scoring.subtopics, 'subtemaId'), { transaction });
        const weakest = [...scoring.subjects].sort((left, right) => left.percentage - right.percentage)[0];
        if (weakest) {
          await Recommendation.create(
            {
              resultadoId: result.id,
              tipo: 'reforzamiento',
              titulo: `Refuerza ${weakest.name}`,
              detalle: `Tu rendimiento fue ${weakest.percentage}%. Repasa los fundamentos y practica ejercicios progresivos.`,
              prioridad: 1
            },
            { transaction }
          );
        }
        await attempt.update({ estado: 'calificado' }, { transaction });
        await AttemptEvent.create(
          {
            intentoId: attempt.id,
            tipo: expired ? 'tiempo_agotado' : 'finalizacion',
            ip: context.ip,
            datos: { resultadoId: result.publicId, porcentaje: scoring.percentage }
          },
          { transaction }
        );
        return result;
      }
    );
  }
}

export const examService = new ExamService();
