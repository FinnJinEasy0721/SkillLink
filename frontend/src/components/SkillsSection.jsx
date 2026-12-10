import { SearchX } from "lucide-react";
import SectionHead from "./SectionHead";
import SkillCard from "./SkillCard";

export default function SkillsSection({
  skills = [],
  onOpenSkill,
  onViewAll,
  title = "发现优质技能",
  description = "认识正在寻找伙伴的同学，也许下一次合作就从这里开始",
  loading = false,
  emptyText = "还没有人发布技能，登录后可以发布你的第一张技能卡片。",
}) {
  return (
    <section className="section skills-section" aria-labelledby="skills-title">
      <SectionHead
        title={title}
        titleId="skills-title"
        description={description}
        onAction={onViewAll}
      />
      {loading ? (
        <div className="skills-state" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>正在加载分类技能…</span>
        </div>
      ) : skills.length === 0 ? (
        <div className="skills-state">
          <SearchX size={26} aria-hidden="true" />
          <span>{emptyText}</span>
        </div>
      ) : (
        <div className="skill-grid">
          {skills.map((skill) => (
            <SkillCard key={skill.id} skill={skill} onOpen={onOpenSkill} />
          ))}
        </div>
      )}
    </section>
  );
}
