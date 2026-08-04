import { Sequelize } from 'sequelize';
import { env } from './environment.js';

export const activeDatabaseName = env.NODE_ENV === 'test' ? env.DB_TEST_NAME : env.DB_NAME;

export const sequelize = new Sequelize(activeDatabaseName, env.DB_USER, env.DB_PASSWORD, {
  host: env.DB_HOST,
  port: env.DB_PORT,
  dialect: 'postgres',
  logging: env.DB_LOGGING ? (message) => console.warn(message) : false,
  dialectOptions: env.DB_SSL ? { ssl: { require: true, rejectUnauthorized: true } } : {},
  define: {
    underscored: true,
    freezeTableName: true
  },
  pool: {
    max: 15,
    min: 0,
    acquire: 30000,
    idle: 10000
  }
});
