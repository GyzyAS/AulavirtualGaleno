CREATE OR REPLACE VIEW vw_alumnos_listado AS
SELECT
  a.id,
  a.public_id,
  a.codigo,
  a.dni,
  concat_ws(' ', a.nombres, a.apellido_paterno, a.apellido_materno) AS nombre_completo,
  a.correo,
  a.telefono,
  g.nombre AS grado,
  s.nombre AS seccion,
  p.nombre AS periodo,
  a.estado,
  u.ultimo_acceso,
  a.creado_en
FROM alumnos a
JOIN usuarios u ON u.id = a.usuario_id
JOIN grados g ON g.id = a.grado_id
JOIN secciones s ON s.id = a.seccion_id
JOIN periodos_academicos p ON p.id = a.periodo_id
WHERE a.eliminado_en IS NULL;

CREATE OR REPLACE VIEW vw_alumnos_activos AS
SELECT *
FROM vw_alumnos_listado
WHERE estado = 'activo';

CREATE OR REPLACE VIEW vw_dashboard_administrador AS
SELECT
  (SELECT count(*) FROM alumnos WHERE estado = 'activo' AND eliminado_en IS NULL) AS total_alumnos,
  (SELECT count(*) FROM simulacros WHERE estado IN ('publicado', 'en_desarrollo') AND eliminado_en IS NULL) AS simulacros_activos,
  (SELECT count(*) FROM resultados) AS evaluaciones_rendidas,
  COALESCE((SELECT round(avg(porcentaje), 2) FROM resultados), 0) AS promedio_porcentaje,
  (SELECT count(DISTINCT a.id)
     FROM alumnos a
     JOIN simulacros_alumnos sa ON sa.alumno_id = a.id
     JOIN intentos i ON i.simulacro_alumno_id = sa.id
     JOIN resultados r ON r.intento_id = i.id
    WHERE r.porcentaje < 60) AS alumnos_requieren_apoyo;

CREATE OR REPLACE VIEW vw_dashboard_alumno AS
SELECT
  a.id AS alumno_id,
  a.public_id AS alumno_public_id,
  count(r.id) AS simulacros_rendidos,
  COALESCE(round(avg(r.porcentaje), 2), 0) AS promedio,
  COALESCE(max(r.porcentaje), 0) AS mejor_porcentaje,
  (array_agg(r.porcentaje ORDER BY r.creado_en DESC) FILTER (WHERE r.id IS NOT NULL))[1] AS ultimo_porcentaje
FROM alumnos a
LEFT JOIN simulacros_alumnos sa ON sa.alumno_id = a.id
LEFT JOIN intentos i ON i.simulacro_alumno_id = sa.id
LEFT JOIN resultados r ON r.intento_id = i.id
WHERE a.eliminado_en IS NULL
GROUP BY a.id, a.public_id;

CREATE OR REPLACE VIEW vw_simulacros_resumen AS
SELECT
  s.id,
  s.public_id,
  s.codigo,
  s.nombre,
  s.estado,
  s.apertura_en,
  s.cierre_en,
  s.duracion_minutos,
  s.puntaje_maximo,
  count(DISTINCT sp.id) AS total_preguntas,
  count(DISTINCT sa.id) AS total_asignados,
  count(DISTINCT r.id) AS total_finalizados,
  COALESCE(round(avg(r.porcentaje), 2), 0) AS promedio
FROM simulacros s
LEFT JOIN simulacros_preguntas sp ON sp.simulacro_id = s.id
LEFT JOIN simulacros_alumnos sa ON sa.simulacro_id = s.id
LEFT JOIN intentos i ON i.simulacro_alumno_id = sa.id
LEFT JOIN resultados r ON r.intento_id = i.id
WHERE s.eliminado_en IS NULL
GROUP BY s.id;

CREATE OR REPLACE VIEW vw_simulacros_disponibles_alumno AS
SELECT
  sa.id AS asignacion_id,
  sa.public_id AS asignacion_public_id,
  sa.alumno_id,
  s.id AS simulacro_id,
  s.public_id AS simulacro_public_id,
  s.nombre,
  s.descripcion,
  s.apertura_en,
  s.cierre_en,
  s.duracion_minutos,
  s.intentos_permitidos,
  count(i.id) AS intentos_usados,
  max(i.id) FILTER (WHERE i.estado IN ('iniciado', 'en_progreso')) AS intento_activo_id
FROM simulacros_alumnos sa
JOIN simulacros s ON s.id = sa.simulacro_id
LEFT JOIN intentos i ON i.simulacro_alumno_id = sa.id
WHERE sa.estado = 'asignado'
  AND s.estado IN ('publicado', 'en_desarrollo')
  AND s.eliminado_en IS NULL
GROUP BY sa.id, s.id;

CREATE OR REPLACE VIEW vw_resultados_generales AS
SELECT
  r.id,
  r.public_id,
  r.puntaje,
  r.puntaje_maximo,
  r.porcentaje,
  r.correctas,
  r.incorrectas,
  r.en_blanco,
  r.tiempo_segundos,
  r.nivel,
  r.aprobado,
  r.creado_en,
  a.id AS alumno_id,
  a.public_id AS alumno_public_id,
  concat_ws(' ', a.nombres, a.apellido_paterno, a.apellido_materno) AS alumno,
  s.id AS simulacro_id,
  s.public_id AS simulacro_public_id,
  s.nombre AS simulacro,
  g.nombre AS grado,
  sec.nombre AS seccion
FROM resultados r
JOIN intentos i ON i.id = r.intento_id
JOIN simulacros_alumnos sa ON sa.id = i.simulacro_alumno_id
JOIN alumnos a ON a.id = sa.alumno_id
JOIN simulacros s ON s.id = sa.simulacro_id
JOIN grados g ON g.id = a.grado_id
JOIN secciones sec ON sec.id = a.seccion_id;

