export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

function getCookie(name: string): string | null {
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

async function parseErrorResponse(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as {
      detail?: string;
      title?: string;
      code?: string;
    };
    return new ApiError(
      res.status,
      body.code ?? 'API_ERROR',
      body.detail ?? body.title ?? `Lỗi hệ thống (${res.status}).`,
    );
  } catch {
    return new ApiError(
      res.status,
      'API_ERROR',
      `Yêu cầu thất bại với mã trạng thái ${res.status}.`,
    );
  }
}

/**
 * Client HTTP cho API chính (/api/v1/*):
 * - Gửi cookie phiên HttpOnly (credentials: 'include')
 * - Tự động đính kèm X-CSRF-Token cho thao tác ghi
 * - Tự động xử lý hết phiên đăng nhập (401)
 */
export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const headers = new Headers(options.headers);

  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (MUTATING_METHODS.has(method)) {
    const csrfToken = getCookie('csrf_token');
    if (csrfToken) {
      headers.set('X-CSRF-Token', csrfToken);
    }
  }

  const res = await fetch(path, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    if (res.status === 401 && !path.includes('/auth/login') && !path.includes('/auth/me')) {
      unauthorizedHandler?.();
    }
    throw await parseErrorResponse(res);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

/**
 * Client HTTP cho cổng nộp phiếu ẩn danh (/cast/v1/*):
 * - TUYỆT ĐỐI KHÔNG gửi cookie phiên (credentials: 'omit')
 */
export async function castFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'omit',
  });

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  return (await res.json()) as T;
}
