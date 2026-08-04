CREATE OR REPLACE FUNCTION fn_validar_aprobacion_pregunta()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  total_alternativas integer;
  total_correctas integer;
BEGIN
  IF NEW.estado = 'aprobada' AND OLD.estado IS DISTINCT FROM NEW.estado THEN
    SELECT count(*), count(*) FILTER (WHERE es_correcta)
      INTO total_alternativas, total_correctas
      FROM alternativas
     WHERE pregunta_id = NEW.id;

    IF total_alternativas <> 5 OR total_correctas <> 1 THEN
      RAISE EXCEPTION 'Una pregunta aprobada debe tener cinco alternativas y exactamente una correcta';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION fn_proteger_respuesta_intento()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  estado_intento varchar;
  limite_intento timestamptz;
BEGIN
  SELECT i.estado, i.limite_en
    INTO estado_intento, limite_intento
    FROM intentos i
    JOIN intentos_preguntas ip ON ip.intento_id = i.id
   WHERE ip.id = NEW.intento_pregunta_id
   FOR UPDATE OF i;

  IF estado_intento NOT IN ('iniciado', 'en_progreso') OR clock_timestamp() > limite_intento THEN
    RAISE EXCEPTION 'El intento ya no admite respuestas';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION fn_proteger_intento_cerrado()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.estado IN ('calificado', 'anulado') THEN
    RAISE EXCEPTION 'Un intento calificado o anulado es inmutable';
  END IF;
  IF OLD.estado IN ('finalizado', 'tiempo_agotado') AND NEW.estado <> 'calificado' THEN
    RAISE EXCEPTION 'Un intento cerrado solo puede pasar a calificado';
  END IF;
  RETURN NEW;
END;
$$;
