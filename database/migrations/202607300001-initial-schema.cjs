'use strict';

const timestamps = (Sequelize, paranoid = false) => ({
  creado_en: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  actualizado_en: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
  ...(paranoid ? { eliminado_en: { type: Sequelize.DATE } } : {})
});
const id = (Sequelize) => ({ type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true });
const bigId = (Sequelize) => ({ type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true });
const publicId = (Sequelize) => ({
  type: Sequelize.UUID,
  allowNull: false,
  unique: true,
  defaultValue: Sequelize.UUIDV4
});
const ref = (Sequelize, model, allowNull = false, onDelete = 'RESTRICT') => ({
  type: Sequelize.INTEGER,
  allowNull,
  references: { model, key: 'id' },
  onUpdate: 'CASCADE',
  onDelete
});

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('roles', {
      id: id(Sequelize),
      nombre: { type: Sequelize.STRING(40), allowNull: false, unique: true },
      descripcion: Sequelize.STRING(200),
      ...timestamps(Sequelize)
    });

    await queryInterface.createTable('usuarios', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      rol_id: ref(Sequelize, 'roles'),
      usuario: { type: Sequelize.STRING(60), allowNull: false, unique: true },
      correo: { type: Sequelize.STRING(160), unique: true },
      dni: { type: Sequelize.STRING(8), unique: true },
      clave_hash: { type: Sequelize.STRING(100), allowNull: false },
      nombres: { type: Sequelize.STRING(120), allowNull: false },
      apellidos: { type: Sequelize.STRING(160), allowNull: false },
      estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'activo' },
      clave_temporal: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      intentos_fallidos: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      bloqueado_hasta: Sequelize.DATE,
      ultimo_acceso: Sequelize.DATE,
      ...timestamps(Sequelize)
    });

    await queryInterface.createTable('periodos_academicos', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      codigo: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      nombre: { type: Sequelize.STRING(100), allowNull: false },
      fecha_inicio: { type: Sequelize.DATEONLY, allowNull: false },
      fecha_fin: { type: Sequelize.DATEONLY, allowNull: false },
      estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'activo' },
      ...timestamps(Sequelize)
    });

    await queryInterface.createTable('grados', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      codigo: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      nombre: { type: Sequelize.STRING(80), allowNull: false },
      descripcion: Sequelize.STRING(250),
      orden: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'activo' },
      ...timestamps(Sequelize)
    });

    await queryInterface.createTable('secciones', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      grado_id: ref(Sequelize, 'grados'),
      codigo: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      nombre: { type: Sequelize.STRING(80), allowNull: false },
      descripcion: Sequelize.STRING(250),
      orden: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'activo' },
      ...timestamps(Sequelize)
    });

    await queryInterface.createTable('alumnos', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      codigo: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      dni: { type: Sequelize.STRING(8), allowNull: false, unique: true },
      nombres: { type: Sequelize.STRING(120), allowNull: false },
      apellido_paterno: { type: Sequelize.STRING(80), allowNull: false },
      apellido_materno: { type: Sequelize.STRING(80), allowNull: false },
      fecha_nacimiento: { type: Sequelize.DATEONLY, allowNull: false },
      correo: Sequelize.STRING(160),
      telefono: Sequelize.STRING(20),
      direccion: Sequelize.STRING(250),
      grado_id: ref(Sequelize, 'grados'),
      seccion_id: ref(Sequelize, 'secciones'),
      periodo_id: ref(Sequelize, 'periodos_academicos'),
      apoderado_nombre: { type: Sequelize.STRING(160), allowNull: false },
      apoderado_telefono: { type: Sequelize.STRING(20), allowNull: false },
      usuario_id: { ...ref(Sequelize, 'usuarios'), unique: true },
      estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'activo' },
      ...timestamps(Sequelize, true)
    });

    await queryInterface.createTable('grupos', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      codigo: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      nombre: { type: Sequelize.STRING(120), allowNull: false },
      descripcion: Sequelize.STRING(250),
      estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'activo' },
      ...timestamps(Sequelize)
    });

    await queryInterface.createTable('alumnos_grupos', {
      id: id(Sequelize),
      alumno_id: ref(Sequelize, 'alumnos', false, 'CASCADE'),
      grupo_id: ref(Sequelize, 'grupos', false, 'CASCADE'),
      ...timestamps(Sequelize)
    });

    await queryInterface.addConstraint('alumnos_grupos', {
      fields: ['alumno_id', 'grupo_id'],
      type: 'unique',
      name: 'uq_alumnos_grupos'
    });

    const academicTables = [
      ['areas', null],
      ['asignaturas', ['area_id', 'areas']],
      ['temas', ['asignatura_id', 'asignaturas']],
      ['subtemas', ['tema_id', 'temas']]
    ];
    for (const [table, parent] of academicTables) {
      await queryInterface.createTable(table, {
        id: id(Sequelize),
        public_id: publicId(Sequelize),
        ...(parent ? { [parent[0]]: ref(Sequelize, parent[1]) } : {}),
        codigo: { type: Sequelize.STRING(50), allowNull: false, unique: true },
        nombre: { type: Sequelize.STRING(160), allowNull: false },
        descripcion: Sequelize.TEXT,
        orden: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'activo' },
        ...timestamps(Sequelize)
      });
    }

    await queryInterface.createTable('preguntas', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      codigo: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      asignatura_id: ref(Sequelize, 'asignaturas'),
      tema_id: ref(Sequelize, 'temas'),
      subtema_id: ref(Sequelize, 'subtemas', true, 'SET NULL'),
      dificultad: { type: Sequelize.STRING(20), allowNull: false },
      enunciado: { type: Sequelize.TEXT, allowNull: false },
      imagen_ruta: Sequelize.STRING(300),
      explicacion: { type: Sequelize.TEXT, allowNull: false },
      fuente: Sequelize.STRING(300),
      tiempo_estimado_segundos: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 120 },
      competencia: { type: Sequelize.STRING(200), allowNull: false },
      estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'borrador' },
      autor_id: ref(Sequelize, 'usuarios'),
      revisor_id: ref(Sequelize, 'usuarios', true, 'SET NULL'),
      version: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      ...timestamps(Sequelize, true)
    });

    await queryInterface.createTable('alternativas', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      pregunta_id: ref(Sequelize, 'preguntas', false, 'CASCADE'),
      letra: { type: Sequelize.STRING(1), allowNull: false },
      texto: { type: Sequelize.TEXT, allowNull: false },
      es_correcta: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      orden: { type: Sequelize.INTEGER, allowNull: false },
      ...timestamps(Sequelize)
    });
    await queryInterface.addConstraint('alternativas', {
      fields: ['pregunta_id', 'letra'],
      type: 'unique',
      name: 'uq_alternativa_letra'
    });

    await queryInterface.createTable('archivos_pregunta', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      pregunta_id: ref(Sequelize, 'preguntas', false, 'CASCADE'),
      ruta: { type: Sequelize.STRING(400), allowNull: false },
      nombre_original: { type: Sequelize.STRING(255), allowNull: false },
      mime: { type: Sequelize.STRING(100), allowNull: false },
      bytes: { type: Sequelize.INTEGER, allowNull: false },
      ...timestamps(Sequelize)
    });

    await queryInterface.createTable('plantillas_examen', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      codigo: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      nombre: { type: Sequelize.STRING(200), allowNull: false },
      descripcion: Sequelize.TEXT,
      anio: { type: Sequelize.INTEGER, allowNull: false },
      total_preguntas: { type: Sequelize.INTEGER, allowNull: false },
      duracion_minutos: { type: Sequelize.INTEGER, allowNull: false },
      puntaje_maximo: { type: Sequelize.DECIMAL(12, 3), allowNull: false },
      modo_calificacion: { type: Sequelize.STRING(30), allowNull: false },
      puntos_correcta: { type: Sequelize.DECIMAL(10, 3), allowNull: false },
      puntos_blanco: { type: Sequelize.DECIMAL(10, 3), allowNull: false },
      puntos_incorrecta: { type: Sequelize.DECIMAL(10, 3), allowNull: false },
      estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'activo' },
      ...timestamps(Sequelize)
    });

    await queryInterface.createTable('plantillas_asignaturas', {
      id: id(Sequelize),
      plantilla_id: ref(Sequelize, 'plantillas_examen', false, 'CASCADE'),
      asignatura_id: ref(Sequelize, 'asignaturas'),
      cantidad_preguntas: { type: Sequelize.INTEGER, allowNull: false },
      ponderacion: { type: Sequelize.DECIMAL(8, 3), allowNull: false },
      orden: { type: Sequelize.INTEGER, allowNull: false },
      ...timestamps(Sequelize)
    });
    await queryInterface.addConstraint('plantillas_asignaturas', {
      fields: ['plantilla_id', 'asignatura_id'],
      type: 'unique',
      name: 'uq_plantilla_asignatura'
    });

    await queryInterface.createTable('simulacros', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      codigo: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      nombre: { type: Sequelize.STRING(220), allowNull: false },
      descripcion: Sequelize.TEXT,
      universidad_referencia: Sequelize.STRING(180),
      area_objetivo: Sequelize.STRING(150),
      carrera_objetivo: Sequelize.STRING(180),
      plantilla_id: ref(Sequelize, 'plantillas_examen'),
      instrucciones: { type: Sequelize.TEXT, allowNull: false },
      portada_ruta: Sequelize.STRING(300),
      duracion_minutos: { type: Sequelize.INTEGER, allowNull: false },
      apertura_en: { type: Sequelize.DATE, allowNull: false },
      cierre_en: { type: Sequelize.DATE, allowNull: false },
      intentos_permitidos: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      puntaje_maximo: { type: Sequelize.DECIMAL(12, 3), allowNull: false },
      nota_minima_porcentaje: { type: Sequelize.DECIMAL(5, 2), allowNull: false, defaultValue: 60 },
      modo_calificacion: { type: Sequelize.STRING(30), allowNull: false },
      barajar_preguntas: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      barajar_alternativas: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      mostrar_resultado: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      mostrar_correctas: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      mostrar_explicaciones: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      mostrar_ranking: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      permitir_retroceso: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      permitir_marcar: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'borrador' },
      publicado_en: Sequelize.DATE,
      creado_por_id: ref(Sequelize, 'usuarios'),
      ...timestamps(Sequelize, true)
    });

    await queryInterface.createTable('simulacros_preguntas', {
      id: id(Sequelize),
      simulacro_id: ref(Sequelize, 'simulacros', false, 'CASCADE'),
      pregunta_id: ref(Sequelize, 'preguntas'),
      orden: { type: Sequelize.INTEGER, allowNull: false },
      ponderacion: { type: Sequelize.DECIMAL(8, 3), allowNull: false },
      snapshot: { type: Sequelize.JSONB, allowNull: false },
      ...timestamps(Sequelize)
    });
    await queryInterface.addConstraint('simulacros_preguntas', {
      fields: ['simulacro_id', 'pregunta_id'],
      type: 'unique',
      name: 'uq_simulacro_pregunta'
    });

    await queryInterface.createTable('simulacros_alumnos', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      simulacro_id: ref(Sequelize, 'simulacros', false, 'CASCADE'),
      alumno_id: ref(Sequelize, 'alumnos'),
      asignado_por_id: ref(Sequelize, 'usuarios'),
      estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'asignado' },
      ...timestamps(Sequelize)
    });
    await queryInterface.addConstraint('simulacros_alumnos', {
      fields: ['simulacro_id', 'alumno_id'],
      type: 'unique',
      name: 'uq_simulacro_alumno'
    });

    await queryInterface.createTable('intentos', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      simulacro_alumno_id: ref(Sequelize, 'simulacros_alumnos'),
      numero: { type: Sequelize.INTEGER, allowNull: false },
      estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'iniciado' },
      iniciado_en: { type: Sequelize.DATE, allowNull: false },
      limite_en: { type: Sequelize.DATE, allowNull: false },
      finalizado_en: Sequelize.DATE,
      ip: Sequelize.STRING(64),
      user_agent: Sequelize.STRING(500),
      version: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      ...timestamps(Sequelize)
    });
    await queryInterface.addConstraint('intentos', {
      fields: ['simulacro_alumno_id', 'numero'],
      type: 'unique',
      name: 'uq_numero_intento'
    });

    await queryInterface.createTable('intentos_preguntas', {
      id: id(Sequelize),
      intento_id: ref(Sequelize, 'intentos', false, 'CASCADE'),
      simulacro_pregunta_id: ref(Sequelize, 'simulacros_preguntas'),
      orden: { type: Sequelize.INTEGER, allowNull: false },
      snapshot: { type: Sequelize.JSONB, allowNull: false },
      orden_alternativas: { type: Sequelize.JSONB, allowNull: false },
      marcada: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      ...timestamps(Sequelize)
    });
    await queryInterface.addConstraint('intentos_preguntas', {
      fields: ['intento_id', 'simulacro_pregunta_id'],
      type: 'unique',
      name: 'uq_intento_pregunta'
    });

    await queryInterface.createTable('respuestas_alumno', {
      id: id(Sequelize),
      intento_pregunta_id: {
        ...ref(Sequelize, 'intentos_preguntas', false, 'CASCADE'),
        unique: true
      },
      alternativa_public_id: { type: Sequelize.UUID, allowNull: false },
      secuencia_cliente: { type: Sequelize.INTEGER, allowNull: false },
      respondido_en: { type: Sequelize.DATE, allowNull: false },
      ...timestamps(Sequelize)
    });

    await queryInterface.createTable('resultados', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      intento_id: { ...ref(Sequelize, 'intentos'), unique: true },
      puntaje: { type: Sequelize.DECIMAL(12, 3), allowNull: false },
      puntaje_maximo: { type: Sequelize.DECIMAL(12, 3), allowNull: false },
      porcentaje: { type: Sequelize.DECIMAL(5, 2), allowNull: false },
      correctas: { type: Sequelize.INTEGER, allowNull: false },
      incorrectas: { type: Sequelize.INTEGER, allowNull: false },
      en_blanco: { type: Sequelize.INTEGER, allowNull: false },
      tiempo_segundos: { type: Sequelize.INTEGER, allowNull: false },
      nivel: { type: Sequelize.STRING(30), allowNull: false },
      aprobado: { type: Sequelize.BOOLEAN, allowNull: false },
      creado_en: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
    });

    const breakdowns = [
      ['resultados_asignaturas', 'asignatura_id', 'asignaturas'],
      ['resultados_temas', 'tema_id', 'temas'],
      ['resultados_subtemas', 'subtema_id', 'subtemas']
    ];
    for (const [table, foreignKey, parent] of breakdowns) {
      await queryInterface.createTable(table, {
        id: id(Sequelize),
        resultado_id: ref(Sequelize, 'resultados', false, 'CASCADE'),
        [foreignKey]: ref(Sequelize, parent),
        puntaje: { type: Sequelize.DECIMAL(12, 3), allowNull: false },
        puntaje_maximo: { type: Sequelize.DECIMAL(12, 3), allowNull: false },
        porcentaje: { type: Sequelize.DECIMAL(5, 2), allowNull: false },
        correctas: { type: Sequelize.INTEGER, allowNull: false },
        incorrectas: { type: Sequelize.INTEGER, allowNull: false },
        en_blanco: { type: Sequelize.INTEGER, allowNull: false },
        creado_en: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
      });
      await queryInterface.addConstraint(table, {
        fields: ['resultado_id', foreignKey],
        type: 'unique',
        name: `uq_${table}_dimension`
      });
    }

    await queryInterface.createTable('recomendaciones', {
      id: id(Sequelize),
      resultado_id: ref(Sequelize, 'resultados', false, 'CASCADE'),
      tipo: { type: Sequelize.STRING(40), allowNull: false },
      titulo: { type: Sequelize.STRING(180), allowNull: false },
      detalle: { type: Sequelize.TEXT, allowNull: false },
      prioridad: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },
      creado_en: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
    });

    await queryInterface.createTable('constancias', {
      id: id(Sequelize),
      public_id: publicId(Sequelize),
      resultado_id: ref(Sequelize, 'resultados'),
      codigo: { type: Sequelize.STRING(64), allowNull: false, unique: true },
      archivo_ruta: { type: Sequelize.STRING(400), allowNull: false },
      emitido_en: { type: Sequelize.DATE, allowNull: false },
      emitido_por_id: ref(Sequelize, 'usuarios'),
      estado: { type: Sequelize.STRING(32), allowNull: false, defaultValue: 'activo' },
      ...timestamps(Sequelize)
    });

    await queryInterface.createTable('auditorias', {
      id: bigId(Sequelize),
      usuario_id: ref(Sequelize, 'usuarios', true, 'SET NULL'),
      accion: { type: Sequelize.STRING(60), allowNull: false },
      entidad: { type: Sequelize.STRING(80), allowNull: false },
      entidad_id: Sequelize.STRING(80),
      ip: Sequelize.STRING(64),
      datos: Sequelize.JSONB,
      creado_en: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
    });

    await queryInterface.createTable('eventos_intento', {
      id: bigId(Sequelize),
      intento_id: ref(Sequelize, 'intentos', false, 'CASCADE'),
      tipo: { type: Sequelize.STRING(60), allowNull: false },
      datos: Sequelize.JSONB,
      ip: Sequelize.STRING(64),
      creado_en: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
    });

    await queryInterface.createTable('configuraciones', {
      id: id(Sequelize),
      clave: { type: Sequelize.STRING(100), allowNull: false, unique: true },
      valor: { type: Sequelize.JSONB, allowNull: false },
      descripcion: Sequelize.STRING(300),
      ...timestamps(Sequelize)
    });

    await queryInterface.createTable('notificaciones', {
      id: bigId(Sequelize),
      usuario_id: ref(Sequelize, 'usuarios', false, 'CASCADE'),
      titulo: { type: Sequelize.STRING(180), allowNull: false },
      mensaje: { type: Sequelize.TEXT, allowNull: false },
      tipo: { type: Sequelize.STRING(40), allowNull: false },
      enlace: Sequelize.STRING(300),
      leida_en: Sequelize.DATE,
      creado_en: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW }
    });

    await queryInterface.createTable('user_sessions', {
      sid: { type: Sequelize.STRING, primaryKey: true },
      sess: { type: Sequelize.JSON, allowNull: false },
      expire: { type: Sequelize.DATE(6), allowNull: false }
    });
  },

  async down(queryInterface) {
    const tables = [
      'user_sessions',
      'notificaciones',
      'configuraciones',
      'eventos_intento',
      'auditorias',
      'constancias',
      'recomendaciones',
      'resultados_subtemas',
      'resultados_temas',
      'resultados_asignaturas',
      'resultados',
      'respuestas_alumno',
      'intentos_preguntas',
      'intentos',
      'simulacros_alumnos',
      'simulacros_preguntas',
      'simulacros',
      'plantillas_asignaturas',
      'plantillas_examen',
      'archivos_pregunta',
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
    for (const table of tables) await queryInterface.dropTable(table);
  }
};
