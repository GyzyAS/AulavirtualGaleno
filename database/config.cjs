require('dotenv').config();

const shared = {
  dialect: 'postgres',
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 5432),
  logging: false,
  migrationStorageTableName: 'sequelize_meta'
};

module.exports = {
  development: {
    ...shared,
    username: process.env.DB_USER || 'galeno',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'galeno_simula'
  },
  test: {
    ...shared,
    username: process.env.DB_USER || 'galeno',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_TEST_NAME || 'galeno_simula_test'
  },
  production: {
    ...shared,
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    dialectOptions: process.env.DB_SSL === 'true' ? { ssl: { require: true, rejectUnauthorized: true } } : {}
  }
};
