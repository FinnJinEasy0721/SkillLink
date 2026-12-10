import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Files,
  Flag,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import Logo from "../../components/Logo";
import Modal from "../../components/Modal";
import { adminApi } from "../../api";
import { useAdminAuth } from "../../context/AdminAuthContext";
import { useToast } from "../../context/ToastContext";

const NAV = [
  { to: "/admin", label: "概览", icon: LayoutDashboard, end: true },
  { to: "/admin/users", label: "用户管理", icon: Users },
  { to: "/admin/content", label: "内容管理", icon: Files },
  { to: "/admin/reports", label: "举报管理", icon: Flag },
  { to: "/admin/bans", label: "功能限制", icon: ShieldAlert },
  { to: "/admin/logs", label: "操作日志", icon: ScrollText },
];

/** 修改管理员密码的弹窗，放在布局里所有页面都能唤起。 */
function PasswordModal({ open, onClose }) {
  const { showToast } = useToast();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
      setError("");
      setSaving(false);
    }
  }, [open]);

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;

    if (!form.currentPassword) return setError("请输入当前密码");
    if (form.newPassword.length < 8) return setError("新密码至少 8 个字符");
    if (form.newPassword !== form.confirm) return setError("两次输入的新密码不一致");

    setSaving(true);
    try {
      await adminApi.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      showToast("管理员密码已更新。", "success");
      onClose();
    } catch (changeError) {
      setError(changeError?.message ?? "修改失败，请稍后再试");
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="sm" ariaLabel="修改管理员密码" className="admin-pwd-modal">
      <div className="admin-modal__head">
        <h2>修改密码</h2>
        <p>后台是高危入口，建议使用与其他平台不同的密码，至少 8 位。</p>
      </div>

      <form className="admin-modal__body" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="pwd-current">当前密码</label>
          <div className="input-wrap">
            <input
              id="pwd-current"
              type="password"
              value={form.currentPassword}
              onChange={(event) => setForm((c) => ({ ...c, currentPassword: event.target.value }))}
              placeholder="请输入当前密码"
              autoComplete="current-password"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="pwd-new">新密码</label>
          <div className="input-wrap">
            <input
              id="pwd-new"
              type="password"
              value={form.newPassword}
              onChange={(event) => setForm((c) => ({ ...c, newPassword: event.target.value }))}
              placeholder="8-64 位字符"
              autoComplete="new-password"
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="pwd-confirm">确认新密码</label>
          <div className="input-wrap">
            <input
              id="pwd-confirm"
              type="password"
              value={form.confirm}
              onChange={(event) => setForm((c) => ({ ...c, confirm: event.target.value }))}
              placeholder="再次输入新密码"
              autoComplete="new-password"
            />
          </div>
        </div>

        {error && (
          <div className="inline-alert inline-alert--error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <div className="admin-modal__actions">
          <button type="button" className="btn btn--outline btn--md" onClick={onClose} disabled={saving}>
            取消
          </button>
          <button type="submit" className="btn btn--primary btn--md" disabled={saving}>
            {saving ? "正在保存…" : "保存新密码"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminLayout() {
  const { isLoggedIn, restoring, admin, logout } = useAdminAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  // 切页面时收起移动端侧栏
  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  if (restoring) {
    return (
      <div className="admin-boot">
        <span className="spinner" aria-hidden="true" />
        正在验证管理员身份…
      </div>
    );
  }

  if (!isLoggedIn) {
    return <Navigate to="/admin/login" replace />;
  }

  const handleLogout = async () => {
    await logout();
    showToast("已退出管理后台。", "info");
    navigate("/admin/login", { replace: true });
  };

  return (
    <div className="admin-shell">
      <aside className={`admin-side ${menuOpen ? "is-open" : ""}`}>
        <div className="admin-side__brand">
          <Logo size={26} />
          <span>管理后台</span>
          <button
            type="button"
            className="admin-side__close"
            onClick={() => setMenuOpen(false)}
            aria-label="收起菜单"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="admin-side__nav" aria-label="后台导航">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `admin-nav ${isActive ? "is-active" : ""}`.trim()}
              >
                <Icon size={17} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="admin-side__foot">
          <div className="admin-side__identity">
            <ShieldCheck size={15} />
            <div>
              <strong>{admin?.name ?? "管理员"}</strong>
              <small>{admin?.account}</small>
            </div>
          </div>
          <div className="admin-side__actions">
            <button type="button" onClick={() => setPasswordOpen(true)} title="修改密码">
              <KeyRound size={15} />
              改密码
            </button>
            <button type="button" onClick={handleLogout} className="is-danger" title="退出登录">
              <LogOut size={15} />
              退出
            </button>
          </div>
          <Link to="/" className="admin-side__back">
            返回主站
          </Link>
        </div>
      </aside>

      {menuOpen && (
        <button
          type="button"
          className="admin-scrim"
          onClick={() => setMenuOpen(false)}
          aria-label="关闭菜单"
        />
      )}

      <div className="admin-body">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-topbar__menu"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="打开菜单"
          >
            <Menu size={20} />
          </button>
          <span className="admin-topbar__title">SkillLink 管理后台</span>
        </header>

        <main className="admin-main">
          <Outlet />
        </main>
      </div>

      <PasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
