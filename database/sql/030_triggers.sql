DROP TRIGGER IF EXISTS trg_validar_aprobacion_pregunta ON preguntas;
CREATE TRIGGER trg_validar_aprobacion_pregunta
BEFORE UPDATE OF estado ON preguntas
FOR EACH ROW
EXECUTE FUNCTION fn_validar_aprobacion_pregunta();

DROP TRIGGER IF EXISTS trg_proteger_respuesta_intento ON respuestas_alumno;
CREATE TRIGGER trg_proteger_respuesta_intento
BEFORE INSERT OR UPDATE ON respuestas_alumno
FOR EACH ROW
EXECUTE FUNCTION fn_proteger_respuesta_intento();

DROP TRIGGER IF EXISTS trg_proteger_intento_cerrado ON intentos;
CREATE TRIGGER trg_proteger_intento_cerrado
BEFORE UPDATE ON intentos
FOR EACH ROW
EXECUTE FUNCTION fn_proteger_intento_cerrado();
