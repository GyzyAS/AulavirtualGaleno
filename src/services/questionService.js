import { z } from 'zod';
import { sequelize } from '../config/database.js';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { Alternative, Question, Subject, Subtopic, Topic } from '../models/index.js';
import { ObservedDifficultyView } from '../models/views/index.js';
import { questionRepository } from '../repositories/questionRepository.js';
import { HttpError } from '../utils/httpError.js';
import { auditService } from './auditService.js';

const schema = z.object({
  codigo: z.string().trim().min(3).max(50),
  asignaturaId: z.coerce.number().int().positive(),
  temaId: z.coerce.number().int().positive(),
  subtemaId: z.preprocess(
    (value) => (value === '' || value === null || value === undefined ? undefined : value),
    z.coerce.number().int().positive().optional()
  ),
  dificultad: z.enum(['basico', 'intermedio', 'avanzado']),
  enunciado: z.string().trim().min(10),
  imagenRuta: z.string().trim().max(300).nullable().optional(),
  explicacion: z.string().trim().min(5),
  fuente: z.string().trim().max(300).optional().default(''),
  tiempoEstimadoSegundos: z.coerce.number().int().min(15).max(3600),
  competencia: z.string().trim().min(3).max(200),
  estado: z.enum(['borrador', 'en_revision', 'aprobada']).default('borrador'),
  alternativas: z
    .array(
      z.object({
        texto: z.string().trim().min(1),
        esCorrecta: z.boolean()
      })
    )
    .length(5)
});

class QuestionService {
  list(parameters) {
    return questionRepository.list(parameters);
  }

  catalogs() {
    return Promise.all([
      Subject.findAll({ where: { estado: 'activo' }, order: [['orden', 'ASC']] }),
      Topic.findAll({ where: { estado: 'activo' }, order: [['orden', 'ASC']] }),
      Subtopic.findAll({ where: { estado: 'activo' }, order: [['orden', 'ASC']] })
    ]).then(([subjects, topics, subtopics]) => ({ subjects, topics, subtopics }));
  }

  async create(input, actor) {
    const normalized = {
      ...input,
      alternativas: Array.from({ length: 5 }, (_, index) => ({
        texto: input[`alternativa${index + 1}`],
        esCorrecta: Number(input.correcta) === index + 1
      }))
    };
    const parsed = schema.safeParse(normalized);
    if (!parsed.success) {
      throw new HttpError(
        422,
        'Revisa los datos de la pregunta.',
        'VALIDATION_ERROR',
        parsed.error.flatten().fieldErrors
      );
    }
    if (parsed.data.alternativas.filter((item) => item.esCorrecta).length !== 1) {
      throw new HttpError(422, 'Debe existir exactamente una respuesta correcta.', 'INVALID_CORRECT_ANSWER');
    }
    return sequelize.transaction(async (transaction) => {
      const question = await Question.create(
        {
          ...parsed.data,
          autorId: actor.userId,
          revisorId: parsed.data.estado === 'aprobada' ? actor.userId : null
        },
        { transaction }
      );
      await Alternative.bulkCreate(
        parsed.data.alternativas.map((alternative, index) => ({
          preguntaId: question.id,
          letra: String.fromCharCode(65 + index),
          texto: alternative.texto,
          esCorrecta: alternative.esCorrecta,
          orden: index + 1
        })),
        { transaction }
      );
      await auditService.register(
        {
          userId: actor.userId,
          action: 'alta',
          entity: 'pregunta',
          entityId: question.publicId,
          ip: actor.ip,
          data: { codigo: question.codigo, estado: question.estado }
        },
        transaction
      );
      return question;
    });
  }

