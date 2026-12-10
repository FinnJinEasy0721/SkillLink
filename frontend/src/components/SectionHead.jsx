import { ArrowUpRight } from "lucide-react";

export default function SectionHead({ title, titleId, description, actionLabel = "查看全部", onAction }) {
  return (
    <div className="section-head">
      <div className="section-head__copy">
        <h2 className="section-title" id={titleId}>{title}</h2>
        {description && <p className="section-description">{description}</p>}
      </div>
      {onAction && (
        <button type="button" className="section-link" onClick={onAction}>
          {actionLabel}
          <ArrowUpRight size={16} />
        </button>
      )}
    </div>
  );
}
