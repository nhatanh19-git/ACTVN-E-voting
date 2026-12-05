import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError } from './errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Bảo vệ CSRF theo mô hình Double-Submit Cookie cho xác thực dựa trên HttpOnly Cookie.
 * Mọi request thay đổi trạng thái (POST/PUT/PATCH/DELETE) phải gửi header X-CSRF-Token
 * khớp với cookie csrf_token.
 */
export function csrfProtection(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const cookieToken = req.cookies?.csrf_token as string | undefined;
  const headerToken = req.header('X-CSRF-Token');

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    next(new ForbiddenError('Thiếu hoặc sai mã chống giả mạo yêu cầu (CSRF).'));
    return;
  }

  next();
}
