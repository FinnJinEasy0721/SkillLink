import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Clock3,
  Layers3,
  MessageCircle,
  ShieldAlert,
  Star,
} from "lucide-react";
import Modal from "./Modal";
import Avatar from "./Avatar";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useReport } from "../context/ReportContext";
import { conversationApi, favoriteApi } from "../api";

export default function SkillDetailModal({ skill, open, onClose }) {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const { showToast } = useToast();
  const { openReport } = useReport();
  const [favoriting, setFavoriting] = useState(false);
  const [favorited, setFavorited] = useState(Boolean(skill?.isFavorite));
  const [contacting, setContacting] = useState(false);

  // 打开详情时查询真实收藏状态，避免"已收藏"却显示成未收藏
  useEffect(() => {
    if (!open || !skill?.id) return undefined;
    if (!isLoggedIn || skill.source !== "api") {
      setFavorited(Boolean(skill.isFavorite));
      return undefined;
    }

    let active = true;
    favoriteApi
      .checkFavorite("SKILL", skill.id)
      .then((result) => {
        if (active) setFavorited(Boolean(result?.favorited));
      })
      .catch(() => {
        // 查询失败时保留列表里已知的状态
      });

    return () => {
      active = false;
    };
  }, [open, skill?.id, skill?.source, skill?.isFavorite, isLoggedIn]);

  if (!skill) return null;

  const requireLogin = (notice) => {
    onClose?.();
    navigate("/login", { state: { notice } });
  };

  const isLiveData = skill.source === "api";

  const favorite = async () => {
    if (!isLoggedIn) {
      requireLogin(`登录后即可收藏${skill.name}的技能。`);
      return;
    }
    if (!isLiveData) {
      showToast("当前是离线演示数据，启动后端后即可收藏。", "info");
      return;
    }

    setFavoriting(true);
    try {
      const nextFavorited = await favoriteApi.toggleFavorite("SKILL", skill.id);
      setFavorited(nextFavorited);
      showToast(
        nextFavorited ? "已收藏这位同学，之后可以在收藏中查看。" : "已取消收藏。",
        "success"
      );
    } catch (error) {
      showToast(error?.message ?? "收藏失败，请稍后再试。", "error");
    } finally {
      setFavoriting(false);
    }
  };

  const contact = async () => {
    if (!isLoggedIn) {
      requireLogin(`登录后即可向${skill.name}发起合作邀请。`);
      return;
    }
    if (!isLiveData || !skill.ownerId) {
      showToast("当前是离线演示数据，启动后端后即可发起合作。", "info");
      return;
    }

    setContacting(true);
    try {
      const result = await conversationApi.createConversation({
        targetUserId: skill.ownerId,
        contextType: "SKILL",
        contextId: skill.id,
        firstMessage: `你好，看到你的「${skill.title}」技能，想和你聊聊合作。`,
      });
      onClose?.();
      showToast(
        result?.created === false
          ? `已打开与${skill.name}的会话。`
          : `已向${skill.name}发起合作邀请，等待对方回复。`,
        "success"
      );
      if (result?.id) navigate(`/messages/${result.id}`);
    } catch (error) {
      showToast(error?.message ?? "发起合作失败，请稍后再试。", "error");
    } finally {
      setContacting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      ariaLabel={`${skill.name}的技能详情`}
      size="lg"
      className="detail-modal"
    >
      <div className="detail-modal__scroll">
        <div className="skill-detail-hero">
          <span className="skill-detail-hero__pattern" aria-hidden="true" />
          <div className="skill-detail-hero__top">
            <span className="tag tag--brand">{skill.category}</span>
            <span className={`status-pill status-pill--${skill.statusTone}`}>
              <span />
              {skill.status}
            </span>
          </div>
          <div
            className={`skill-detail-hero__person ${skill.ownerId ? "is-link" : ""}`.trim()}
            role={skill.ownerId ? "link" : undefined}
            tabIndex={skill.ownerId ? 0 : undefined}
            title={skill.ownerId ? `查看 ${skill.name} 的个人主页` : undefined}
            onClick={(event) => {
              if (!skill.ownerId) return;
              event.preventDefault();
              event.stopPropagation();
              onClose?.();
              navigate(`/users/${skill.ownerId}`);
            }}
            onKeyDown={(event) => {
              if (!skill.ownerId) return;
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              event.stopPropagation();
              onClose?.();
              navigate(`/users/${skill.ownerId}`);
            }}
          >
            <Avatar variant={skill.avatar} name={skill.name} size={76} decorative />
            <div>
              <h2>{skill.name}</h2>
              <p>{skill.major}</p>
              {/* 只有确实认证过才展示徽章；离线 mock 无该字段时按已认证处理 */}
              {(!skill.verificationStatus || skill.verificationStatus === "VERIFIED") && (
                <span className="verified-line">
                  <BadgeCheck size={15} />
                  已通过校园认证
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="detail-body">
          <span className="detail-kicker">专业技能</span>
          <h3>{skill.title}</h3>
          <p className="detail-lead">{skill.longDescription}</p>

          <div className="detail-stats">
            <div>
              <Star size={17} fill="currentColor" />
              <strong>{skill.rating}</strong>
              <span>同学评分</span>
            </div>
            <div>
              <Layers3 size={17} />
              <strong>{skill.collabs}</strong>
              <span>完成合作</span>
            </div>
            <div>
              <Clock3 size={17} />
              <strong>{skill.response}</strong>
              <span>响应速度</span>
            </div>
          </div>

          <div className="detail-section">
            <h4>技能标签</h4>
            <div className="tag-row">
              {skill.tags.map((tag) => (
                <span className="tag" key={tag}>{tag}</span>
              ))}
            </div>
          </div>

          <div className="detail-section">
            <h4>作品与经历</h4>
            <ul className="detail-list">
              {skill.works.map((work) => (
                <li key={work}>
                  <span className="detail-list__dot" />
                  {work}
                </li>
              ))}
            </ul>
          </div>

          <div className="availability-note">
            <Clock3 size={17} />
            <div>
              <strong>可合作时间</strong>
              <span>{skill.availability}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="detail-actions">
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() =>
            openReport({
              targetType: "SKILL",
              targetId: skill.id,
              targetTitle: skill.title,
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
        <button type="button" className="btn btn--primary" onClick={contact} disabled={contacting}>
          <MessageCircle size={17} />
          {contacting ? "正在发起…" : "发起合作"}
          <ArrowRight size={16} />
        </button>
      </div>
    </Modal>
  );
}
