/**
 * 包装 async controller，把 rejected promise 交给统一错误中间件。
 * Express 4 不会自动捕获 async 抛错。
 */
export function asyncHandler(handler) {
  return function wrapped(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export default asyncHandler;
