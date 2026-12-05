import rateLimit from 'express-rate-limit';

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    type: 'https://actvn-evoting.local/errors/too_many_requests',
    title: 'Quá nhiều lần thử đăng nhập',
    status: 429,
    detail: 'Vui lòng thử lại sau 15 phút.',
    code: 'TOO_MANY_REQUESTS',
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});
