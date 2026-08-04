import fs from 'node:fs/promises';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

const projectRoot = path.resolve(import.meta.dirname, '..', '..');
const databaseDir = path.join(projectRoot, '.local-postgres-utf8', 'data');
const user = process.env.DB_USER || 'galeno';
const password = process.env.DB_PASSWORD || 'galeno_dev_2026';
const database = process.env.DB_NAME || 'galeno_simula';
const port = Number(process.env.DB_PORT || 5432);

const postgres = new EmbeddedPostgres({
  databaseDir,
  user,
  password,
  port,
  authMethod: 'scram-sha-256',
  initdbFlags: ['--encoding=UTF8'],
  persistent: true
});

const clusterVersionFile = path.join(databaseDir, 'PG_VERSION');

if (!(await fs.stat(clusterVersionFile).then(() => true).catch(() => false))) {
  await fs.mkdir(databaseDir, { recursive: true });
  await postgres.initialise();
}

await postgres.start();

try {
  await postgres.createDatabase(database);
} catch (error) {
  if (!String(error.message).includes('already exists')) throw error;
}

console.log(`PostgreSQL local listo en 127.0.0.1:${port}/${database}`);
await new Promise(() => {});
