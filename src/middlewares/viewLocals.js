import { env } from '../config/environment.js';

export function viewLocals(request, response, next) {
  response.locals.appName = env.APP_NAME;
  response.locals.isDevelopment = env.NODE_ENV === 'development';
  response.locals.currentUser = request.session?.user || null;
  response.locals.currentPath = request.path;
  response.locals.year = new Date().getFullYear();
  response.locals.formatDate = (value) =>
    value
      ? new Intl.DateTimeFormat('es-PE', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: env.APP_TIMEZONE
        }).format(new Date(value))
      : '—';
  response.locals.formatNumber = (value, digits = 2) =>
    new Intl.NumberFormat('es-PE', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(
      Number(value || 0)
    );
  next();
}
