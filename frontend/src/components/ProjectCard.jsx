import { useNavigate } from "react-router-dom";
import { ArrowUpRight, Users } from "lucide-react";
import Avatar from "./Avatar";

/**
 * 项目卡片。
 * 与需求卡片保持同一套交互（整卡可点、键盘可达），额外突出招募角色与人数进度。
 */
export default function ProjectCard({ project, onOpen }) {
  const navigate = useNavigate();
  const open = () => onOpen?.(project);
  const onKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
  };

  const roles = Array.isArray(project.roles) ? project.roles : [];
  const visibleRoles = roles.slice(0, 3);
  const restCount = Math.max(0, roles.length - visibleRoles.length);

  // 发起人区可点进对方主页；没有 ownerId（离线演示数据）时退回纯展示
  const ownerId = project.ownerId ?? null;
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
      className={`project-card project-card--${project.statusTone}`}
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={onKeyDown}
      aria-label={`查看项目：${project.title}`}
    >
      <div className="project-card__top">
        <span className="tag tag--brand">{project.category}</span>
        <span className={`status-pill status-pill--${project.statusTone}`}>
          <span />
          {project.status}
        </span>
      </div>

      <h3>{project.title}</h3>
      <p>{project.description}</p>

      {roles.length > 0 && (
        <div className="project-card__roles">
          {visibleRoles.map((role) => (
            <span className="role-chip" key={role.id ?? role.name}>
              <span className="role-chip__name">{role.name}</span>
              <span className="role-chip__count">
                {role.filledCount}/{role.headcount}
              </span>
            </span>
          ))}
          {restCount > 0 && <span className="role-chip role-chip--more">+{restCount} 个角色</span>}
        </div>
      )}

      <div className="project-card__footer">
        <div
          className={`demand-author ${ownerId ? "is-link" : ""}`.trim()}
          role={ownerId ? "link" : undefined}
          tabIndex={ownerId ? 0 : undefined}
          title={ownerId ? `查看 ${project.owner} 的个人主页` : undefined}
          onClick={openOwner}
          onKeyDown={onOwnerKeyDown}
        >
          <Avatar variant={project.avatar} name={project.owner} size={28} decorative />
          <div>
            <strong>{project.owner}</strong>
            <span>{project.time}发布</span>
          </div>
        </div>
        <span className="project-card__members">
          <Users size={14} />
          {project.memberLimitText}
          <ArrowUpRight size={15} className="project-card__arrow" />
        </span>
      </div>
    </article>
  );
}
