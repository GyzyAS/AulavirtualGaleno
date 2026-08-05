import compression from 'compression';
import connectPgSimple from 'connect-pg-simple';
import express from 'express';
import rateLimit from 'express-rate-limit';
import session from 'express-session';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { activeDatabaseName } from './config/database.js';
import { env } from './config/environment.js';
import { csrfProtection } from './middlewares/csrf.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import { flashMiddleware } from './middlewares/flash.js';
import { requireAuthentication, requireRole } from './middlewares/auth.js';
import { questionImageUpload } from './middlewares/uploads.js';
import { viewLocals } from './middlewares/viewLocals.js';
import { adminRoutes } from './routes/adminRoutes.js';
import { authRoutes } from './routes/authRoutes.js';
import { certificateRoutes } from './routes/certificateRoutes.js';
import { studentRoutes } from './routes/studentRoutes.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const PgStore = connectPgSimple(session);
export const app = express();
const sessionStore =
  env.NODE_ENV === 'test'
    ? undefined
    : new PgStore({
        conObject: {
          host: env.DB_HOST,
          port: env.DB_PORT,
          database: activeDatabaseName,
          user: env.DB_USER,
          password: env.DB_PASSWORD,
          ssl: env.DB_SSL
        },
        tableName: 'user_sessions',
        createTableIfMissing: false
      });

app.disable('x-powered-by');
app.set('trust proxy', env.TRUST_PROXY);
app.set('view engine', 'ejs');
app.set('views', path.resolve(root, '../views'));
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'self'"]
      }
    },
    crossOriginEmbedderPolicy: false
  })
);
app.get('/robots.txt', (_request, response) => {
  response.type('text/plain').send('User-agent: *\nAllow: /\n');
});
app.use(compression());
app.use(express.urlencoded({ extended: false, limit: '256kb' }));
app.use(express.json({ limit: '256kb' }));
app.use(
  express.static(path.resolve(root, '../public'), {
    maxAge: env.NODE_ENV === 'production' ? '7d' : 0,
    etag: true,
    index: false
  })
);
if (env.NODE_ENV === 'development') app.use(morgan('dev'));
app.use(
  session({
    ...(sessionStore ? { store: sessionStore } : {}),
    name: 'galeno.sid',
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: env.SESSION_MAX_AGE_MINUTES * 60 * 1000
    }
  })
);
app.use(flashMiddleware, viewLocals);
app.use(
  '/admin/preguntas',
  requireAuthentication,
  requireRole('administrador'),
  (request, response, next) => {
    if (request.method === 'POST' && request.is('multipart/form-data')) {
      return questionImageUpload.single('imagen')(request, response, next);
    }
    return next();
  }
);
app.use(csrfProtection);
app.use(
  '/login',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 40,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (request) => request.method === 'GET'
  })
);
app.get('/', (request, response) => {
  if (!request.session.user) return response.redirect('/login');
  return response.redirect(request.session.user.role === 'administrador' ? '/admin' : '/alumno');
});
app.use(authRoutes);
app.use(certificateRoutes);
app.use('/admin', adminRoutes);
app.use('/alumno', studentRoutes);
app.use(notFound);
app.use(errorHandler);
