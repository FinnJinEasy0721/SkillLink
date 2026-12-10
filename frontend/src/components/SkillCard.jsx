import { ArrowUpRight, Star } from "lucide-react";
import Avatar from "./Avatar";

export default function SkillCard({ skill, onOpen }) {
  const open = () => onOpen?.(skill);
  const onKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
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
        <Avatar variant={skill.avatar} name={skill.name} size={48} decorative />
        <div className="skill-card__identity">
          <h3>{skill.name}</h3>
          <p>{skill.major}</p>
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
