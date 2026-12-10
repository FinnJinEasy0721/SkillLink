import { ArrowUpRight, Presentation, Repeat2, Users } from "lucide-react";
import Avatar from "./Avatar";

const ICONS = {
  Users,
  Repeat2,
  Presentation,
};

export default function DemandCard({ demand, onOpen }) {
  const Icon = ICONS[demand.icon] ?? Users;
  const open = () => onOpen?.(demand);
  const onKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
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
        <div className="demand-author">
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
