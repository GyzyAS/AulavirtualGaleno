import bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { sequelize } from '../config/database.js';
import { env } from '../config/environment.js';
import {
  AcademicPeriod,
  Attempt,
  Grade,
  Op,
  Recommendation,
  Result,
  Role,
  Section,
  Simulation,
  SimulationStudent,
  Student,
  Subject,
  SubjectResult,
  User
} from '../models/index.js';
import { studentRepository } from '../repositories/studentRepository.js';
import { HttpError } from '../utils/httpError.js';
import { auditService } from './auditService.js';

const studentSchema = z.object({
  codigo: z.string().trim().min(3).max(50),
  dni: z.string().regex(/^\d{8}$/, 'El DNI debe contener exactamente 8 dígitos.'),
  nombres: z.string().trim().min(2).max(120),
  apellidoPaterno: z.string().trim().min(2).max(80),
  apellidoMaterno: z.string().trim().min(2).max(80),
  fechaNacimiento: z.coerce.date(),
  correo: z.string().trim().email(),
  telefono: z.string().trim().min(7).max(20),
  direccion: z.string().trim().max(250).optional().default(''),
  gradoId: z.coerce.number().int().positive(),
  seccionId: z.coerce.number().int().positive(),
  periodoId: z.coerce.number().int().positive(),
  apoderadoNombre: z.string().trim().min(3).max(160),
  apoderadoTelefono: z.string().trim().min(7).max(20),
  usuario: z.string().trim().min(4).max(60)
});

class StudentService {
  async list(parameters) {
    const [result, stateCounts] = await Promise.all([
      studentRepository.list(parameters),
      Student.count({ attributes: ['estado'], group: ['estado'] })
    ]);
    const summary = { total: 0, activo: 0, inactivo: 0, suspendido: 0, egresado: 0 };
    stateCounts.forEach((item) => {
      const count = Number(item.count || 0);
      summary[item.estado] = count;
      summary.total += count;
    });
    return { ...result, summary };
  }

  async catalogs() {
    const [grades, sections, periods] = await Promise.all([
      Grade.findAll({ where: { estado: 'activo' }, order: [['orden', 'ASC']] }),
      Section.findAll({ where: { estado: 'activo' }, order: [['orden', 'ASC']] }),
      AcademicPeriod.findAll({ where: { estado: 'activo' }, order: [['fechaInicio', 'DESC']] })
    ]);
    return { grades, sections, periods };
  }

  async create(input, actor) {
    const parsed = studentSchema.safeParse(input);
    if (!parsed.success) {
      throw new HttpError(
        422,
        'Revisa los datos del alumno.',
        'VALIDATION_ERROR',
        parsed.error.flatten().fieldErrors
      );
    }
    const data = parsed.data;
    return sequelize.transaction(async (transaction) => {
      const role = await Role.findOne({ where: { nombre: 'alumno' }, transaction });
      const grade = await Grade.findByPk(data.gradoId, { transaction });
      const section = await Section.findByPk(data.seccionId, { transaction });
      const period = await AcademicPeriod.findByPk(data.periodoId, { transaction });
      if (!role || !grade || !section || !period || section.gradoId !== grade.id) {
        throw new HttpError(422, 'La estructura académica seleccionada no es válida.', 'INVALID_ACADEMIC_DATA');
      }

      const existing = await User.findOne({
        where: { usuario: data.usuario.toLowerCase() },
        transaction
      });
      if (existing) throw new HttpError(409, 'El usuario ya está registrado.', 'DUPLICATE_USER');
      const password = `Galeno${data.dni.slice(-4)}!`;
      const user = await User.create(
        {
          rolId: role.id,
          usuario: data.usuario.toLowerCase(),
          correo: data.correo.toLowerCase(),
          dni: data.dni,
          claveHash: await bcrypt.hash(password, env.BCRYPT_ROUNDS),
          nombres: data.nombres,
          apellidos: `${data.apellidoPaterno} ${data.apellidoMaterno}`,
          claveTemporal: true
        },
        { transaction }
      );
      const student = await Student.create(
        {
          ...data,
          fechaNacimiento: data.fechaNacimiento.toISOString().slice(0, 10),
          correo: data.correo.toLowerCase(),
          usuarioId: user.id
        },
        { transaction }
      );
      await auditService.register(
        {
          userId: actor.userId,
          action: 'alta',
          entity: 'alumno',
          entityId: student.publicId,
          ip: actor.ip,
          data: { codigo: student.codigo, dni: `****${student.dni.slice(-4)}` }
        },
        transaction
      );
      return { student, temporaryPassword: password };
    });
  }

  async detail(publicId) {
    const student = await studentRepository.findByPublicId(publicId);
    if (!student) throw new HttpError(404, 'Alumno no encontrado.', 'STUDENT_NOT_FOUND');
    const assignments = await SimulationStudent.findAll({
      where: { alumnoId: student.id },
      include: [
        { model: Simulation, as: 'simulacro' },
        {
          model: Attempt,
          as: 'intentos',
          include: [
            {
              model: Result,
              as: 'resultado',
              include: [
                {
                  model: SubjectResult,
                  as: 'porAsignatura',
                  include: [{ model: Subject, as: 'asignatura' }]
                },
                { model: Recommendation, as: 'recomendaciones' }
              ]
            }
          ]
        }
      ],
      order: [[{ model: Simulation, as: 'simulacro' }, 'aperturaEn', 'DESC']]
    });
    const results = assignments.flatMap((assignment) =>
      assignment.intentos.map((attempt) => attempt.resultado).filter(Boolean)
    );
    const percentages = results.map((result) => Number(result.porcentaje));
    const subjectRows = results.flatMap((result) => result.porAsignatura);
    const subjectPerformance = Object.values(
      subjectRows.reduce((accumulator, row) => {
        const key = row.asignaturaId;
        accumulator[key] ||= { name: row.asignatura.nombre, total: 0, count: 0 };
        accumulator[key].total += Number(row.porcentaje);
        accumulator[key].count += 1;
        return accumulator;
      }, {})
    )
      .map((item) => ({ ...item, average: item.total / item.count }))
      .sort((left, right) => left.average - right.average);
    return {
      student,
      assignments,
      results,
      subjectPerformance,
      stats: {
        completed: results.length,
        average: percentages.length ? percentages.reduce((sum, value) => sum + value, 0) / percentages.length : 0,
        best: percentages.length ? Math.max(...percentages) : 0,
        latest: percentages[0] || 0
      }
    };
  }

