import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Flag,
  Inbox,
  Loader2,
  MessageCircle,
  RefreshCw,
  Star,
  Undo2,
  X,
} from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import UserAvatarLink from "../components/UserAvatarLink";
import ReviewModal from "../components/ReviewModal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { conversationApi, isOfflineError, reviewApi } from "../api";
import {
  CONVERSATION_CONTEXT_VIEW,
  COOPERATION_STATUS_VIEW,
  viewOf,
} from "../utils/enumMaps";
import { formatRelativeTime } from "../utils/format";

const TABS = [
  { id: "ongoing", label: "进行中的合作" },
  { id: "completed", label: "已完成的合作" },
  { id: "terminated", label: "终止的合作" },
  { id: "pending", label: "等待对方接受" },
];

const CONFIRM_TEXT = {
  CANCEL: "确定取消这次合作邀请吗？取消后仍可以继续聊天。",
  COMPLETE: "确定将本次合作标记为已完成吗？",
  REQUEST_TERMINATE: "确定请求终止合作吗？需要对方确认后才会生效。",
  WITHDRAW_TERMINATE: "确定取消终止合作请求，恢复继续合作吗？",
  CONFIRM_TERMINATE: "确认终止本次合作？终止后不可恢复。",
  REJECT_TERMINATE: "确定驳回对方的终止合作请求，继续合作吗？",
};

const TOAST_TEXT = {
  CONFIRM: "合作已确认，可以开始协作了。",
  CANCEL: "已取消本次合作。",
  REQUEST_TERMINATE: "终止合作请求已发出，等待对方确认。",
  WITHDRAW_TERMINATE: "已取消终止合作请求，合作继续。",
  CONFIRM_TERMINATE: "本次合作已终止。",
  REJECT_TERMINATE: "已驳回终止合作请求，合作继续。",
};

/** 会话按合作状态归入四个记录分组；待确认阶段取消的合作不计入记录。 */
function bucketOf(conversation) {
  const status = conversation?.cooperation?.status ?? "CONFIRMED";
  if (status === "PENDING") return "pending";
  if (status === "COMPLETED") return "completed";
  if (status === "TERMINATED") return "terminated";
  if (status === "CONFIRMED") return "ongoing";
  return null;
}

function peerOf(conversation) {
  return conversation?.participants?.[0] ?? null;
}

function EmptyBlock({ title, description }) {
  return (
    <div className="records-empty">
      <Inbox size={26} aria-hidden="true" />
      <strong>{title}</strong>
      <span>{description}</span>
    </div>
  );
}

