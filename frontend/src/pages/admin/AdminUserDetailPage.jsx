import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  FileText,
  FolderKanban,
  KeyRound,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { adminApi } from "../../api";
import Modal from "../../components/Modal";
import BanModal from "./BanModal";
import { useToast } from "../../context/ToastContext";
import { BAN_CAPABILITY_VIEW, DEMAND_STATUS_VIEW, PROJECT_STATUS_VIEW, viewOf } from "../../utils/enumMaps";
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

/**
 * 用户详情。
 *
 * 三块：资料、密码摘要（bcrypt 无法还原明文，只能重置）、名下内容。
 * 所有删除都走"确认 -> 请求 -> 刷新"，删除前由后端自动备份。
 */

const VERIFICATION_VIEW = {
  VERIFIED: { label: "已认证", tone: "ok" },
  PENDING: { label: "审核中", tone: "warn" },
  REJECTED: { label: "未通过", tone: "bad" },
  UNVERIFIED: { label: "未认证", tone: "off" },
};

const SKILL_STATUS_VIEW = {
  VISIBLE: { label: "展示中", tone: "ok" },
  HIDDEN: { label: "已隐藏", tone: "off" },
};

function ContentRow({ item, statusView, onDelete }) {
  const view = statusView(item.status);
  return (
    <li className="admin-content-row">
      <div className="admin-content-row__text">
        <strong>{item.title || "(未命名)"}</strong>
        <small>
          <CalendarDays size={12} />
          {formatDate(item.createdAt)}
        </small>
      </div>
      <Pill tone={view.tone}>{view.label}</Pill>
      <button
        type="button"
        className="admin-linkbtn is-danger"
        onClick={() => onDelete(item)}
        aria-label={`删除 ${item.title}`}
      >
        <Trash2 size={14} />
      </button>
    </li>
  );
}