  async update(publicId, input, actor) {
    const parsed = studentSchema.safeParse(input);
    if (!parsed.success) {
      throw new HttpError(
        422,
        'Revisa los datos del alumno.',
        'VALIDATION_ERROR',
        parsed.error.flatten().fieldErrors
      );
    }
    const data = parsed.data;
    return sequelize.transaction(async (transaction) => {
      const student = await studentRepository.findByPublicId(publicId, transaction);
      if (!student) throw new HttpError(404, 'Alumno no encontrado.', 'STUDENT_NOT_FOUND');
      const grade = await Grade.findByPk(data.gradoId, { transaction });
      const section = await Section.findByPk(data.seccionId, { transaction });
      const period = await AcademicPeriod.findByPk(data.periodoId, { transaction });
      if (!grade || !section || !period || section.gradoId !== grade.id) {
        throw new HttpError(422, 'La estructura académica seleccionada no es válida.', 'INVALID_ACADEMIC_DATA');
      }
      const duplicateStudent = await Student.findOne({
        where: {
          id: { [Op.ne]: student.id },
          [Op.or]: [{ codigo: data.codigo }, { dni: data.dni }]
        },
        transaction
      });
      if (duplicateStudent) throw new HttpError(409, 'El código o DNI ya pertenece a otro alumno.', 'DUPLICATE_STUDENT');
      const duplicateUser = await User.findOne({
        where: {
          id: { [Op.ne]: student.usuarioId },
          [Op.or]: [{ usuario: data.usuario.toLowerCase() }, { correo: data.correo.toLowerCase() }, { dni: data.dni }]
        },
        transaction
      });
      if (duplicateUser) throw new HttpError(409, 'El usuario, correo o DNI ya está registrado.', 'DUPLICATE_USER');
      await student.update(
        {
          codigo: data.codigo,
          dni: data.dni,
          nombres: data.nombres,
          apellidoPaterno: data.apellidoPaterno,
          apellidoMaterno: data.apellidoMaterno,
          fechaNacimiento: data.fechaNacimiento.toISOString().slice(0, 10),
          correo: data.correo.toLowerCase(),
          telefono: data.telefono,
          direccion: data.direccion,
          gradoId: data.gradoId,
          seccionId: data.seccionId,
          periodoId: data.periodoId,
          apoderadoNombre: data.apoderadoNombre,
          apoderadoTelefono: data.apoderadoTelefono
        },
        { transaction }
      );
      await User.update(
        {
          usuario: data.usuario.toLowerCase(),
          correo: data.correo.toLowerCase(),
          dni: data.dni,
          nombres: data.nombres,
          apellidos: `${data.apellidoPaterno} ${data.apellidoMaterno}`
        },
        { where: { id: student.usuarioId }, transaction }
      );
      await auditService.register(
        {
          userId: actor.userId,
          action: 'edicion',
          entity: 'alumno',
          entityId: student.publicId,
          ip: actor.ip,
          data: { codigo: student.codigo }
        },
        transaction
      );
      return student;
    });
  }

  async changeState(publicId, nextState, actor) {
    if (!['activo', 'inactivo', 'suspendido', 'egresado'].includes(nextState)) {
      throw new HttpError(422, 'El estado solicitado no es válido.', 'INVALID_STATE');
    }
    return sequelize.transaction(async (transaction) => {
      const student = await studentRepository.findByPublicId(publicId, transaction);
      if (!student) throw new HttpError(404, 'Alumno no encontrado.', 'STUDENT_NOT_FOUND');
      await student.update({ estado: nextState }, { transaction });
      await User.update({ estado: nextState === 'activo' ? 'activo' : 'inactivo' }, {
        where: { id: student.usuarioId },
        transaction
      });
      await auditService.register(
        {
          userId: actor.userId,
          action: nextState === 'activo' ? 'reactivacion' : 'desactivacion',
          entity: 'alumno',
          entityId: student.publicId,
          ip: actor.ip,
          data: { estado: nextState }
        },
        transaction
      );
      return student;
    });
  }

  async resetPassword(publicId, actor) {
    return sequelize.transaction(async (transaction) => {
      const student = await studentRepository.findByPublicId(publicId, transaction);
      if (!student) throw new HttpError(404, 'Alumno no encontrado.', 'STUDENT_NOT_FOUND');
      const temporaryPassword = `Ga${randomBytes(4).toString('hex')}!26`;
      await User.update(
        {
          claveHash: await bcrypt.hash(temporaryPassword, env.BCRYPT_ROUNDS),
          claveTemporal: true,
          intentosFallidos: 0,
          bloqueadoHasta: null
        },
        { where: { id: student.usuarioId }, transaction }
      );
      await auditService.register(
        {
          userId: actor.userId,
          action: 'restablecimiento',
          entity: 'alumno',
          entityId: student.publicId,
          ip: actor.ip
        },
        transaction
      );
      return temporaryPassword;
    });
  }
}

export const studentService = new StudentService();
