import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { adminApi, adminTokenStore, isOfflineError } from "../api";

/**
 * 管理后台登录态。
 *
 * 与学生端 AuthContext 完全分开：令牌存在 skilllink_admin_token，
 * 刷新页面后用 /admin/auth/me 回验一次，避免本地残留一个已过期的令牌。
 */
const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [restoring, setRestoring] = useState(() => Boolean(adminTokenStore.get()));

  useEffect(() => {
    if (!adminTokenStore.get()) return undefined;

    let active = true;
    adminApi
      .me()
      .then((data) => {
        if (active) setAdmin(data);
      })
      .catch((error) => {
        if (!active) return;
        setAdmin(null);
        // 网络问题不清令牌，等下次刷新再试；只有后端明确否定了这枚令牌才清
        if (!isOfflineError(error)) adminTokenStore.clear();
      })
      .finally(() => {
        if (active) setRestoring(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (account, password) => {
    const data = await adminApi.login({ account, password });
    adminTokenStore.set(data.accessToken);
    setAdmin(data.admin);
    return data.admin;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (adminTokenStore.get()) await adminApi.logout();
    } catch {
      // 服务端撤销失败也要清本地，避免卡在登录态
    }
    adminTokenStore.clear();
    setAdmin(null);
  }, []);

  const value = useMemo(
    () => ({ admin, isLoggedIn: Boolean(admin), restoring, login, logout }),
    [admin, restoring, login, logout]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error("useAdminAuth must be used within AdminAuthProvider");
  }
  return context;
}
