import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, RotateCw, Shapes } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import useSiteNavigate from "../hooks/useSiteNavigate";
import { categoryApi, toCategoryViews } from "../api";
import { CATEGORY_ICONS } from "../utils/categoryIcons.js";

/**
 * 接口只下发 code，图标与配色在前端按分类映射。
 * 这里与首页 mock 的视觉保持一致，未收录的分类回退到适配器给的值。
 */
const CATEGORY_PRESENTATION = {
  development: { icon: "Code2", tone: "blue" },
  design: { icon: "PenTool", tone: "violet" },
  modeling: { icon: "Box", tone: "amber" },
  video: { icon: "Clapperboard", tone: "rose" },
  tutoring: { icon: "GraduationCap", tone: "green" },
  other: { icon: "Shapes", tone: "slate" },
};

/** 分类总览：首页「探索技能分类 → 查看全部」的落地页，点分类直接进技能大厅。 */
export default function CategoriesPage() {
  const navigate = useNavigate();
  const onNavigate = useSiteNavigate();

  const [state, setState] = useState({ loading: true, error: null, categories: [] });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setState((prev) => ({ ...prev, loading: true, error: null }));

    categoryApi
      .listCategories()
      .then((data) => {
        if (!active) return;
        setState({ loading: false, error: null, categories: toCategoryViews(data?.items ?? []) });
      })
      .catch((error) => {
        if (active) setState({ loading: false, error, categories: [] });
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const skillTotal = state.categories.reduce((sum, category) => sum + (category.skillCount ?? 0), 0);

  return (
    <div className="app-page">
      <Header activeNav="skills" onNavigate={onNavigate} />

      <main>
        <div className="container browse-container">
          <div className="browse-head">
            <div className="browse-head__copy">
              <span className="browse-eyebrow">技能分类</span>
              <h1>从兴趣出发，找到同频的伙伴</h1>
              <p>每个分类都是一个小圈子，点进去就能看到这个方向下正在寻找合作的同学。</p>
            </div>
            <span className="browse-head__count">
              {state.loading ? "统计中…" : `${state.categories.length} 个分类 · ${skillTotal} 个技能`}
            </span>
          </div>

          {state.loading ? (
            <div className="skills-state" role="status">
              <span className="spinner" aria-hidden="true" />
              <span>正在加载分类…</span>
            </div>
          ) : state.error ? (
            <div className="skills-state browse-state--error">
              <RotateCw size={26} aria-hidden="true" />
              <span>{state.error?.message ?? "分类加载失败，请稍后再试。"}</span>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                重新加载
              </button>
            </div>
          ) : state.categories.length === 0 ? (
            <div className="skills-state">
              <Shapes size={26} aria-hidden="true" />
              <span>暂时还没有技能分类。</span>
            </div>
          ) : (
            <div className="category-grid browse-category-grid">
              {state.categories.map((category) => {
                const preset = CATEGORY_PRESENTATION[category.code];
                const Icon = CATEGORY_ICONS[preset?.icon ?? category.icon] ?? Shapes;
                const tone = preset?.tone ?? category.tone;
                return (
                  <button
                    key={category.code}
                    type="button"
                    className={`category-card browse-category-card tone-${tone}`}
                    onClick={() => navigate(`/skills?categoryCode=${encodeURIComponent(category.code)}`)}
                    aria-label={`进入${category.name}，共 ${category.skillCount} 个技能`}
                  >
                    <span className="category-card__top">
                      <span className="category-card__icon">
                        <Icon size={22} strokeWidth={1.9} />
                      </span>
                    </span>
                    <strong>{category.name}</strong>
                    <span className="category-card__count">{category.skillCount} 个技能</span>
                    <span className="browse-category-card__cta">
                      进入技能大厅
                      <ArrowRight size={14} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <Footer onNavigate={onNavigate} />
    </div>
  );
}
