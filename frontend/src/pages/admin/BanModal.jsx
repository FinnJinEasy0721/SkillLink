import { useEffect, useState } from "react";
import { Ban, Clock3, ShieldAlert } from "lucide-react";
import Modal from "../../components/Modal";
import { adminApi } from "../../api";
import { useToast } from "../../context/ToastContext";
import { BAN_CAPABILITY_VIEW } from "../../utils/enumMaps";
import { formatDateTime, Pill } from "./adminShared";

/** 把 Date 转成 datetime-local 输入框需要的本地字符串。 */
function toLocalInput(date) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

const QUICK_DURATIONS = [
  { label: "1 小时", hours: 1 },
  { label: "1 天", hours: 24 },
  { label: "7 天", hours: 24 * 7 },
  { label: "30 天", hours: 24 * 30 },
];

/**
 * 设置 / 修改账号功能限制。
 * 传入 user 时为「从用户详情进入」；不传时显示用户下拉，供封禁管理页新建。
 * current 为该账号当前生效限制（adminApi.userRestrictions 的返回结构）。
 */
export default function BanModal({ open, user = null, current = null, onClose, onDone }) {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [userId, setUserId] = useState("");
  const [capabilities, setCapabilities] = useState([]);
  const [expiresAt, setExpiresAt] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    setUserId(user?.id ?? "");
    const existing = current?.items ?? [];
    setCapabilities(existing.map((item) => item.capability));
    setExpiresAt(
      existing.find((item) => item.expiresAt)?.expiresAt
        ? toLocalInput(new Date(existing.find((item) => item.expiresAt).expiresAt))
        : ""
    );
    setReason(current?.reason ?? "");
    setError("");
    setSaving(false);

    if (!user) {
      adminApi
        .users({ page: 1, pageSize: 50 })
        .then((data) => setUsers(data?.items ?? []))
        .catch(() => setUsers([]));
    }
    return undefined;
  }, [open, user, current]);

  const toggleCapability = (key) => {
    setCapabilities((list) =>
      list.includes(key) ? list.filter((item) => item !== key) : [...list, key]
    );
    setError("");
  };

  const applyQuick = (hours) => {
    setExpiresAt(toLocalInput(new Date(Date.now() + hours * 3600 * 1000)));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!userId) return setError("请选择要限制的账号");
    if (capabilities.length === 0) return setError("请至少勾选一项要限制的功能");
    if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
      return setError("解除时间必须晚于当前时间");
    }

    setSaving(true);
    setError("");
    try {
      await adminApi.setBan({
        userId,
        capabilities,
        expiresAt: expiresAt || null,
        reason: reason.trim(),
      });
      showToast("功能限制已生效，用户下次操作即被拦截。", "success");
      onDone?.();
      onClose?.();
    } catch (requestError) {
      setError(requestError?.message ?? "设置失败，请稍后再试");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="sm" ariaLabel="设置账号功能限制" className="admin-confirm">
      <div className="admin-modal__head">
        <span className="admin-modal__warn is-brand">
          <ShieldAlert size={18} />
        </span>
        <h2>设置功能限制</h2>
        <p>
          按功能维度限制账号的写操作，不影响登录与浏览。
          {user ? ` 当前账号：@${user.account}` : ""}
        </p>
      </div>

      <form className="admin-modal__body" onSubmit={submit} noValidate>
        {!user && (
          <div className="field">
            <label htmlFor="ban-user">选择账号</label>
            <div className="input-wrap">
              <select
                id="ban-user"
                value={userId}
                onChange={(event) => setUserId(event.target.value)}
                className="admin-select"
              >
                <option value="">请选择用户</option>
                {users.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}（@{item.account}）
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {current?.restricted && (
          <div className="admin-modal__warn is-brand ban-modal__current">
            <Ban size={15} />
            该账号当前已受限，重新提交会覆盖原有设置；如需直接解除请点下方「解除限制」。
          </div>
        )}

        <div className="field">
          <label>限制哪些功能</label>
          <div className="ban-capabilities">
            {Object.entries(BAN_CAPABILITY_VIEW).map(([key, view]) => (
              <label key={key} className={`ban-capability ${capabilities.includes(key) ? "is-checked" : ""}`}>
                <input
                  type="checkbox"
                  checked={capabilities.includes(key)}
                  onChange={() => toggleCapability(key)}
                />
                <span>
                  <strong>{view.label}</strong>
                  <small>{view.hint}</small>
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="field">
          <label htmlFor="ban-expires">自动解除时间</label>
          <div className="input-wrap">
            <input
              id="ban-expires"
              type="datetime-local"
              value={expiresAt}
              onChange={(event) => setExpiresAt(event.target.value)}
            />
          </div>
          <div className="ban-quick">
            {QUICK_DURATIONS.map((item) => (
              <button key={item.hours} type="button" onClick={() => applyQuick(item.hours)}>
                {item.label}
              </button>
            ))}
            <button type="button" onClick={() => setExpiresAt("")}>
              永久
            </button>
          </div>
          <small className="ban-hint">
            <Clock3 size={12} />
            留空表示永久生效，需管理员手动解除；到期后自动恢复，不需要重启服务。
          </small>
        </div>

        <div className="field">
          <label htmlFor="ban-reason">限制原因（可选）</label>
          <div className="input-wrap">
            <input
              id="ban-reason"
              type="text"
              maxLength={200}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="会展示在给用户的站内通知里"
            />
          </div>
        </div>

        {error && <p className="field-error">{error}</p>}

        <div className="admin-modal__actions">
          {current?.restricted && userId && (
            <button
              type="button"
              className="btn btn--outline btn--md"
              disabled={saving}
              onClick={async () => {
                try {
                  await adminApi.liftBanByUser({ userId, note: "管理员在设置弹窗中解除" });
                  showToast("已解除该账号的功能限制。", "success");
                  onDone?.();
                  onClose?.();
                } catch (liftError) {
                  setError(liftError?.message ?? "解除失败，请稍后再试");
                }
              }}
            >
              解除限制
            </button>
          )}
          <button type="button" className="btn btn--outline btn--md" onClick={onClose} disabled={saving}>
            取消
          </button>
          <button type="submit" className="btn btn--primary btn--md" disabled={saving}>
            {saving ? "正在保存…" : "保存设置"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
