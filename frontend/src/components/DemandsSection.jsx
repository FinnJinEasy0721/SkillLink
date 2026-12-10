import { SearchX } from "lucide-react";
import SectionHead from "./SectionHead";
import DemandCard from "./DemandCard";

export default function DemandsSection({ demands = [], onOpenDemand, onViewAll }) {
  return (
    <section className="section demands-section" id="demands" aria-labelledby="demands-title">
      <SectionHead
        title="看看大家正在寻找什么"
        titleId="demands-title"
        description="一条真实的需求，可能就是一次新合作的开始"
        onAction={onViewAll}
      />
      {demands.length === 0 ? (
        <div className="skills-state">
          <SearchX size={26} aria-hidden="true" />
          <span>还没有人发布需求，登录后可以发布第一条。</span>
        </div>
      ) : (
        <div className="demand-grid">
          {demands.map((demand) => (
            <DemandCard key={demand.id} demand={demand} onOpen={onOpenDemand} />
          ))}
        </div>
      )}
    </section>
  );
}
