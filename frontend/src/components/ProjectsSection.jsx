import { Rocket } from "lucide-react";
import SectionHead from "./SectionHead";
import ProjectCard from "./ProjectCard";

/**
 * 首页「项目组队」区块。
 * 和技能 / 需求区一致：卡片就地打开详情，只有「查看全部」才跳转到 /projects。
 */
export default function ProjectsSection({ projects = [], onOpenProject, onViewAll }) {
  return (
    <section
      className="section projects-section"
      id="projects"
      aria-labelledby="projects-title"
    >
      <SectionHead
        title="看看大家正在组建什么"
        titleId="projects-title"
        description="想写进简历的项目，往往是从一次组队开始的"
        onAction={onViewAll}
      />
      {projects.length === 0 ? (
        <div className="skills-state">
          <Rocket size={26} aria-hidden="true" />
          <span>还没有公开的组队项目，登录后可以发布第一个。</span>
        </div>
      ) : (
        <div className="project-grid">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} onOpen={onOpenProject} />
          ))}
        </div>
      )}
    </section>
  );
}
