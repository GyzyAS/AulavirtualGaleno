CREATE UNIQUE INDEX IF NOT EXISTS uq_alternativa_correcta_por_pregunta
  ON alternativas (pregunta_id)
  WHERE es_correcta;

CREATE UNIQUE INDEX IF NOT EXISTS uq_constancia_activa_por_resultado
  ON constancias (resultado_id)
  WHERE estado = 'activo';

CREATE INDEX IF NOT EXISTS idx_usuarios_identidad
  ON usuarios (lower(usuario), lower(correo), dni);
CREATE INDEX IF NOT EXISTS idx_alumnos_grado_seccion_estado
  ON alumnos (grado_id, seccion_id, estado)
  WHERE eliminado_en IS NULL;
CREATE INDEX IF NOT EXISTS idx_preguntas_filtros
  ON preguntas (asignatura_id, tema_id, dificultad, estado)
  WHERE eliminado_en IS NULL;
CREATE INDEX IF NOT EXISTS idx_simulacros_vigencia
  ON simulacros (estado, apertura_en, cierre_en)
  WHERE eliminado_en IS NULL;
CREATE INDEX IF NOT EXISTS idx_intentos_limite_estado
  ON intentos (limite_en, estado);
CREATE INDEX IF NOT EXISTS idx_resultados_porcentaje
  ON resultados (porcentaje, creado_en);
CREATE INDEX IF NOT EXISTS idx_auditorias_entidad_fecha
  ON auditorias (entidad, entidad_id, creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_eventos_intento_fecha
  ON eventos_intento (intento_id, creado_en);
CREATE INDEX IF NOT EXISTS idx_session_expire
  ON user_sessions (expire);

ALTER TABLE alumnos
  DROP CONSTRAINT IF EXISTS ck_alumnos_dni,
  ADD CONSTRAINT ck_alumnos_dni CHECK (dni ~ '^[0-9]{8}$');

ALTER TABLE intentos
  DROP CONSTRAINT IF EXISTS ck_intentos_limite,
  ADD CONSTRAINT ck_intentos_limite CHECK (limite_en > iniciado_en);

ALTER TABLE simulacros
  DROP CONSTRAINT IF EXISTS ck_simulacros_fechas,
  ADD CONSTRAINT ck_simulacros_fechas CHECK (cierre_en > apertura_en),
  DROP CONSTRAINT IF EXISTS ck_simulacros_duracion,
  ADD CONSTRAINT ck_simulacros_duracion CHECK (duracion_minutos > 0),
  DROP CONSTRAINT IF EXISTS ck_simulacros_intentos,
  ADD CONSTRAINT ck_simulacros_intentos CHECK (intentos_permitidos > 0);

ALTER TABLE resultados
  DROP CONSTRAINT IF EXISTS ck_resultados_porcentaje,
  ADD CONSTRAINT ck_resultados_porcentaje CHECK (porcentaje BETWEEN 0 AND 100);
