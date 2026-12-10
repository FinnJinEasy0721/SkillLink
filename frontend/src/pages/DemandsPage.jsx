import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { RotateCw, Search, SearchX } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import DemandCard from "../components/DemandCard";
import DemandDetailModal from "../components/DemandDetailModal";
import Pagination from "../components/Pagination";
import useSiteNavigate from "../hooks/useSiteNavigate";
import { categoryApi, demandApi, toCategoryViews, toDemandView, toDemandViews } from "../api";
import { DEMAND_STATUS_VIEW, DEMAND_TYPE_VIEW } from "../utils/enumMaps.js";

const PAGE_SIZE = 6;

// 项目组队已独立成项目板块，大厅不再提供该类型
const TYPE_OPTIONS = Object.entries(DEMAND_TYPE_VIEW)
  .filter(([value]) => value !== "PROJECT_TEAM")
  .map(([value, view]) => ({
    value,
    label: view.label,
  }));

// 大厅只需三个高频状态，草稿、已取消这些留在个人主页里
const STATUS_OPTIONS = ["RECRUITING", "IN_PROGRESS", "COMPLETED"].map((value) => ({
  value,
  label: DEMAND_STATUS_VIEW[value].label,
}));

/** 需求大厅：首页「看看大家正在寻找什么 → 查看全部」的落地页。 */
export default function DemandsPage() {
  const onNavigate = useSiteNavigate();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const type = searchParams.get("type") ?? "";
  const status = searchParams.get("status") ?? "";
  const categoryCode = searchParams.get("categoryCode") ?? "";
  const keyword = searchParams.get("q") ?? "";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);

  // 旧链接 / 收藏可能还带着 type=PROJECT_TEAM，统一送到项目组队板块
  useEffect(() => {
    if (type === "PROJECT_TEAM") {
      navigate("/projects", { replace: true });
    }
  }, [type, navigate]);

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
        if (active) setCategories([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const [result, setResult] = useState({ loading: true, error: null, demands: [], total: 0 });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setResult((prev) => ({ ...prev, loading: true, error: null }));

    demandApi
      .listDemands({
        type: type || undefined,
        status: status || undefined,
        categoryCode: categoryCode || undefined,
        q: keyword || undefined,
        page,
        pageSize: PAGE_SIZE,
      })
      .then((data) => {
        if (!active) return;
        const demands = toDemandViews(data?.items ?? []);
        const total = data?.total ?? 0;
        setResult({ loading: false, error: null, demands, total });
        if (demands.length === 0 && total > 0 && page > 1) backToFirstPage();
      })
      .catch((error) => {
        if (active) setResult({ loading: false, error, demands: [], total: 0 });
      });

    return () => {
      active = false;
    };
  }, [type, status, categoryCode, keyword, page, reloadKey, backToFirstPage]);

  const [detail, setDetail] = useState(null);

  const openDemand = useCallback(async (demand) => {
    setDetail(demand);
    if (!demand?.id) return;

    try {
      const dto = await demandApi.getDemand(demand.id);
      setDetail((current) => (current?.id === demand.id ? toDemandView(dto) : current));
    } catch {
      // 详情失败时保留列表摘要
    }
  }, []);

  const hasFilter = Boolean(type || status || categoryCode || keyword);

  return (
    <div className="app-page">
      <Header activeNav="demands" onNavigate={onNavigate} />

      <main>
        <div className="container browse-container">
          <div className="browse-head">
            <div className="browse-head__copy">
              <span className="browse-eyebrow">需求大厅</span>
              <h1>看看大家正在寻找什么</h1>
              <p>技能交换与技能求助都在这里；找队友、发招募请前往「项目组队」。</p>
            </div>
            <span className="browse-head__count">
              {result.loading ? "统计中…" : `共 ${result.total} 条需求`}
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
                placeholder="搜索需求标题、发布者或技能"
                aria-label="搜索需求"
              />
              <button type="submit" className="btn btn--primary btn--sm">
                搜索
              </button>
            </form>

            {hasFilter && (
              <button
                type="button"
                className="browse-reset"
                onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}
              >
                清除全部筛选
              </button>
            )}
          </div>

          <div className="browse-filter-group" role="group" aria-label="需求类型">
            <span className="browse-filter-group__label">类型</span>
            <div className="browse-chips">
              <button
                type="button"
                className={`browse-chip ${type ? "" : "is-active"}`}
                onClick={() => updateParams({ type: "" })}
                aria-pressed={!type}
              >
                全部
              </button>
              {TYPE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`browse-chip ${type === option.value ? "is-active" : ""}`}
                  onClick={() => updateParams({ type: type === option.value ? "" : option.value })}
                  aria-pressed={type === option.value}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="browse-filter-group" role="group" aria-label="需求状态">
            <span className="browse-filter-group__label">状态</span>
            <div className="browse-chips">
              <button
                type="button"
                className={`browse-chip ${status ? "" : "is-active"}`}
                onClick={() => updateParams({ status: "" })}
                aria-pressed={!status}
              >
                全部
              </button>
              {STATUS_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`browse-chip ${status === option.value ? "is-active" : ""}`}
                  onClick={() => updateParams({ status: status === option.value ? "" : option.value })}
                  aria-pressed={status === option.value}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {categories.length > 0 && (
            <div className="browse-filter-group" role="group" aria-label="需求分类">
              <span className="browse-filter-group__label">分类</span>
              <div className="browse-chips">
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
                      updateParams({
                        categoryCode: categoryCode === category.code ? "" : category.code,
                      })
                    }
                    aria-pressed={categoryCode === category.code}
                  >
                    {category.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {result.loading ? (
            <div className="skills-state" role="status">
              <span className="spinner" aria-hidden="true" />
              <span>正在加载需求…</span>
            </div>
          ) : result.error ? (
            <div className="skills-state browse-state--error">
              <RotateCw size={26} aria-hidden="true" />
              <span>{result.error?.message ?? "需求列表加载失败，请稍后再试。"}</span>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                重新加载
              </button>
            </div>
          ) : result.demands.length === 0 ? (
            <div className="skills-state">
              <SearchX size={26} aria-hidden="true" />
              <span>
                {hasFilter
                  ? "没有符合条件的需求，换个筛选条件或清除关键词看看。"
                  : "还没有人发布需求，登录后可以发布第一条。"}
              </span>
            </div>
          ) : (
            <div className="demand-grid">
              {result.demands.map((demand) => (
                <DemandCard key={demand.id} demand={demand} onOpen={openDemand} />
              ))}
            </div>
          )}

          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={result.total}
            onChange={(next) => updateParams({ page: next })}
            unit="条需求"
          />
        </div>
      </main>

      <Footer onNavigate={onNavigate} />

      <DemandDetailModal
        demand={detail}
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
      />
    </div>
  );
}
