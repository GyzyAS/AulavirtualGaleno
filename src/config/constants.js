export const ROLES = Object.freeze({ ADMIN: 'administrador', STUDENT: 'alumno' });

export const QUESTION_STATES = Object.freeze({
  DRAFT: 'borrador',
  REVIEW: 'en_revision',
  APPROVED: 'aprobada',
  OBSERVED: 'observada',
  INACTIVE: 'inactiva'
});

export const EXAM_STATES = Object.freeze({
  DRAFT: 'borrador',
  SCHEDULED: 'programado',
  PUBLISHED: 'publicado',
  ACTIVE: 'en_desarrollo',
  FINISHED: 'finalizado',
  VOID: 'anulado'
});

export const ATTEMPT_STATES = Object.freeze({
  STARTED: 'iniciado',
  IN_PROGRESS: 'en_progreso',
  FINISHED: 'finalizado',
  EXPIRED: 'tiempo_agotado',
  GRADED: 'calificado',
  VOID: 'anulado'
});
