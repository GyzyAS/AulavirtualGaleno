import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { sequelize } from '../../src/config/database.js';

const sqlDirectory = path.resolve('database/sql');
const files = (await readdir(sqlDirectory)).filter((file) => file.endsWith('.sql')).sort();

try {
  for (const file of files) {
    const sql = await readFile(path.join(sqlDirectory, file), 'utf8');
    if (sql.trim()) await sequelize.query(sql);
  }
  console.warn(`SQL aplicado correctamente: ${files.length} archivo(s).`);
} finally {
  await sequelize.close();
}
