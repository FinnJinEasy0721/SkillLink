import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Flag, Search, ShieldAlert, Trash2 } from "lucide-react";
import { adminApi } from "../../api";
import Pagination from "../../components/Pagination";
import Modal from "../../components/Modal";
import { useToast } from "../../context/ToastContext";
import {
  REPORT_REASON_VIEW,
  REPORT_STATUS_VIEW,
  REPORT_TARGET_VIEW,
  viewOf,
} from "../../utils/enumMaps";
import {
  AdminEmpty,
  AdminError,
  AdminHead,
  AdminLoading,
  ConfirmModal,
  Pill,
  formatDate,
  formatDateTime,
  useAdminTitle,
} from "./adminShared";

const PAGE_SIZE = 12;

const STATUS_TABS = [
  { key: "", label: "全部" },
  { key: "PENDING", label: "待处理" },
  { key: "REVIEWING", label: "处理中" },
  { key: "RESOLVED", label: "已处理" },
  { key: "REJECTED", label: "已驳回" },
];

const ACTIONS = [
  { key: "REVIEWING", label: "标记处理中" },
  { key: "RESOLVE", label: "核实并处理" },
  { key: "REJECT", label: "驳回举报" },
];

function reasonLabels(reasons = []) {
  return reasons.map((item) => REPORT_REASON_VIEW[item]?.label ?? item).join("、");
}

