import { z } from 'zod';
import { sequelize } from '../config/database.js';
import { AppSetting } from '../models/index.js';
import { HttpError } from '../utils/httpError.js';
import { auditService } from './auditService.js';

const supportSchema = z
  .object({
    promedioMenor: z.coerce.number().min(1).max(100),
    asignaturaMenor: z.coerce.number().min(1).max(100),
    bajosConsecutivos: z.coerce.number().int().min(1).max(10)
  })
  .refine((value) => value.asignaturaMenor <= value.promedioMenor, {
    message: 'El umbral de asignatura no puede superar el promedio de seguimiento.'
  });

const levelSchema = z
  .object({
    criticoMax: z.coerce.number().min(1).max(95),
    riesgoMax: z.coerce.number().min(2).max(96),
    regularMax: z.coerce.number().min(3).max(97),
    buenoMax: z.coerce.number().min(4).max(99)
  })
  .refine(
    (value) =>
      value.criticoMax < value.riesgoMax &&
      value.riesgoMax < value.regularMax &&
      value.regularMax < value.buenoMax,
    { message: 'Los límites de nivel deben ser ascendentes.' }
  );

class SettingsService {
  async get() {
    const rows = await AppSetting.findAll({ order: [['clave', 'ASC']] });
    return Object.fromEntries(rows.map((row) => [row.clave, row.valor]));
  }

  async supportCriteria() {
    const setting = await AppSetting.findOne({ where: { clave: 'criterios_apoyo' } });
    return setting?.valor || { promedioMenor: 60, asignaturaMenor: 40, bajosConsecutivos: 2 };
  }

  async updateSupportCriteria(input, actor) {
    const parsed = supportSchema.safeParse(input);
    if (!parsed.success) {
      throw new HttpError(422, 'Revisa los umbrales académicos.', 'VALIDATION_ERROR', parsed.error.flatten().fieldErrors);
    }
    return sequelize.transaction(async (transaction) => {
      const [setting] = await AppSetting.findOrCreate({
        where: { clave: 'criterios_apoyo' },
        defaults: {
          valor: parsed.data,
          descripcion: 'Umbrales para seguimiento académico'
        },
        transaction
      });
      await setting.update({ valor: parsed.data }, { transaction });
      await auditService.register(
        {
          userId: actor.userId,
          action: 'edicion',
          entity: 'configuracion',
          entityId: setting.clave,
          ip: actor.ip,
          data: parsed.data
        },
        transaction
      );
      return parsed.data;
    });
  }

  async updateLevels(input, actor) {
    const parsed = levelSchema.safeParse(input);
    if (!parsed.success) {
      throw new HttpError(422, 'Revisa los niveles de rendimiento.', 'VALIDATION_ERROR', parsed.error.flatten().fieldErrors);
    }
    const { criticoMax, riesgoMax, regularMax, buenoMax } = parsed.data;
    const levels = [
      { key: 'critico', min: 0, max: criticoMax },
      { key: 'en_riesgo', min: Number((criticoMax + 0.01).toFixed(2)), max: riesgoMax },
      { key: 'regular', min: Number((riesgoMax + 0.01).toFixed(2)), max: regularMax },
      { key: 'bueno', min: Number((regularMax + 0.01).toFixed(2)), max: buenoMax },
      { key: 'destacado', min: Number((buenoMax + 0.01).toFixed(2)), max: 100 }
    ];
    return sequelize.transaction(async (transaction) => {
      const [setting] = await AppSetting.findOrCreate({
        where: { clave: 'niveles_rendimiento' },
        defaults: { valor: levels, descripcion: 'Rangos porcentuales para clasificación académica' },
        transaction
      });
      await setting.update({ valor: levels }, { transaction });
      await auditService.register(
        {
          userId: actor.userId,
          action: 'edicion',
          entity: 'configuracion',
          entityId: setting.clave,
          ip: actor.ip,
          data: { niveles: levels }
        },
        transaction
      );
      return levels;
    });
  }
}

export const settingsService = new SettingsService();
