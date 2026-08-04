import { auditService } from '../services/auditService.js';
import { authService } from '../services/authService.js';

const regenerate = (session) =>
  new Promise((resolve, reject) => session.regenerate((error) => (error ? reject(error) : resolve())));
const save = (session) =>
  new Promise((resolve, reject) => session.save((error) => (error ? reject(error) : resolve())));
const destroy = (session) =>
  new Promise((resolve, reject) => session.destroy((error) => (error ? reject(error) : resolve())));

export const authController = {
  loginForm(request, response) {
    response.render('auth/login', { title: 'Iniciar sesión', identity: '', loginError: null });
  },

  recoveryForm(_request, response) {
    response.render('auth/recovery', { title: 'Recuperar acceso' });
  },

  async login(request, response) {
    let user;
    try {
      user = await authService.authenticate(request.body.identity || '', request.body.password || '', request.ip);
    } catch (error) {
      if ([401, 403, 429].includes(error.status)) {
        return response.status(error.status).render('auth/login', {
          title: 'Iniciar sesión',
          identity: String(request.body.identity || '').trim(),
          loginError: error.message
        });
      }
      throw error;
    }
    await regenerate(request.session);
    request.session.user = user;
    request.session.csrfToken = null;
    await save(request.session);
    response.redirect(user.temporaryPassword ? '/cambiar-clave' : user.role === 'administrador' ? '/admin' : '/alumno');
  },

  changePasswordForm(_request, response) {
    response.render('auth/change-password', { title: 'Cambiar contraseña' });
  },

  async changePassword(request, response) {
    await authService.changePassword(
      request.session.user.id,
      request.body.currentPassword || '',
      request.body.newPassword || '',
      request.ip
    );
    request.session.user.temporaryPassword = false;
    request.flash('success', 'Contraseña actualizada correctamente.');
    response.redirect(request.session.user.role === 'administrador' ? '/admin' : '/alumno');
  },

  async logout(request, response) {
    const user = request.session.user;
    if (user) {
      await auditService.register({
        userId: user.id,
        action: 'logout',
        entity: 'usuario',
        entityId: user.publicId,
        ip: request.ip
      });
    }
    await destroy(request.session);
    response.clearCookie('galeno.sid');
    response.redirect('/login');
  }
};