function ResetPasswordModal({ open, user, onClose, onDone }) {
  const { showToast } = useToast();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setPassword("");
      setConfirm("");
      setError("");
      setSaving(false);
    }
  }, [open]);

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (password.length < 6) return setError("新密码至少 6 个字符");
    if (password !== confirm) return setError("两次输入的新密码不一致");

    setSaving(true);
    try {
      await adminApi.resetUserPassword(user.id, { newPassword: password });
      showToast(`@${user.account} 的密码已重置。`, "success");
      onDone();
      onClose();
    } catch (resetError) {
      setError(resetError?.message ?? "重置失败，请稍后再试");
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="sm" ariaLabel="重置用户密码" className="admin-confirm">
      <div className="admin-modal__head">
        <span className="admin-modal__warn is-brand">
          <KeyRound size={18} />
        </span>
        <h2>重置密码</h2>
        <p>
          正在为 <strong>@{user?.account}</strong> 设置新密码。系统不会记录或展示这个密码，请在重置后当面告知本人。
        </p>
      </div>

      <form className="admin-modal__body" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="reset-password">新密码</label>
          <div className="input-wrap">
            <input
              id="reset-password"
              type="text"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="6-32 位字符"
              autoComplete="new-password"
              spellCheck={false}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="reset-confirm">确认新密码</label>
          <div className="input-wrap">
            <input
              id="reset-confirm"
              type="text"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              placeholder="再次输入"
              autoComplete="new-password"
              spellCheck={false}
            />
          </div>
        </div>

        {error && <p className="field-error">{error}</p>}

        <div className="admin-modal__actions">
          <button type="button" className="btn btn--outline btn--md" onClick={onClose} disabled={saving}>
            取消
          </button>
          <button type="submit" className="btn btn--primary btn--md" disabled={saving}>
            {saving ? "正在重置…" : "确认重置"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminUserDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [resetOpen, setResetOpen] = useState(false);
  const [contentTarget, setContentTarget] = useState(null);
  const [contentDeleting, setContentDeleting] = useState(false);
  const [purgeContentOpen, setPurgeContentOpen] = useState(false);
  const [purgeWord, setPurgeWord] = useState("");
  const [purgingContent, setPurgingContent] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmAccount, setConfirmAccount] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [banOpen, setBanOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewDeleting, setReviewDeleting] = useState(false);

  useAdminTitle(user ? `${user.name} · 用户详情` : "用户详情");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setUser(await adminApi.user(id));
    } catch (loadError) {
      setError(loadError?.message ?? "加载失败，请稍后再试");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const verification = user
    ? VERIFICATION_VIEW[user.verificationStatus] ?? VERIFICATION_VIEW.UNVERIFIED
    : null;

  const handleDeleteContent = async () => {
    if (!contentTarget || contentDeleting) return;
    setContentDeleting(true);
    try {
      await adminApi.deleteContent(contentTarget.type, contentTarget.id);
      showToast(`已删除「${contentTarget.title}」。`, "success");
      setContentTarget(null);
      load();
    } catch (deleteError) {
      showToast(deleteError?.message ?? "删除失败，请稍后再试", "error");
    } finally {
      setContentDeleting(false);
    }
  };

  const handleDeleteReview = async () => {
    if (!reviewTarget || reviewDeleting) return;
    setReviewDeleting(true);
    try {
      await adminApi.deleteReview(reviewTarget.id);
      showToast("该条评价已删除，评分会自动重算。", "success");
      setReviewTarget(null);
      load();
    } catch (deleteError) {
      showToast(deleteError?.message ?? "删除失败，请稍后再试", "error");
    } finally {
      setReviewDeleting(false);
    }
  };

  const handlePurgeContent = async () => {
    if (purgingContent) return;
    setPurgingContent(true);
    try {
      const result = await adminApi.purgeUserContent(id);
      showToast(`已清空该用户 ${result.totalRows} 条内容，账号保留。`, "success");
      setPurgeContentOpen(false);
      setPurgeWord("");
      load();
    } catch (purgeError) {
      showToast(purgeError?.message ?? "操作失败，请稍后再试", "error");
    } finally {
      setPurgingContent(false);
    }
  };

  const handlePurgeUser = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      const result = await adminApi.purgeUser(id, { confirmAccount: confirmAccount.trim() });
      showToast(`已彻底删除 @${result.account}。`, "success");
      navigate("/admin/users", { replace: true });
    } catch (deleteError) {
      showToast(deleteError?.message ?? "删除失败，请稍后再试", "error");
      setDeleting(false);
    }
  };

  if (loading && !user) {
    return (
      <div className="admin-page">
        <AdminLoading label="正在读取用户资料…" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="admin-page">
        <AdminHead
          title="用户详情"
          actions={
            <Link to="/admin/users" className="btn btn--outline btn--sm">
              <ArrowLeft size={15} />
              返回列表
            </Link>
          }
        />
        <AdminError message={error || "用户不存在或已被删除"} onRetry={load} />
      </div>
    );
  }

  const totals = user.counts;

  return (
    <div className="admin-page">
      <AdminHead
        title={user.name}
        lead={`@${user.account} · 注册于 ${formatDateTime(user.createdAt)}`}
        actions={
          <Link to="/admin/users" className="btn btn--outline btn--sm">
            <ArrowLeft size={15} />
            返回列表
          </Link>
        }
      />

      {error && <AdminError message={error} onRetry={load} />}

      <div className="admin-detail">
        <div className="admin-detail__main">
          <section className="admin-card">
            <header className="admin-card__head">
              <div>
                <h2>基本资料</h2>
                <p>来自用户的个人主页，管理员只读。</p>
              </div>
              <Pill tone={verification.tone}>{verification.label}</Pill>
            </header>

            <dl className="admin-dl">
              <div>
                <dt>昵称</dt>
                <dd>{user.name}</dd>
              </div>
              <div>
                <dt>账号</dt>
                <dd className="is-mono">@{user.account}</dd>
              </div>
              <div>
                <dt>学校</dt>
                <dd>{user.school || "—"}</dd>
              </div>
              <div>
                <dt>专业 / 年级</dt>
                <dd>{[user.major, user.grade].filter(Boolean).join(" · ") || "—"}</dd>
              </div>
              <div>
                <dt>账号状态</dt>
                <dd>{user.status === "ACTIVE" ? "正常" : user.status}</dd>
              </div>
              <div>
                <dt>主页可见性</dt>
                <dd>{user.profileVisibility === "PUBLIC" ? "公开" : "仅自己可见"}</dd>
              </div>
              <div className="is-wide">
                <dt>个人简介</dt>
                <dd>{user.bio || "（未填写）"}</dd>
              </div>
            </dl>
          </section>

          <section className="admin-card">
            <header className="admin-card__head">
              <div>
                <h2>发布的内容</h2>
                <p>共 {totals.skills + totals.demands + totals.projects} 条，可逐条删除。</p>
              </div>
            </header>

            <div className="admin-content-group">
              <h3>
                <Sparkles size={15} />
                技能
                <span>{totals.skills}</span>
              </h3>
              {user.skills.length === 0 ? (
                <AdminEmpty title="没有发布技能" />
              ) : (
                <ul className="admin-content-list">
                  {user.skills.map((item) => (
                    <ContentRow
                      key={item.id}
                      item={item}
                      statusView={(status) => SKILL_STATUS_VIEW[status] ?? SKILL_STATUS_VIEW.VISIBLE}
                      onDelete={(row) => setContentTarget({ type: "SKILL", ...row })}
                    />
                  ))}
                </ul>
              )}
            </div>

            <div className="admin-content-group">
              <h3>
                <FileText size={15} />
                需求
                <span>{totals.demands}</span>
              </h3>
              {user.demands.length === 0 ? (
                <AdminEmpty title="没有发布需求" />
              ) : (
                <ul className="admin-content-list">
                  {user.demands.map((item) => (
                    <ContentRow
                      key={item.id}
                      item={item}
                      statusView={(status) => viewOf(DEMAND_STATUS_VIEW, status)}
                      onDelete={(row) => setContentTarget({ type: "DEMAND", ...row })}
                    />
                  ))}
                </ul>
              )}
            </div>

            <div className="admin-content-group">
              <h3>
                <FolderKanban size={15} />
                项目
                <span>{totals.projects}</span>
              </h3>
              {user.projects.length === 0 ? (
                <AdminEmpty title="没有发起项目" />
              ) : (
                <ul className="admin-content-list">
                  {user.projects.map((item) => (
                    <ContentRow
                      key={item.id}
                      item={item}
                      statusView={(status) => viewOf(PROJECT_STATUS_VIEW, status)}
                      onDelete={(row) => setContentTarget({ type: "PROJECT", ...row })}
                    />
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="admin-card">
            <header className="admin-card__head">
              <div>
                <h2>评价记录</h2>
                <p>该账号收到与发出的评价，共 {totals.reviews} 条，可逐条删除。</p>
              </div>
              <MessageSquare size={18} className="admin-card__icon" />
            </header>

            {!user.reviews || user.reviews.length === 0 ? (
              <AdminEmpty title="还没有评价记录" />
            ) : (
              <ul className="admin-content-list">
                {user.reviews.map((item) => (
                  <li className="admin-content-row" key={item.id}>
                    <div className="admin-content-row__text">
                      <strong>
                        {item.direction === "OUT" ? "发出的评价" : "收到的评价"} · {item.rating} 星
                      </strong>
                      <small>
                        <CalendarDays size={12} />
                        {formatDate(item.createdAt)} · {item.content || "（无文字评价）"}
                      </small>
                    </div>
                    <Pill tone={item.status === "VISIBLE" ? "ok" : "off"}>
                      {item.status === "VISIBLE" ? "展示中" : "已隐藏"}
                    </Pill>
                    <button
                      type="button"
                      className="admin-linkbtn is-danger"
                      onClick={() => setReviewTarget(item)}
                      disabled={item.status !== "VISIBLE"}
                      aria-label={`删除该条 ${item.rating} 星评价`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="admin-detail__side">
          <section className="admin-card">
            <header className="admin-card__head">
              <div>
                <h2>账号与安全</h2>
                <p>密码为单向加密，平台无法查看明文。</p>
              </div>
              <UserRound size={18} className="admin-card__icon" />
            </header>

            <ul className="admin-meta">
              <li>
                <span>最近登录</span>
                <strong>{formatDateTime(user.lastLoginAt)}</strong>
              </li>
              <li>
                <span>注册时间</span>
                <strong>{formatDateTime(user.createdAt)}</strong>
              </li>
              <li>
                <span>协议版本</span>
                <strong>{user.agreementVersion || "—"}</strong>
              </li>
              <li>
                <span>同意时间</span>
                <strong>{formatDateTime(user.agreementAcceptedAt)}</strong>
              </li>
            </ul>

            <div className="admin-hash">
              <div className="admin-hash__head">
                <span>密码摘要</span>
                <Pill tone="brand">bcrypt</Pill>
              </div>
              <code>{user.password.preview || "—"}</code>
              <p>
                bcrypt 摘要共 {user.password.length} 个字符，这里只展示前 12 位。摘要不可逆，
                无法还原明文；用户忘记密码时请使用重置。
              </p>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => setResetOpen(true)}
              >
                <KeyRound size={15} />
                重置密码
              </button>
            </div>
          </section>

          <section className="admin-card">
            <header className="admin-card__head">
              <div>
                <h2>功能限制</h2>
                <p>按功能维度拦截写操作，不影响登录与浏览。</p>
              </div>
              <ShieldAlert size={18} className="admin-card__icon" />
            </header>

            {user.restriction?.restricted ? (
              <>
                <ul className="admin-meta">
                  <li>
                    <span>当前状态</span>
                    <strong><Pill tone="warn">受限中</Pill></strong>
                  </li>
                  <li>
                    <span>受限功能</span>
                    <strong>
                      {user.restriction.items
                        .map((item) => BAN_CAPABILITY_VIEW[item.capability]?.label ?? item.capability)
                        .join("、")}
                    </strong>
                  </li>
                  <li>
                    <span>自动解除</span>
                    <strong>
                      {user.restriction.items.some((item) => item.expiresAt)
                        ? formatDateTime(
                            user.restriction.items.find((item) => item.expiresAt).expiresAt
                          )
                        : "永久，需手动解除"}
                    </strong>
                  </li>
                  {user.restriction.reason && (
                    <li><span>限制原因</span><strong>{user.restriction.reason}</strong></li>
                  )}
                </ul>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => setBanOpen(true)}
                >
                  <ShieldAlert size={15} />
                  修改 / 解除限制
                </button>
              </>
            ) : (
              <div className="admin-card__note">
                <p>该账号功能正常，暂未设置任何限制。</p>
                <button
                  type="button"
                  className="btn btn--outline btn--sm"
                  onClick={() => setBanOpen(true)}
                >
                  <ShieldAlert size={15} />
                  设置功能限制
                </button>
              </div>
            )}
          </section>

          <section className="admin-card">
            <header className="admin-card__head">
              <div>
                <h2>数据概览</h2>
                <p>该账号名下的关联记录。</p>
              </div>
            </header>
            <div className="admin-countgrid">
              <div>
                <strong>{totals.skills}</strong>
                <span>技能</span>
              </div>
              <div>
                <strong>{totals.demands}</strong>
                <span>需求</span>
              </div>
              <div>
                <strong>{totals.projects}</strong>
                <span>项目</span>
              </div>
              <div>
                <strong>{totals.conversations}</strong>
                <span>会话</span>
              </div>
              <div>
                <strong>{totals.messages}</strong>
                <span>私信</span>
              </div>
              <div>
                <strong>{totals.favorites}</strong>
                <span>收藏</span>
              </div>
              <div>
                <strong>{totals.reviews}</strong>
                <span>评价</span>
              </div>
            </div>
          </section>

          <section className="admin-danger">
            <header>
              <h2>危险操作</h2>
              <p>以下操作不可撤销，执行前会自动备份。</p>
            </header>

            <div className="admin-danger__row">
              <div>
                <strong>清空该用户的内容</strong>
                <small>删除技能、需求、项目，保留账号本身。</small>
              </div>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => {
                  setPurgeWord("");
                  setPurgeContentOpen(true);
                }}
              >
                清空内容
              </button>
            </div>

            <div className="admin-danger__row">
              <div>
                <strong>彻底删除账号</strong>
                <small>连同资料、内容、私信、收藏、评价一并清理。</small>
              </div>
              <button
                type="button"
                className="btn btn--danger btn--sm"
                onClick={() => {
                  setConfirmAccount("");
                  setDeleteOpen(true);
                }}
              >
                <Trash2 size={15} />
                删除账号
              </button>
            </div>
          </section>
        </aside>
      </div>

      <ResetPasswordModal
        open={resetOpen}
        user={user}
        onClose={() => setResetOpen(false)}
        onDone={load}
      />

      <BanModal
        open={banOpen}
        user={user}
        current={user.restriction}
        onClose={() => setBanOpen(false)}
        onDone={load}
      />

      <ConfirmModal
        open={Boolean(reviewTarget)}
        title="删除这条评价"
        lead={
          reviewTarget
            ? `即将删除该账号的 ${reviewTarget.rating} 星评价，主页评分会自动重算。`
            : ""
        }
        confirmLabel="删除评价"
        saving={reviewDeleting}
        onConfirm={handleDeleteReview}
        onClose={() => { if (!reviewDeleting) setReviewTarget(null); }}
      >
        <div className="admin-danger-note">
          <p>采用软删除并自动备份，被评价人的评分与评价数会立即重新计算。</p>
        </div>
      </ConfirmModal>

      <ConfirmModal
        open={Boolean(contentTarget)}
        title="删除这条内容"
        lead={
          contentTarget
            ? `即将删除「${contentTarget.title}」，其子记录与收藏会一并清理。`
            : ""
        }
        confirmLabel="删除内容"
        saving={contentDeleting}
        onConfirm={handleDeleteContent}
        onClose={() => {
          if (!contentDeleting) setContentTarget(null);
        }}
      >
        <div className="admin-danger-note">
          <p>删除前会自动在服务器 backend/backups/ 下留一份快照，误删可在服务器上找回。</p>
        </div>
      </ConfirmModal>

      <ConfirmModal
        open={purgeContentOpen}
        title="清空该用户的全部内容"
        lead={`将删除 @${user.account} 名下的 ${totals.skills + totals.demands + totals.projects} 条内容，账号保留。`}
        confirmLabel="清空内容"
        confirmDisabled={purgeWord.trim() !== "清空内容"}
        saving={purgingContent}
        onConfirm={handlePurgeContent}
        onClose={() => {
          if (!purgingContent) setPurgeContentOpen(false);
        }}
      >
        <div className="field">
          <label htmlFor="purge-word">
            请输入 <code>清空内容</code> 以确认
          </label>
          <div className="input-wrap">
            <input
              id="purge-word"
              type="text"
              value={purgeWord}
              onChange={(event) => setPurgeWord(event.target.value)}
              placeholder="清空内容"
              autoComplete="off"
            />
          </div>
        </div>
      </ConfirmModal>

      <ConfirmModal
        open={deleteOpen}
        title="彻底删除账号"
        lead={`即将删除 @${user.account}（${user.name}）及其全部关联内容。此操作不可恢复。`}
        confirmLabel="彻底删除"
        confirmDisabled={confirmAccount.trim().toLowerCase() !== String(user.account).toLowerCase()}
        saving={deleting}
        onConfirm={handlePurgeUser}
        onClose={() => {
          if (!deleting) setDeleteOpen(false);
        }}
      >
        <div className="admin-danger-note">
          <p>
            将清理 {totals.skills + totals.demands + totals.projects} 条内容与 {totals.messages} 条私信，
            以及收藏、评价、通知、认证记录。
          </p>
        </div>
        <div className="field">
          <label htmlFor="purge-account">
            请输入账号 <code>{user.account}</code> 以确认
          </label>
          <div className="input-wrap">
            <input
              id="purge-account"
              type="text"
              value={confirmAccount}
              onChange={(event) => setConfirmAccount(event.target.value)}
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