  async saveImage(file) {
    if (!file) return null;
    const directory = path.resolve('public/uploads/questions');
    await mkdir(directory, { recursive: true });
    const filename = `${randomUUID()}.webp`;
    const destination = path.join(directory, filename);
    await sharp(file.buffer)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 84 })
      .toFile(destination);
    return { route: `/uploads/questions/${filename}`, destination };
  }

  async createWithImage(input, file, actor) {
    const image = await this.saveImage(file);
    try {
      return await this.create({ ...input, imagenRuta: image?.route || null }, actor);
    } catch (error) {
      if (image) await unlink(image.destination).catch(() => {});
      throw error;
    }
  }

  async find(publicId) {
    const question = await questionRepository.findComplete(publicId);
    if (!question) throw new HttpError(404, 'Pregunta no encontrada.', 'QUESTION_NOT_FOUND');
    question.setDataValue(
      'estadistica',
      await ObservedDifficultyView.findOne({ where: { preguntaId: question.id } })
    );
    return question;
  }

  async update(publicId, input, file, actor) {
    const normalized = {
      ...input,
      alternativas: Array.from({ length: 5 }, (_, index) => ({
        texto: input[`alternativa${index + 1}`],
        esCorrecta: Number(input.correcta) === index + 1
      }))
    };
    const parsed = schema.safeParse(normalized);
    if (!parsed.success) {
      throw new HttpError(
        422,
        'Revisa los datos de la pregunta.',
        'VALIDATION_ERROR',
        parsed.error.flatten().fieldErrors
      );
    }
    if (parsed.data.alternativas.filter((item) => item.esCorrecta).length !== 1) {
      throw new HttpError(422, 'Debe existir exactamente una respuesta correcta.', 'INVALID_CORRECT_ANSWER');
    }
    const image = await this.saveImage(file);
    try {
      return await sequelize.transaction(async (transaction) => {
        const question = await questionRepository.findComplete(publicId, transaction);
        if (!question) throw new HttpError(404, 'Pregunta no encontrada.', 'QUESTION_NOT_FOUND');
        if (!['borrador', 'observada'].includes(question.estado)) {
          throw new HttpError(
            409,
            'Solo pueden editarse preguntas en borrador u observadas. Duplica una pregunta aprobada para crear una nueva versión.',
            'QUESTION_NOT_EDITABLE'
          );
        }
        await question.update(
          {
            ...parsed.data,
            imagenRuta: image?.route || question.imagenRuta,
            estado: parsed.data.estado === 'aprobada' ? 'en_revision' : parsed.data.estado,
            version: question.version + 1
          },
          { transaction }
        );
        await Alternative.destroy({ where: { preguntaId: question.id }, transaction });
        await Alternative.bulkCreate(
          parsed.data.alternativas.map((alternative, index) => ({
            preguntaId: question.id,
            letra: String.fromCharCode(65 + index),
            texto: alternative.texto,
            esCorrecta: alternative.esCorrecta,
            orden: index + 1
          })),
          { transaction }
        );
        await auditService.register(
          {
            userId: actor.userId,
            action: 'edicion',
            entity: 'pregunta',
            entityId: question.publicId,
            ip: actor.ip,
            data: { codigo: question.codigo, version: question.version }
          },
          transaction
        );
        return question;
      });
    } catch (error) {
      if (image) await unlink(image.destination).catch(() => {});
      throw error;
    }
  }

  async duplicate(publicId, actor) {
    return sequelize.transaction(async (transaction) => {
      const source = await questionRepository.findComplete(publicId, transaction);
      if (!source) throw new HttpError(404, 'Pregunta no encontrada.', 'QUESTION_NOT_FOUND');
      const suffix = Date.now().toString().slice(-6);
      const duplicate = await Question.create(
        {
          codigo: `${source.codigo.slice(0, 42)}-${suffix}`,
          asignaturaId: source.asignaturaId,
          temaId: source.temaId,
          subtemaId: source.subtemaId,
          dificultad: source.dificultad,
          enunciado: source.enunciado,
          imagenRuta: source.imagenRuta,
          explicacion: source.explicacion,
          fuente: source.fuente,
          tiempoEstimadoSegundos: source.tiempoEstimadoSegundos,
          competencia: source.competencia,
          estado: 'borrador',
          autorId: actor.userId,
          version: 1
        },
        { transaction }
      );
      await Alternative.bulkCreate(
        source.alternativas.map((alternative) => ({
          preguntaId: duplicate.id,
          letra: alternative.letra,
          texto: alternative.texto,
          esCorrecta: alternative.esCorrecta,
          orden: alternative.orden
        })),
        { transaction }
      );
      await auditService.register(
        {
          userId: actor.userId,
          action: 'duplicacion',
          entity: 'pregunta',
          entityId: duplicate.publicId,
          ip: actor.ip,
          data: { origen: source.publicId }
        },
        transaction
      );
      return duplicate;
    });
  }

  async changeState(publicId, nextState, actor) {
    const transitions = {
      borrador: ['en_revision', 'inactiva'],
      en_revision: ['aprobada', 'observada'],
      observada: ['borrador', 'en_revision', 'inactiva'],
      aprobada: ['inactiva'],
      inactiva: ['borrador']
    };
    return sequelize.transaction(async (transaction) => {
      const question = await questionRepository.findComplete(publicId, transaction);
      if (!question) throw new HttpError(404, 'Pregunta no encontrada.', 'QUESTION_NOT_FOUND');
      if (!transitions[question.estado]?.includes(nextState)) {
        throw new HttpError(409, 'La transición de estado no está permitida.', 'INVALID_STATE_TRANSITION');
      }
      await question.update(
        { estado: nextState, revisorId: ['aprobada', 'observada'].includes(nextState) ? actor.userId : question.revisorId },
        { transaction }
      );
      await auditService.register(
        {
          userId: actor.userId,
          action: nextState === 'aprobada' ? 'aprobacion' : 'cambio_estado',
          entity: 'pregunta',
          entityId: question.publicId,
          ip: actor.ip,
          data: { estado: nextState }
        },
        transaction
      );
      return question;
    });
  }
}

export const questionService = new QuestionService();
