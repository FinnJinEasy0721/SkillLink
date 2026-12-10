import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Ban, Plus, Search, ShieldAlert } from "lucide-react";
import { adminApi } from "../../api";
import Pagination from "../../components/Pagination";
import { useToast } from "../../context/ToastContext";
import { BAN_CAPABILITY_VIEW, BAN_STATUS_VIEW, viewOf } from "../../utils/enumMaps";
import BanModal from "./BanModal";
import {
  AdminEmpty,
  AdminError,
  AdminHead,
  AdminLoading,
  ConfirmModal,
  Pill,
  formatDateTime,
  useAdminTitle,
} from "./adminShared";

const PAGE_SIZE = 12;

const STATUS_TABS = [
  { key: "", label: "全部" },
  { key: "ACTIVE", label: "生效中" },
  { key: "EXPIRED", label: "已到期" },
  { key: "LIFTED", label: "已解除" },
];

const STATUS_TONE = { ACTIVE: "warn", EXPIRED: "off", LIFTED: "ok" };

export default function AdminBansPage() {
  useAdminTitle("功能限制");
  const { showToast } = useToast();

  const [status, setStatus] = useState("");
  const [draft, setDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [banOpen, setBanOpen] = useState(false);
  const [liftTarget, setLiftTarget] = useState(null);
  const [lifting, setLifting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await adminApi.bans({ status, keyword, page, pageSize: PAGE_SIZE }));
    } catch (loadError) {
      setError(loadError?.message ?? "加载失败，请稍后再试");
    } finally {
      setLoading(false);
    }
  }, [status, keyword, page]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmLift = async () => {
    if (!liftTarget || lifting) return;
    setLifting(true);
    try {
      await adminApi.liftBan(liftTarget.id, { note: "管理员在功能限制页解除" });
      showToast(`已解除 @${liftTarget.userAccount} 的功能限制。`, "success");
      setLiftTarget(null);
      load();
    } catch (liftError) {
      showToast(liftError?.message ?? "解除失败，请稍后再试", "error");
    } finally {
      setLifting(false);
    }
  };

  const items = data?.items ?? [];

  return (
    <div className="admin-page">
      <AdminHead
        title="功能限制"
        lead="按「发言 / 合作 / 发布」限制账号的写操作，可组合、可指定自动解除时间，也能随时提前解除。"
        actions={
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setBanOpen(true)}>
            <Plus size={15} />
            新增限制
          </button>
        }
      />

      <div className="admin-tabs" role="tablist" aria-label="限制状态">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={status === tab.key}
            className={`admin-tab ${status === tab.key ? "is-active" : ""}`}
            onClick={() => { setStatus(tab.key); setPage(1); }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form
        className="admin-toolbar"
        role="search"
        onSubmit={(event) => { event.preventDefault(); setPage(1); setKeyword(draft.trim()); }}
      >
        <div className="admin-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="搜索账号、昵称或限制原因"
            aria-label="搜索功能限制"
          />
        </div>
        <button type="submit" className="btn btn--primary btn--sm">搜索</button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => { setDraft(""); setKeyword(""); setStatus(""); setPage(1); }}
        >
          重置
        </button>
        <span className="admin-toolbar__count">共 <strong>{data?.total ?? 0}</strong> 条</span>
      </form>

      {error && <AdminError message={error} onRetry={load} />}

      <div className="admin-table-wrap">
        {loading && !data ? (
          <AdminLoading label="正在读取限制记录…" />
        ) : items.length === 0 ? (
          <AdminEmpty icon={ShieldAlert} title="没有限制记录" desc="目前没有账号被限制功能。" />
        ) : (
          <>
            <div className="admin-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>账号</th>
                    <th>受限功能</th>
                    <th>自动解除时间</th>
                    <th>状态</th>
                    <th>操作人</th>
                    <th>设置时间</th>
                    <th className="is-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const view = viewOf(BAN_STATUS_VIEW, item.effectiveStatus);
                    return (
                      <tr key={item.id}>
                        <td>
                          <div className="admin-usercell">
                            <strong>{item.userName || "—"}</strong>
                            <small>@{item.userAccount || "已注销"}</small>
                          </div>
                        </td>
                        <td>
                          <div className="admin-detailcell">
                            {item.capabilities.length
                              ? item.capabilities
                                  .map((cap) => BAN_CAPABILITY_VIEW[cap]?.label ?? cap)
                                  .join("、")
                              : "—"}
                          </div>
                          {item.reason && <div className="admin-mutedcell"><small>{item.reason}</small></div>}
                        </td>
                        <td>
                          {item.restrictions.some((row) => row.expiresAt)
                            ? formatDateTime(item.restrictions.find((row) => row.expiresAt).expiresAt)
                            : "永久"}
                        </td>
                        <td><Pill tone={STATUS_TONE[item.effectiveStatus] ?? "off"}>{view.label}</Pill></td>
                        <td><span className="admin-mutedcell">{item.createdByAccount || "—"}</span></td>
                        <td title={formatDateTime(item.createdAt)}>{formatDateTime(item.createdAt)}</td>
                        <td className="is-right">
                          <div className="admin-rowactions">
                            {item.userId && (
                              <Link to={`/admin/users/${item.userId}`} className="admin-linkbtn">详情</Link>
                            )}
                            {item.effectiveStatus === "ACTIVE" && (
                              <button
                                type="button"
                                className="admin-linkbtn"
                                onClick={() => setLiftTarget(item)}
                              >
                                <Ban size={14} />
                                解除
                              </button>
                            )}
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
                到期是读时判定，无需重启服务；被限制账号仍能登录与浏览，只拦截对应写操作。
              </span>
              <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
            </div>
          </>
        )}
      </div>

      <BanModal
        open={banOpen}
        onClose={() => setBanOpen(false)}
        onDone={load}
      />

      <ConfirmModal
        open={Boolean(liftTarget)}
        title="提前解除功能限制"
        lead={liftTarget ? `将立即恢复 @${liftTarget.userAccount} 的全部功能。` : ""}
        confirmLabel="确认解除"
        saving={lifting}
        onConfirm={confirmLift}
        onClose={() => { if (!lifting) setLiftTarget(null); }}
      >
        <div className="admin-danger-note">
          <p>解除会写入操作日志，并通过站内通知告知该用户。</p>
        </div>
      </ConfirmModal>
    </div>
  );
}
