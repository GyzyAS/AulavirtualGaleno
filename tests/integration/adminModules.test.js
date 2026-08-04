import request from 'supertest';
import { app } from '../../src/app.js';
import { sequelize } from '../../src/config/database.js';
import {
  AppSetting,
  Area,
  ExamTemplate,
  Grade,
  Question,
  Student,
  Subject,
  Topic,
  User
} from '../../src/models/index.js';

const csrfFrom = (html) => html.match(/name="_csrf" value="([^"]+)"/)?.[1];

const loginAsAdmin = async () => {
  const agent = request.agent(app);
  const login = await agent.get('/login').expect(200);
  await agent
    .post('/login')
    .type('form')
    .send({ _csrf: csrfFrom(login.text), identity: 'admin@galeno.local', password: 'Galeno2026!' })
    .expect(302)
    .expect('Location', '/admin');
  return agent;
};

afterAll(async () => {
  await sequelize.close();
});

describe('módulos administrativos del prompt maestro', () => {
  test('administra estructura académica y duplica una plantilla', async () => {
    const agent = await loginAsAdmin();
    const academicPage = await agent.get('/admin/asignaturas').expect(200);
    expect(academicPage.text).toContain('Jerarquía curricular centralizada');
    await agent
      .post('/admin/academico/area')
      .type('form')
      .send({
        _csrf: csrfFrom(academicPage.text),
        codigo: 'TEST-AREA',
        nombre: 'Área de validación',
        orden: 99
      })
      .expect(302);
    expect(await Area.count({ where: { codigo: 'TEST-AREA' } })).toBe(1);
    const schoolPage = await agent.get('/admin/estructura-escolar').expect(200);
    await agent
      .post('/admin/estructura-escolar/grado')
      .type('form')
      .send({
        _csrf: csrfFrom(schoolPage.text),
        codigo: 'TEST-GRADE',
        nombre: 'Grado de validación',
        orden: 99
      })
      .expect(302);
    expect(await Grade.count({ where: { codigo: 'TEST-GRADE' } })).toBe(1);

    const templatesPage = await agent.get('/admin/plantillas').expect(200);
    const source = await ExamTemplate.findOne({ where: { codigo: 'UNA-ING-2026' } });
    await agent
      .post(`/admin/plantillas/${source.publicId}/duplicar`)
      .type('form')
      .send({
        _csrf: csrfFrom(templatesPage.text),
        codigo: 'UNA-ING-TEST-2031',
        nombre: 'Examen General de Validación 2031',
        anio: 2031
      })
      .expect(302);
    const duplicate = await ExamTemplate.findOne({ where: { codigo: 'UNA-ING-TEST-2031' } });
    expect(duplicate).toBeTruthy();
    expect(Number(duplicate.puntajeMaximo)).toBe(3000);
  });

  test('muestra y actualiza el perfil integral de un alumno', async () => {
    const agent = await loginAsAdmin();
    const student = await Student.findOne({
      where: { codigo: 'GAL-2026-001' },
      include: [{ model: User, as: 'usuario' }]
    });
    const profile = await agent.get(`/admin/alumnos/${student.publicId}`).expect(200);
    expect(profile.text).toContain('Perfil académico del alumno');
    const edit = await agent.get(`/admin/alumnos/${student.publicId}/editar`).expect(200);
    await agent
      .post(`/admin/alumnos/${student.publicId}`)
      .type('form')
      .send({
        _csrf: csrfFrom(edit.text),
        codigo: student.codigo,
        dni: student.dni,
        usuario: student.usuario.usuario,
        nombres: student.nombres,
        apellidoPaterno: student.apellidoPaterno,
        apellidoMaterno: student.apellidoMaterno,
        fechaNacimiento: student.fechaNacimiento,
        correo: student.correo,
        telefono: '951234567',
        direccion: student.direccion || '',
        gradoId: student.gradoId,
        seccionId: student.seccionId,
        periodoId: student.periodoId,
        apoderadoNombre: student.apoderadoNombre,
        apoderadoTelefono: student.apoderadoTelefono
      })
      .expect(302)
      .expect('Location', `/admin/alumnos/${student.publicId}`);
    await student.reload();
    expect(student.telefono).toBe('951234567');
  });

  test('crea y versiona una pregunta con cinco alternativas', async () => {
    const agent = await loginAsAdmin();
    const subject = await Subject.findOne({ order: [['id', 'ASC']] });
    const topic = await Topic.findOne({ where: { asignaturaId: subject.id }, order: [['id', 'ASC']] });
    const form = await agent.get('/admin/preguntas/nueva').expect(200);
    await agent
      .post('/admin/preguntas')
      .field({
        _csrf: csrfFrom(form.text),
        codigo: 'TEST-Q-001',
        asignaturaId: subject.id,
        temaId: topic.id,
        subtemaId: '',
        dificultad: 'intermedio',
        enunciado: '¿Cuál es el resultado original de la operación de validación?',
        explicacion: 'La alternativa B representa el resultado correcto.',
        fuente: 'Contenido original de prueba',
        tiempoEstimadoSegundos: 90,
        competencia: 'Resuelve una operación controlada',
        estado: 'borrador',
        alternativa1: 'Resultado A',
        alternativa2: 'Resultado B',
        alternativa3: 'Resultado C',
        alternativa4: 'Resultado D',
        alternativa5: 'Resultado E',
        correcta: 2
      })
      .attach(
        'imagen',
        Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
          'base64'
        ),
        { filename: 'pregunta.png', contentType: 'image/png' }
      )
      .expect(302);
    const question = await Question.findOne({ where: { codigo: 'TEST-Q-001' } });
    expect(question).toBeTruthy();
    expect(question.imagenRuta).toMatch(/^\/uploads\/questions\/[0-9a-f-]+\.webp$/);
    expect((await agent.get(question.imagenRuta).expect(200)).headers['content-type']).toBe('image/webp');
    const edit = await agent.get(`/admin/preguntas/${question.publicId}/editar`).expect(200);
    await agent
      .post(`/admin/preguntas/${question.publicId}`)
      .field({
        _csrf: csrfFrom(edit.text),
        codigo: question.codigo,
        asignaturaId: subject.id,
        temaId: topic.id,
        subtemaId: '',
        dificultad: 'avanzado',
        enunciado: '¿Cuál es el resultado original actualizado de la operación?',
        explicacion: 'La alternativa B continúa siendo la respuesta correcta.',
        fuente: 'Contenido original de prueba',
        tiempoEstimadoSegundos: 100,
        competencia: 'Resuelve una operación controlada',
        estado: 'en_revision',
        alternativa1: 'Resultado A',
        alternativa2: 'Resultado B',
        alternativa3: 'Resultado C',
        alternativa4: 'Resultado D',
        alternativa5: 'Resultado E',
        correcta: 2
      })
      .expect(302);
    await question.reload();
    expect(question.version).toBe(2);
    expect(question.dificultad).toBe('avanzado');
    expect(await question.countAlternativas()).toBe(5);
  });

  test('persiste los umbrales institucionales y muestra el detalle del simulacro', async () => {
    const agent = await loginAsAdmin();
    const settingsPage = await agent.get('/admin/configuracion').expect(200);
    await agent
      .post('/admin/configuracion')
      .type('form')
      .send({
        _csrf: csrfFrom(settingsPage.text),
        promedioMenor: 62,
        asignaturaMenor: 42,
        bajosConsecutivos: 3
      })
      .expect(302);
    const setting = await AppSetting.findOne({ where: { clave: 'criterios_apoyo' } });
    expect(setting.valor).toEqual({ promedioMenor: 62, asignaturaMenor: 42, bajosConsecutivos: 3 });
    const refreshedSettingsPage = await agent.get('/admin/configuracion').expect(200);
    await agent
      .post('/admin/configuracion/niveles')
      .type('form')
      .send({
        _csrf: csrfFrom(refreshedSettingsPage.text),
        criticoMax: 35,
        riesgoMax: 55,
        regularMax: 72,
        buenoMax: 88
      })
      .expect(302);
    const levels = await AppSetting.findOne({ where: { clave: 'niveles_rendimiento' } });
    expect(levels.valor[1]).toEqual({ key: 'en_riesgo', min: 35.01, max: 55 });

    const list = await agent.get('/admin/simulacros').expect(200);
    const simulationId = list.text.match(/\/admin\/simulacros\/([0-9a-f-]{36})/)?.[1];
    const detail = await agent.get(`/admin/simulacros/${simulationId}`).expect(200);
    expect(detail.text).toContain('Distribución validada');
    expect(detail.text).toContain('60 preguntas');
  });
});
