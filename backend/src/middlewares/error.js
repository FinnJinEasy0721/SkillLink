import ApiError, { ErrorCode } from "../utils/ApiError.js";
import { failure } from "../utils/respond.js";
import config from "../config/index.js";

/** 未匹配到任何路由时统一返回 40400 结构。 */
export function notFoundHandler(req, res, next) {
  next(ApiError.notFound(`接口不存在：${req.method} ${req.originalUrl}`));
}

/** 全局错误出口：业务异常按 code/status 输出，未知异常隐藏堆栈。 */
export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ApiError) {
    if (!error.expose) {
      console.error(`[${req.requestId}] ${error.code}`, error);
    }
    failure(res, {
      code: error.code,
      message: error.message,
      status: error.status,
      details: error.details,
    });
    return;
  }

  if (error?.type === "entity.parse.failed") {
    failure(res, {
      code: ErrorCode.BAD_REQUEST,
      message: "请求体不是合法的 JSON",
      status: 400,
    });
    return;
  }

  console.error(`[${req.requestId}] 未捕获异常`, error);
  failure(res, {
    code: ErrorCode.INTERNAL_ERROR,
    message: config.isProduction ? "服务开小差了，请稍后再试" : `服务端错误：${error.message}`,
    status: 500,
  });
}

export default errorHandler;
