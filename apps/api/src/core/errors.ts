export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly title: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(400, 'VALIDATION_ERROR', 'Dữ liệu đầu vào không hợp lệ', message);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.') {
    super(401, 'UNAUTHORIZED', 'Chưa xác thực', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Bạn không có quyền thực hiện thao tác này.') {
    super(403, 'FORBIDDEN', 'Không có quyền truy cập', message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Không tìm thấy tài nguyên yêu cầu.') {
    super(404, 'NOT_FOUND', 'Không tìm thấy', message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, 'CONFLICT', 'Xung đột dữ liệu', message);
  }
}
