'use strict';

const bcrypt = require('bcrypt');
const { randomUUID } = require('node:crypto');

const distribution = [
  ['ARIT', 'Aritmética', 4, 5.201],
  ['ALG', 'Álgebra', 4, 5.202],
  ['GEO', 'Geometría', 4, 5.303],
  ['TRIG', 'Trigonometría', 4, 5.404],
  ['FIS', 'Física', 4, 5.905],
  ['QUI', 'Química', 4, 5.406],
  ['BIO', 'Biología y Anatomía', 2, 3.177],
  ['PSI', 'Psicología y Filosofía', 4, 3.802],
  ['GEOG', 'Geografía', 2, 2.576],
  ['HIST', 'Historia', 2, 3.701],
  ['CIV', 'Educación Cívica', 2, 3.101],
  ['ECO', 'Economía', 2, 3.502],
  ['COM', 'Comunicación', 4, 3.352],
  ['LIT', 'Literatura', 2, 2.501],
  ['RM', 'Razonamiento Matemático', 6, 7.603],
  ['RV', 'Razonamiento Verbal', 6, 7.103],
  ['ING', 'Inglés', 2, 4.087],
  ['QUE', 'Quechua y aimara', 2, 4.087]
];

const now = new Date();
const stamp = () => ({ creado_en: now, actualizado_en: now });
const findId = async (queryInterface, table, where) =>
  queryInterface.rawSelect(table, { where }, ['id']);

const questionContent = (subject, index) => {
  const n = index + 2;
  const numerical = {
    Aritmética: [`Si una colección tiene ${n} grupos de 4 elementos, ¿cuántos elementos contiene?`, `${n * 4}`],
    Álgebra: [`Si x + ${n} = ${n + 7}, ¿cuál es el valor de x?`, '7'],
    Geometría: ['¿Cuánto suman los ángulos interiores de un triángulo en geometría euclidiana?', '180°'],
    Trigonometría: ['¿Cuál es el valor exacto de sen(30°)?', '1/2'],
    Física: [`Un móvil recorre ${n * 10} m en 10 s con rapidez constante. ¿Cuál es su rapidez?`, `${n} m/s`],
    Química: ['¿Qué fórmula representa una molécula de agua?', 'H₂O'],
    'Razonamiento Matemático': [
      `La sucesión ${n}, ${n + 2}, ${n + 4}, … aumenta regularmente. ¿Cuál es el siguiente término?`,
      `${n + 6}`
    ]
  };
  if (numerical[subject]) return numerical[subject];

  const conceptual = {
    'Biología y Anatomía': ['¿Cuál es la unidad estructural y funcional básica de los seres vivos?', 'La célula'],
    'Psicología y Filosofía': [
      '¿Qué capacidad permite examinar razones antes de aceptar una afirmación?',
      'El pensamiento crítico'
    ],
    Geografía: ['¿Qué línea imaginaria divide la Tierra en hemisferio norte y sur?', 'El ecuador'],
    Historia: ['¿Qué disciplina estudia críticamente los procesos humanos del pasado?', 'La historia'],
    'Educación Cívica': ['¿Qué principio establece que todas las personas están sometidas a la ley?', 'Igualdad ante la ley'],
    Economía: ['¿Cómo se denomina la cantidad de un bien que los consumidores desean adquirir?', 'Demanda'],
    Comunicación: ['¿Qué elemento del proceso comunicativo produce el mensaje?', 'Emisor'],
    Literatura: ['¿Qué género literario se estructura habitualmente en versos?', 'Lírico'],
    'Razonamiento Verbal': ['¿Cuál es el antónimo de «efímero»?', 'Duradero'],
    Inglés: ['Choose the correct translation of “knowledge”.', 'Conocimiento'],
    'Quechua y aimara': ['¿Qué valor promueve el respeto y aprendizaje de las lenguas originarias?', 'Interculturalidad']
  };
  return conceptual[subject];
};

