import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { RotateCw, Search, SearchX } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import SkillCard from "../components/SkillCard";
import SkillDetailModal from "../components/SkillDetailModal";
import Pagination from "../components/Pagination";
import useSiteNavigate from "../hooks/useSiteNavigate";
import { categoryApi, skillApi, toCategoryViews, toSkillView, toSkillViews } from "../api";

const PAGE_SIZE = 8;
const SORTS = [
  { value: "recommended", label: "推荐" },
  { value: "latest", label: "最新" },
  { value: "rating", label: "评分最高" },
];

/**
 * 技能大厅：首页「查看全部」的落地页。
 * 筛选条件（分类 / 关键词 / 排序 / 页码）全部写进 URL，刷新和分享都能还原现场。
 */
export default function SkillsPage() {
  const onNavigate = useSiteNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawSort = searchParams.get("sort") ?? "recommended";
  const sort = SORTS.some((item) => item.value === rawSort) ? rawSort : "recommended";
  const categoryCode = searchParams.get("categoryCode") ?? "";
  const keyword = searchParams.get("q") ?? "";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);

  const [keywordInput, setKeywordInput] = useState(keyword);
  useEffect(() => {
    setKeywordInput(keyword);
  }, [keyword]);

  const updateParams = useCallback(
    (patch) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(patch)) {
        const text = value === undefined || value === null ? "" : String(value);
        if (!text || (key === "page" && text === "1")) next.delete(key);
        else next.set(key, text);
      }
      // 改筛选条件时回到第一页，改页码时保留其它条件
      if (!("page" in patch)) next.delete("page");
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const backToFirstPage = useCallback(() => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("page");
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let active = true;
    categoryApi
      .listCategories()
      .then((data) => {
        if (active) setCategories(toCategoryViews(data?.items ?? []));
      })
      .catch(() => {
        // 分类拉不到只影响筛选条，列表仍然可用
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const [result, setResult] = useState({ loading: true, error: null, skills: [], total: 0 });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setResult((prev) => ({ ...prev, loading: true, error: null }));

    skillApi
      .listSkills({
        categoryCode: categoryCode || undefined,
        q: keyword || undefined,
        sort,
        page,
        pageSize: PAGE_SIZE,
      })
      .then((data) => {
        if (!active) return;
        const skills = toSkillViews(data?.items ?? []);
        const total = data?.total ?? 0;
        setResult({ loading: false, error: null, skills, total });
        // 筛选后当前页码可能越界，回到第一页避免空列表
        if (skills.length === 0 && total > 0 && page > 1) backToFirstPage();
      })
      .catch((error) => {
        if (active) setResult({ loading: false, error, skills: [], total: 0 });
      });

    return () => {
      active = false;
    };
  }, [categoryCode, keyword, sort, page, reloadKey, backToFirstPage]);

  const [detail, setDetail] = useState(null);

  /** 先打开列表摘要，再补详情接口里的长描述与作品。 */
  const openSkill = useCallback(async (skill) => {
    setDetail(skill);
    if (!skill?.id) return;

    try {
      const dto = await skillApi.getSkill(skill.id);
      setDetail((current) => (current?.id === skill.id ? toSkillView(dto) : current));
    } catch {
      // 详情失败时保留列表摘要，不打断阅读
    }
  }, []);

  const activeCategory = categories.find((item) => item.code === categoryCode) ?? null;

  return (
    <div className="app-page">
      <Header activeNav="skills" onNavigate={onNavigate} />

      <main>
        <div className="container browse-container">
          <div className="browse-head">
            <div className="browse-head__copy">
              <span className="browse-eyebrow">技能大厅</span>
              <h1>{activeCategory ? `${activeCategory.name} · 技能` : "发现正在发光的同学"}</h1>
              <p>
                {activeCategory
                  ? `正在浏览「${activeCategory.name}」分类下的全部技能，点开卡片就能看到作品与可合作时间。`
                  : "按分类、关键词或排序浏览全部已上架技能，点开卡片就能发起合作。"}
              </p>
            </div>
            <span className="browse-head__count">
              {result.loading ? "统计中…" : `共 ${result.total} 条技能`}
            </span>
          </div>

          <div className="browse-toolbar">
            <form
              className="browse-search"
              onSubmit={(event) => {
                event.preventDefault();
                updateParams({ q: keywordInput.trim() });
              }}
            >
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                value={keywordInput}
                onChange={(event) => setKeywordInput(event.target.value)}
                placeholder="搜索技能、标签或同学"
                aria-label="搜索技能"
              />
              <button type="submit" className="btn btn--primary btn--sm">
                搜索
              </button>
            </form>

            <div className="browse-sort" role="group" aria-label="排序方式">
              {SORTS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={`browse-sort__item ${sort === item.value ? "is-active" : ""}`}
                  onClick={() => updateParams({ sort: item.value })}
                  aria-pressed={sort === item.value}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {categories.length > 0 && (
            <div className="browse-chips" role="group" aria-label="技能分类">
              <button
                type="button"
                className={`browse-chip ${categoryCode ? "" : "is-active"}`}
                onClick={() => updateParams({ categoryCode: "" })}
                aria-pressed={!categoryCode}
              >
                全部分类
              </button>
              {categories.map((category) => (
                <button
                  key={category.code}
                  type="button"
                  className={`browse-chip ${categoryCode === category.code ? "is-active" : ""}`}
                  onClick={() =>
                    updateParams({ categoryCode: categoryCode === category.code ? "" : category.code })
                  }
                  aria-pressed={categoryCode === category.code}
                >
                  {category.name}
                  <span className="browse-chip__count">{category.skillCount}</span>
                </button>
              ))}
            </div>
          )}

          {keyword && (
            <p className="browse-hint">
              关键词「{keyword}」的搜索结果
              <button type="button" onClick={() => updateParams({ q: "" })}>
                清除
              </button>
            </p>
          )}

          {result.loading ? (
            <div className="skills-state" role="status">
              <span className="spinner" aria-hidden="true" />
              <span>正在加载技能…</span>
            </div>
          ) : result.error ? (
            <div className="skills-state browse-state--error">
              <RotateCw size={26} aria-hidden="true" />
              <span>{result.error?.message ?? "技能列表加载失败，请稍后再试。"}</span>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                重新加载
              </button>
            </div>
          ) : result.skills.length === 0 ? (
            <div className="skills-state">
              <SearchX size={26} aria-hidden="true" />
              <span>
                {categoryCode || keyword
                  ? "没有找到符合条件的技能，换个关键词或清除分类看看。"
                  : "还没有人发布技能，登录后可以发布你的第一张技能卡片。"}
              </span>
            </div>
          ) : (
            <div className="skill-grid">
              {result.skills.map((skill) => (
                <SkillCard key={skill.id} skill={skill} onOpen={openSkill} />
              ))}
            </div>
          )}

          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={result.total}
            onChange={(next) => updateParams({ page: next })}
            unit="条技能"
          />
        </div>
      </main>

      <Footer onNavigate={onNavigate} />

      <SkillDetailModal
        skill={detail}
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
      />
    </div>
  );
}
