import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { AppError } from './errors.js';

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const known = {
      P2002: [409, 'Dữ liệu bị trùng với một bản ghi hiện có.'],
      P2003: [409, 'Bản ghi liên quan chưa có hoặc đang được sử dụng.'],
      P2025: [404, 'Bản ghi không tồn tại hoặc trạng thái đã thay đổi.'],
      P2023: [400, 'Mã định danh không hợp lệ.'],
      P2034: [409, 'Dữ liệu đang được cập nhật. Vui lòng thử lại.'],
    } as const;
    const match = known[err.code as keyof typeof known];
    if (match) {
      res.status(match[0]).json({ status: match[0], detail: match[1] });
      return;
    }
  }
  if (err instanceof AppError) {
    res.status(err.status).json({
      type: `https://actvn-evoting.local/errors/${err.code.toLowerCase()}`,
      title: err.title,
      status: err.status,
      detail: err.message,
      instance: req.originalUrl,
      code: err.code,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      type: 'https://actvn-evoting.local/errors/validation_error',
      title: 'Dữ liệu đầu vào không hợp lệ',
      status: 400,
      detail: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      instance: req.originalUrl,
      code: 'VALIDATION_ERROR',
    });
    return;
  }

  res.status(500).json({
    type: 'https://actvn-evoting.local/errors/internal_error',
    title: 'Lỗi hệ thống',
    status: 500,
    detail: 'Đã xảy ra lỗi không mong muốn. Vui lòng thử lại sau.',
    instance: req.originalUrl,
    code: 'INTERNAL_ERROR',
  });
}
