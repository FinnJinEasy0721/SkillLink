import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bookmark,
  CalendarClock,
  CheckCircle2,
  Gift,
  MessageCircle,
  ShieldAlert,
  Star,
  Users,
} from "lucide-react";
import Modal from "./Modal";
import Avatar from "./Avatar";
import ReviewModal from "./ReviewModal";
import ReviewList from "./ReviewList";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useReport } from "../context/ReportContext";
import { useReviewable } from "../hooks/useReviewable";
import { conversationApi, demandApi, favoriteApi } from "../api";

// 项目组队已迁移到独立板块，这里只保留技能交换 / 技能求助的 CTA
const CTA_LABELS = {
  技能交换: "发起交换",
  技能需求: "我可以帮忙",
};

export default function DemandDetailModal({ demand, open, onClose, onChanged }) {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const { showToast } = useToast();
  const { openReport } = useReport();
  const [applying, setApplying] = useState(false);
  const [favoriting, setFavoriting] = useState(false);
  const [chatting, setChatting] = useState(false);
  const [favorited, setFavorited] = useState(Boolean(demand?.isFavorite));

  // 打开详情时查询真实收藏状态
  useEffect(() => {
    if (!open || !demand?.id) return undefined;
    if (!isLoggedIn || demand.source !== "api") {
      setFavorited(Boolean(demand.isFavorite));
      return undefined;
    }

    let active = true;
    favoriteApi
      .checkFavorite("DEMAND", demand.id)
      .then((result) => {
        if (active) setFavorited(Boolean(result?.favorited));
      })
      .catch(() => {
        // 查询失败时保留已知状态
      });

    return () => {
      active = false;
    };
  }, [open, demand?.id, demand?.source, demand?.isFavorite, isLoggedIn]);

  const isCompleted = demand?.statusCode === "COMPLETED";
  const review = useReviewable({
    open,
    enabled: Boolean(isCompleted && isLoggedIn && demand?.source === "api"),
    targetType: isCompleted ? "DEMAND" : null,
    targetId: demand?.id ?? null,
  });

  if (!demand) return null;

  const isLiveData = demand.source === "api";

  const requireLogin = (notice) => {
    onClose?.();
    navigate("/login", { state: { notice } });
  };

  const handleReviewSubmitted = () => {
    review.onSubmitted();
    onChanged?.();
  };

  const favorite = async () => {
    if (!isLoggedIn) {
      requireLogin("登录后即可收藏这条需求。");
      return;
    }
    if (!isLiveData) {
      showToast("当前是离线演示数据，启动后端后即可收藏。", "info");
      return;
    }

    setFavoriting(true);
    try {
      const nextFavorited = await favoriteApi.toggleFavorite("DEMAND", demand.id);
      setFavorited(nextFavorited);
      showToast(nextFavorited ? "已收藏这条需求。" : "已取消收藏。", "success");
    } catch (error) {
      showToast(error?.message ?? "收藏失败，请稍后再试。", "error");
    } finally {
      setFavoriting(false);
    }
  };

  /** 私聊对方：没有会话就新建，有了直接复用并进入聊天页。 */
  const chat = async () => {
    if (!isLoggedIn) {
      requireLogin(`登录后即可和${demand.author}私聊合作细节。`);
      return;
    }
    if (!isLiveData || !demand.publisherId) {
      showToast("当前是离线演示数据，启动后端后即可私聊对方。", "info");
      return;
    }

    setChatting(true);
    try {
      const result = await conversationApi.createConversation({
        targetUserId: demand.publisherId,
        contextType: "DEMAND",
        contextId: demand.id,
        firstMessage: `你好，看到你发布的「${demand.title}」，想和你私聊一下合作细节。`,
      });
      onClose?.();
      if (result?.id) navigate(`/messages/${result.id}`);
    } catch (error) {
      showToast(error?.message ?? "打开会话失败，请稍后再试。", "error");
    } finally {
      setChatting(false);
    }
  };

  const apply = async () => {
    if (!isLoggedIn) {
      requireLogin(`登录后即可响应「${demand.title}」。`);
      return;
    }
    if (!isLiveData) {
      showToast("当前是离线演示数据，启动后端后即可响应需求。", "info");
      return;
    }

    setApplying(true);
    try {
      await demandApi.applyToDemand(demand.id, {
        message: `你好，我对「${demand.title}」很感兴趣，想进一步了解合作细节。`,
      });
      onClose?.();
      showToast("申请已提交，对方处理后会通知你。", "success");
    } catch (error) {
      showToast(error?.message ?? "提交申请失败，请稍后再试。", "error");
    } finally {
      setApplying(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        ariaLabel={`需求详情：${demand.title}`}
        size="lg"
        className="detail-modal"
      >
      <div className="detail-modal__scroll">
        <div className="demand-detail-hero">
          <span className={`type-pill type-pill--${demand.tone}`}>{demand.type}</span>
          <h2>{demand.title}</h2>
          <p>{demand.longDescription}</p>
          <div
            className={`demand-detail-author ${demand.publisherId ? "is-link" : ""}`.trim()}
            role={demand.publisherId ? "link" : undefined}
            tabIndex={demand.publisherId ? 0 : undefined}
            title={demand.publisherId ? `查看 ${demand.author} 的个人主页` : undefined}
            onClick={() => {
              if (!demand.publisherId) return;
              onClose?.();
              navigate(`/users/${demand.publisherId}`);
            }}
            onKeyDown={(event) => {
              if (!demand.publisherId) return;
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              onClose?.();
              navigate(`/users/${demand.publisherId}`);
            }}
          >
            <Avatar variant={demand.avatar} name={demand.author} size={40} decorative />
            <div>
              <strong>{demand.author}</strong>
              <span>{demand.major} · {demand.time}发布</span>
            </div>
          </div>
        </div>

        <div className="detail-body">
          <div className="demand-meta-grid">
            <div>
              <Users size={17} />
              <span>已有回应</span>
              <strong>{demand.applicants} 人</strong>
            </div>
            <div>
              <CalendarClock size={17} />
              <span>时间安排</span>
              <strong>{demand.deadline}</strong>
            </div>
            <div>
              <Gift size={17} />
              <span>合作回报</span>
              <strong>{demand.reward}</strong>
            </div>
          </div>

          <div className="detail-section">
            <h4>希望你是</h4>
            <ul className="check-list">
              {demand.requirements.map((item) => (
                <li key={item}>
                  <CheckCircle2 size={17} />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="detail-section">
            <h4>合作说明</h4>
            <p className="detail-copy">
              {demand.members}。如果你对这个方向感兴趣，可以先用站内消息简单介绍自己，
              再说说你能投入的时间和擅长的部分。双方确认后再开始合作。
            </p>
          </div>

          <ReviewList
            targetType="DEMAND"
            targetId={demand.id}
            enabled={isCompleted && isLiveData}
            refreshKey={review.refreshKey}
          />
        </div>
      </div>

      <div className="detail-actions">
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() =>
            openReport({
              targetType: "DEMAND",
              targetId: demand.id,
              targetTitle: demand.title,
            })
          }
        >
          <ShieldAlert size={16} />
          举报
        </button>
        <button
          type="button"
          className={`btn ${favorited ? "btn--soft is-favorited" : "btn--outline"}`}
          onClick={favorite}
          disabled={favoriting}
          aria-pressed={favorited}
        >
          <Bookmark size={17} fill={favorited ? "currentColor" : "none"} />
          {favoriting ? "处理中…" : favorited ? "已收藏" : "收藏"}
        </button>
        <button type="button" className="btn btn--outline" onClick={chat} disabled={chatting}>
          <MessageCircle size={17} />
          {chatting ? "正在打开…" : "私聊"}
        </button>
        {isCompleted ? (
          review.loading ? (
            <button type="button" className="btn btn--state" disabled>
              载入评价信息…
            </button>
          ) : review.entries.length === 0 ? (
            <button type="button" className="btn btn--state" disabled>
              <CheckCircle2 size={16} />
              合作已完成
            </button>
          ) : review.pendingCount > 0 ? (
            <button type="button" className="btn btn--primary" onClick={review.openModal}>
              <Star size={16} />
              评价伙伴
            </button>
          ) : (
            <button type="button" className="btn btn--state" disabled>
              <CheckCircle2 size={16} />
              已评价
            </button>
          )
        ) : (
          <button type="button" className="btn btn--primary" onClick={apply} disabled={applying}>
            {applying ? "正在提交…" : CTA_LABELS[demand.type] ?? "联系对方"}
            <ArrowRight size={16} />
          </button>
        )}
      </div>
      </Modal>

      <ReviewModal
        open={review.modalOpen}
        onClose={review.closeModal}
        entries={review.entries}
        onSubmitted={handleReviewSubmitted}
      />
    </>
  );
}
