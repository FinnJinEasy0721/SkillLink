/**
 * 统一业务异常。
 * 错误码与 HTTP 状态码的对应关系集中在这里，controller / middleware 只关心抛出。
 */

export const ErrorCode = Object.freeze({
  OK: 0,
  BAD_REQUEST: 40000,
  UNAUTHORIZED: 40100,
  INVALID_CREDENTIALS: 40101,
  FORBIDDEN: 40300,
  ACCOUNT_RESTRICTED: 40301,
  NOT_FOUND: 40400,
  CONFLICT: 40900,
  DUPLICATE: 40901,
  ILLEGAL_STATE: 40902,
  VALIDATION_FAILED: 42200,
  TOO_MANY_REQUESTS: 42900,
  PAYLOAD_TOO_LARGE: 41300,
  INTERNAL_ERROR: 50000,
});

const DEFAULT_HTTP_STATUS = Object.freeze({
  [ErrorCode.BAD_REQUEST]: 400,
  [ErrorCode.UNAUTHORIZED]: 401,
  [ErrorCode.INVALID_CREDENTIALS]: 401,
  [ErrorCode.FORBIDDEN]: 403,
  [ErrorCode.ACCOUNT_RESTRICTED]: 403,
  [ErrorCode.NOT_FOUND]: 404,
  [ErrorCode.CONFLICT]: 409,
  [ErrorCode.DUPLICATE]: 409,
  [ErrorCode.ILLEGAL_STATE]: 409,
  [ErrorCode.VALIDATION_FAILED]: 422,
  [ErrorCode.TOO_MANY_REQUESTS]: 429,
  [ErrorCode.PAYLOAD_TOO_LARGE]: 413,
  [ErrorCode.INTERNAL_ERROR]: 500,
});

export class ApiError extends Error {
  constructor(code, message, options = {}) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = options.status ?? DEFAULT_HTTP_STATUS[code] ?? 500;
    this.details = options.details ?? null;
    this.expose = options.expose ?? code !== ErrorCode.INTERNAL_ERROR;
    Error.captureStackTrace?.(this, ApiError);
  }

  static badRequest(message = "请求参数不正确", details) {
    return new ApiError(ErrorCode.BAD_REQUEST, message, { details });
  }

  static unauthorized(message = "请先登录", details) {
    return new ApiError(ErrorCode.UNAUTHORIZED, message, { details });
  }

  static invalidCredentials(message = "账号或密码不正确") {
    return new ApiError(ErrorCode.INVALID_CREDENTIALS, message);
  }

  static forbidden(message = "没有权限执行该操作", details) {
    return new ApiError(ErrorCode.FORBIDDEN, message, { details });
  }

  /** 账号功能受限：与普通无权限区分，前端可据此弹出限制说明。 */
  static restricted(message = "账号功能受限，暂无法执行该操作", details) {
    return new ApiError(ErrorCode.ACCOUNT_RESTRICTED, message, { details });
  }

  static notFound(message = "资源不存在", details) {
    return new ApiError(ErrorCode.NOT_FOUND, message, { details });
  }

  static duplicate(message = "请勿重复操作", details) {
    return new ApiError(ErrorCode.DUPLICATE, message, { details });
  }

  static illegalState(message = "当前状态不允许该操作", details) {
    return new ApiError(ErrorCode.ILLEGAL_STATE, message, { details });
  }

  static validation(message = "业务校验失败", details) {
    return new ApiError(ErrorCode.VALIDATION_FAILED, message, { details });
  }

  static internal(message = "服务开小差了，请稍后再试", details) {
    return new ApiError(ErrorCode.INTERNAL_ERROR, message, { details, expose: false });
  }
}

export default ApiError;
