import { z } from 'zod';
import { sequelize } from '../config/database.js';
import { ExamTemplate, Subject, TemplateSubject } from '../models/index.js';
import { HttpError } from '../utils/httpError.js';
import { auditService } from './auditService.js';

const duplicateSchema = z.object({
  codigo: z.string().trim().min(3).max(50),
  nombre: z.string().trim().min(5).max(200),
  anio: z.coerce.number().int().min(2020).max(2100)
});

const templateIncludes = [
  {
    model: TemplateSubject,
    as: 'distribucion',
    include: [{ model: Subject, as: 'asignatura' }]
  }
];

class TemplateService {
  list() {
    return ExamTemplate.findAll({
      include: templateIncludes,
      order: [['anio', 'DESC'], [{ model: TemplateSubject, as: 'distribucion' }, 'orden', 'ASC']]
    });
  }

  async duplicate(publicId, input, actor) {
    const parsed = duplicateSchema.safeParse(input);
    if (!parsed.success) {
      throw new HttpError(422, 'Revisa los datos de la nueva plantilla.', 'VALIDATION_ERROR', parsed.error.flatten().fieldErrors);
    }
    return sequelize.transaction(async (transaction) => {
      const source = await ExamTemplate.findOne({
        where: { publicId },
        include: templateIncludes,
        transaction
      });
      if (!source) throw new HttpError(404, 'Plantilla no encontrada.', 'TEMPLATE_NOT_FOUND');
      const code = parsed.data.codigo.toUpperCase();
      if (await ExamTemplate.findOne({ where: { codigo: code }, transaction })) {
        throw new HttpError(409, 'Ya existe una plantilla con ese código.', 'DUPLICATE_TEMPLATE_CODE');
      }
      const template = await ExamTemplate.create(
        {
          codigo: code,
          nombre: parsed.data.nombre,
          descripcion: `Duplicada desde ${source.nombre}. ${source.descripcion || ''}`.trim(),
          anio: parsed.data.anio,
          totalPreguntas: source.totalPreguntas,
          duracionMinutos: source.duracionMinutos,
          puntajeMaximo: source.puntajeMaximo,
          modoCalificacion: source.modoCalificacion,
          puntosCorrecta: source.puntosCorrecta,
          puntosBlanco: source.puntosBlanco,
          puntosIncorrecta: source.puntosIncorrecta,
          estado: 'activo'
        },
        { transaction }
      );
      await TemplateSubject.bulkCreate(
        source.distribucion.map((item) => ({
          plantillaId: template.id,
          asignaturaId: item.asignaturaId,
          cantidadPreguntas: item.cantidadPreguntas,
          ponderacion: item.ponderacion,
          orden: item.orden
        })),
        { transaction }
      );
      await auditService.register(
        {
          userId: actor.userId,
          action: 'duplicacion',
          entity: 'plantilla_examen',
          entityId: template.publicId,
          ip: actor.ip,
          data: { origen: source.publicId, codigo: template.codigo, anio: template.anio }
        },
        transaction
      );
      return template;
    });
  }
}

export const templateService = new TemplateService();
