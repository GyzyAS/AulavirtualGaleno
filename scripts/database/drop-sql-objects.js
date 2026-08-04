import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { sequelize } from '../../src/config/database.js';

try {
  const sql = await readFile(path.resolve('database/sql/000_drop_views.sql'), 'utf8');
  await sequelize.query(sql);
} finally {
  await sequelize.close();
}
