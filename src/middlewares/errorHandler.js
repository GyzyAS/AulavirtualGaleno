import { env } from '../config/environment.js';
import { HttpError } from '../utils/httpError.js';

export function notFound(request, _response, next) {
  next(new HttpError(404, `No encontramos la ruta ${request.path}.`, 'NOT_FOUND'));
}

export function errorHandler(error, request, response, _next) {
  const isUploadError = error.name === 'MulterError';
  const status = isUploadError ? 422 : error.status || 500;
  const code = isUploadError ? 'UPLOAD_ERROR' : error.code || 'INTERNAL_ERROR';
  if (status >= 500) console.error(error);
  if (request.accepts('json') && !request.accepts('html')) {
    return response.status(status).json({ ok: false, error: { code, message: error.message } });
  }
  return response.status(status).render('errors/error', {
    title: status === 404 ? 'Página no encontrada' : 'No pudimos completar la operación',
    status,
    code,
    message:
      status >= 500 && env.NODE_ENV === 'production'
        ? 'Ocurrió un error inesperado.'
        : isUploadError
          ? `La imagen supera el límite permitido de ${env.UPLOAD_MAX_MB} MB.`
          : error.message,
    stack: env.NODE_ENV === 'development' ? error.stack : null
  });
}
