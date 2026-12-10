import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, CheckCircle2, Flag, ShieldAlert } from "lucide-react";
import Modal from "./Modal";
import { isOfflineError, reportApi } from "../api";
import { REPORT_REASON_VIEW, REPORT_TARGET_VIEW, viewOf } from "../utils/enumMaps";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const MAX_REASONS = 3;

/**
 * 举报弹窗：单选/多选理由 + 补充说明 + 提交。
 * 后端只存枚举，中文文案来自 enumMaps；提交后明确告知处理时限。
 */
export default function ReportModal({ open, target, onClose }) {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const { showToast } = useToast();

  const [reasons, setReasons] = useState([]);
  const [detail, setDetail] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    setReasons([]);
    setDetail("");
    setError("");
    setSaving(false);
    setDone(false);
  }, [open, target?.targetType, target?.targetId]);

  const toggleReason = (key) => {
    setReasons((current) => {
      if (current.includes(key)) return current.filter((item) => item !== key);
      if (current.length >= MAX_REASONS) {
        setError(`最多选择 ${MAX_REASONS} 个举报理由`);
        return current;
      }
      setError("");
      return [...current, key];
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;

    if (!isLoggedIn) {
      onClose?.();
      navigate("/login", { state: { notice: "登录后才能提交举报" } });
      return;
    }
    if (reasons.length === 0) {
      setError("请至少选择一个举报理由");
      return;
    }

    setSaving(true);
    setError("");
    try {
      await reportApi.createReport({
        targetType: target.targetType,
        targetId: target.targetId,
        targetTitle: target.targetTitle,
        reasons,
        detail: detail.trim(),
      });
      setDone(true);
      showToast("举报已提交，我们会在 1-3 个工作日内处理", "success");
    } catch (requestError) {
      if (isOfflineError(requestError)) {
        showToast("当前是离线演示数据，启动后端后即可提交举报。", "info");
        onClose?.();
      } else {
        setError(requestError?.message ?? "提交失败，请稍后再试");
      }
    } finally {
      setSaving(false);
    }
  };

  const targetView = viewOf(REPORT_TARGET_VIEW, target?.targetType);

  return (
    <Modal open={open} onClose={onClose} size="sm" ariaLabel="举报内容" className="report-modal">
      {done ? (
        <div className="report-modal__body report-success">
          <span className="report-success__icon">
            <CheckCircle2 size={28} />
          </span>
          <h2>举报已提交</h2>
          <p>我们会在 1-3 个工作日内完成核查，处理结果会通过站内通知告诉你。</p>
          <p className="report-success__note">恶意举报会影响账号信誉，请基于事实提交。</p>
          <div className="report-modal__actions">
            <button type="button" className="btn btn--primary btn--md" onClick={onClose}>
              知道了
            </button>
          </div>
        </div>
      ) : (
        <form className="report-modal__body" onSubmit={submit} noValidate>
          <div className="report-modal__head">
            <span className="report-modal__icon">
              <Flag size={18} />
            </span>
            <div>
              <h2>举报{targetView.label}</h2>
              <p>{target?.targetTitle || "请说明你遇到的问题"}</p>
            </div>
          </div>

          <div className="report-modal__section">
            <div className="report-modal__label">
              <strong>举报理由</strong>
              <span>可多选，最多 {MAX_REASONS} 项</span>
            </div>
            <div className="report-reasons" role="group" aria-label="举报理由">
              {Object.entries(REPORT_REASON_VIEW).map(([key, view]) => (
                <label
                  key={key}
                  className={`report-reason ${reasons.includes(key) ? "is-checked" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={reasons.includes(key)}
                    onChange={() => toggleReason(key)}
                  />
                  <span className="report-reason__box" aria-hidden="true" />
                  <span className="report-reason__text">
                    <strong>{view.label}</strong>
                    <small>{view.hint}</small>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="field report-modal__detail">
            <label htmlFor="report-detail">补充说明（选填）</label>
            <div className="input-wrap">
              <textarea
                id="report-detail"
                className="textarea"
                rows={3}
                maxLength={500}
                value={detail}
                onChange={(event) => setDetail(event.target.value)}
                placeholder="补充具体经过、时间或截图线索，能帮助我们更快核实"
              />
            </div>
            <small className="report-modal__counter">{detail.length} / 500</small>
          </div>

          {error && (
            <div className="inline-alert inline-alert--error" role="alert">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <div className="report-modal__tip">
            <ShieldAlert size={15} />
            举报内容只有运营方可见，被举报人不会收到你的身份信息。
          </div>

          <div className="report-modal__actions">
            <button type="button" className="btn btn--outline btn--md" onClick={onClose} disabled={saving}>
              取消
            </button>
            <button type="submit" className="btn btn--danger btn--md" disabled={saving}>
              {saving ? "正在提交…" : "提交举报"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