export default function RecordsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isLoggedIn, restoring } = useAuth();
  const { showToast } = useToast();

  const [conversations, setConversations] = useState([]);
  const [reviewable, setReviewable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [actionBusyId, setActionBusyId] = useState(null);

  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewEntries, setReviewEntries] = useState([]);

  const requestedTab = searchParams.get("tab");
  const activeTab = TABS.some((tab) => tab.id === requestedTab) ? requestedTab : "ongoing";

  useEffect(() => {
    document.title = "SkillLink记录 · SkillLink";
    return () => {
      document.title = "SkillLink · 让技能遇见更多可能";
    };
  }, []);

  useEffect(() => {
    if (restoring || isLoggedIn) return;
    navigate("/login", {
      state: { notice: "登录后即可查看你的 SkillLink 合作记录。" },
      replace: true,
    });
  }, [restoring, isLoggedIn, navigate]);

  const load = useCallback(async () => {
    if (!isLoggedIn) return;
    setLoading(true);
    try {
      const page = await conversationApi.listConversations({ pageSize: 100 });
      setConversations(page?.items ?? []);
      setError("");
      setOffline(false);
    } catch (loadError) {
      if (isOfflineError(loadError)) {
        setOffline(true);
      } else {
        setError(loadError?.message ?? "合作记录加载失败，请稍后再试。");
      }
    } finally {
      setLoading(false);
    }

    // 待评价清单单独拉取，失败不打断记录列表展示
    try {
      const data = await reviewApi.listMyReviewable();
      setReviewable(data?.items ?? []);
    } catch {
      setReviewable([]);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    load();
  }, [load]);

  const switchTab = (id) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", id);
    setSearchParams(next, { replace: true });
  };

  const counts = useMemo(() => {
    const result = { ongoing: 0, completed: 0, terminated: 0, pending: 0 };
    for (const conversation of conversations) {
      const bucket = bucketOf(conversation);
      if (bucket) result[bucket] += 1;
    }
    return result;
  }, [conversations]);

  const visible = useMemo(
    () =>
      conversations
        .filter((conversation) => bucketOf(conversation) === activeTab)
        .sort((left, right) =>
          String(right.lastMessageAt ?? right.createdAt ?? "").localeCompare(
            String(left.lastMessageAt ?? left.createdAt ?? "")
          )
        ),
    [conversations, activeTab]
  );

  const runAction = async (conversationId, action) => {
    if (actionBusyId) return;
    if (CONFIRM_TEXT[action] && !window.confirm(CONFIRM_TEXT[action])) return;
    setActionBusyId(conversationId);
    try {
      await conversationApi.updateCooperation(conversationId, action);
      showToast(TOAST_TEXT[action] ?? "合作状态已更新。", "success");
      await load();
    } catch (actionError) {
      showToast(actionError?.message ?? "操作失败，请稍后再试。", "error");
    } finally {
      setActionBusyId(null);
    }
  };

  const openReview = (conversationId) => {
    setReviewEntries(
      reviewable.filter(
        (item) => item.targetType === "CONVERSATION" && item.targetId === conversationId
      )
    );
    setReviewOpen(true);
  };

  const onReviewSubmitted = async () => {
    try {
      const data = await reviewApi.listMyReviewable();
      setReviewable(data?.items ?? []);
    } catch {
      // 刷新失败不打断弹窗
    }
  };

  const stop = (event) => event.stopPropagation();

  const renderActions = (conversation) => {
    const { cooperation } = conversation;
    const status = cooperation?.status ?? "CONFIRMED";
    const role = cooperation?.myRole ?? null;
    const termination = cooperation?.termination ?? null;
    const isRequester = termination?.requestedBy === user?.id;
    const busy = actionBusyId === conversation.id;
    const btn = (label, action, className, Icon) => (
      <button
        key={action + label}
        type="button"
        className={`btn btn--sm ${className}`}
        disabled={busy}
        onClick={(event) => {
          stop(event);
          runAction(conversation.id, action);
        }}
      >
        {Icon && <Icon size={14} />}
        {label}
      </button>
    );

    if (status === "CONFIRMED") {
      if (termination && isRequester) {
        return [btn("取消请求终止合作", "WITHDRAW_TERMINATE", "btn--primary", Undo2)];
      }
      if (termination && !isRequester) {
        return [
          btn("确认终止合作", "CONFIRM_TERMINATE", "btn--danger", X),
          btn("驳回终止合作请求", "REJECT_TERMINATE", "btn--outline", Check),
        ];
      }
      return [btn("请求终止合作", "REQUEST_TERMINATE", "btn--outline", Flag)];
    }

    if (status === "COMPLETED") {
      const pending = reviewable.filter(
        (item) =>
          item.targetType === "CONVERSATION" &&
          item.targetId === conversation.id &&
          !item.reviewed
      ).length;
      return [
        <button
          key="review"
          type="button"
          className="btn btn--sm btn--primary"
          onClick={(event) => {
            stop(event);
            openReview(conversation.id);
          }}
        >
          <Star size={14} />
          {pending > 0 ? "评价伙伴" : "查看评价"}
        </button>,
      ];
    }

    if (status === "PENDING") {
      if (role === "INITIATOR") {
        return [btn("取消合作", "CANCEL", "btn--outline", X)];
      }
      return [
        btn("确认合作", "CONFIRM", "btn--primary", Check),
        btn("放弃合作", "CANCEL", "btn--outline", X),
      ];
    }

    return [];
  };

  const renderCard = (conversation) => {
    const peer = peerOf(conversation);
    const cooperation = conversation.cooperation ?? {};
    const statusView = viewOf(COOPERATION_STATUS_VIEW, cooperation.status);
    const contextView = viewOf(CONVERSATION_CONTEXT_VIEW, conversation.contextType);
    const termination = cooperation.termination ?? null;
    const isRequester = termination?.requestedBy === user?.id;
    const moment =
      cooperation.completedAt ??
      cooperation.terminatedAt ??
      cooperation.confirmedAt ??
      conversation.lastMessageAt ??
      conversation.createdAt;

    let alert = "";
    if (termination) {
      alert = isRequester
        ? "你已请求终止合作，等待对方确认（可主动取消请求恢复合作）"
        : "对方请求终止合作，请确认或驳回";
    } else if (cooperation.status === "PENDING") {
      alert =
        cooperation.myRole === "INITIATOR"
          ? "邀请已发出，等待对方接受，你可以主动取消"
          : "对方发起的合作，等待你确认";
    }

    return (
      <div
        key={conversation.id}
        className="record-card"
        role="button"
        tabIndex={0}
        onClick={() => navigate(`/messages/${conversation.id}`)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            navigate(`/messages/${conversation.id}`);
          }
        }}
      >
        <div className="record-card__main">
          {/* 整卡点击进会话，所以头像自己会阻止冒泡：点头像去对方主页，点其他地方进会话 */}
          <UserAvatarLink
            userId={peer?.id}
            variant={peer?.avatarKey ?? "lin"}
            name={peer?.name ?? conversation.title ?? "同学"}
            size={44}
          />
          <div className="record-card__info">
            <div className="record-card__top">
              <strong>{peer?.name ?? conversation.title ?? "同学"}</strong>
              <span className={`record-badge record-badge--${statusView.tone}`}>
                {statusView.label}
              </span>
            </div>
            <span className="record-card__meta">
              {contextView.label} · {cooperation.myRole === "INITIATOR" ? "我发起" : "对方发起"} ·{" "}
              {formatRelativeTime(moment)}
            </span>
            {alert && <span className="record-card__alert">{alert}</span>}
          </div>
        </div>

        <div className="record-card__actions" onClick={stop}>
          {renderActions(conversation)}
          <button
            type="button"
            className="btn btn--sm btn--ghost"
            onClick={(event) => {
              stop(event);
              navigate(`/messages/${conversation.id}`);
            }}
          >
            <MessageCircle size={14} />
            查看会话
          </button>
        </div>
        <ArrowRight size={16} className="record-card__arrow" aria-hidden="true" />
      </div>
    );
  };

  return (
    <div className="app-page records-page">
      <Header activeNav="" onNavigate={() => navigate("/")} />

      <main className="container records-container">
        <header className="records-head">
          <div>
            <span className="records-eyebrow">
              <ClipboardList size={14} />
              SkillLink记录
            </span>
            <h1>我的合作记录</h1>
            <p>回顾每一次合作：进行中、已完成、已终止，以及仍在等待对方接受的邀请。</p>
          </div>
          <button type="button" className="records-refresh" onClick={load}>
            <RefreshCw size={15} />
            刷新
          </button>
        </header>

        {offline && (
          <div className="inline-alert inline-alert--info records-alert">
            <AlertCircle size={17} />
            <span>未连接后端服务，暂时无法读取真实合作记录。</span>
          </div>
        )}

        <div className="records-tabs" role="tablist" aria-label="合作记录分区">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`records-tab ${activeTab === tab.id ? "is-active" : ""}`}
              onClick={() => switchTab(tab.id)}
            >
              {tab.label}
              <span>{counts[tab.id]}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="records-state" role="status">
            <Loader2 size={18} className="messages-spin" />
            <span>正在加载合作记录…</span>
          </div>
        ) : error ? (
          <div className="records-state records-state--error">
            <AlertCircle size={18} />
            <span>{error}</span>
            <button type="button" onClick={load}>
              重试
            </button>
          </div>
        ) : visible.length === 0 ? (
          <EmptyBlock
            title={`这里还没有${TABS.find((tab) => tab.id === activeTab)?.label ?? "合作"}`}
            description="在技能或需求详情里点「发起合作」，新的合作会自动出现在这里。"
          />
        ) : (
          <div className="records-list">{visible.map(renderCard)}</div>
        )}

        <p className="records-note">
          待确认阶段取消或放弃的合作不计入记录；已完成与已终止的合作会长期保留，方便回看与互评。
          终止合作需要对方确认后才生效，发起方在对方回应前可以主动取消请求恢复继续合作。
        </p>
      </main>

      <Footer onNavigate={() => navigate("/")} />

      <ReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        entries={reviewEntries}
        onSubmitted={onReviewSubmitted}
      />
    </div>
  );
}
