import { HttpError } from '../utils/httpError.js';

export function requireAuthentication(request, _response, next) {
  if (!request.session?.user) return next(new HttpError(401, 'Debes iniciar sesión para continuar.', 'AUTH_REQUIRED'));
  next();
}

export function requireRole(...roles) {
  return (request, _response, next) => {
    if (!request.session?.user) return next(new HttpError(401, 'Debes iniciar sesión.', 'AUTH_REQUIRED'));
    if (!roles.includes(request.session.user.role)) {
      return next(new HttpError(403, 'No tienes permisos para acceder a esta sección.', 'FORBIDDEN'));
    }
    next();
  };
}

export function redirectAuthenticated(request, response, next) {
  if (!request.session?.user) return next();
  return response.redirect(request.session.user.role === 'administrador' ? '/admin' : '/alumno');
}
