import { AcademicPeriod, Grade, Op, Section, Student, User } from '../models/index.js';

const includes = [
  { model: User, as: 'usuario', attributes: ['usuario', 'correo', 'ultimoAcceso'] },
  { model: Grade, as: 'grado', attributes: ['nombre'] },
  { model: Section, as: 'seccion', attributes: ['nombre'] },
  { model: AcademicPeriod, as: 'periodo', attributes: ['nombre'] }
];

export class StudentRepository {
  list({ search = '', page = 1, limit = 20, state = '' } = {}) {
    const where = {};
    if (state) where.estado = state;
    if (search) {
      where[Op.or] = [
        { codigo: { [Op.iLike]: `%${search}%` } },
        { dni: { [Op.iLike]: `%${search}%` } },
        { nombres: { [Op.iLike]: `%${search}%` } },
        { apellidoPaterno: { [Op.iLike]: `%${search}%` } }
      ];
    }
    return Student.findAndCountAll({
      where,
      include: includes,
      order: [['apellidoPaterno', 'ASC'], ['apellidoMaterno', 'ASC']],
      offset: (page - 1) * limit,
      limit,
      distinct: true
    });
  }

  findByPublicId(publicId, transaction) {
    return Student.findOne({ where: { publicId }, include: includes, transaction });
  }

  findByUserId(userId, transaction) {
    return Student.findOne({ where: { usuarioId: userId }, include: includes, transaction });
  }
}

export const studentRepository = new StudentRepository();
