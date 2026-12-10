import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../components/Header";
import Hero from "../components/Hero";
import Categories from "../components/Categories";
import SkillsSection from "../components/SkillsSection";
import DemandsSection from "../components/DemandsSection";
import ProjectsSection from "../components/ProjectsSection";
import Footer from "../components/Footer";
import SearchResultsModal from "../components/SearchResultsModal";
import SkillDetailModal from "../components/SkillDetailModal";
import DemandDetailModal from "../components/DemandDetailModal";
import ProjectDetailModal from "../components/ProjectDetailModal";
import SkillFormModal from "../components/SkillFormModal";
import { categories as mockCategories, demands as mockDemands, skills as mockSkills } from "../data/mockData";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  demandApi,
  homeApi,
  isOfflineError,
  projectApi,
  searchApi,
  skillApi,
  toCategoryViews,
  toDemandView,
  toDemandViews,
  toProjectView,
  toProjectViews,
  toSkillView,
  toSkillViews,
} from "../api";

export default function HomePage() {
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const { showToast } = useToast();
  const [activeNav, setActiveNav] = useState("home");
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [detail, setDetail] = useState(null);

  // 「发布我的技能」直接复用个人中心那套表单，避免两处维护不同字段
  const [skillFormOpen, setSkillFormOpen] = useState(false);
  const [skillSaving, setSkillSaving] = useState(false);

  // 首页数据：优先走后端聚合接口，失败时回退到本地 mock，保证页面始终可演示
  const [homeData, setHomeData] = useState(null);
  const [dataSource, setDataSource] = useState("mock");
  // 后端每次请求会随机补足推荐技能，这里用自增 id 防止旧请求覆盖新结果
  const homeRequestRef = useRef(0);

  const refreshHome = useCallback(async () => {
    const requestId = homeRequestRef.current + 1;
    homeRequestRef.current = requestId;

    try {
      const data = await homeApi.getHome();
      if (homeRequestRef.current !== requestId) return;
      setHomeData(data);
      setDataSource("api");
    } catch (error) {
      if (homeRequestRef.current !== requestId) return;
      setHomeData(null);
      setDataSource("mock");
      console.warn("首页接口不可用，已回退到本地演示数据：", error?.message ?? error);
    }
  }, []);

  useEffect(() => {
    refreshHome();
  }, [refreshHome]);

  const viewCategories = useMemo(
    () => (homeData ? toCategoryViews(homeData.categories) : mockCategories),
    [homeData]
  );

  const viewSkills = useMemo(
    () => (homeData ? toSkillViews(homeData.recommendedSkills) : mockSkills),
    [homeData]
  );

  // 首页需求区只展示技能交换 / 技能求助，项目组队由独立板块承载
  const viewDemands = useMemo(
    () =>
      homeData
        ? toDemandViews(homeData.latestDemands).filter(
            (demand) => demand.typeCode !== "PROJECT_TEAM"
          )
        : mockDemands,
    [homeData]
  );

  // 首页项目区展示最新组队项目，与「项目组队」板块同一套卡片
  const viewProjects = useMemo(
    () => (homeData ? toProjectViews(homeData.latestProjects) : []),
    [homeData]
  );

  /** 发布技能表单的分类下拉：兼容接口分类与本地演示分类两种字段形态。 */
  const skillCategories = useMemo(
    () =>
      viewCategories.map((item) => ({
        id: item.id,
        code: item.code ?? item.id,
        name: item.name ?? item.label ?? "其他技能",
      })),
    [viewCategories]
  );

  // 分类筛选结果：null 表示未筛选，直接展示首页推荐
  const [categorySkills, setCategorySkills] = useState(null);
  const [categoryLoading, setCategoryLoading] = useState(false);
  // 快速切换分类时，只认最后一次请求的结果
  const categoryRequestRef = useRef(0);

  const activeCategory = useMemo(
    () => viewCategories.find((item) => item.id === selectedCategory) ?? null,
    [viewCategories, selectedCategory]
  );

  const scrollToSection = (id) => {
    const section = document.getElementById(id);
    if (section) {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  /**
   * 顶部导航在首页一律「就地滚动」，只有各区块的「查看全部」才跳转到列表页。
   */
  const handleNavigate = (id) => {
    setActiveNav(id);
    if (id === "home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (id === "skills" || id === "demands" || id === "projects") {
      scrollToSection(id);
    }
  };

  const handleSearch = async (rawQuery) => {
    const query = rawQuery.trim();
    if (!query) {
      showToast("先输入一个技能或需求关键词吧。", "info");
      return;
    }

    setSearchQuery(query);
    setSearchOpen(true);
    setSearchResults(null);
    setSearchFailed(false);

    if (dataSource !== "api") {
      // 已处于离线模式，直接由弹窗做本地过滤
      return;
    }

    setSearchLoading(true);
    try {
      const result = await searchApi.search(query, { limit: 5 });
      setSearchResults({
        skills: toSkillViews(result?.groups?.skills ?? []),
        demands: toDemandViews(result?.groups?.demands ?? []).filter(
          (demand) => demand.typeCode !== "PROJECT_TEAM"
        ),
        total: result?.total ?? 0,
      });
    } catch (error) {
      if (isOfflineError(error)) {
        setSearchFailed(true);
      } else {
        setSearchResults({ skills: [], demands: [], total: 0 });
        showToast(error?.message ?? "搜索失败，请稍后再试。", "error");
      }
    } finally {
      setSearchLoading(false);
    }
  };

  const handlePublish = () => {
    if (!isLoggedIn) {
      navigate("/login", {
        state: { notice: "登录后即可发布你的技能，让更多同学找到你。" },
      });
      return;
    }
    setSkillFormOpen(true);
  };

  /** 首页发布技能：与个人中心共用 skillApi.createSkill，成功后刷新首页推荐。 */
  const submitSkill = async (payload) => {
    if (skillSaving) return;
    setSkillSaving(true);
    try {
      await skillApi.createSkill(payload);
      setSkillFormOpen(false);
      // 回到全部技能视图，避免旧分类筛选把新发布的技能挡住
      setSelectedCategory(null);
      setCategorySkills(null);
      showToast("技能已发布，同学现在可以在技能大厅找到你了。", "success");
      refreshHome();
    } catch (error) {
      if (isOfflineError(error)) {
        showToast("当前是离线演示数据，启动后端后即可发布技能。", "info");
      } else {
        showToast(error?.message ?? "发布失败，请稍后再试。", "error");
      }
    } finally {
      setSkillSaving(false);
    }
  };

  /**
   * 分类探索：再点一次同一分类即取消筛选。
   * 接口模式按 categoryCode 拉取；离线演示按分类名过滤本地 mock，保持一致的交互。
   */
  const selectCategory = useCallback(
    async (id) => {
      const nextId = selectedCategory === id ? null : id;
      const requestId = categoryRequestRef.current + 1;
      categoryRequestRef.current = requestId;
      setSelectedCategory(nextId);

      if (!nextId) {
        setCategorySkills(null);
        setCategoryLoading(false);
        // 取消筛选回到全部技能时重新拉首页，让随机推荐换一批
        refreshHome();
        return;
      }

      const category = viewCategories.find((item) => item.id === nextId) ?? null;
      const categoryCode = category?.code ?? nextId;

      setCategoryLoading(true);
      try {
        if (dataSource === "api") {
          const result = await skillApi.listSkills({ categoryCode, pageSize: 8 });
          if (categoryRequestRef.current !== requestId) return;
          setCategorySkills(toSkillViews(result?.items ?? []));
        } else {
          if (categoryRequestRef.current !== requestId) return;
          setCategorySkills(mockSkills.filter((skill) => skill.category === category?.name));
        }
      } catch (error) {
        if (categoryRequestRef.current !== requestId) return;
        setCategorySkills([]);
        showToast(error?.message ?? "分类技能加载失败，请稍后再试。", "error");
      } finally {
        if (categoryRequestRef.current === requestId) setCategoryLoading(false);
      }
    },
    [dataSource, selectedCategory, showToast, viewCategories, refreshHome]
  );

  const visibleSkills = selectedCategory ? categorySkills ?? [] : viewSkills;

  /** 列表项先即时打开，再用详情接口补齐长描述、作品等字段。 */
  const openSkill = useCallback(async (skill) => {
    setDetail({ type: "skill", item: skill });
    if (!skill?.id || skill.source !== "api") return;

    try {
      const dto = await skillApi.getSkill(skill.id);
      setDetail((current) =>
        current?.type === "skill" && current.item?.id === skill.id
          ? { type: "skill", item: toSkillView(dto) }
          : current
      );
    } catch {
      // 详情请求失败时保留列表摘要，不打断阅读
    }
  }, []);

  const openDemand = useCallback(async (demand) => {
    setDetail({ type: "demand", item: demand });
    if (!demand?.id || demand.source !== "api") return;

    try {
      const dto = await demandApi.getDemand(demand.id);
      setDetail((current) =>
        current?.type === "demand" && current.item?.id === demand.id
          ? { type: "demand", item: toDemandView(dto) }
          : current
      );
    } catch {
      // 同上
    }
  }, []);

  // 项目详情同样先开摘要、再补全量字段，避免点开等一秒白屏
  const [projectDetail, setProjectDetail] = useState(null);
  const projectDetailIdRef = useRef(null);

  const openProject = useCallback(async (project) => {
    if (!project?.id) return;
    projectDetailIdRef.current = project.id;
    setProjectDetail(project);

    try {
      const dto = await projectApi.getProject(project.id);
      setProjectDetail((current) =>
        current?.id === project.id ? toProjectView(dto) : current
      );
    } catch {
      // 详情失败时保留列表摘要
    }
  }, []);

  /** 首页里申请/审核后刷新项目详情与列表，保证人数进度是新的 */
  const refreshProject = useCallback(async () => {
    refreshHome();
    const id = projectDetailIdRef.current;
    if (!id) return;
    try {
      const dto = await projectApi.getProject(id);
      setProjectDetail((current) => (current?.id === id ? toProjectView(dto) : current));
    } catch {
      // 忽略：下次打开会重新拉
    }
  }, [refreshHome]);

  const closeProject = useCallback(() => {
    projectDetailIdRef.current = null;
    setProjectDetail(null);
  }, []);

  const editProjectFromHome = useCallback(
    (project) => {
      const id = project?.id ?? projectDetailIdRef.current;
      closeProject();
      if (id) navigate(`/projects?project=${encodeURIComponent(id)}`);
    },
    [closeProject, navigate]
  );

  const openSkillFromSearch = (skill) => {
    setSearchOpen(false);
    openSkill(skill);
  };

  const openDemandFromSearch = (demand) => {
    setSearchOpen(false);
    openDemand(demand);
  };

  /**
   * 各区块的「查看全部」跳转到真正的列表页。
   * 技能区正带着分类筛选中时，顺手把分类带到技能大厅，避免用户二次选择。
   */
  const viewAll = (target) => {
    if (target === "categories") {
      navigate("/categories");
      return;
    }
    if (target === "skills") {
      const code = activeCategory?.code;
      navigate(code ? `/skills?categoryCode=${encodeURIComponent(code)}` : "/skills");
      return;
    }
    if (target === "demands") {
      navigate("/demands");
      return;
    }
    if (target === "projects") {
      navigate("/projects");
    }
  };

  return (
    <div className="app-page" id="top">
      <Header activeNav={activeNav} onNavigate={handleNavigate} />

      <main>
        <div className="container home-container">
          <Hero
            onSearch={handleSearch}
            onExplore={() => {
              setActiveNav("skills");
              scrollToSection("skills");
            }}
            onPublish={handlePublish}
          />

          <Categories
            categories={viewCategories}
            selectedId={selectedCategory}
            onSelect={selectCategory}
            onViewAll={() => viewAll("categories")}
          />

          <SkillsSection
            skills={visibleSkills}
            loading={categoryLoading}
            title={activeCategory ? `${activeCategory.name} · 技能` : undefined}
            description={
              activeCategory
                ? `正在展示「${activeCategory.name}」分类下的同学，点开卡片看看能不能合作`
                : undefined
            }
            emptyText={
              activeCategory
                ? `这个分类下还没有上架的技能，换个分类或清除筛选看看。`
                : undefined
            }
            onOpenSkill={openSkill}
            onViewAll={() => viewAll("skills")}
          />

          <DemandsSection
            demands={viewDemands}
            onOpenDemand={openDemand}
            onViewAll={() => viewAll("demands")}
          />

          <ProjectsSection
            projects={viewProjects}
            onOpenProject={openProject}
            onViewAll={() => viewAll("projects")}
          />
        </div>
      </main>

      <Footer onNavigate={handleNavigate} />

      <SearchResultsModal
        open={searchOpen}
        query={searchQuery}
        skills={viewSkills}
        demands={viewDemands}
        results={searchResults}
        loading={searchLoading}
        offline={searchFailed}
        onClose={() => setSearchOpen(false)}
        onSelectSkill={openSkillFromSearch}
        onSelectDemand={openDemandFromSearch}
        onSuggestion={(term) => {
          setSearchQuery(term);
          handleSearch(term);
        }}
      />

      <SkillDetailModal
        skill={detail?.type === "skill" ? detail.item : null}
        open={detail?.type === "skill"}
        onClose={() => setDetail(null)}
      />

      <DemandDetailModal
        demand={detail?.type === "demand" ? detail.item : null}
        open={detail?.type === "demand"}
        onClose={() => setDetail(null)}
      />

      <ProjectDetailModal
        project={projectDetail}
        open={Boolean(projectDetail)}
        onClose={closeProject}
        onEdit={editProjectFromHome}
        onChanged={refreshProject}
      />

      <SkillFormModal
        open={skillFormOpen}
        mode="create"
        categories={skillCategories}
        saving={skillSaving}
        onClose={() => setSkillFormOpen(false)}
        onSubmit={submitSkill}
      />
    </div>
  );
}
