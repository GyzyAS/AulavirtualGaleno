import { z } from 'zod';
import { sequelize } from '../config/database.js';
import { AcademicPeriod, Area, Grade, Section, Subject, Subtopic, Topic } from '../models/index.js';
import { HttpError } from '../utils/httpError.js';
import { auditService } from './auditService.js';

const entityConfiguration = Object.freeze({
  area: { model: Area, label: 'área' },
  asignatura: { model: Subject, label: 'asignatura', parentModel: Area, parentKey: 'areaId' },
  tema: { model: Topic, label: 'tema', parentModel: Subject, parentKey: 'asignaturaId' },
  subtema: { model: Subtopic, label: 'subtema', parentModel: Topic, parentKey: 'temaId' }
});

const academicSchema = z.object({
  codigo: z.string().trim().min(2).max(50),
  nombre: z.string().trim().min(2).max(160),
  descripcion: z.string().trim().max(2000).optional().default(''),
  orden: z.coerce.number().int().min(0).max(9999).default(0),
  parentPublicId: z.string().uuid().optional()
});

const schoolCatalogSchema = z.object({
  codigo: z.string().trim().min(2).max(50),
  nombre: z.string().trim().min(2).max(100),
  descripcion: z.string().trim().max(250).optional().default(''),
  orden: z.coerce.number().int().min(0).max(9999).default(0),
  parentPublicId: z.preprocess(
    (value) => (value === '' || value === undefined ? undefined : value),
    z.string().uuid().optional()
  ),
  fechaInicio: z.preprocess(
    (value) => (value === '' || value === undefined ? undefined : value),
    z.coerce.date().optional()
  ),
  fechaFin: z.preprocess(
    (value) => (value === '' || value === undefined ? undefined : value),
    z.coerce.date().optional()
  )
});

const resolveConfiguration = (entity) => {
  const configuration = entityConfiguration[entity];
  if (!configuration) throw new HttpError(404, 'Entidad académica no encontrada.', 'ACADEMIC_ENTITY_NOT_FOUND');
  return configuration;
};

class AcademicService {
  async overview() {
    const [areas, subjects, topics, subtopics] = await Promise.all([
      Area.findAll({ order: [['orden', 'ASC'], ['nombre', 'ASC']] }),
      Subject.findAll({
        include: [{ model: Area, as: 'area', attributes: ['publicId', 'nombre'] }],
        order: [['orden', 'ASC'], ['nombre', 'ASC']]
      }),
      Topic.findAll({
        include: [{ model: Subject, as: 'asignatura', attributes: ['publicId', 'nombre'] }],
        order: [['orden', 'ASC'], ['nombre', 'ASC']]
      }),
      Subtopic.findAll({
        include: [
          {
            model: Topic,
            as: 'tema',
            attributes: ['publicId', 'nombre'],
            include: [{ model: Subject, as: 'asignatura', attributes: ['publicId', 'nombre'] }]
          }
        ],
        order: [['orden', 'ASC'], ['nombre', 'ASC']]
      })
    ]);
    return { areas, subjects, topics, subtopics };
  }

  async schoolOverview() {
    const [periods, grades, sections] = await Promise.all([
      AcademicPeriod.findAll({ order: [['fechaInicio', 'DESC']] }),
      Grade.findAll({ order: [['orden', 'ASC'], ['nombre', 'ASC']] }),
      Section.findAll({
        include: [{ model: Grade, as: 'grado' }],
        order: [['orden', 'ASC'], ['nombre', 'ASC']]
      })
    ]);
    return { periods, grades, sections };
  }

  async create(entity, input, actor) {
    const configuration = resolveConfiguration(entity);
    const parsed = academicSchema.safeParse(input);
    if (!parsed.success) {
      throw new HttpError(
        422,
        'Revisa los datos de la estructura académica.',
        'VALIDATION_ERROR',
        parsed.error.flatten().fieldErrors
      );
    }
    return sequelize.transaction(async (transaction) => {
      const attributes = {
        codigo: parsed.data.codigo.toUpperCase(),
        nombre: parsed.data.nombre,
        descripcion: parsed.data.descripcion,
        orden: parsed.data.orden,
        estado: 'activo'
      };
      if (configuration.parentModel) {
        if (!parsed.data.parentPublicId) {
          throw new HttpError(422, `Selecciona la entidad superior de la ${configuration.label}.`, 'PARENT_REQUIRED');
        }
        const parent = await configuration.parentModel.findOne({
          where: { publicId: parsed.data.parentPublicId, estado: 'activo' },
          transaction
        });
        if (!parent) throw new HttpError(422, 'La entidad superior seleccionada no es válida.', 'INVALID_PARENT');
        attributes[configuration.parentKey] = parent.id;
      }
      const duplicate = await configuration.model.findOne({
        where: { codigo: attributes.codigo },
        transaction
      });
      if (duplicate) throw new HttpError(409, 'El código académico ya está registrado.', 'DUPLICATE_CODE');
      const record = await configuration.model.create(attributes, { transaction });
      await auditService.register(
        {
          userId: actor.userId,
          action: 'alta',
          entity,
          entityId: record.publicId,
          ip: actor.ip,
          data: { codigo: record.codigo, nombre: record.nombre }
        },
        transaction
      );
      return record;
    });
  }

