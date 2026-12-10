import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Files, FolderKanban, MessageSquare, Search, Sparkles, Trash2 } from "lucide-react";
import { adminApi } from "../../api";
import Pagination from "../../components/Pagination";
import { useToast } from "../../context/ToastContext";
import { DEMAND_STATUS_VIEW, PROJECT_STATUS_VIEW, viewOf } from "../../utils/enumMaps";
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

const TABS = [
  { key: "SKILL", label: "技能", icon: Sparkles },
  { key: "DEMAND", label: "需求", icon: Files },
  { key: "PROJECT", label: "项目", icon: FolderKanban },
  { key: "REVIEW", label: "评价", icon: MessageSquare },
];

const SKILL_STATUS_VIEW = {
  VISIBLE: { label: "展示中", tone: "ok" },
  HIDDEN: { label: "已隐藏", tone: "off" },
};

function statusOf(type, status) {
  if (type === "SKILL" || type === "REVIEW") {
    return SKILL_STATUS_VIEW[status] ?? SKILL_STATUS_VIEW.VISIBLE;
  }
  if (type === "DEMAND") return viewOf(DEMAND_STATUS_VIEW, status);
  return viewOf(PROJECT_STATUS_VIEW, status);
}

const PAGE_SIZE = 12;

export default function AdminContentPage() {
  useAdminTitle("内容管理");
  const { showToast } = useToast();

  const [type, setType] = useState("SKILL");
  const [draft, setDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [target, setTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await adminApi.content({ type, keyword, page, pageSize: PAGE_SIZE }));
    } catch (loadError) {
      setError(loadError?.message ?? "加载失败，请稍后再试");
    } finally {
      setLoading(false);
    }
  }, [type, keyword, page]);

  useEffect(() => {
    load();
  }, [load]);

  const switchType = (next) => {
    if (next === type) return;
    setType(next);
    setPage(1);
    setKeyword("");
    setDraft("");
    setData(null);
  };

  const submitSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setKeyword(draft.trim());
  };

  const confirmDelete = async () => {
    if (!target || deleting) return;
    setDeleting(true);
    try {
      await adminApi.deleteContent(target.type, target.id);
      showToast(`已删除「${target.title}」。`, "success");
      setTarget(null);
      if (data && data.items.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        load();
      }
    } catch (deleteError) {
      showToast(deleteError?.message ?? "删除失败，请稍后再试", "error");
    } finally {
      setDeleting(false);
    }
  };

  const items = data?.items ?? [];

  return (
    <div className="admin-page">
      <AdminHead
        title="内容管理"
        lead="跨用户查看技能、需求、项目与评价，删除单条内容不会影响账号本身。"
      />

      <div className="admin-tabs" role="tablist" aria-label="内容类型">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={type === tab.key}
              className={`admin-tab ${type === tab.key ? "is-active" : ""}`}
              onClick={() => switchType(tab.key)}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      <form className="admin-toolbar" onSubmit={submitSearch} role="search">
        <div className="admin-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="搜索标题、作者账号或昵称"
            aria-label="搜索内容"
          />
        </div>
        <button type="submit" className="btn btn--primary btn--sm">
          搜索
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => {
            setDraft("");
            setKeyword("");
            setPage(1);
          }}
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
          <AdminLoading label="正在读取内容…" />
        ) : items.length === 0 ? (
          <AdminEmpty
            icon={Files}
            title="没有匹配的内容"
            desc={keyword ? "换个关键字试试。" : "这个分类下还没有内容。"}
          />
        ) : (
          <>
            <div className="admin-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>标题</th>
                    <th>{type === "REVIEW" ? "评价者" : "发布者"}</th>
                    <th>状态</th>
                    <th>发布时间</th>
                    <th className="is-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const view = statusOf(type, item.status);
                    return (
                      <tr key={item.id}>
                        <td>
                          <div className="admin-titlecell" title={item.title}>
                            {item.title}
                          </div>
                        </td>
                        <td>
                          <div className="admin-mutedcell">
                            <span>{item.ownerName}</span>
                            <small>@{item.ownerAccount}</small>
                          </div>
                        </td>
                        <td>
                          <Pill tone={view.tone}>{view.label}</Pill>
                        </td>
                        <td title={formatDateTime(item.createdAt)}>{formatDate(item.createdAt)}</td>
                        <td className="is-right">
                          <div className="admin-rowactions">
                            {item.ownerId && item.ownerAccount !== "(已注销)" && (
                              <Link to={`/admin/users/${item.ownerId}`} className="admin-linkbtn">
                                作者
                              </Link>
                            )}
                            <button
                              type="button"
                              className="admin-linkbtn is-danger"
                              onClick={() => setTarget({ type, ...item })}
                            >
                              <Trash2 size={14} />
                              删除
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
                删除会连同子记录（作品、角色、申请等）一起清理，并自动备份到服务器。
              </span>
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                onChange={setPage}
              />
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        open={Boolean(target)}
        title="删除内容"
        lead={target ? `即将删除「${target.title}」，归属账号 @${target.ownerAccount} 不受影响。` : ""}
        confirmLabel="删除内容"
        saving={deleting}
        onConfirm={confirmDelete}
        onClose={() => {
          if (!deleting) setTarget(null);
        }}
      >
        <div className="admin-danger-note">
          <p>删除前会自动在服务器 backend/backups/ 下留一份快照，误删可在服务器上找回。</p>
        </div>
      </ConfirmModal>
    </div>
  );
}
