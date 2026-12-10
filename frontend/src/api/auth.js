import http from "./http.js";

/**
 * 注册：成功后与登录同构，返回 { accessToken, tokenType, expiresIn, user }。
 * agreementVersion 是用户勾选同意的协议版本号（如 2026-12-08/v1.0），后端会记进用户记录。
 */
export function register({ account, name, password, school, major, agreementVersion }) {
  return http.post(
    "/auth/register",
    { account, name, password, school, major, agreementVersion },
    { auth: false }
  );
}

/** 登录：成功后返回 { accessToken, tokenType, expiresIn, user }。 */
export function login({ account, password }) {
  return http.post("/auth/login", { account, password }, { auth: false });
}

/** 当前登录用户，用于刷新页面后恢复登录态。 */
export function me() {
  return http.get("/auth/me");
}

/** 退出登录：服务端会撤销当前 token。 */
export function logout() {
  return http.post("/auth/logout", {});
}

export default { register, login, me, logout };
