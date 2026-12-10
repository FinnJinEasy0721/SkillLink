import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi, isOfflineError, tokenStore, toAuthUser } from "../api";

const STORAGE_KEY = "skilllink_demo_user";
const DEMO_ACCOUNT = "student001";
const DEMO_PASSWORD = "123456";

const DEMO_USER = {
  account: DEMO_ACCOUNT,
  name: "小林同学",
  avatar: "lin",
  major: "计算机专业 · 大三",
  source: "mock",
};

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function persistUser(user) {
  try {
    if (user) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // localStorage 不可用时仅保持内存态
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  // "api" 表示登录态来自后端，"mock" 表示后端不可用时的本地演示态
  const [dataSource, setDataSource] = useState(() => (tokenStore.get() ? "api" : null));
  const [restoring, setRestoring] = useState(false);

  // 刷新页面后：有 token 就用 /auth/me 校验并刷新用户资料
  useEffect(() => {
    const token = tokenStore.get();
    if (!token) return undefined;

    let active = true;
    setRestoring(true);

    authApi
      .me()
      .then((dto) => {
        if (!active) return;
        const nextUser = toAuthUser(dto);
        persistUser(nextUser);
        setUser(nextUser);
        setDataSource("api");
      })
      .catch((error) => {
        if (!active) return;
        // 后端暂时连不上时保留本地登录态，避免刷页面就被登出
        if (isOfflineError(error)) {
          setDataSource("mock");
          return;
        }
        tokenStore.clear();
        persistUser(null);
        setUser(null);
        setDataSource(null);
      })
      .finally(() => {
        if (active) setRestoring(false);
      });

    return () => {
      active = false;
    };
  }, []);

  /**
   * 登录。成功后返回 { user, source }；source 为 "mock" 表示走了离线降级。
   * 账号密码错误等业务错误会原样抛出，由登录页展示 message。
   */
  const login = useCallback(async (account, password) => {
    try {
      const data = await authApi.login({ account, password });
      tokenStore.set(data.accessToken);
      const nextUser = toAuthUser(data.user);
      persistUser(nextUser);
      setUser(nextUser);
      setDataSource("api");
      return { user: nextUser, source: "api" };
    } catch (error) {
      if (!isOfflineError(error)) {
        throw error;
      }

      // 后端不可用：保留演示能力，仍按演示账号校验
      if (String(account ?? "").trim() !== DEMO_ACCOUNT || password !== DEMO_PASSWORD) {
        const fallback = new Error("账号或密码不正确，请检查后重试。");
        fallback.code = "INVALID_CREDENTIALS";
        throw fallback;
      }

      persistUser(DEMO_USER);
      setUser(DEMO_USER);
      setDataSource("mock");
      return { user: DEMO_USER, source: "mock", offline: true };
    }
  }, []);

  /**
   * 注册。后端注册成功即签发 token，因此注册后直接进入登录态。
   * 注册必须写库，连不上后端时不降级到本地演示账号。
   */
  const register = useCallback(
    async ({ account, name, password, school, major, agreementVersion }) => {
      try {
        const data = await authApi.register({
          account,
          name,
          password,
          school,
          major,
          agreementVersion,
        });
        tokenStore.set(data.accessToken);
        const nextUser = toAuthUser(data.user);
        persistUser(nextUser);
        setUser(nextUser);
        setDataSource("api");
        return { user: nextUser, source: "api" };
      } catch (error) {
        if (isOfflineError(error)) {
          const offline = new Error("无法连接后端服务，注册暂不可用，请稍后重试。");
          offline.code = "NETWORK_ERROR";
          throw offline;
        }
        throw error;
      }
    },
    []
  );

  /** 编辑资料成功后同步全局用户态（Header 昵称、头像等）。 */
  const updateUser = useCallback((patch) => {
    setUser((current) => {
      if (!current) return current;
      const next = { ...current, ...patch };
      persistUser(next);
      return next;
    });
  }, []);

  const logout = useCallback(async () => {
    try {
      if (tokenStore.get()) {
        await authApi.logout();
      }
    } catch {
      // 退出失败也要清本地态，避免卡在登录状态
    }
    tokenStore.clear();
    persistUser(null);
    setUser(null);
    setDataSource(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoggedIn: Boolean(user),
      dataSource,
      restoring,
      login,
      register,
      logout,
      updateUser,
    }),
    [user, dataSource, restoring, login, register, logout, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
