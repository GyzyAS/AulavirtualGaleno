import 'dotenv/config';
import { z } from 'zod';

const booleanText = z.enum(['true', 'false']).transform((value) => value === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  APP_NAME: z.string().default('GALENO SIMULA'),
  APP_BASE_URL: z.string().url().default('http://localhost:3000'),
  APP_TIMEZONE: z.string().default('America/Lima'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  DB_HOST: z.string().default('127.0.0.1'),
  DB_PORT: z.coerce.number().int().positive().default(5432),
  DB_NAME: z.string().default('galeno_simula'),
  DB_TEST_NAME: z.string().default('galeno_simula_test'),
  DB_USER: z.string().default('galeno'),
  DB_PASSWORD: z.string().min(1),
  DB_SSL: booleanText.default('false'),
  DB_LOGGING: booleanText.default('false'),
  SESSION_SECRET: z.string().min(32),
  SESSION_MAX_AGE_MINUTES: z.coerce.number().int().positive().default(120),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(3).default(5),
  LOGIN_LOCK_MINUTES: z.coerce.number().int().positive().default(15),
  UPLOAD_MAX_MB: z.coerce.number().positive().default(5),
  CERTIFICATE_SIGNER: z.string().default('Dirección Académica')
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const details = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
  throw new Error(`Configuración de entorno inválida: ${details}`);
}

export const env = Object.freeze(parsed.data);