CREATE OR REPLACE VIEW vw_resultado_detalle_alumno AS
SELECT *
FROM vw_resultados_generales;

CREATE OR REPLACE VIEW vw_resultados_por_asignatura AS
SELECT
  ra.resultado_id,
  rg.alumno_id,
  rg.simulacro_id,
  a.id AS asignatura_id,
  a.nombre AS asignatura,
  ra.puntaje,
  ra.puntaje_maximo,
  ra.porcentaje,
  ra.correctas,
  ra.incorrectas,
  ra.en_blanco
FROM resultados_asignaturas ra
JOIN asignaturas a ON a.id = ra.asignatura_id
JOIN vw_resultados_generales rg ON rg.id = ra.resultado_id;

CREATE OR REPLACE VIEW vw_resultados_por_tema AS
SELECT
  rt.resultado_id,
  rg.alumno_id,
  rg.simulacro_id,
  t.id AS tema_id,
  t.nombre AS tema,
  rt.puntaje,
  rt.puntaje_maximo,
  rt.porcentaje,
  rt.correctas,
  rt.incorrectas,
  rt.en_blanco
FROM resultados_temas rt
JOIN temas t ON t.id = rt.tema_id
JOIN vw_resultados_generales rg ON rg.id = rt.resultado_id;

CREATE OR REPLACE VIEW vw_ranking_simulacro AS
SELECT
  rg.*,
  dense_rank() OVER (
    PARTITION BY simulacro_id
    ORDER BY porcentaje DESC, tiempo_segundos ASC, creado_en ASC
  ) AS posicion
FROM vw_resultados_generales rg;

CREATE OR REPLACE VIEW vw_alumnos_requieren_apoyo AS
SELECT
  alumno_id,
  alumno_public_id,
  alumno,
  grado,
  seccion,
  round(avg(porcentaje), 2) AS promedio,
  count(*) FILTER (WHERE porcentaje < 60) AS resultados_bajos,
  max(creado_en) AS ultimo_simulacro_en,
  CASE
    WHEN avg(porcentaje) < 40 THEN 'critico'
    WHEN avg(porcentaje) < 60 THEN 'en_riesgo'
    ELSE 'seguimiento'
  END AS nivel
FROM vw_resultados_generales
GROUP BY alumno_id, alumno_public_id, alumno, grado, seccion
HAVING avg(porcentaje) < 60;

CREATE OR REPLACE VIEW vw_preguntas_mas_falladas AS
SELECT
  q.id AS pregunta_id,
  q.public_id AS pregunta_public_id,
  q.codigo,
  q.enunciado,
  a.nombre AS asignatura,
  count(ip.id) AS veces_presentada,
  count(ip.id) FILTER (
    WHERE ra.id IS NULL
       OR NOT EXISTS (
         SELECT 1
         FROM jsonb_array_elements(ip.snapshot->'alternativas') alt
         WHERE (alt->>'publicId')::uuid = ra.alternativa_public_id
           AND (alt->>'esCorrecta')::boolean
       )
  ) AS errores_o_blancos
FROM preguntas q
JOIN asignaturas a ON a.id = q.asignatura_id
JOIN simulacros_preguntas sp ON sp.pregunta_id = q.id
JOIN intentos_preguntas ip ON ip.simulacro_pregunta_id = sp.id
LEFT JOIN respuestas_alumno ra ON ra.intento_pregunta_id = ip.id
GROUP BY q.id, a.nombre;

CREATE OR REPLACE VIEW vw_dificultad_observada_preguntas AS
SELECT
  p.*,
  CASE
    WHEN veces_presentada = 0 THEN 'sin_datos'
    WHEN 100.0 * (veces_presentada - errores_o_blancos) / veces_presentada >= 90 THEN 'muy_facil'
    WHEN 100.0 * (veces_presentada - errores_o_blancos) / veces_presentada >= 75 THEN 'facil'
    WHEN 100.0 * (veces_presentada - errores_o_blancos) / veces_presentada >= 50 THEN 'media'
    WHEN 100.0 * (veces_presentada - errores_o_blancos) / veces_presentada >= 25 THEN 'dificil'
    ELSE 'muy_dificil'
  END AS dificultad_observada
FROM vw_preguntas_mas_falladas p;

CREATE OR REPLACE VIEW vw_evolucion_alumno AS
SELECT
  alumno_id,
  alumno_public_id,
  simulacro_id,
  simulacro,
  porcentaje,
  puntaje,
  creado_en,
  avg(porcentaje) OVER (
    PARTITION BY alumno_id ORDER BY creado_en
    ROWS BETWEEN 2 PRECEDING AND CURRENT ROW
  ) AS media_movil_tres
FROM vw_resultados_generales;

CREATE OR REPLACE VIEW vw_constancias_emitidas AS
SELECT
  c.id,
  c.public_id,
  c.codigo,
  c.emitido_en,
  c.estado,
  rg.resultado_id,
  rg.alumno,
  rg.simulacro,
  rg.puntaje,
  rg.porcentaje
FROM constancias c
JOIN (
  SELECT id AS resultado_id, alumno, simulacro, puntaje, porcentaje
  FROM vw_resultados_generales
) rg ON rg.resultado_id = c.resultado_id;

CREATE OR REPLACE VIEW vw_verificacion_constancia AS
SELECT
  c.codigo,
  c.estado,
  c.emitido_en,
  rg.alumno,
  rg.simulacro,
  rg.puntaje,
  rg.puntaje_maximo,
  rg.porcentaje,
  rg.nivel
FROM constancias c
JOIN vw_resultados_generales rg ON rg.id = c.resultado_id;
