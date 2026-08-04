import request from 'supertest';
import { app } from '../../src/app.js';
import { sequelize } from '../../src/config/database.js';

const csrfFrom = (html) => html.match(/name="_csrf" value="([^"]+)"/)?.[1];

afterAll(async () => {
  await sequelize.close();
});

describe('autenticación y autorización', () => {
  test('rechaza credenciales incorrectas sin revelar la identidad', async () => {
    const agent = request.agent(app);
    const page = await agent.get('/login').expect(200);
    const response = await agent
      .post('/login')
      .type('form')
      .send({ _csrf: csrfFrom(page.text), identity: 'admin@galeno.local', password: 'incorrecta' })
      .expect(401);
    expect(response.text).toContain('No pudimos iniciar sesión');
    expect(response.text).toContain('value="admin@galeno.local"');
    expect(response.text).toContain('Las credenciales no son válidas');
  });

  test('el administrador entra al panel y no puede acceder al portal del alumno', async () => {
    const agent = request.agent(app);
    const page = await agent.get('/login').expect(200);
    await agent
      .post('/login')
      .type('form')
      .send({ _csrf: csrfFrom(page.text), identity: 'admin@galeno.local', password: 'Galeno2026!' })
      .expect(302)
      .expect('Location', '/admin');
    const dashboard = await agent.get('/admin').expect(200);
    expect(dashboard.text).toContain('Panel administrativo');
    await agent.get('/alumno').expect(403);
  });

  test('rechaza solicitudes mutables sin token CSRF', async () => {
    await request(app)
      .post('/login')
      .type('form')
      .send({ identity: 'admin@galeno.local', password: 'Galeno2026!' })
      .expect(403);
  });
});
