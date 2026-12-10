import { useNavigate } from "react-router-dom";
import { ArrowUpRight, Presentation, Repeat2, Users } from "lucide-react";
import Avatar from "./Avatar";

const ICONS = {
  Users,
  Repeat2,
  Presentation,
};

export default function DemandCard({ demand, onOpen }) {
  const navigate = useNavigate();
  const Icon = ICONS[demand.icon] ?? Users;
  const open = () => onOpen?.(demand);
  const onKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
  };

  // 作者区可点进对方主页；没有 publisherId（离线演示数据）时退回纯展示
  const authorId = demand.publisherId ?? null;
  const openAuthor = (event) => {
    if (!authorId) return;
    event.preventDefault();
    event.stopPropagation();
    navigate(`/users/${authorId}`);
  };
  const onAuthorKeyDown = (event) => {
    if (!authorId) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    openAuthor(event);
  };

  return (
    <article
      className={`demand-card demand-card--${demand.tone}`}
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={onKeyDown}
      aria-label={`查看需求：${demand.title}`}
    >
      <div className="demand-card__top">
        <span className={`type-pill type-pill--${demand.tone}`}>
          <Icon size={14} strokeWidth={2} />
          {demand.type}
        </span>
        <span className="demand-card__applicants">{demand.applicants} 人感兴趣</span>
      </div>

      <h3>{demand.title}</h3>
      <p>{demand.description}</p>

      <div className="demand-card__footer">
        <div
          className={`demand-author ${authorId ? "is-link" : ""}`.trim()}
          role={authorId ? "link" : undefined}
          tabIndex={authorId ? 0 : undefined}
          title={authorId ? `查看 ${demand.author} 的个人主页` : undefined}
          onClick={openAuthor}
          onKeyDown={onAuthorKeyDown}
        >
          <Avatar variant={demand.avatar} name={demand.author} size={28} decorative />
          <div>
            <strong>{demand.author}</strong>
            <span>{demand.time}</span>
          </div>
        </div>
        <span className="demand-card__cta">
          查看详情
          <ArrowUpRight size={16} />
        </span>
      </div>
    </article>
  );
}
