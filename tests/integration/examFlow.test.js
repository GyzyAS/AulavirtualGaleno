import request from 'supertest';
import { app } from '../../src/app.js';
import { sequelize } from '../../src/config/database.js';
import { Attempt, AttemptEvent, Simulation, User } from '../../src/models/index.js';
import { certificateService } from '../../src/services/certificateService.js';
import { reportService } from '../../src/services/reportService.js';

const csrfInput = (html) => html.match(/name="_csrf" value="([^"]+)"/)?.[1];
const csrfMeta = (html) => html.match(/meta name="csrf-token" content="([^"]+)"/)?.[1];
const examData = (html) =>
  JSON.parse(html.match(/<script id="examData" type="application\/json">(.*?)<\/script>/s)?.[1]);

afterAll(async () => {
  await sequelize.close();
});

describe('flujo transaccional del examen', () => {
  test('inicia, guarda, conserva al recargar y finaliza una sola vez', async () => {
    const agent = request.agent(app);
    const login = await agent.get('/login').expect(200);
    await agent
      .post('/login')
      .type('form')
      .send({ _csrf: csrfInput(login.text), identity: 'alumno.demo', password: 'Alumno2026!' })
      .expect(302);
    const simulations = await agent.get('/alumno/simulacros').expect(200);
    const assignment = simulations.text.match(/\/alumno\/simulacros\/([0-9a-f-]{36})/)?.[1];
    expect(assignment).toBeTruthy();
    const detail = await agent.get(`/alumno/simulacros/${assignment}`).expect(200);
    const start = await agent
      .post(`/alumno/simulacros/${assignment}/iniciar`)
      .type('form')
      .send({ _csrf: csrfInput(detail.text) })
      .expect(302);
    const attemptPath = start.headers.location;
    const page = await agent.get(attemptPath).expect(200);
    const exam = examData(page.text);
    expect(exam.questions).toHaveLength(60);
    expect(page.text).not.toContain('isCorrect');

    const question = exam.questions[0];
    const token = csrfMeta(page.text);
    await agent
      .post(`${attemptPath}/respuestas`)
      .set('x-csrf-token', token)
      .set('accept', 'application/json')
      .send({
        questionId: question.id,
        alternativePublicId: question.alternatives[0].publicId,
        sequence: 1
      })
      .expect(200);
    const stale = await agent
      .post(`${attemptPath}/respuestas`)
      .set('x-csrf-token', token)
      .set('accept', 'application/json')
      .send({
        questionId: question.id,
        alternativePublicId: question.alternatives[1].publicId,
        sequence: 1
      })
      .expect(200);
    expect(stale.body.data.ignoredAsStale).toBe(true);

    const reloaded = examData((await agent.get(attemptPath).expect(200)).text);
    expect(reloaded.questions.find((item) => item.id === question.id).answer).toBe(
      question.alternatives[0].publicId
    );

    const finish = await agent
      .post(`${attemptPath}/finalizar`)
      .set('x-csrf-token', token)
      .set('accept', 'application/json')
      .send({ reason: 'manual' })
      .expect(200);
    expect(finish.body.redirect).toMatch(/^\/alumno\/resultados\//);
    const repeated = await agent
      .post(`${attemptPath}/finalizar`)
      .set('x-csrf-token', token)
      .set('accept', 'application/json')
      .send({ reason: 'manual' })
      .expect(200);
    expect(repeated.body.redirect).toBe(finish.body.redirect);
    expect((await agent.get(finish.body.redirect).expect(200)).text).toContain('Simulacro finalizado');

    const adminAgent = request.agent(app);
    const adminLogin = await adminAgent.get('/login').expect(200);
    await adminAgent
      .post('/login')
      .type('form')
      .send({
        _csrf: csrfInput(adminLogin.text),
        identity: 'admin@galeno.local',
        password: 'Galeno2026!'
      })
      .expect(302);
    const resultPublicId = finish.body.redirect.split('/').at(-1);
    expect((await adminAgent.get(`/admin/resultados/${resultPublicId}`).expect(200)).text).toContain(
      'Rendimiento por asignatura'
    );

    const admin = await User.findOne({ where: { usuario: 'admin' } });
    const certificate = await certificateService.issue(finish.body.redirect.split('/').at(-1), {
      userId: admin.id,
      ip: '127.0.0.1'
    });
    expect(certificate.codigo).toMatch(/^GAL-\d{4}-[A-F0-9]{16}$/);
    expect((await agent.get(`/constancias/verificar/${certificate.codigo}`).expect(200)).text).toContain(
      'Constancia verificada'
    );
    expect((await agent.get(`/constancias/${certificate.codigo}/descargar`).expect(200)).headers['content-type']).toBe(
      'application/pdf'
    );

    const excel = await reportService.excel();
    const pdf = await reportService.pdf();
    expect(Buffer.from(excel).subarray(0, 2).toString()).toBe('PK');
    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');

    await Simulation.update({ intentosPermitidos: 2 }, { where: {} });
    const secondDetail = await agent.get(`/alumno/simulacros/${assignment}`).expect(200);
    const secondStart = await agent
      .post(`/alumno/simulacros/${assignment}/iniciar`)
      .type('form')
      .send({ _csrf: csrfInput(secondDetail.text) })
      .expect(302);
    const secondAttemptId = secondStart.headers.location.split('/').at(-1);
    const secondAttempt = await Attempt.findOne({ where: { publicId: secondAttemptId } });
    await Attempt.update(
      {
        iniciadoEn: new Date(Date.now() - 120_000),
        limiteEn: new Date(Date.now() - 1000)
      },
      { where: { id: secondAttempt.id } }
    );
    const expiredPage = await agent.get(secondStart.headers.location).redirects(1).expect(200);
    expect(expiredPage.text).toContain('Simulacro finalizado');
    expect(await AttemptEvent.count({ where: { intentoId: secondAttempt.id, tipo: 'tiempo_agotado' } })).toBe(1);
  });
});
