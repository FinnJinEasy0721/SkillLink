import { useEffect } from "react";
import { AlertTriangle, Inbox, Loader2, RefreshCw } from "lucide-react";
import Modal from "../../components/Modal";

/**
 * 后台页面共用的小件：标题、空态、状态标、确认弹窗。
 * 只处理展示，不碰接口 —— 各页面的数据加载逻辑留在页面自己身上。
 */

function pad(value) {
  return String(value).padStart(2, "0");
}

/** 后台看的是精确时间，不用首页那套"几分钟前"。 */
export function formatDateTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function formatDate(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 统一改浏览器标题，离开时还原。 */
export function useAdminTitle(title) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} · SkillLink 管理后台`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}

export function AdminHead({ title, lead, actions }) {
  return (
    <div className="admin-page__head">
      <div>
        <h1>{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
      {actions && <div className="admin-page__actions">{actions}</div>}
    </div>
  );
}

export function AdminEmpty({ icon: Icon = Inbox, title = "暂无数据", desc }) {
  return (
    <div className="admin-empty">
      <span className="admin-empty__icon">
        <Icon size={22} />
      </span>
      <strong>{title}</strong>
      {desc && <p>{desc}</p>}
    </div>
  );
}

export function AdminLoading({ label = "正在加载…" }) {
  return (
    <div className="admin-loading" role="status" aria-live="polite">
      <Loader2 size={18} className="admin-loading__spin" />
      {label}
    </div>
  );
}

export function AdminError({ message, onRetry }) {
  return (
    <div className="admin-error" role="alert">
      <AlertTriangle size={18} />
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="admin-error__retry" onClick={onRetry}>
          <RefreshCw size={14} />
          重试
        </button>
      )}
    </div>
  );
}

const PILL_TONES = {
  ok: "is-ok",
  brand: "is-brand",
  warn: "is-warn",
  bad: "is-bad",
  off: "is-off",
  violet: "is-violet",
};

export function Pill({ tone = "off", children }) {
  return <span className={`admin-pill ${PILL_TONES[tone] ?? PILL_TONES.off}`}>{children}</span>;
}

/** 操作日志里的动作枚举 -> 中文与颜色。后端只存枚举，文案在这里定。 */
export const ADMIN_ACTION_VIEW = {
  ADMIN_LOGIN: { label: "登录后台", tone: "brand" },
  ADMIN_PASSWORD_CHANGE: { label: "修改管理员密码", tone: "warn" },
  USER_PASSWORD_RESET: { label: "重置用户密码", tone: "warn" },
  USER_PURGE: { label: "彻底删除账号", tone: "bad" },
  USER_CONTENT_PURGE: { label: "清空用户内容", tone: "bad" },
  CONTENT_DELETE: { label: "删除内容", tone: "bad" },
  REVIEW_DELETE: { label: "删除评价", tone: "bad" },
  REPORT_RESOLVE: { label: "处理举报", tone: "warn" },
  REPORT_TARGET_REMOVE: { label: "下架被举报内容", tone: "bad" },
  USER_BAN_SET: { label: "设置功能限制", tone: "warn" },
  USER_BAN_LIFT: { label: "解除功能限制", tone: "ok" },
};

export const TARGET_TYPE_LABEL = {
  USER: "用户",
  SKILL: "技能",
  DEMAND: "需求",
  PROJECT: "项目",
  REVIEW: "评价",
  PROFILE: "主页资料",
  MESSAGE: "私信",
  REPORT: "举报",
  BAN: "功能限制",
  ADMIN: "管理员",
};

export function actionView(action) {
  return ADMIN_ACTION_VIEW[action] ?? { label: action ?? "未知操作", tone: "off" };
}

/**
 * 高危操作确认框。
 * 弹窗只负责"确认"，真正的删除请求由调用方发起；
 * confirmDisabled 让页面自己决定条件（例如必须把账号名打对）。
 */
export function ConfirmModal({
  open,
  title,
  lead,
  children,
  confirmLabel = "确认删除",
  confirmDisabled = false,
  saving = false,
  onConfirm,
  onClose,
}) {
  return (
    <Modal open={open} onClose={onClose} size="sm" ariaLabel={title} className="admin-confirm">
      <div className="admin-modal__head">
        <span className="admin-modal__warn">
          <AlertTriangle size={18} />
        </span>
        <h2>{title}</h2>
        {lead && <p>{lead}</p>}
      </div>

      {children && <div className="admin-modal__body">{children}</div>}

      <div className="admin-modal__actions">
        <button type="button" className="btn btn--outline btn--md" onClick={onClose} disabled={saving}>
          取消
        </button>
        <button
          type="button"
          className="btn btn--danger btn--md"
          onClick={onConfirm}
          disabled={saving || confirmDisabled}
        >
          {saving ? (
            <>
              <Loader2 size={15} className="admin-loading__spin" />
              正在处理…
            </>
          ) : (
            confirmLabel
          )}
        </button>
      </div>
    </Modal>
  );
}

export default {
  AdminHead,
  AdminEmpty,
  AdminLoading,
  AdminError,
  Pill,
  ConfirmModal,
  formatDateTime,
  formatDate,
  useAdminTitle,
};