export default function AdminReportsPage() {
  useAdminTitle("举报管理");
  const { showToast } = useToast();

  const [status, setStatus] = useState("");
  const [targetType, setTargetType] = useState("");
  const [draft, setDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [action, setAction] = useState("RESOLVE");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(
        await adminApi.reports({ status, targetType, keyword, page, pageSize: PAGE_SIZE })
      );
    } catch (loadError) {
      setError(loadError?.message ?? "加载失败，请稍后再试");
    } finally {
      setLoading(false);
    }
  }, [status, targetType, keyword, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (id) => {
    setDetailLoading(true);
    setFormError("");
    setNote("");
    setAction("RESOLVE");
    try {
      setDetail(await adminApi.report(id));
    } catch (detailError) {
      showToast(detailError?.message ?? "读取举报详情失败", "error");
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    if (saving || removing) return;
    setDetail(null);
  };

  const resolve = async () => {
    if (!detail || saving) return;
    setSaving(true);
    setFormError("");
    try {
      const updated = await adminApi.resolveReport(detail.id, { action, note: note.trim() });
      setDetail(updated);
      showToast("举报已处理，结果已通知举报人。", "success");
      load();
    } catch (resolveError) {
      setFormError(resolveError?.message ?? "处理失败，请稍后再试");
    } finally {
      setSaving(false);
    }
  };

  const removeTarget = async () => {
    if (!detail || removing) return;
    setRemoving(true);
    try {
      const updated = await adminApi.removeReportTarget(detail.id);
      setDetail(updated);
      setRemoveOpen(false);
      showToast("已下架被举报内容，举报同步标记为已处理。", "success");
      load();
    } catch (removeError) {
      showToast(removeError?.message ?? "下架失败，请稍后再试", "error");
    } finally {
      setRemoving(false);
    }
  };

  const items = data?.items ?? [];
  const canRemove =
    detail &&
    !["USER", "PROFILE"].includes(detail.targetType) &&
    !detail.targetRemoved &&
    !["RESOLVED", "REJECTED"].includes(detail.status);

  return (
    <div className="admin-page">
      <AdminHead
        title="举报管理"
        lead="查看用户提交的举报，核实后处理结果或下架被举报内容。所有处理都会记入操作日志。"
      />

      <div className="admin-tabs" role="tablist" aria-label="举报状态">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={status === tab.key}
            className={`admin-tab ${status === tab.key ? "is-active" : ""}`}
            onClick={() => {
              setStatus(tab.key);
              setPage(1);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form className="admin-toolbar" onSubmit={(event) => { event.preventDefault(); setPage(1); setKeyword(draft.trim()); }} role="search">
        <div className="admin-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="搜索举报对象、账号或对象 ID"
            aria-label="搜索举报"
          />
        </div>
        <select
          className="admin-select"
          value={targetType}
          onChange={(event) => {
            setTargetType(event.target.value);
            setPage(1);
          }}
          aria-label="按举报类型筛选"
        >
          <option value="">全部类型</option>
          {Object.entries(REPORT_TARGET_VIEW).map(([key, view]) => (
            <option key={key} value={key}>
              {view.label}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn--primary btn--sm">搜索</button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => { setDraft(""); setKeyword(""); setTargetType(""); setStatus(""); setPage(1); }}
        >
          重置
        </button>
        <span className="admin-toolbar__count">
          共 <strong>{data?.total ?? 0}</strong> 条
        </span>
      </form>

      {error && <AdminError message={error} onRetry={load} />}

      <div className="admin-table-wrap">
        {loading && !data ? (
          <AdminLoading label="正在读取举报…" />
        ) : items.length === 0 ? (
          <AdminEmpty icon={Flag} title="没有匹配的举报" desc="换个筛选条件试试。" />
        ) : (
          <>
            <div className="admin-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>举报对象</th>
                    <th>理由</th>
                    <th>举报人</th>
                    <th>状态</th>
                    <th>提交时间</th>
                    <th className="is-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const statusView = viewOf(REPORT_STATUS_VIEW, item.status);
                    const targetView = viewOf(REPORT_TARGET_VIEW, item.targetType);
                    return (
                      <tr key={item.id}>
                        <td>
                          <div className="admin-titlecell" title={item.targetTitle}>
                            {item.targetTitle || "(对象已删除)"}
                          </div>
                          <div className="admin-mutedcell">
                            <small>{targetView.label}{item.targetRemoved ? " · 已删除" : ""}</small>
                          </div>
                        </td>
                        <td>
                          <div className="admin-detailcell" title={reasonLabels(item.reasons)}>
                            {reasonLabels(item.reasons) || "—"}
                          </div>
                        </td>
                        <td>
                          <div className="admin-mutedcell">
                            <span>{item.reporterName || "—"}</span>
                            <small>@{item.reporterAccount || "已注销"}</small>
                          </div>
                        </td>
                        <td>
                          <Pill tone={statusView.tone === "amber" ? "warn" : statusView.tone === "green" ? "ok" : statusView.tone === "blue" ? "brand" : "off"}>
                            {statusView.label}
                          </Pill>
                        </td>
                        <td title={formatDateTime(item.createdAt)}>{formatDate(item.createdAt)}</td>
                        <td className="is-right">
                          <div className="admin-rowactions">
                            <button
                              type="button"
                              className="admin-linkbtn"
                              onClick={() => openDetail(item.id)}
                              disabled={detailLoading}
                            >
                              查看
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="admin-table-foot">
              <span className="admin-table-foot__hint">
                处理状态与「下架内容」都会写入操作日志，处理结果会通过站内通知告知举报人。
              </span>
              <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
            </div>
          </>
        )}
      </div>

      <Modal open={Boolean(detail)} onClose={closeDetail} size="md" ariaLabel="举报详情" className="admin-report-detail">
        {detail && (
          <>
            <div className="admin-modal__head">
              <h2>举报详情</h2>
              <p>提交于 {formatDateTime(detail.createdAt)}</p>
            </div>
            <div className="admin-modal__body admin-report-grid">
              <div><span>举报类型</span><strong>{viewOf(REPORT_TARGET_VIEW, detail.targetType).label}</strong></div>
              <div><span>当前状态</span><strong>{viewOf(REPORT_STATUS_VIEW, detail.status).label}</strong></div>
              <div><span>举报对象</span><strong>{detail.targetTitle || "(已删除)"}</strong></div>
              <div><span>对象归属</span><strong>@{detail.targetOwnerAccount || "—"}</strong></div>
              <div><span>举报人</span><strong>@{detail.reporterAccount || "—"}</strong></div>
              <div><span>举报理由</span><strong>{reasonLabels(detail.reasons) || "—"}</strong></div>
              <div className="is-wide"><span>补充说明</span><strong>{detail.detail || "（未填写）"}</strong></div>
              {detail.resolution && (
                <div className="is-wide"><span>处理备注</span><strong>{detail.resolution}</strong></div>
              )}
              {detail.targetOwnerId && (
                <div className="is-wide">
                  <Link to={`/admin/users/${detail.targetOwnerId}`} className="admin-linkbtn">
                    <ExternalLink size={14} />
                    查看对象账号
                  </Link>
                </div>
              )}
            </div>

            {!["RESOLVED", "REJECTED"].includes(detail.status) && (
              <>
                <div className="admin-modal__body">
                  <div className="field">
                    <label htmlFor="report-action">处理方式</label>
                    <div className="input-wrap">
                      <select
                        id="report-action"
                        className="admin-select"
                        value={action}
                        onChange={(event) => setAction(event.target.value)}
                      >
                        {ACTIONS.map((item) => (
                          <option key={item.key} value={item.key}>{item.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="report-note">处理备注（会通知举报人）</label>
                    <div className="input-wrap">
                      <textarea
                        id="report-note"
                        className="textarea"
                        rows={2}
                        maxLength={300}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="简要说明核查结论"
                      />
                    </div>
                  </div>
                  {formError && <p className="field-error">{formError}</p>}
                </div>
                <div className="admin-modal__actions">
                  {canRemove && (
                    <button
                      type="button"
                      className="btn btn--danger btn--md"
                      onClick={() => setRemoveOpen(true)}
                      disabled={saving}
                    >
                      <Trash2 size={15} />
                      下架内容
                    </button>
                  )}
                  <button type="button" className="btn btn--outline btn--md" onClick={closeDetail} disabled={saving}>
                    关闭
                  </button>
                  <button type="button" className="btn btn--primary btn--md" onClick={resolve} disabled={saving}>
                    {saving ? "正在处理…" : "提交处理"}
                  </button>
                </div>
              </>
            )}
            {["RESOLVED", "REJECTED"].includes(detail.status) && (
              <div className="admin-modal__actions">
                <button type="button" className="btn btn--outline btn--md" onClick={closeDetail}>关闭</button>
              </div>
            )}
          </>
        )}
      </Modal>

      <ConfirmModal
        open={removeOpen}
        title="下架被举报内容"
        lead={detail ? `即将下架「${detail.targetTitle}」，并自动把该举报标记为已处理。` : ""}
        confirmLabel="确认下架"
        saving={removing}
        onConfirm={removeTarget}
        onClose={() => { if (!removing) setRemoveOpen(false); }}
      >
        <div className="admin-danger-note">
          <p>内容会被隐藏/软删，删除前自动备份到服务器；账号本身不受影响，如需限制功能请到「功能限制」页设置。</p>
        </div>
      </ConfirmModal>
    </div>
  );
}
