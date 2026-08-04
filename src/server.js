import { app } from './app.js';
import { sequelize } from './config/database.js';
import { env } from './config/environment.js';

async function start() {
  await sequelize.authenticate();
  const server = app.listen(env.PORT, () => {
    console.warn(`${env.APP_NAME} disponible en ${env.APP_BASE_URL}`);
  });

  const shutdown = async (signal) => {
    console.warn(`${signal}: cerrando servidor...`);
    server.close(async () => {
      await sequelize.close();
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((error) => {
  console.error('No se pudo iniciar GALENO SIMULA:', error);
  process.exit(1);
});
