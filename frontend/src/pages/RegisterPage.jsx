import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  GraduationCap,
  IdCard,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import Logo from "../components/Logo";
import LegalModal from "../components/LegalModal";
import { LEGAL_VERSION_TAG } from "../content/legal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const ACCOUNT_PATTERN = /^[a-zA-Z0-9_]{4,20}$/;

/** 前端先做一轮校验，减少无效请求；后端仍会再校验一次。 */
function validate(form) {
  const errors = {};
  const account = form.account.trim();
  const name = form.name.trim();

  if (!account) errors.account = "请输入学号或用户名";
  else if (!ACCOUNT_PATTERN.test(account)) errors.account = "账号需为 4-20 位字母、数字或下划线";

  if (!name) errors.name = "请输入昵称";
  else if (name.length < 2 || name.length > 20) errors.name = "昵称需 2-20 个字符";

  if (form.school.trim().length > 40) errors.school = "学校名称不能超过 40 个字符";
  if (form.major.trim().length > 40) errors.major = "专业名称不能超过 40 个字符";

  if (!form.password) errors.password = "请输入密码";
  else if (form.password.length < 6 || form.password.length > 32) errors.password = "密码需 6-32 个字符";

  if (!form.confirmPassword) errors.confirmPassword = "请再次输入密码";
  else if (form.confirmPassword !== form.password) errors.confirmPassword = "两次输入的密码不一致";

  if (!form.agreed) errors.agreed = "请先阅读并同意用户协议与隐私政策";

  return errors;
}

