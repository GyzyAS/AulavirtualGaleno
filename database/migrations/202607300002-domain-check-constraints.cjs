'use strict';

const constraints = (Sequelize) => [
  ['usuarios', 'ck_usuarios_intentos_fallidos', ['intentos_fallidos'], { intentos_fallidos: { [Sequelize.Op.gte]: 0 } }],
  ['periodos_academicos', 'ck_periodos_estado', ['estado'], { estado: { [Sequelize.Op.in]: ['activo', 'inactivo'] } }],
  ['grados', 'ck_grados_orden', ['orden'], { orden: { [Sequelize.Op.gte]: 0 } }],
  ['secciones', 'ck_secciones_orden', ['orden'], { orden: { [Sequelize.Op.gte]: 0 } }],
  [
    'alumnos',
    'ck_alumnos_estado',
    ['estado'],
    { estado: { [Sequelize.Op.in]: ['activo', 'inactivo', 'suspendido', 'egresado'] } }
  ],
  ['areas', 'ck_areas_orden', ['orden'], { orden: { [Sequelize.Op.gte]: 0 } }],
  ['asignaturas', 'ck_asignaturas_orden', ['orden'], { orden: { [Sequelize.Op.gte]: 0 } }],
  ['temas', 'ck_temas_orden', ['orden'], { orden: { [Sequelize.Op.gte]: 0 } }],
  ['subtemas', 'ck_subtemas_orden', ['orden'], { orden: { [Sequelize.Op.gte]: 0 } }],
  [
    'preguntas',
    'ck_preguntas_dificultad',
    ['dificultad'],
    { dificultad: { [Sequelize.Op.in]: ['basico', 'intermedio', 'avanzado'] } }
  ],
  [
    'preguntas',
    'ck_preguntas_estado',
    ['estado'],
    { estado: { [Sequelize.Op.in]: ['borrador', 'en_revision', 'aprobada', 'observada', 'inactiva'] } }
  ],
  [
    'preguntas',
    'ck_preguntas_tiempo_version',
    ['tiempo_estimado_segundos', 'version'],
    {
      tiempo_estimado_segundos: { [Sequelize.Op.gte]: 15 },
      version: { [Sequelize.Op.gte]: 1 }
    }
  ],
  [
    'alternativas',
    'ck_alternativas_orden',
    ['orden'],
    { orden: { [Sequelize.Op.between]: [1, 5] } }
  ],
  [
    'plantillas_examen',
    'ck_plantillas_valores_positivos',
    ['total_preguntas', 'duracion_minutos', 'puntaje_maximo'],
    {
      total_preguntas: { [Sequelize.Op.gt]: 0 },
      duracion_minutos: { [Sequelize.Op.gte]: 15 },
      puntaje_maximo: { [Sequelize.Op.gt]: 0 }
    }
  ],
  [
    'plantillas_asignaturas',
    'ck_plantillas_asignaturas_valores',
    ['cantidad_preguntas', 'ponderacion', 'orden'],
    {
      cantidad_preguntas: { [Sequelize.Op.gt]: 0 },
      ponderacion: { [Sequelize.Op.gt]: 0 },
      orden: { [Sequelize.Op.gt]: 0 }
    }
  ],
  [
    'simulacros',
    'ck_simulacros_configuracion_numerica',
    ['duracion_minutos', 'intentos_permitidos', 'puntaje_maximo', 'nota_minima_porcentaje'],
    {
      duracion_minutos: { [Sequelize.Op.gte]: 15 },
      intentos_permitidos: { [Sequelize.Op.between]: [1, 5] },
      puntaje_maximo: { [Sequelize.Op.gt]: 0 },
      nota_minima_porcentaje: { [Sequelize.Op.between]: [0, 100] }
    }
  ],
  [
    'simulacros_preguntas',
    'ck_simulacros_preguntas_valores',
    ['orden', 'ponderacion'],
    { orden: { [Sequelize.Op.gt]: 0 }, ponderacion: { [Sequelize.Op.gt]: 0 } }
  ],
  ['intentos', 'ck_intentos_numero', ['numero'], { numero: { [Sequelize.Op.gt]: 0 } }],
  [
    'respuestas_alumno',
    'ck_respuestas_secuencia',
    ['secuencia_cliente'],
    { secuencia_cliente: { [Sequelize.Op.gt]: 0 } }
  ],
  [
    'resultados',
    'ck_resultados_rangos',
    ['puntaje', 'puntaje_maximo', 'porcentaje', 'correctas', 'incorrectas', 'en_blanco', 'tiempo_segundos'],
    {
      puntaje: { [Sequelize.Op.gte]: 0 },
      puntaje_maximo: { [Sequelize.Op.gt]: 0 },
      porcentaje: { [Sequelize.Op.between]: [0, 100] },
      correctas: { [Sequelize.Op.gte]: 0 },
      incorrectas: { [Sequelize.Op.gte]: 0 },
      en_blanco: { [Sequelize.Op.gte]: 0 },
      tiempo_segundos: { [Sequelize.Op.gte]: 0 }
    }
  ]
];

module.exports = {
  async up(queryInterface, Sequelize) {
    for (const [tableName, name, fields, where] of constraints(Sequelize)) {
      await queryInterface.addConstraint(tableName, { fields, type: 'check', name, where });
    }
  },

  async down(queryInterface, Sequelize) {
    for (const [tableName, name] of [...constraints(Sequelize)].reverse()) {
      await queryInterface.removeConstraint(tableName, name);
    }
  }
};
