import bcrypt from 'bcrypt';
import { sequelize } from '../config/database.js';
import { env } from '../config/environment.js';
import { userRepository } from '../repositories/userRepository.js';
import { HttpError } from '../utils/httpError.js';
import { auditService } from './auditService.js';

class AuthService {
  async authenticate(identity, password, ip) {
    return sequelize.transaction(async (transaction) => {
      const user = await userRepository.findForAuthentication(identity, transaction);
      if (!user) throw new HttpError(401, 'Las credenciales no son válidas.', 'INVALID_CREDENTIALS');
      if (user.estado !== 'activo') throw new HttpError(403, 'La cuenta no está activa.', 'ACCOUNT_INACTIVE');
      if (user.bloqueadoHasta && user.bloqueadoHasta > new Date()) {
        throw new HttpError(429, 'La cuenta está bloqueada temporalmente. Intenta más tarde.', 'ACCOUNT_LOCKED');
      }

      const valid = await bcrypt.compare(password, user.claveHash);
      if (!valid) {
        const failed = user.intentosFallidos + 1;
        const locked =
          failed >= env.LOGIN_MAX_ATTEMPTS
            ? new Date(Date.now() + env.LOGIN_LOCK_MINUTES * 60 * 1000)
            : null;
        await userRepository.updateSecurity(
          user,
          { intentosFallidos: locked ? 0 : failed, bloqueadoHasta: locked },
          transaction
        );
        await auditService.register(
          { userId: user.id, action: 'login_fallido', entity: 'usuario', entityId: user.publicId, ip },
          transaction
        );
        throw new HttpError(401, 'Las credenciales no son válidas.', 'INVALID_CREDENTIALS');
      }

      await userRepository.updateSecurity(
        user,
        { intentosFallidos: 0, bloqueadoHasta: null, ultimoAcceso: new Date() },
        transaction
      );
      await auditService.register(
        { userId: user.id, action: 'login', entity: 'usuario', entityId: user.publicId, ip },
        transaction
      );
      return {
        id: user.id,
        publicId: user.publicId,
        name: `${user.nombres} ${user.apellidos}`,
        role: user.rol.nombre,
        temporaryPassword: user.claveTemporal
      };
    });
  }

  async changePassword(userId, currentPassword, newPassword, ip) {
    if (typeof newPassword !== 'string' || newPassword.length < 12) {
      throw new HttpError(422, 'La nueva contraseña debe tener al menos 12 caracteres.', 'WEAK_PASSWORD');
    }
    if (
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/\d/.test(newPassword) ||
      !/[^A-Za-z0-9]/.test(newPassword)
    ) {
      throw new HttpError(
        422,
        'Incluye mayúscula, minúscula, número y símbolo en la nueva contraseña.',
        'WEAK_PASSWORD'
      );
    }
    const { User } = await import('../models/index.js');
    return sequelize.transaction(async (transaction) => {
      const user = await User.scope('withPassword').findByPk(userId, { transaction });
      if (!user || !(await bcrypt.compare(currentPassword, user.claveHash))) {
        throw new HttpError(401, 'La contraseña actual no es válida.', 'INVALID_CURRENT_PASSWORD');
      }
      await user.update(
        { claveHash: await bcrypt.hash(newPassword, env.BCRYPT_ROUNDS), claveTemporal: false },
        { transaction }
      );
      await auditService.register(
        { userId, action: 'cambio_clave', entity: 'usuario', entityId: user.publicId, ip },
        transaction
      );
    });
  }
}

export const authService = new AuthService();
