import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  CalendarRange,
  CheckCircle2,
  Flag,
  MessageCircle,
  Pencil,
  Rocket,
  Send,
  ShieldAlert,
  Star,
  Target,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import Modal from "./Modal";
import Avatar from "./Avatar";
import UserAvatarLink from "./UserAvatarLink";
import ReviewModal from "./ReviewModal";
import ReviewList from "./ReviewList";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useReport } from "../context/ReportContext";
import { useReviewable } from "../hooks/useReviewable";
import { conversationApi, projectApi, toProjectApplicationViews } from "../api";

const PENDING_STATUSES = ["PENDING", "APPROVED"];

export default function ProjectDetailModal({
  project,
  open,
  onClose,
  onEdit,
  onChanged,
}) {
  const navigate = useNavigate();
  const { isLoggedIn, user } = useAuth();
  const { showToast } = useToast();
  const { openReport } = useReport();

  const [applications, setApplications] = useState([]);
  const [applicationsLoading, setApplicationsLoading] = useState(false);
  const [myApplication, setMyApplication] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [applyOpen, setApplyOpen] = useState(false);
  const [applyRoleId, setApplyRoleId] = useState("");
  const [applyMessage, setApplyMessage] = useState("");
  const [applying, setApplying] = useState(false);

  const [busyAction, setBusyAction] = useState("");
  const [chatting, setChatting] = useState(false);

  const isOwner = Boolean(project?.ownerId && user?.id && project.ownerId === user.id);
  const members = Array.isArray(project?.members) ? project.members : [];
  const isMember = Boolean(user?.id && members.some((member) => member.id === user.id));
  const roles = Array.isArray(project?.roles) ? project.roles : [];
  const openRoles = roles.filter((role) => role.openCount > 0);
  const roleNameById = new Map(roles.map((role) => [role.id, role.name]));
  const pendingCount = applications.filter((item) => item.statusCode === "PENDING").length;

  // 关闭时清掉临时状态，下次打开不残留上一次的申请草稿
  useEffect(() => {
    if (open) return;
    setApplyOpen(false);
    setApplyMessage("");
    setApplyRoleId("");
    setApplications([]);
    setMyApplication(null);
  }, [open]);

  useEffect(() => {
    if (!open || !isLoggedIn || !project?.id) {
      setApplications([]);
      setMyApplication(null);
      return undefined;
    }

    let active = true;
    setApplicationsLoading(true);
    projectApi
      .listProjectApplications(project.id)
      .then((data) => {
        if (!active) return;
        const views = toProjectApplicationViews(data?.items ?? []);
        if (isOwner) {
          setApplications(views);
          setMyApplication(null);
        } else {
          setApplications([]);
          setMyApplication(
            views.find((item) => PENDING_STATUSES.includes(item.statusCode)) ?? null
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setApplications([]);
        setMyApplication(null);
      })
      .finally(() => {
        if (active) setApplicationsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, isLoggedIn, isOwner, project?.id, reloadKey]);

  const refresh = useCallback(() => {
    setReloadKey((key) => key + 1);
    onChanged?.();
  }, [onChanged]);

  const isCompleted = project?.statusCode === "COMPLETED";
  const reviewState = useReviewable({
    open,
    enabled: Boolean(isCompleted && isLoggedIn && project?.source === "api"),
    targetType: isCompleted ? "PROJECT" : null,
    targetId: project?.id ?? null,
  });

  const handleReviewSubmitted = useCallback(() => {
    reviewState.onSubmitted();
    refresh();
  }, [reviewState.onSubmitted, refresh]);

  if (!project) return null;

  const requireLogin = (notice) => {
    onClose?.();
    navigate("/login", { state: { notice } });
  };

  const submitApplication = async () => {
    if (!isLoggedIn) {
      requireLogin(`登录后即可申请加入「${project.title}」。`);
      return;
    }

    setApplying(true);
    try {
      await projectApi.applyToProject(project.id, {
        roleId: applyRoleId || undefined,
        message: applyMessage.trim() || undefined,
      });
      showToast("申请已提交，发起人处理后会通知你。", "success");
      setApplyOpen(false);
      setApplyMessage("");
      setApplyRoleId("");
      refresh();
    } catch (error) {
      showToast(error?.message ?? "提交申请失败，请稍后再试。", "error");
    } finally {
      setApplying(false);
    }
  };

  const chat = async () => {
    if (!isLoggedIn) {
      requireLogin(`登录后即可和${project.owner}私聊项目细节。`);
      return;
    }
    if (!project.ownerId) return;

    setChatting(true);
    try {
      const result = await conversationApi.createConversation({
        targetUserId: project.ownerId,
        contextType: "PROJECT",
        contextId: project.id,
        firstMessage: `你好，看到你的项目「${project.title}」，想聊聊加入的事。`,
      });
      onClose?.();
      if (result?.id) navigate(`/messages/${result.id}`);
    } catch (error) {
      showToast(error?.message ?? "打开会话失败，请稍后再试。", "error");
    } finally {
      setChatting(false);
    }
  };

  const review = async (application, action) => {
    setBusyAction(application.id);
    try {
      await projectApi.reviewProjectApplication(application.id, action);
      showToast(
        action === "APPROVE" ? "已通过申请，对方已加入项目。" : "已拒绝该申请。",
        "success"
      );
      refresh();
    } catch (error) {
      showToast(error?.message ?? "处理申请失败，请稍后再试。", "error");
    } finally {
      setBusyAction("");
    }
  };

  const removeMember = async (member) => {
    if (!window.confirm(`确定把「${member.name}」移出项目？`)) return;

    setBusyAction(`member-${member.id}`);
    try {
      await projectApi.removeProjectMember(project.id, member.id);
      showToast(`已把${member.name}移出项目。`, "success");
      refresh();
    } catch (error) {
      showToast(error?.message ?? "移除成员失败，请稍后再试。", "error");
    } finally {
      setBusyAction("");
    }
  };

  const complete = async () => {
    if (!window.confirm("标记完成后项目将停止招募，确定吗？")) return;

    setBusyAction("complete");
    try {
      await projectApi.completeProject(project.id);
      showToast("项目已标记完成。", "success");
      refresh();
    } catch (error) {
      showToast(error?.message ?? "标记完成失败，请稍后再试。", "error");
    } finally {
      setBusyAction("");
    }
  };

  const publishDraft = async () => {
    setBusyAction("publish");
    try {
      await projectApi.updateProject(project.id, { status: "RECRUITING" });
      showToast("项目已发布到项目组队大厅。", "success");
      refresh();
    } catch (error) {
      showToast(error?.message ?? "发布失败，请稍后再试。", "error");
    } finally {
      setBusyAction("");
    }
  };

  const verificationLine =
    project.verificationStatus === "VERIFIED" ? (
      <span className="verified-line">
        <BadgeCheck size={15} />
        已通过校园认证
      </span>
    ) : (
      <span className="verified-line verified-line--muted">未完成校园认证</span>
    );

  let primaryAction = null;
  let secondaryAction = null;
  let hintText = "";

  if (isCompleted && reviewState.entries.length > 0) {
    primaryAction =
      reviewState.pendingCount > 0 ? (
        <button type="button" className="btn btn--primary" onClick={reviewState.openModal}>
          <Star size={16} />
          评价伙伴
        </button>
      ) : (
        <button type="button" className="btn btn--state" disabled>
          <CheckCircle2 size={16} />
          已评价
        </button>
      );
    secondaryAction = (
      <button type="button" className="btn btn--outline" onClick={chat} disabled={chatting}>
        <MessageCircle size={16} />
        私聊发起人
      </button>
    );
  } else if (isOwner) {
    secondaryAction = (
      <button type="button" className="btn btn--outline" onClick={() => onEdit?.(project)}>
        <Pencil size={16} />
        编辑项目
      </button>
    );

    if (project.statusCode === "DRAFT") {
      primaryAction = (
        <button
          type="button"
          className="btn btn--primary"
          onClick={publishDraft}
          disabled={busyAction === "publish"}
        >
          <Rocket size={16} />
          {busyAction === "publish" ? "正在发布…" : "发布项目"}
        </button>
      );
      hintText = "当前是草稿，只有你能看到。";
    } else if (["RECRUITING", "TEAM_FORMED", "IN_PROGRESS"].includes(project.statusCode)) {
      primaryAction = (
        <button
          type="button"
          className="btn btn--primary"
          onClick={complete}
          disabled={busyAction === "complete"}
        >
          <Flag size={16} />
          {busyAction === "complete" ? "正在处理…" : "标记完成"}
        </button>
      );
    }
  } else if (isMember) {
    primaryAction = (
      <button type="button" className="btn btn--state" disabled>
        <CheckCircle2 size={16} />
        已加入团队
      </button>
    );
    secondaryAction = (
      <button type="button" className="btn btn--outline" onClick={chat} disabled={chatting}>
        <MessageCircle size={16} />
        私聊发起人
      </button>
    );
  } else if (myApplication?.statusCode === "PENDING") {
    primaryAction = (
      <button type="button" className="btn btn--state" disabled>
        <Send size={16} />
        申请审核中
      </button>
    );
    secondaryAction = (
      <button type="button" className="btn btn--outline" onClick={chat} disabled={chatting}>
        <MessageCircle size={16} />
        私聊发起人
      </button>
    );
  } else if (project.statusCode !== "RECRUITING") {
    primaryAction = (
      <button type="button" className="btn btn--state" disabled>
        暂不接受申请
      </button>
    );
    secondaryAction = (
      <button type="button" className="btn btn--outline" onClick={chat} disabled={chatting}>
        <MessageCircle size={16} />
        {chatting ? "正在打开…" : "私聊发起人"}
      </button>
    );
  } else {
    primaryAction = (
      <button
        type="button"
        className="btn btn--primary"
        onClick={() => {
          if (!isLoggedIn) {
            requireLogin(`登录后即可申请加入「${project.title}」。`);
            return;
          }
          setApplyOpen(true);
        }}
      >
        <ArrowRight size={16} />
        申请加入
      </button>
    );
    secondaryAction = (
      <button type="button" className="btn btn--outline" onClick={chat} disabled={chatting}>
        <MessageCircle size={16} />
        {chatting ? "正在打开…" : "私聊发起人"}
      </button>
    );
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        ariaLabel={`项目详情：${project.title}`}
        size="lg"
        className="detail-modal"
      >
      <div className="detail-modal__scroll">
        <div className="project-detail-hero">
          <div className="project-detail-hero__top">
            <span className="tag tag--brand">{project.category}</span>
            <span className={`status-pill status-pill--${project.statusTone}`}>
              <span />
              {project.status}
            </span>
          </div>
          <h2>{project.title}</h2>
          <p>{project.description}</p>
          <div
            className={`demand-detail-author ${project.ownerId ? "is-link" : ""}`.trim()}
            role={project.ownerId ? "link" : undefined}
            tabIndex={project.ownerId ? 0 : undefined}
            title={project.ownerId ? `查看 ${project.owner} 的个人主页` : undefined}
            onClick={() => {
              if (!project.ownerId) return;
              onClose?.();
              navigate(`/users/${project.ownerId}`);
            }}
            onKeyDown={(event) => {
              if (!project.ownerId) return;
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              onClose?.();
              navigate(`/users/${project.ownerId}`);
            }}
          >
            <Avatar variant={project.avatar} name={project.owner} size={40} decorative />
            <div>
              <strong>{project.owner}</strong>
              <span>
                {project.major || "校园用户"} · {project.time}发布
              </span>
              {verificationLine}
            </div>
          </div>
        </div>

        <div className="detail-body">
          <div className="demand-meta-grid">
            <div>
              <Users size={17} />
              <span>团队成员</span>
              <strong>{project.memberLimitText}</strong>
            </div>
            <div>
              <Target size={17} />
              <span>开放角色</span>
              <strong>{project.openRoleCount} 个</strong>
            </div>
            <div>
              <CalendarRange size={17} />
              <span>项目周期</span>
              <strong>{project.periodText}</strong>
            </div>
          </div>

          {roles.length > 0 && (
            <div className="detail-section">
              <h4>招募角色</h4>
              <ul className="role-list">
                {roles.map((role) => {
                  const percent = Math.min(
                    100,
                    Math.round(((role.filledCount ?? 0) / Math.max(1, role.headcount ?? 1)) * 100)
                  );
                  return (
                    <li key={role.id} className={role.openCount === 0 ? "is-full" : ""}>
                      <div className="role-list__head">
                        <strong>{role.name}</strong>
                        <span>
                          {role.filledCount} / {role.headcount}
                          {role.openCount === 0 ? " · 已招满" : ""}
                        </span>
                      </div>
                      <div className="role-list__bar" aria-hidden="true">
                        <span style={{ width: `${percent}%` }} />
                      </div>
                      {role.description && <p>{role.description}</p>}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div className="detail-section">
            <h4>项目说明</h4>
            <p className="detail-copy">{project.longDescription || project.description}</p>
          </div>

          <div className="detail-section">
            <h4>团队成员 · {project.memberCount} 人</h4>
            {members.length === 0 ? (
              <p className="detail-copy">还没有成员信息，等发起人补充。</p>
            ) : (
              <ul className="member-list">
                {members.map((member) => (
                  <li key={member.id}>
                    <UserAvatarLink
                      userId={member.id}
                      variant={member.avatar}
                      name={member.name}
                      size={34}
                    />
                    <div className="member-list__main">
                      <strong>
                        {member.name}
                        {member.id === project.ownerId && (
                          <span className="member-list__badge">发起人</span>
                        )}
                      </strong>
                      <span>
                        {member.roleName || member.major || "团队成员"}
                      </span>
                    </div>
                    {isOwner && member.id !== project.ownerId && (
                      <button
                        type="button"
                        className="member-list__remove"
                        onClick={() => removeMember(member)}
                        disabled={busyAction === `member-${member.id}`}
                      >
                        <Trash2 size={14} />
                        移除
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {isOwner && project.statusCode !== "DRAFT" && (
            <div className="detail-section">
              <h4>
                收到的申请
                {pendingCount > 0 && <span className="detail-section__badge">{pendingCount}</span>}
              </h4>
              {applicationsLoading ? (
                <p className="detail-copy">正在加载申请…</p>
              ) : applications.length === 0 ? (
                <p className="detail-copy">还没有人申请，把项目分享给同学试试。</p>
              ) : (
                <ul className="application-list">
                  {applications.map((application) => (
                    <li key={application.id}>
                      <UserAvatarLink
                        userId={application.applicantId}
                        variant={application.avatar}
                        name={application.name}
                        size={34}
                      />
                      <div className="application-list__main">
                        <div className="application-list__head">
                          <strong>{application.name}</strong>
                          <span className={`status-pill status-pill--${application.statusTone}`}>
                            <span />
                            {application.status}
                          </span>
                        </div>
                        <span className="application-list__meta">
                          {[
                            application.major,
                            application.roleId
                              ? `申请 ${roleNameById.get(application.roleId) ?? "角色"}`
                              : null,
                            application.time,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        {application.message && (
                          <p className="application-list__message">{application.message}</p>
                        )}
                      </div>
                      {application.statusCode === "PENDING" && (
                        <div className="application-list__actions">
                          <button
                            type="button"
                            className="btn btn--primary btn--sm"
                            onClick={() => review(application, "APPROVE")}
                            disabled={busyAction === application.id}
                          >
                            <CheckCircle2 size={14} />
                            通过
                          </button>
                          <button
                            type="button"
                            className="btn btn--outline btn--sm"
                            onClick={() => review(application, "REJECT")}
                            disabled={busyAction === application.id}
                          >
                            <XCircle size={14} />
                            拒绝
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <ReviewList
            targetType="PROJECT"
            targetId={project.id}
            enabled={isCompleted && project.source === "api"}
            refreshKey={reviewState.refreshKey}
          />

          {applyOpen && !isOwner && !isMember && (
            <div className="apply-box">
              <h4>申请加入「{project.title}」</h4>
              {openRoles.length > 0 && (
                <div className="field">
                  <label htmlFor="apply-role">想加入的角色</label>
                  <select
                    id="apply-role"
                    className="select"
                    value={applyRoleId}
                    onChange={(event) => setApplyRoleId(event.target.value)}
                  >
                    <option value="">暂不指定</option>
                    {openRoles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}（还缺 {role.openCount} 人）
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="field">
                <label htmlFor="apply-message">申请说明（选填）</label>
                <textarea
                  id="apply-message"
                  className="textarea"
                  value={applyMessage}
                  onChange={(event) => setApplyMessage(event.target.value)}
                  placeholder="简单介绍你的技能、能投入的时间和做过的相关项目"
                  rows={3}
                  maxLength={500}
                />
                <span className="profile-edit__counter">{applyMessage.length} / 500</span>
              </div>
              <div className="apply-box__actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--md"
                  onClick={() => setApplyOpen(false)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="btn btn--primary btn--md"
                  onClick={submitApplication}
                  disabled={applying}
                >
                  {applying ? "正在提交…" : "提交申请"}
                </button>
              </div>
            </div>
          )}

          {hintText && <p className="detail-hint">{hintText}</p>}
        </div>
      </div>

      <div className="detail-actions">
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() =>
            openReport({
              targetType: "PROJECT",
              targetId: project.id,
              targetTitle: project.title,
            })
          }
        >
          <ShieldAlert size={16} />
          举报
        </button>
        {secondaryAction}
        {primaryAction}
      </div>
      </Modal>

      <ReviewModal
        open={reviewState.modalOpen}
        onClose={reviewState.closeModal}
        entries={reviewState.entries}
        onSubmitted={handleReviewSubmitted}
      />
    </>
  );
}
