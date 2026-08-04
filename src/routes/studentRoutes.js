import { Router } from 'express';
import { studentController } from '../controllers/studentController.js';
import { requireAuthentication, requireRole } from '../middlewares/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const studentRoutes = Router();
studentRoutes.use(requireAuthentication, requireRole('alumno'));
studentRoutes.get('/', asyncHandler(studentController.dashboard));
studentRoutes.get('/simulacros', asyncHandler(studentController.simulations));
studentRoutes.get('/simulacros/:id', asyncHandler(studentController.simulationDetail));
studentRoutes.post('/simulacros/:id/iniciar', asyncHandler(studentController.start));
studentRoutes.get('/intentos/:id', asyncHandler(studentController.attempt));
studentRoutes.post('/intentos/:id/respuestas', asyncHandler(studentController.saveAnswer));
studentRoutes.post('/intentos/:id/marcar', asyncHandler(studentController.mark));
studentRoutes.post('/intentos/:id/finalizar', asyncHandler(studentController.finalize));
studentRoutes.get('/resultados/:id', asyncHandler(studentController.result));
studentRoutes.get('/historial', asyncHandler(studentController.history));
studentRoutes.get('/constancias', asyncHandler(studentController.certificates));
studentRoutes.get('/perfil', asyncHandler(studentController.profile));
