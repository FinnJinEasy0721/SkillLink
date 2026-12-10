import { useNavigate } from "react-router-dom";
import { ArrowUpRight, Star } from "lucide-react";
import Avatar from "./Avatar";

export default function SkillCard({ skill, onOpen }) {
  const navigate = useNavigate();
  const open = () => onOpen?.(skill);
  const onKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
  };

  // 头像与名字可点进对方主页；没有 ownerId（离线演示数据）时退回纯展示
  const ownerId = skill.ownerId ?? null;
  const openOwner = (event) => {
    if (!ownerId) return;
    event.preventDefault();
    event.stopPropagation();
    navigate(`/users/${ownerId}`);
  };
  const onOwnerKeyDown = (event) => {
    if (!ownerId) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    openOwner(event);
  };

  return (
    <article
      className="skill-card"
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={onKeyDown}
      aria-label={`查看${skill.name}的技能：${skill.title}`}
    >
      <div className="skill-card__top">
        <div
          className={`skill-card__person ${ownerId ? "is-link" : ""}`.trim()}
          role={ownerId ? "link" : undefined}
          tabIndex={ownerId ? 0 : undefined}
          title={ownerId ? `查看 ${skill.name} 的个人主页` : undefined}
          onClick={openOwner}
          onKeyDown={onOwnerKeyDown}
        >
          <Avatar variant={skill.avatar} name={skill.name} size={48} decorative />
          <div className="skill-card__identity">
            <h3>{skill.name}</h3>
            <p>{skill.major}</p>
          </div>
        </div>
        <span className={`status-pill status-pill--${skill.statusTone}`}>
          <span />
          {skill.status}
        </span>
      </div>

      <div className="skill-card__body">
        <span className="skill-card__category">{skill.category}</span>
        <h4>{skill.title}</h4>
        <p>{skill.description}</p>
      </div>

      <div className="tag-row" aria-label="技能标签">
        {skill.tags.map((tag) => (
          <span className="tag" key={tag}>{tag}</span>
        ))}
      </div>

      <div className="skill-card__footer">
        <span className="rating">
          <Star size={13} fill="currentColor" />
          {skill.rating}
          <span className="rating__muted">· {skill.collabs} 次合作</span>
        </span>
        <span className="card-detail-link">
          查看详情
          <ArrowUpRight size={15} />
        </span>
      </div>
    </article>
  );
}
