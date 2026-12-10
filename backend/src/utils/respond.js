import { ErrorCode } from "./ApiError.js";

/**
 * 统一响应体：{ code, message, data, requestId }
 * 所有 controller 通过这里输出，避免各处手写结构。
 */
export function success(res, data = null, message = "ok") {
  return res.status(200).json({
    code: ErrorCode.OK,
    message,
    data,
    requestId: res.locals.requestId ?? null,
  });
}

export function created(res, data = null, message = "created") {
  return res.status(201).json({
    code: ErrorCode.OK,
    message,
    data,
    requestId: res.locals.requestId ?? null,
  });
}

export function failure(res, { code, message, status = 500, details = null }) {
  return res.status(status).json({
    code,
    message,
    data: details ? { details } : null,
    requestId: res.locals.requestId ?? null,
  });
}

export default { success, created, failure };
