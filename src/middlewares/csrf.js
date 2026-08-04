import { randomBytes, timingSafeEqual } from 'node:crypto';
import { HttpError } from '../utils/httpError.js';

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

export function csrfProtection(request, response, next) {
  if (!request.session.csrfToken) request.session.csrfToken = randomBytes(32).toString('hex');
  response.locals.csrfToken = request.session.csrfToken;
  if (safeMethods.has(request.method)) return next();

  const supplied = String(request.get('x-csrf-token') || request.body?._csrf || '');
  const expected = String(request.session.csrfToken);
  const valid =
    supplied.length === expected.length &&
    supplied.length > 0 &&
    timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
  if (!valid) return next(new HttpError(403, 'La sesión del formulario venció. Recarga la página.', 'CSRF_INVALID'));
  next();
}
