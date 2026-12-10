import { asyncHandler } from "../utils/asyncHandler.js";
import { created, success } from "../utils/respond.js";

export function createAuthController({ authService }) {
  return {
    register: asyncHandler(async (req, res) => {
      const data = await authService.register(req.body ?? {});
      created(res, data, "注册成功");
    }),

    login: asyncHandler(async (req, res) => {
      const data = await authService.login({
        account: req.body?.account,
        password: req.body?.password,
      });
      success(res, data, "登录成功");
    }),

    me: asyncHandler(async (req, res) => {
      const data = await authService.me(req.auth);
      success(res, data);
    }),

    logout: asyncHandler(async (req, res) => {
      const data = await authService.logout(req.auth);
      success(res, data, "已退出登录");
    }),
  };
}

export default createAuthController;