module.exports = {
  async up(queryInterface) {
    const roleRows = [
      { nombre: 'administrador', descripcion: 'Gestión integral del sistema', ...stamp() },
      { nombre: 'alumno', descripcion: 'Acceso al portal de evaluaciones', ...stamp() },
      { nombre: 'docente', descripcion: 'Preparado para gestión académica futura', ...stamp() },
      { nombre: 'coordinador', descripcion: 'Preparado para revisión académica futura', ...stamp() }
    ];
    await queryInterface.bulkInsert('roles', roleRows);
    const adminRoleId = await findId(queryInterface, 'roles', { nombre: 'administrador' });
    const studentRoleId = await findId(queryInterface, 'roles', { nombre: 'alumno' });

    const adminHash = await bcrypt.hash('Galeno2026!', 12);
    const studentHash = await bcrypt.hash('Alumno2026!', 12);
    await queryInterface.bulkInsert('usuarios', [
      {
        public_id: randomUUID(),
        rol_id: adminRoleId,
        usuario: 'admin',
        correo: 'admin@galeno.local',
        dni: null,
        clave_hash: adminHash,
        nombres: 'Administrador',
        apellidos: 'Galeno',
        estado: 'activo',
        clave_temporal: false,
        intentos_fallidos: 0,
        ...stamp()
      },
      {
        public_id: randomUUID(),
        rol_id: studentRoleId,
        usuario: 'alumno.demo',
        correo: 'alumno@galeno.local',
        dni: '70000001',
        clave_hash: studentHash,
        nombres: 'Andrea',
        apellidos: 'Quispe Mamani',
        estado: 'activo',
        clave_temporal: false,
        intentos_fallidos: 0,
        ...stamp()
      }
    ]);
    const adminId = await findId(queryInterface, 'usuarios', { usuario: 'admin' });
    const studentUserId = await findId(queryInterface, 'usuarios', { usuario: 'alumno.demo' });

    await queryInterface.bulkInsert('periodos_academicos', [
      {
        public_id: randomUUID(),
        codigo: 'PA-2026',
        nombre: 'Periodo Académico 2026',
        fecha_inicio: '2026-03-01',
        fecha_fin: '2026-12-20',
        estado: 'activo',
        ...stamp()
      }
    ]);
    const periodId = await findId(queryInterface, 'periodos_academicos', { codigo: 'PA-2026' });

    await queryInterface.bulkInsert('grados', [
      {
        public_id: randomUUID(),
        codigo: '5SEC',
        nombre: 'Quinto de Secundaria',
        descripcion: 'Quinto grado del nivel secundario',
        orden: 5,
        estado: 'activo',
        ...stamp()
      }
    ]);
    const gradeId = await findId(queryInterface, 'grados', { codigo: '5SEC' });
    await queryInterface.bulkInsert('secciones', [
      {
        public_id: randomUUID(),
        grado_id: gradeId,
        codigo: '5SEC-A',
        nombre: 'Sección A',
        descripcion: 'Sección de demostración',
        orden: 1,
        estado: 'activo',
        ...stamp()
      }
    ]);
    const sectionId = await findId(queryInterface, 'secciones', { codigo: '5SEC-A' });

    await queryInterface.bulkInsert('alumnos', [
      {
        public_id: randomUUID(),
        codigo: 'GAL-2026-001',
        dni: '70000001',
        nombres: 'Andrea',
        apellido_paterno: 'Quispe',
        apellido_materno: 'Mamani',
        fecha_nacimiento: '2009-05-14',
        correo: 'alumno@galeno.local',
        telefono: '900000001',
        direccion: 'Puno',
        grado_id: gradeId,
        seccion_id: sectionId,
        periodo_id: periodId,
        apoderado_nombre: 'María Mamani',
        apoderado_telefono: '900000002',
        usuario_id: studentUserId,
        estado: 'activo',
        ...stamp()
      }
    ]);
    const studentId = await findId(queryInterface, 'alumnos', { codigo: 'GAL-2026-001' });
    await queryInterface.bulkInsert('grupos', [
      {
        public_id: randomUUID(),
        codigo: 'REF-ING-2026',
        nombre: 'Reforzamiento de Ingenierías',
        descripcion: 'Grupo demostrativo para asignaciones focalizadas',
        estado: 'activo',
        ...stamp()
      }
    ]);
    const groupId = await findId(queryInterface, 'grupos', { codigo: 'REF-ING-2026' });
    await queryInterface.bulkInsert('alumnos_grupos', [
      { alumno_id: studentId, grupo_id: groupId, ...stamp() }
    ]);

    await queryInterface.bulkInsert('areas', [
      {
        public_id: randomUUID(),
        codigo: 'INGENIERIAS',
        nombre: 'Ingenierías',
        descripcion: 'Área académica de ingeniería y ciencias',
        orden: 1,
        estado: 'activo',
        ...stamp()
      }
    ]);
    const areaId = await findId(queryInterface, 'areas', { codigo: 'INGENIERIAS' });

    await queryInterface.bulkInsert(
      'asignaturas',
      distribution.map(([codigo, nombre], index) => ({
        public_id: randomUUID(),
        area_id: areaId,
        codigo,
        nombre,
        descripcion: `Asignatura de ${nombre}`,
        orden: index + 1,
        estado: 'activo',
        ...stamp()
      }))
    );

    const subjects = [];
    for (const [codigo, nombre, cantidad, ponderacion] of distribution) {
      const subjectId = await findId(queryInterface, 'asignaturas', { codigo });
      const topicCode = `${codigo}-FUND`;
      await queryInterface.bulkInsert('temas', [
        {
          public_id: randomUUID(),
          asignatura_id: subjectId,
          codigo: topicCode,
          nombre: `Fundamentos de ${nombre}`,
          descripcion: 'Tema demostrativo original',
          orden: 1,
          estado: 'activo',
          ...stamp()
        }
      ]);
      const topicId = await findId(queryInterface, 'temas', { codigo: topicCode });
      const subtopicCode = `${codigo}-BASE`;
      await queryInterface.bulkInsert('subtemas', [
        {
          public_id: randomUUID(),
          tema_id: topicId,
          codigo: subtopicCode,
          nombre: 'Conceptos básicos',
          descripcion: 'Subtema introductorio',
          orden: 1,
          estado: 'activo',
          ...stamp()
        }
      ]);
      const subtopicId = await findId(queryInterface, 'subtemas', { codigo: subtopicCode });
      subjects.push({ codigo, nombre, cantidad, ponderacion, subjectId, topicId, subtopicId });
    }

    const simulationQuestionRows = [];
    let globalOrder = 1;
    for (const subject of subjects) {
      for (let index = 0; index < subject.cantidad; index += 1) {
        const questionCode = `P-${String(globalOrder).padStart(3, '0')}`;
        const [prompt, correct] = questionContent(subject.nombre, index);
        const questionPublicId = randomUUID();
        await queryInterface.bulkInsert('preguntas', [
          {
            public_id: questionPublicId,
            codigo: questionCode,
            asignatura_id: subject.subjectId,
            tema_id: subject.topicId,
            subtema_id: subject.subtopicId,
            dificultad: index % 3 === 0 ? 'basico' : index % 3 === 1 ? 'intermedio' : 'avanzado',
            enunciado: prompt,
            explicacion: `La respuesta se obtiene aplicando los fundamentos de ${subject.nombre}.`,
            fuente: 'Pregunta original de demostración GALENO SIMULA',
            tiempo_estimado_segundos: 120,
            competencia: `Resuelve situaciones de ${subject.nombre}`,
            estado: 'aprobada',
            autor_id: adminId,
            revisor_id: adminId,
            version: 1,
            ...stamp()
          }
        ]);
        const questionId = await findId(queryInterface, 'preguntas', { codigo: questionCode });
        const alternatives = [
          { publicId: randomUUID(), text: correct, isCorrect: true },
          { publicId: randomUUID(), text: `Alternativa distractora ${index + 1}`, isCorrect: false },
          { publicId: randomUUID(), text: `Alternativa distractora ${index + 2}`, isCorrect: false },
          { publicId: randomUUID(), text: 'Ninguna de las anteriores', isCorrect: false },
          { publicId: randomUUID(), text: 'Información insuficiente', isCorrect: false }
        ];
        await queryInterface.bulkInsert(
          'alternativas',
          alternatives.map((alternative, alternativeIndex) => ({
            public_id: alternative.publicId,
            pregunta_id: questionId,
            letra: String.fromCharCode(65 + alternativeIndex),
            texto: alternative.text,
            es_correcta: alternative.isCorrect,
            orden: alternativeIndex + 1,
            ...stamp()
          }))
        );
        simulationQuestionRows.push({
          questionId,
          order: globalOrder,
          weight: subject.ponderacion,
          snapshot: {
            publicId: questionPublicId,
            code: questionCode,
            prompt,
            explanation: `La respuesta se obtiene aplicando los fundamentos de ${subject.nombre}.`,
            subject: { id: subject.subjectId, name: subject.nombre },
            topic: { id: subject.topicId, name: `Fundamentos de ${subject.nombre}` },
            subtopic: { id: subject.subtopicId, name: 'Conceptos básicos' },
            scoring: { correct: 10, blank: 2, incorrect: 0 },
            alternatives: alternatives.map((alternative, alternativeIndex) => ({
              publicId: alternative.publicId,
              letter: String.fromCharCode(65 + alternativeIndex),
              text: alternative.text,
              isCorrect: alternative.isCorrect
            }))
          }
        });
        globalOrder += 1;
      }
    }

    await queryInterface.bulkInsert('plantillas_examen', [
      {
        public_id: randomUUID(),
        codigo: 'UNA-ING-2026',
        nombre: 'Examen General UNA Puno 2026 — Área de Ingenierías',
        descripcion: 'Plantilla configurable de referencia académica no oficial',
        anio: 2026,
        total_preguntas: 60,
        duracion_minutos: 120,
        puntaje_maximo: 3000,
        modo_calificacion: 'ponderado',
        puntos_correcta: 10,
        puntos_blanco: 2,
        puntos_incorrecta: 0,
        estado: 'activo',
        ...stamp()
      }
    ]);
    const templateId = await findId(queryInterface, 'plantillas_examen', { codigo: 'UNA-ING-2026' });
    await queryInterface.bulkInsert(
      'plantillas_asignaturas',
      subjects.map((subject, index) => ({
        plantilla_id: templateId,
        asignatura_id: subject.subjectId,
        cantidad_preguntas: subject.cantidad,
        ponderacion: subject.ponderacion,
        orden: index + 1,
        ...stamp()
      }))
    );

    await queryInterface.bulkInsert('simulacros', [
      {
        public_id: randomUUID(),
        codigo: 'SIM-UNA-001',
        nombre: 'Simulacro General de Ingenierías',
        descripcion: 'Simulacro diagnóstico de demostración con 60 preguntas originales.',
        universidad_referencia: 'Universidad Nacional del Altiplano de Puno',
        area_objetivo: 'Ingenierías',
        carrera_objetivo: 'Ingenierías',
        plantilla_id: templateId,
        instrucciones:
          'Lee cada pregunta con atención. El tiempo se controla desde el servidor y tus respuestas se guardan automáticamente.',
        duracion_minutos: 120,
        apertura_en: new Date(now.getTime() - 24 * 60 * 60 * 1000),
        cierre_en: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        intentos_permitidos: 1,
        puntaje_maximo: 3000,
        nota_minima_porcentaje: 60,
        modo_calificacion: 'ponderado',
        barajar_preguntas: true,
        barajar_alternativas: true,
        mostrar_resultado: true,
        mostrar_correctas: false,
        mostrar_explicaciones: false,
        mostrar_ranking: true,
        permitir_retroceso: true,
        permitir_marcar: true,
        estado: 'publicado',
        publicado_en: now,
        creado_por_id: adminId,
        ...stamp()
      }
    ]);
    const simulationId = await findId(queryInterface, 'simulacros', { codigo: 'SIM-UNA-001' });
    await queryInterface.bulkInsert(
      'simulacros_preguntas',
      simulationQuestionRows.map((item) => ({
        simulacro_id: simulationId,
        pregunta_id: item.questionId,
        orden: item.order,
        ponderacion: item.weight,
        snapshot: JSON.stringify(item.snapshot),
        ...stamp()
      }))
    );
    await queryInterface.bulkInsert('simulacros_alumnos', [
      {
        public_id: randomUUID(),
        simulacro_id: simulationId,
        alumno_id: studentId,
        asignado_por_id: adminId,
        estado: 'asignado',
        ...stamp()
      }
    ]);

    await queryInterface.bulkInsert('configuraciones', [
      {
        clave: 'niveles_rendimiento',
        valor: JSON.stringify([
          { key: 'critico', min: 0, max: 39.99 },
          { key: 'en_riesgo', min: 40, max: 59.99 },
          { key: 'regular', min: 60, max: 74.99 },
          { key: 'bueno', min: 75, max: 89.99 },
          { key: 'destacado', min: 90, max: 100 }
        ]),
        descripcion: 'Rangos porcentuales para clasificación académica',
        ...stamp()
      },
      {
        clave: 'criterios_apoyo',
        valor: JSON.stringify({ promedioMenor: 60, asignaturaMenor: 40, bajosConsecutivos: 2 }),
        descripcion: 'Umbrales para seguimiento académico',
        ...stamp()
      }
    ]);
  },

  async down(queryInterface) {
    const tables = [
      'configuraciones',
      'simulacros_alumnos',
      'simulacros_preguntas',
      'simulacros',
      'plantillas_asignaturas',
      'plantillas_examen',
      'alternativas',
      'preguntas',
      'subtemas',
      'temas',
      'asignaturas',
      'areas',
      'alumnos_grupos',
      'grupos',
      'alumnos',
      'secciones',
      'grados',
      'periodos_academicos',
      'usuarios',
      'roles'
    ];
    for (const table of tables) await queryInterface.bulkDelete(table, null, {});
  }
};