const FIELDS = [
  {
    key: "account",
    label: "账号",
    icon: IdCard,
    placeholder: "学号或用户名，4-20 位",
    autoComplete: "username",
  },
  {
    key: "name",
    label: "昵称",
    icon: UserRound,
    placeholder: "同学们怎么称呼你",
    autoComplete: "nickname",
  },
  {
    key: "school",
    label: "学校（选填）",
    icon: Building2,
    placeholder: "例如：示例大学",
    autoComplete: "organization",
  },
  {
    key: "major",
    label: "专业（选填）",
    icon: GraduationCap,
    placeholder: "例如：软件工程",
    autoComplete: "organization-title",
  },
];

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    account: "",
    name: "",
    school: "",
    major: "",
    password: "",
    confirmPassword: "",
    agreed: false,
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // 正在阅读的协议：null 表示弹窗关闭，"terms" / "privacy" 表示打开的是哪一份
  const [legalDoc, setLegalDoc] = useState(null);

  useEffect(() => {
    document.title = "注册 · SkillLink";
    return () => {
      document.title = "SkillLink · 让技能遇见更多可能";
    };
  }, []);

  const updateField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key] || errors.form) {
      setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (loading) return;

    const nextErrors = validate(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      await register({
        account: form.account.trim(),
        name: form.name.trim(),
        password: form.password,
        school: form.school.trim(),
        major: form.major.trim(),
        agreementVersion: LEGAL_VERSION_TAG,
      });
      showToast("注册成功，欢迎加入 SkillLink。", "success");
      await new Promise((resolve) => window.setTimeout(resolve, 420));
      navigate("/", { replace: true });
    } catch (error) {
      setLoading(false);
      // 后端把字段级原因放在 details 里；有就落到对应输入框，没有就整表提示
      const details = error?.details && typeof error.details === "object" ? error.details : null;
      const fieldErrors = details
        ? Object.fromEntries(
            Object.entries(details).filter(([key]) => key in form)
          )
        : {};

      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      } else {
        setErrors({ form: error?.message || "注册失败，请稍后再试。" });
      }
    }
  };

  return (
    <div className="register-page">
      <header className="register-header container">
        <Link to="/" className="brand-button" aria-label="SkillLink 首页">
          <Logo size={30} />
        </Link>
        <Link to="/login" className="register-header__back">
          <ArrowLeft size={16} />
          已有账号，去登录
        </Link>
      </header>

      <main className="register-main">
        <span className="register-blob register-blob--one" aria-hidden="true" />
        <span className="register-blob register-blob--two" aria-hidden="true" />

        <div className="register-card register-card--form">
          <span className="register-icon">
            <Sparkles size={28} />
          </span>
          <span className="register-kicker">JOIN SKILLLINK</span>
          <h1>创建你的 SkillLink 账号</h1>
          <p className="register-lead">
            注册后即可发布技能、收藏感兴趣的作品，并和其他同学发起合作。
          </p>

          <form className="register-form" onSubmit={submit} noValidate>
            <div className="register-form__grid">
              {FIELDS.map((field) => {
                const Icon = field.icon;
                return (
                  <div
                    className={`field ${errors[field.key] ? "has-error" : ""}`}
                    key={field.key}
                  >
                    <label htmlFor={`register-${field.key}`}>{field.label}</label>
                    <div className="input-wrap">
                      <Icon size={18} className="input-wrap__icon" aria-hidden="true" />
                      <input
                        id={`register-${field.key}`}
                        name={field.key}
                        type="text"
                        value={form[field.key]}
                        onChange={(event) => updateField(field.key, event.target.value)}
                        placeholder={field.placeholder}
                        autoComplete={field.autoComplete}
                        aria-invalid={Boolean(errors[field.key])}
                        aria-describedby={errors[field.key] ? `${field.key}-error` : undefined}
                      />
                    </div>
                    {errors[field.key] && (
                      <span className="field-error" id={`${field.key}-error`}>
                        <AlertCircle size={13} />
                        {errors[field.key]}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="register-form__grid">
              <div className={`field ${errors.password ? "has-error" : ""}`}>
                <label htmlFor="register-password">密码</label>
                <div className="input-wrap">
                  <LockKeyhole size={18} className="input-wrap__icon" aria-hidden="true" />
                  <input
                    id="register-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(event) => updateField("password", event.target.value)}
                    placeholder="6-32 位字符"
                    autoComplete="new-password"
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

              <div className={`field ${errors.confirmPassword ? "has-error" : ""}`}>
                <label htmlFor="register-confirmPassword">确认密码</label>
                <div className="input-wrap">
                  <LockKeyhole size={18} className="input-wrap__icon" aria-hidden="true" />
                  <input
                    id="register-confirmPassword"
                    name="confirmPassword"
                    type={showPassword ? "text" : "password"}
                    value={form.confirmPassword}
                    onChange={(event) => updateField("confirmPassword", event.target.value)}
                    placeholder="再次输入密码"
                    autoComplete="new-password"
                    aria-invalid={Boolean(errors.confirmPassword)}
                    aria-describedby={
                      errors.confirmPassword ? "confirm-password-error" : undefined
                    }
                  />
                </div>
                {errors.confirmPassword && (
                  <span className="field-error" id="confirm-password-error">
                    <AlertCircle size={13} />
                    {errors.confirmPassword}
                  </span>
                )}
              </div>
            </div>

            {/* 勾选框与两份协议的链接拆开：按钮放在 label 里会被 label 转发点击，
                导致点「用户协议」顺带把勾选状态切掉 */}
            <div className="register-consent">
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={form.agreed}
                  onChange={(event) => updateField("agreed", event.target.checked)}
                />
                <span className="checkbox__box" aria-hidden="true">
                  <svg viewBox="0 0 12 12" fill="none">
                    <path
                      d="m2.5 6 2.2 2.2 4.8-5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                我已阅读并同意
              </label>
              <button
                type="button"
                className="legal-inline-link"
                onClick={() => setLegalDoc("terms")}
              >
                《用户协议》
              </button>
              <span className="register-consent__joiner">和</span>
              <button
                type="button"
                className="legal-inline-link"
                onClick={() => setLegalDoc("privacy")}
              >
                《隐私政策》
              </button>
            </div>
            {errors.agreed && (
              <span className="field-error register-consent__error">
                <AlertCircle size={13} />
                {errors.agreed}
              </span>
            )}

            {errors.form && (
              <div className="inline-alert inline-alert--error" role="alert">
                <AlertCircle size={17} />
                <span>{errors.form}</span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn--primary btn--lg register-form__submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner" aria-hidden="true" />
                  正在创建账号…
                </>
              ) : (
                <>
                  注册并进入
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <p className="register-legal">
            <ShieldCheck size={14} />
            <span>账号仅用于校园技能互助，我们不会向第三方公开你的学号</span>
          </p>

          <p className="register-note">
            已有账号？
            <Link to="/login">直接登录</Link>
          </p>
        </div>
      </main>

      <footer className="register-footer">
        <span>© 2026 SkillLink · 校园技能互助平台</span>
        <span>让技能连接彼此，让合作创造更多可能。</span>
      </footer>

      <LegalModal
        open={Boolean(legalDoc)}
        doc={legalDoc ?? "terms"}
        onClose={() => setLegalDoc(null)}
      />
    </div>
  );
}
