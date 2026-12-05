import { Router, type NextFunction, type Response } from 'express';
import { csrfProtection } from '../../core/csrf.js';
import { loginRateLimiter } from '../../core/rateLimit.js';
import { validateBody } from '../../core/validate.js';
import { readSystemSettings } from '../../core/systemSettings.js';
import {
  AuthController,
  SESSION_COOKIE_NAME,
  type AuthenticatedRequest,
} from './auth.controller.js';
import { PrismaAuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { changePasswordSchema, loginSchema } from './auth.validation.js';

const authRepository = new PrismaAuthRepository();
export const authService = new AuthService(authRepository, async () =>
  (await readSystemSettings()).sessionTimeoutMinutes * 60_000,
);
const authController = new AuthController(authService);

export function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
): void {
  const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  authService
    .verifySession(token)
    .then((user) => {
      req.authUser = user;
      next();
    })
    .catch(next);
}

export const authRouter = Router();

authRouter.post(
  '/login',
  loginRateLimiter,
  validateBody(loginSchema),
  authController.login,
);

authRouter.post('/logout', csrfProtection, requireAuth, authController.logout);

authRouter.get('/me', requireAuth, authController.me);

authRouter.post(
  '/password/change',
  csrfProtection,
  requireAuth,
  validateBody(changePasswordSchema),
  authController.changePassword,
);
