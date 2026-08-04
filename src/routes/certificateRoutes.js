import { Router } from 'express';
import { certificateController } from '../controllers/certificateController.js';
import { requireAuthentication } from '../middlewares/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const certificateRoutes = Router();
certificateRoutes.get('/constancias/verificar/:codigo', asyncHandler(certificateController.verify));
certificateRoutes.get(
  '/constancias/:codigo/vista-previa',
  requireAuthentication,
  asyncHandler(certificateController.preview)
);
certificateRoutes.get('/constancias/:codigo/archivo', requireAuthentication, asyncHandler(certificateController.file));
certificateRoutes.get(
  '/constancias/:codigo/descargar',
  requireAuthentication,
  asyncHandler(certificateController.download)
);
