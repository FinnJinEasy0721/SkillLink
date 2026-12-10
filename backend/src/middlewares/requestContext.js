import { createRequestId } from "../utils/ids.js";

/** 为每个请求生成 requestId，并写入响应头，便于日志与前端反馈对应。 */
export function requestContext(req, res, next) {
  const requestId = req.get("X-Request-Id") || createRequestId();
  res.locals.requestId = requestId;
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  const startedAt = process.hrtime.bigint();
  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    if (process.env.NODE_ENV !== "test") {
      console.log(
        `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(1)}ms ${requestId}`
      );
    }
  });

  next();
}

export default requestContext;
