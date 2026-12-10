import { Check, Shapes } from "lucide-react";
import SectionHead from "./SectionHead";
import { CATEGORY_ICONS as ICONS } from "../utils/categoryIcons.js";

export default function Categories({ categories, selectedId, onSelect, onViewAll }) {
  return (
    <section className="section categories-section" id="skills" aria-labelledby="categories-title">
      <SectionHead
        title="探索技能分类"
        titleId="categories-title"
        description="从兴趣出发，找到想认识的同频伙伴"
        onAction={onViewAll}
      />
      <div className="category-grid">
        {categories.map((category) => {
          const Icon = ICONS[category.icon] ?? Shapes;
          const selected = selectedId === category.id;
          return (
            <button
              key={category.id}
              type="button"
              className={`category-card tone-${category.tone} ${selected ? "is-selected" : ""}`}
              onClick={() => onSelect(category.id)}
              aria-pressed={selected}
              aria-label={`${category.name}，${category.count}${selected ? "，已选择" : ""}`}
            >
              <span className="category-card__top">
                <span className="category-card__icon">
                  <Icon size={22} strokeWidth={1.9} />
                </span>
                {selected && (
                  <span className="category-card__check">
                    <Check size={12} strokeWidth={3} />
                  </span>
                )}
              </span>
              <strong>{category.name}</strong>
              <span className="category-card__count">{category.count}</span>
            </button>
          );
        })}
      </div>
      {selectedId && (
        <div className="category-note">
          <span>
            已选择「{categories.find((item) => item.id === selectedId)?.name}」
          </span>
          <button type="button" onClick={() => onSelect(null)}>
            清除筛选
          </button>
        </div>
      )}
    </section>
  );
}
