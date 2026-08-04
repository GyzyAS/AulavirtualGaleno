import { Alternative, Op, Question, Subject, Subtopic, Topic } from '../models/index.js';

export class QuestionRepository {
  list({ page = 1, limit = 20, search = '', state = '', subjectId = '', difficulty = '' } = {}) {
    const where = {};
    if (state) where.estado = state;
    if (subjectId) where.asignaturaId = Number(subjectId);
    if (difficulty) where.dificultad = difficulty;
    if (search) {
      where[Op.or] = [
        { codigo: { [Op.iLike]: `%${search}%` } },
        { enunciado: { [Op.iLike]: `%${search}%` } },
        { competencia: { [Op.iLike]: `%${search}%` } }
      ];
    }
    return Question.findAndCountAll({
      where,
      include: [
        { model: Subject, as: 'asignatura', attributes: ['nombre'] },
        { model: Topic, as: 'tema', attributes: ['nombre'] },
        { model: Alternative, as: 'alternativas', attributes: ['publicId', 'letra', 'texto'] }
      ],
      order: [['creado_en', 'DESC']],
      offset: (page - 1) * limit,
      limit,
      distinct: true
    });
  }

  findComplete(publicId, transaction) {
    return Question.findOne({
      where: { publicId },
      include: [
        { model: Subject, as: 'asignatura' },
        { model: Topic, as: 'tema' },
        { model: Subtopic, as: 'subtema' },
        { model: Alternative, as: 'alternativas' }
      ],
      transaction
    });
  }
}

export const questionRepository = new QuestionRepository();
