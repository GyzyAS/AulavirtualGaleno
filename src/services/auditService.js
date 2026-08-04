import { Audit } from '../models/index.js';

class AuditService {
  register({ userId, action, entity, entityId, ip, data }, transaction) {
    const sanitized = data
      ? Object.fromEntries(
          Object.entries(data).filter(([key]) => !/clave|password|token|secret/i.test(key))
        )
      : null;
    return Audit.create(
      {
        usuarioId: userId || null,
        accion: action,
        entidad: entity,
        entidadId: entityId ? String(entityId) : null,
        ip,
        datos: sanitized
      },
      { transaction }
    );
  }
}

export const auditService = new AuditService();
