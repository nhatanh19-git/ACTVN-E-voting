import type { NextFunction, Request, Response } from 'express';
import { generateRandomToken } from '../../core/crypto.js';
import type { AuthenticatedUserDTO, AuthService } from './auth.service.js';
import type { ChangePasswordInput, LoginInput } from './auth.validation.js';

export const SESSION_COOKIE_NAME = 'actvn_session';
export const CSRF_COOKIE_NAME = 'csrf_token';

export interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUserDTO;
}

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  login = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const result = await this.authService.login(req.body as LoginInput);
      const secureCookie = process.env.SECURE_COOKIES !== 'false' && process.env.NODE_ENV === 'production';

      res.cookie(SESSION_COOKIE_NAME, result.sessionToken, {
        httpOnly: true,
        sameSite: 'strict',
        secure: secureCookie,
        maxAge: result.sessionTtl,
      });

      const csrfToken = generateRandomToken(16);
      res.cookie(CSRF_COOKIE_NAME, csrfToken, {
        httpOnly: false,
        sameSite: 'strict',
        secure: secureCookie,
        maxAge: result.sessionTtl,
      });

      res.status(200).json({ user: result.user, csrfToken });
    } catch (err) {
      next(err);
    }
  };

  logout = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
      await this.authService.logout(token);
      res.clearCookie(SESSION_COOKIE_NAME);
      res.clearCookie(CSRF_COOKIE_NAME);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };

  me = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      res.status(200).json({ user: req.authUser });
    } catch (err) {
      next(err);
    }
  };

  changePassword = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      await this.authService.changePassword(
        req.authUser!.id,
        req.body as ChangePasswordInput,
      );
      res.clearCookie(SESSION_COOKIE_NAME);
      res.clearCookie(CSRF_COOKIE_NAME);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };
}