  async changeState(entity, publicId, nextState, actor) {
    const configuration = resolveConfiguration(entity);
    if (!['activo', 'inactivo'].includes(nextState)) {
      throw new HttpError(422, 'El estado académico no es válido.', 'INVALID_STATE');
    }
    return sequelize.transaction(async (transaction) => {
      const record = await configuration.model.findOne({ where: { publicId }, transaction });
      if (!record) throw new HttpError(404, 'Registro académico no encontrado.', 'ACADEMIC_RECORD_NOT_FOUND');
      await record.update({ estado: nextState }, { transaction });
      await auditService.register(
        {
          userId: actor.userId,
          action: nextState === 'activo' ? 'reactivacion' : 'desactivacion',
          entity,
          entityId: record.publicId,
          ip: actor.ip,
          data: { estado: nextState }
        },
        transaction
      );
      return record;
    });
  }

  async createSchool(entity, input, actor) {
    const parsed = schoolCatalogSchema.safeParse(input);
    if (!parsed.success) {
      throw new HttpError(422, 'Revisa los datos del catálogo escolar.', 'VALIDATION_ERROR', parsed.error.flatten().fieldErrors);
    }
    const models = { periodo: AcademicPeriod, grado: Grade, seccion: Section };
    const model = models[entity];
    if (!model) throw new HttpError(404, 'Catálogo escolar no encontrado.', 'SCHOOL_ENTITY_NOT_FOUND');
    return sequelize.transaction(async (transaction) => {
      const data = {
        codigo: parsed.data.codigo.toUpperCase(),
        nombre: parsed.data.nombre,
        estado: 'activo'
      };
      if (entity === 'periodo') {
        if (!parsed.data.fechaInicio || !parsed.data.fechaFin || parsed.data.fechaFin <= parsed.data.fechaInicio) {
          throw new HttpError(422, 'El periodo debe tener fechas válidas y consecutivas.', 'INVALID_PERIOD_DATES');
        }
        data.fechaInicio = parsed.data.fechaInicio.toISOString().slice(0, 10);
        data.fechaFin = parsed.data.fechaFin.toISOString().slice(0, 10);
      } else {
        data.descripcion = parsed.data.descripcion;
        data.orden = parsed.data.orden;
      }
      if (entity === 'seccion') {
        const grade = await Grade.findOne({
          where: { publicId: parsed.data.parentPublicId, estado: 'activo' },
          transaction
        });
        if (!grade) throw new HttpError(422, 'Selecciona un grado válido.', 'INVALID_GRADE');
        data.gradoId = grade.id;
      }
      if (await model.findOne({ where: { codigo: data.codigo }, transaction })) {
        throw new HttpError(409, 'El código escolar ya está registrado.', 'DUPLICATE_CODE');
      }
      const record = await model.create(data, { transaction });
      await auditService.register(
        {
          userId: actor.userId,
          action: 'alta',
          entity,
          entityId: record.publicId,
          ip: actor.ip,
          data: { codigo: record.codigo, nombre: record.nombre }
        },
        transaction
      );
      return record;
    });
  }

  async changeSchoolState(entity, publicId, nextState, actor) {
    const models = { periodo: AcademicPeriod, grado: Grade, seccion: Section };
    const model = models[entity];
    if (!model) throw new HttpError(404, 'Catálogo escolar no encontrado.', 'SCHOOL_ENTITY_NOT_FOUND');
    if (!['activo', 'inactivo'].includes(nextState)) {
      throw new HttpError(422, 'El estado escolar no es válido.', 'INVALID_STATE');
    }
    return sequelize.transaction(async (transaction) => {
      const record = await model.findOne({ where: { publicId }, transaction });
      if (!record) throw new HttpError(404, 'Registro escolar no encontrado.', 'SCHOOL_RECORD_NOT_FOUND');
      await record.update({ estado: nextState }, { transaction });
      await auditService.register(
        {
          userId: actor.userId,
          action: nextState === 'activo' ? 'reactivacion' : 'desactivacion',
          entity,
          entityId: record.publicId,
          ip: actor.ip,
          data: { estado: nextState }
        },
        transaction
      );
      return record;
    });
  }
}

export const academicService = new AcademicService();
