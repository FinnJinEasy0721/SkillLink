import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, ShieldAlert, Trash2, Users } from "lucide-react";
import { adminApi } from "../../api";
import Pagination from "../../components/Pagination";
import { useToast } from "../../context/ToastContext";
import BanModal from "./BanModal";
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

const STATUS_VIEW = {
  ACTIVE: { label: "正常", tone: "ok" },
  DISABLED: { label: "已停用", tone: "off" },
};

function statusView(status) {
  return STATUS_VIEW[status] ?? { label: status ?? "未知", tone: "off" };
}

const PAGE_SIZE = 12;

export default function AdminUsersPage() {
  useAdminTitle("用户管理");
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState({ keyword: "", status: "" });
  const [page, setPage] = useState(1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [target, setTarget] = useState(null);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [banUser, setBanUser] = useState(null);
  const [banCurrent, setBanCurrent] = useState(null);
  const [banOpen, setBanOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(
        await adminApi.users({
          keyword: query.keyword,
          status: query.status,
          page,
          pageSize: PAGE_SIZE,
        })
      );
    } catch (loadError) {
      setError(loadError?.message ?? "加载失败，请稍后再试");
    } finally {
      setLoading(false);
    }
  }, [query, page]);

  useEffect(() => {
    load();
  }, [load]);

  const submitSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setQuery({ keyword: draft.trim(), status });
  };

  const resetFilters = () => {
    setDraft("");
    setStatus("");
    setPage(1);
    setQuery({ keyword: "", status: "" });
  };

  const openDelete = (user) => {
    setTarget(user);
    setConfirmText("");
  };

  const openBan = async (user) => {
    let current = null;
    try {
      current = await adminApi.userRestrictions(user.id);
    } catch {
      current = null;
    }
    setBanUser(user);
    setBanCurrent(current);
    setBanOpen(true);
  };

  const closeDelete = () => {
    if (deleting) return;
    setTarget(null);
    setConfirmText("");
  };

  const confirmDelete = async () => {
    if (!target || deleting) return;
    setDeleting(true);
    try {
      const result = await adminApi.purgeUser(target.id, { confirmAccount: confirmText.trim() });
      showToast(`已彻底删除 @${result.account}，清理 ${result.totalRows} 条记录。`, "success");
      setTarget(null);
      setConfirmText("");
      // 删掉当前页最后一条时回退一页，避免停在空页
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
  const total = data?.total ?? 0;
  const confirmMatched = useMemo(() => {
    if (!target) return false;
    return confirmText.trim().toLowerCase() === String(target.account).toLowerCase();
  }, [target, confirmText]);

  return (
    <div className="admin-page">
      <AdminHead
        title="用户管理"
        lead="查看已注册账号、重置密码，或彻底删除账号及其全部关联内容。"
      />

      <form className="admin-toolbar" onSubmit={submitSearch} role="search">
        <div className="admin-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="搜索账号、昵称、学校或专业"
            aria-label="搜索用户"
          />
        </div>

        <select
          className="admin-select"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
            setQuery((current) => ({ ...current, status: event.target.value }));
          }}
          aria-label="按状态筛选"
        >
          <option value="">全部状态</option>
          <option value="ACTIVE">正常</option>
          <option value="DISABLED">已停用</option>
        </select>

        <button type="submit" className="btn btn--primary btn--sm">
          搜索
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={resetFilters}>
          重置
        </button>

        <span className="admin-toolbar__count">
          共 <strong>{total}</strong> 个账号
        </span>
      </form>

      {error && <AdminError message={error} onRetry={load} />}

      <div className="admin-table-wrap">
        {loading && !data ? (
          <AdminLoading label="正在读取用户列表…" />
        ) : items.length === 0 ? (
          <AdminEmpty
            icon={Users}
            title="没有匹配的账号"
            desc={query.keyword || query.status ? "换个关键字或清空筛选再试。" : "还没有用户注册。"}
          />
        ) : (
          <>
            <div className="admin-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>用户</th>
                    <th>学校 / 专业</th>
                    <th className="is-center">技能</th>
                    <th className="is-center">需求</th>
                    <th className="is-center">项目</th>
                    <th>状态</th>
                    <th>注册时间</th>
                    <th className="is-right">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((user) => {
                    const view = statusView(user.status);
                    return (
                      <tr key={user.id}>
                        <td>
                          <div className="admin-usercell">
                            <span className="admin-avatar" aria-hidden="true">
                              {(user.name || user.account || "?").slice(0, 1).toUpperCase()}
                            </span>
                            <div>
                              <strong>{user.name}</strong>
                              <small>@{user.account}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="admin-mutedcell">
                            <span>{user.school || "—"}</span>
                            {user.major && <small>{user.major}</small>}
                          </div>
                        </td>
                        <td className="is-center">{user.counts.skills}</td>
                        <td className="is-center">{user.counts.demands}</td>
                        <td className="is-center">{user.counts.projects}</td>
                        <td>
                          <div className="admin-rowactions">
                            <Pill tone={view.tone}>{view.label}</Pill>
                            {user.restricted && <Pill tone="warn">受限</Pill>}
                          </div>
                        </td>
                        <td title={formatDateTime(user.createdAt)}>{formatDate(user.createdAt)}</td>
                        <td className="is-right">
                          <div className="admin-rowactions">
                            <button
                              type="button"
                              className="admin-linkbtn"
                              onClick={() => navigate(`/admin/users/${user.id}`)}
                            >
                              查看
                            </button>
                            <button
                              type="button"
                              className="admin-linkbtn"
                              onClick={() => openBan(user)}
                            >
                              <ShieldAlert size={14} />
                              限制
                            </button>
                            <button
                              type="button"
                              className="admin-linkbtn is-danger"
                              onClick={() => openDelete(user)}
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
                删除账号会同时清理该用户的技能、需求、项目、私信、收藏与评价，操作前自动备份。
              </span>
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                unit="个账号"
                onChange={setPage}
              />
            </div>
          </>
        )}
      </div>

      <BanModal
        open={banOpen}
        user={banUser}
        current={banCurrent}
        onClose={() => setBanOpen(false)}
        onDone={load}
      />

      <ConfirmModal
        open={Boolean(target)}
        title="彻底删除账号"
        lead={
          target
            ? `即将删除 @${target.account}（${target.name}）及其全部关联内容。此操作在学生端不可恢复。`
            : ""
        }
        confirmLabel="彻底删除"
        confirmDisabled={!confirmMatched}
        saving={deleting}
        onConfirm={confirmDelete}
        onClose={closeDelete}
      >
        <div className="admin-danger-note">
          <p>
            将清理：技能 {target?.counts.skills ?? 0} 个、需求 {target?.counts.demands ?? 0} 个、项目{" "}
            {target?.counts.projects ?? 0} 个，以及私信、收藏、评价等关联记录。
          </p>
          <p>删除前会自动在服务器 backend/backups/ 下留一份快照。</p>
        </div>

        <div className="field">
          <label htmlFor="confirm-account">
            请输入账号 <code>{target?.account}</code> 以确认
          </label>
          <div className="input-wrap">
            <input
              id="confirm-account"
              type="text"
              value={confirmText}
              onChange={(event) => setConfirmText(event.target.value)}
              placeholder="完整账号名"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
        </div>
      </ConfirmModal>
    </div>
  );
}
