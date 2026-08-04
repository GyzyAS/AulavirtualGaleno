import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { requireAuthentication, redirectAuthenticated } from '../middlewares/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authRoutes = Router();
authRoutes.get('/login', redirectAuthenticated, authController.loginForm);
authRoutes.post('/login', redirectAuthenticated, asyncHandler(authController.login));
authRoutes.get('/recuperar-acceso', redirectAuthenticated, authController.recoveryForm);
authRoutes.get('/cambiar-clave', requireAuthentication, authController.changePasswordForm);
authRoutes.post('/cambiar-clave', requireAuthentication, asyncHandler(authController.changePassword));
authRoutes.post('/logout', requireAuthentication, asyncHandler(authController.logout));
