import { Op, Role, User } from '../models/index.js';

export class UserRepository {
  async findForAuthentication(identity, transaction) {
    const normalized = identity.trim().toLowerCase();
    return User.scope('withPassword').findOne({
      where: {
        [Op.or]: [
          { usuario: normalized },
          { correo: normalized },
          { dni: identity.trim() }
        ]
      },
      include: [{ model: Role, as: 'rol', attributes: ['nombre'] }],
      transaction
    });
  }

  findById(id) {
    return User.findByPk(id, { include: [{ model: Role, as: 'rol', attributes: ['nombre'] }] });
  }

  updateSecurity(user, values, transaction) {
    return user.update(values, { transaction });
  }
}

export const userRepository = new UserRepository();
