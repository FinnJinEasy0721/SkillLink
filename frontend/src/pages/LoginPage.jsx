import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import Logo from "../components/Logo";
import Avatar from "../components/Avatar";
import CampusScene from "../components/CampusScene";
import LegalModal from "../components/LegalModal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const REMEMBER_KEY = "skilllink_remembered_account";
// 演示账号不再提供显式按钮，改为连续点击标题「欢迎回来」触发的隐藏入口
const DEMO_CLICK_TARGET = 5;
const DEMO_CLICK_RESET_MS = 2000;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { showToast } = useToast();
  const [account, setAccount] = useState(() => window.localStorage.getItem(REMEMBER_KEY) ?? "");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(Boolean(account));
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState({});
  const [notice] = useState(location.state?.notice ?? "");
  // 正在阅读的协议：null 表示弹窗关闭，"terms" / "privacy" 表示打开的是哪一份
  const [legalDoc, setLegalDoc] = useState(null);
  // 标题连点计数（隐藏入口）：达到 5 次填入演示账号，超时未点则清零
  const demoClickRef = useRef(0);
  const demoClickTimerRef = useRef(null);

  useEffect(() => {
    document.title = "登录 · SkillLink";
    return () => {
      document.title = "SkillLink · 让技能遇见更多可能";
    };
  }, []);

  useEffect(() => () => window.clearTimeout(demoClickTimerRef.current), []);

  const fillDemo = () => {
    setAccount("student001");
    setPassword("123456");
    setRemember(true);
    setErrors({});
  };

  // 连续点击「欢迎回来」5 次：填入演示账号并给出一次提示
  const handleHeadingClick = () => {
    window.clearTimeout(demoClickTimerRef.current);
    demoClickRef.current += 1;

    if (demoClickRef.current >= DEMO_CLICK_TARGET) {
      demoClickRef.current = 0;
      fillDemo();
      showToast("演示账号已填入，直接点击登录即可体验。", "info");
      return;
    }

    demoClickTimerRef.current = window.setTimeout(() => {
      demoClickRef.current = 0;
    }, DEMO_CLICK_RESET_MS);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (loading) return;

    const nextErrors = {};
    if (!account.trim()) nextErrors.account = "请输入学号或用户名";
    if (!password) nextErrors.password = "请输入密码";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      const result = await login(account.trim(), password);

      if (remember) {
        window.localStorage.setItem(REMEMBER_KEY, account.trim());
      } else {
        window.localStorage.removeItem(REMEMBER_KEY);
      }

      setSuccess(true);
      showToast(
        result?.offline
          ? "登录成功（离线演示模式）：未连接后端服务，数据来自本地演示。"
          : "登录成功，欢迎回到 SkillLink。",
        result?.offline ? "info" : "success"
      );
      await new Promise((resolve) => window.setTimeout(resolve, 480));
      navigate("/", { replace: true });
    } catch (error) {
      setLoading(false);
      setErrors({ form: error?.message || "登录失败，请稍后再试。" });
    }
  };

  return (
    <div className="auth-page">
      <aside className="auth-brand">
        <div className="auth-brand__top">
          <Logo size={32} />
        </div>

        <div className="auth-brand__copy">
          <span className="auth-brand__badge">
            <Sparkles size={14} />
            校园技能互助社区
          </span>
          <h1>
            让技能
            <br />
            <span>连接彼此。</span>
          </h1>
          <p>
            在这里展示你的技能，找到志同道合的伙伴，
            让每一次交流都创造新的可能。
          </p>
          <div className="auth-trust">
            <div className="avatar-stack" aria-hidden="true">
              <Avatar variant="mia" size={28} decorative />
              <Avatar variant="ajie" size={28} decorative />
              <Avatar variant="zhou" size={28} decorative />
            </div>
            <span><strong>2,800+</strong> 同学已经在这里相遇</span>
          </div>
        </div>

        <div className="auth-brand__art">
          <CampusScene variant="auth" />
        </div>

        <p className="auth-brand__quote">
          “一份技能，可能刚好是另一个人正在寻找的答案。”
        </p>
      </aside>

      <main className="auth-panel">
        <div className="auth-panel__inner">
          <div className="auth-mobile-logo">
            <Logo size={30} />
          </div>

          <header className="auth-heading">
            <span className="auth-heading__eyebrow">WELCOME BACK</span>
            <h2 className="auth-heading__title" onClick={handleHeadingClick}>
              欢迎回来
            </h2>
            <p>登录 SkillLink，开启你的技能探索之旅。</p>
          </header>

          {notice && (
            <div className="inline-alert inline-alert--info">
              <Info size={17} />
              <span>{notice}</span>
            </div>
          )}

          <form className="login-form" onSubmit={submit} noValidate>
            <div className={`field ${errors.account ? "has-error" : ""}`}>
              <label htmlFor="account">账号</label>
              <div className="input-wrap">
                <UserRound size={18} className="input-wrap__icon" aria-hidden="true" />
                <input
                  id="account"
                  name="account"
                  type="text"
                  value={account}
                  onChange={(event) => {
                    setAccount(event.target.value);
                    if (errors.account || errors.form) {
                      setErrors((current) => ({ ...current, account: undefined, form: undefined }));
                    }
                  }}
                  placeholder="请输入学号或用户名"
                  autoComplete="username"
                  aria-invalid={Boolean(errors.account)}
                  aria-describedby={errors.account ? "account-error" : undefined}
                />
              </div>
              {errors.account && (
                <span className="field-error" id="account-error">
                  <AlertCircle size={13} />
                  {errors.account}
                </span>
              )}
            </div>

            <div className={`field ${errors.password ? "has-error" : ""}`}>
              <label htmlFor="password">密码</label>
              <div className="input-wrap">
                <LockKeyhole size={18} className="input-wrap__icon" aria-hidden="true" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (errors.password || errors.form) {
                      setErrors((current) => ({ ...current, password: undefined, form: undefined }));
                    }
                  }}
                  placeholder="请输入密码"
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "password-error" : undefined}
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
              {errors.password && (
                <span className="field-error" id="password-error">
                  <AlertCircle size={13} />
                  {errors.password}
                </span>
              )}
            </div>

            <div className="login-options">
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />
                <span className="checkbox__box" aria-hidden="true">
                  <svg viewBox="0 0 12 12" fill="none">
                    <path d="m2.5 6 2.2 2.2 4.8-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                记住我
              </label>
              <button
                type="button"
                className="text-link"
                onClick={() => showToast("找回密码功能将在后续版本开放。", "info")}
              >
                忘记密码？
              </button>
            </div>

            {errors.form && (
              <div className="inline-alert inline-alert--error" role="alert">
                <AlertCircle size={17} />
                <span>{errors.form}</span>
              </div>
            )}

            <button
              type="submit"
              className={`btn btn--primary btn--lg login-submit ${success ? "is-success" : ""}`}
              disabled={loading || success}
            >
              {loading && !success ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  正在登录…
                </>
              ) : success ? (
                <>
                  <ShieldCheck size={19} />
                  登录成功，正在进入…
                </>
              ) : (
                <>
                  登录
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <p className="auth-switch">
            还没有账号？
            <Link to="/register">立即注册</Link>
          </p>

          <div className="auth-legal">
            <ShieldCheck size={14} />
            <span>
              登录即表示你同意
              <button
                type="button"
                className="legal-inline-link"
                onClick={() => setLegalDoc("terms")}
              >
                《用户协议》
              </button>
              和
              <button
                type="button"
                className="legal-inline-link"
                onClick={() => setLegalDoc("privacy")}
              >
                《隐私政策》
              </button>
            </span>
          </div>
        </div>
      </main>

      <LegalModal
        open={Boolean(legalDoc)}
        doc={legalDoc ?? "terms"}
        onClose={() => setLegalDoc(null)}
      />
    </div>
  );
}
