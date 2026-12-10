import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";
import Logo from "../../components/Logo";
import { useAdminAuth } from "../../context/AdminAuthContext";

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { login, isLoggedIn } = useAdminAuth();
  const [account, setAccount] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "管理后台登录 · SkillLink";
    return () => {
      document.title = "SkillLink · 让技能遇见更多可能";
    };
  }, []);

  // 已登录直接进后台，避免重复登录
  useEffect(() => {
    if (isLoggedIn) navigate("/admin", { replace: true });
  }, [isLoggedIn, navigate]);

  const submit = async (event) => {
    event.preventDefault();
    if (loading) return;
    if (!account.trim() || !password) {
      setError("请输入管理员账号和密码");
      return;
    }

    setError("");
    setLoading(true);
    try {
      await login(account.trim(), password);
      navigate("/admin", { replace: true });
    } catch (loginError) {
      setLoading(false);
      setError(loginError?.message || "登录失败，请稍后再试");
    }
  };

  return (
    <div className="admin-login">
      <div className="admin-login__glow" aria-hidden="true" />

      <div className="admin-login__card">
        <div className="admin-login__brand">
          <Logo size={28} />
          <span className="admin-login__badge">
            <ShieldCheck size={13} />
            管理后台
          </span>
        </div>

        <h1 className="admin-login__title">管理员登录</h1>
        <p className="admin-login__lead">
          后台可以删除账号与内容，操作会写入日志。请勿在公共设备上保持登录。
        </p>

        <form className="admin-login__form" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="admin-account">管理员账号</label>
            <div className="input-wrap">
              <UserRound size={18} className="input-wrap__icon" aria-hidden="true" />
              <input
                id="admin-account"
                name="account"
                type="text"
                value={account}
                onChange={(event) => {
                  setAccount(event.target.value);
                  if (error) setError("");
                }}
                placeholder="请输入管理员账号"
                autoComplete="username"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="admin-password">密码</label>
            <div className="input-wrap">
              <LockKeyhole size={18} className="input-wrap__icon" aria-hidden="true" />
              <input
                id="admin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (error) setError("");
                }}
                placeholder="请输入密码"
                autoComplete="current-password"
              />
              <button
                type="button"
                className="input-wrap__action"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "隐藏密码" : "显示密码"}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && (
            <div className="inline-alert inline-alert--error" role="alert">
              <AlertCircle size={17} />
              <span>{error}</span>
            </div>
          )}

          <button type="submit" className="btn btn--primary btn--lg admin-login__submit" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner" aria-hidden="true" />
                正在验证…
              </>
            ) : (
              <>
                进入后台
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <p className="admin-login__foot">
          学生账号无法登录此处，
          <Link to="/">返回 SkillLink 首页</Link>
        </p>
      </div>
    </div>
  );
}
