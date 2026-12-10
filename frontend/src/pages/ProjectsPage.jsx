import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Plus, RotateCw, Search, SearchX, UserRound } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import ProjectCard from "../components/ProjectCard";
import ProjectDetailModal from "../components/ProjectDetailModal";
import ProjectFormModal from "../components/ProjectFormModal";
import Pagination from "../components/Pagination";
import useSiteNavigate from "../hooks/useSiteNavigate";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  categoryApi,
  projectApi,
  toCategoryViews,
  toProjectView,
  toProjectViews,
} from "../api";
import { PROJECT_STATUS_VIEW } from "../utils/enumMaps.js";

const PAGE_SIZE = 6;

// 大厅只看四个有意义的阶段，草稿只在「我的项目」里出现
const STATUS_OPTIONS = ["RECRUITING", "TEAM_FORMED", "IN_PROGRESS", "COMPLETED"].map((value) => ({
  value,
  label: PROJECT_STATUS_VIEW[value].label,
}));

/** 项目组队大厅：列表 + 详情弹窗 + 发布弹窗。 */
export default function ProjectsPage() {
  const navigate = useNavigate();
  const onNavigate = useSiteNavigate();
  const { isLoggedIn, user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const { id: routeId } = useParams();

  const status = searchParams.get("status") ?? "";
  const keyword = searchParams.get("q") ?? "";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const mine = searchParams.get("mine") === "1";
  const projectId = searchParams.get("project") ?? "";

  const [keywordInput, setKeywordInput] = useState(keyword);
  useEffect(() => {
    setKeywordInput(keyword);
  }, [keyword]);

  const updateParams = useCallback(
    (patch) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(patch)) {
        const text = value === undefined || value === null ? "" : String(value);
        if (!text || (key === "page" && text === "1") || (key === "mine" && text === "0")) {
          next.delete(key);
        } else {
          next.set(key, text);
        }
      }
      if (!("page" in patch)) next.delete("page");
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  // 兼容通知里的 /projects/:id 深链，统一收敛成 ?project=id
  useEffect(() => {
    if (!routeId) return;
    navigate(`/projects?project=${encodeURIComponent(routeId)}`, { replace: true });
  }, [routeId, navigate]);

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

  const [result, setResult] = useState({ loading: true, error: null, projects: [], total: 0 });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setResult((prev) => ({ ...prev, loading: true, error: null }));

    projectApi
      .listProjects({
        status: status || undefined,
        q: keyword || undefined,
        ownerId: mine && isLoggedIn ? user?.id : undefined,
        page,
        pageSize: PAGE_SIZE,
      })
      .then((data) => {
        if (!active) return;
        setResult({
          loading: false,
          error: null,
          projects: toProjectViews(data?.items ?? []),
          total: data?.total ?? 0,
        });
      })
      .catch((error) => {
        if (active) setResult({ loading: false, error, projects: [], total: 0 });
      });

    return () => {
      active = false;
    };
  }, [status, keyword, mine, isLoggedIn, user?.id, page, reloadKey]);

  // 详情：URL 驱动，刷新与分享都能回到同一个项目
  const [detail, setDetail] = useState(null);
  const [detailKey, setDetailKey] = useState(0);

  useEffect(() => {
    if (!projectId) {
      setDetail(null);
      return undefined;
    }

    let active = true;
    projectApi
      .getProject(projectId)
      .then((dto) => {
        if (active) setDetail(toProjectView(dto));
      })
      .catch((error) => {
        if (!active) return;
        showToast(error?.message ?? "项目加载失败，请稍后再试。", "error");
        setDetail(null);
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            next.delete("project");
            return next;
          },
          { replace: true }
        );
      });

    return () => {
      active = false;
    };
    // showToast / setSearchParams 都是稳定引用，不放进依赖避免重复请求
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, detailKey]);

  const [formState, setFormState] = useState(null);
  const [saving, setSaving] = useState(false);

  const openProject = useCallback(
    (project) => {
      if (!project?.id) return;
      updateParams({ project: project.id });
    },
    [updateParams]
  );

  const closeProject = useCallback(() => {
    updateParams({ project: "" });
  }, [updateParams]);

  const refreshAfterChange = useCallback(() => {
    setReloadKey((key) => key + 1);
    setDetailKey((key) => key + 1);
  }, []);

  const startCreate = () => {
    if (!isLoggedIn) {
      navigate("/login", {
        state: { notice: "登录后即可发布组队项目，让同学找到你。" },
      });
      return;
    }
    setFormState({ mode: "create", initial: { categoryCode: "development" } });
  };

  const startEdit = (project) => {
    setFormState({ mode: "edit", id: project.id, initial: project });
    updateParams({ project: "" });
  };

  const submitForm = async (payload) => {
    setSaving(true);
    try {
      if (formState.mode === "create") {
        const created = await projectApi.createProject(payload);
        showToast(
          payload.publish === false ? "项目草稿已保存，可在「我的项目」继续编辑。" : "项目已发布，同学现在就能看到。",
          "success"
        );
        setFormState(null);
        setReloadKey((key) => key + 1);
        if (created?.id && payload.publish !== false) {
          setDetail(toProjectView(created));
          updateParams({ project: created.id });
        }
        return;
      }

      await projectApi.updateProject(formState.id, payload);
      showToast("项目已更新。", "success");
      setFormState(null);
      setReloadKey((key) => key + 1);
      if (formState.id) {
        const dto = await projectApi.getProject(formState.id);
        setDetail(toProjectView(dto));
        updateParams({ project: formState.id });
      }
    } finally {
      setSaving(false);
    }
  };

  const hasFilter = Boolean(status || keyword || mine);
  const heading = mine ? "我发布的项目" : "看看大家正在组建什么";

  return (
    <div className="app-page">
      <Header activeNav="projects" onNavigate={onNavigate} />

      <main>
        <div className="container browse-container">
          <div className="browse-head">
            <div className="browse-head__copy">
              <span className="browse-eyebrow">项目组队</span>
              <h1>{heading}</h1>
              <p>把想法写成招募，按角色找人；技能交换与技能求助请去需求大厅。</p>
            </div>
            <div className="browse-head__actions">
              <span className="browse-head__count">
                {result.loading ? "统计中…" : `共 ${result.total} 个项目`}
              </span>
              <button type="button" className="btn btn--primary btn--md" onClick={startCreate}>
                <Plus size={16} />
                发布项目
              </button>
            </div>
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
                placeholder="搜索项目名称、发起人或技能方向"
                aria-label="搜索项目"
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

          <div className="browse-filter-group" role="group" aria-label="项目状态">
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
                  onClick={() =>
                    updateParams({ status: status === option.value ? "" : option.value })
                  }
                  aria-pressed={status === option.value}
                >
                  {option.label}
                </button>
              ))}
              <button
                type="button"
                className={`browse-chip ${mine ? "is-active" : ""}`}
                onClick={() => {
                  if (!isLoggedIn) {
                    navigate("/login", { state: { notice: "登录后即可查看自己发布的项目。" } });
                    return;
                  }
                  updateParams({ mine: mine ? "" : "1" });
                }}
                aria-pressed={mine}
              >
                <UserRound size={13} />
                我的项目
              </button>
            </div>
          </div>

          {result.loading ? (
            <div className="skills-state" role="status">
              <span className="spinner" aria-hidden="true" />
              <span>正在加载项目…</span>
            </div>
          ) : result.error ? (
            <div className="skills-state browse-state--error">
              <RotateCw size={26} aria-hidden="true" />
              <span>{result.error?.message ?? "项目列表加载失败，请稍后再试。"}</span>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                重新加载
              </button>
            </div>
          ) : result.projects.length === 0 ? (
            <div className="skills-state">
              <SearchX size={26} aria-hidden="true" />
              <span>
                {mine
                  ? "你还没有发布项目，点右上角「发布项目」写第一个招募吧。"
                  : hasFilter
                    ? "没有符合条件的项目，换个筛选条件或清除关键词看看。"
                    : "还没有人组建项目，登录后可以发布第一个。"}
              </span>
            </div>
          ) : (
            <div className="project-grid">
              {result.projects.map((project) => (
                <ProjectCard key={project.id} project={project} onOpen={openProject} />
              ))}
            </div>
          )}

          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={result.total}
            onChange={(next) => updateParams({ page: next })}
            unit="个项目"
          />
        </div>
      </main>

      <Footer onNavigate={onNavigate} />

      <ProjectDetailModal
        project={detail}
        open={Boolean(detail) && Boolean(projectId)}
        onClose={closeProject}
        onEdit={startEdit}
        onChanged={refreshAfterChange}
      />

      {formState && (
        <ProjectFormModal
          open={Boolean(formState)}
          mode={formState.mode}
          initial={formState.initial}
          categories={categories}
          saving={saving}
          onClose={() => setFormState(null)}
          onSubmit={submitForm}
        />
      )}
    </div>
  );
}
