import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams, Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Inbox,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  Undo2,
} from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import Avatar from "../components/Avatar";
import ProfileBanner from "../components/ProfileBanner";
import ProfileEditModal from "../components/ProfileEditModal";
import SkillFormModal from "../components/SkillFormModal";
import DemandFormModal from "../components/DemandFormModal";
import ProjectFormModal from "../components/ProjectFormModal";
import SkillCard from "../components/SkillCard";
import DemandCard from "../components/DemandCard";
import ProjectCard from "../components/ProjectCard";
import SkillDetailModal from "../components/SkillDetailModal";
import DemandDetailModal from "../components/DemandDetailModal";
import ProjectDetailModal from "../components/ProjectDetailModal";
import ReviewModal from "../components/ReviewModal";
import MyReportsPanel from "../components/MyReportsPanel";
import RestrictionNotice from "../components/RestrictionNotice";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useReport } from "../context/ReportContext";
import {
  demandApi,
  favoriteApi,
  isOfflineError,
  projectApi,
  reviewApi,
  skillApi,
  toDemandView,
  toDemandViews,
  toProjectView,
  toProjectViews,
  toSkillView,
  toSkillViews,
  userApi,
} from "../api";
import { categories as mockCategories, demands as mockDemands, skills as mockSkills } from "../data/mockData";
import {
  APPLICATION_STATUS_VIEW,
  REVIEW_DIMENSION_VIEW,
  REVIEW_TARGET_VIEW,
  viewOf,
} from "../utils/enumMaps";
import { formatRating, formatRelativeTime, maskName } from "../utils/format";

const SELF_TABS = [
  { id: "skills", label: "技能" },
  { id: "demands", label: "需求" },
  { id: "projects", label: "项目" },
  { id: "favorites", label: "收藏" },
  { id: "applications", label: "申请" },
  { id: "reviews", label: "评价" },
  { id: "reports", label: "我的举报" },
];

const PUBLIC_TABS = [
  { id: "skills", label: "技能" },
  { id: "demands", label: "需求" },
  { id: "projects", label: "项目" },
  { id: "reviews", label: "评价" },
];

const MOCK_PROFILE = {
  id: "user_student001",
  account: "student001",
  name: "小林同学",
  avatarKey: "lin",
  avatarUrl: null,
  school: "示例大学",
  major: "计算机专业",
  grade: "大三",
  bio: "喜欢做游戏原型，正在寻找可以长期组队的伙伴。",
  verificationStatus: "VERIFIED",
  stats: { skillCount: 4, collabCount: 12, reviewCount: 8, ratingAvg: 4.9 },
};

const MOCK_REVIEWS = [
  {
    id: "review_mock_1",
    rating: 5,
    content: "配合很顺畅，Unity 场景和 UI 都能独立搞定，沟通也及时。",
    createdAt: new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString(),
    reviewer: { name: "林一凡", avatarKey: "lin" },
  },
  {
    id: "review_mock_2",
    rating: 5,
    content: "把自己的需求讲得很清楚，改需求也会提前沟通，合作体验很好。",
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    reviewer: { name: "阿杰", avatarKey: "ajie" },
  },
  {
    id: "review_mock_3",
    rating: 4,
    content: "整体顺利，最后一周排期稍紧，建议下次预留更多缓冲时间。",
    createdAt: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
    reviewer: { name: "周晓", avatarKey: "zhou" },
  },
];

/** 把 mock 技能（中文分类名）补成技能表单需要的 categoryCode。 */
function mockCategoryCode(name) {
  return mockCategories.find((item) => item.name === name)?.id ?? "other";
}

function EmptyBlock({ title, description, icon: Icon = Inbox }) {
  return (
    <div className="profile-empty">
      <Icon size={26} aria-hidden="true" />
      <strong>{title}</strong>
      {description && <span>{description}</span>}
    </div>
  );
}

export default function ProfilePage() {
  const { id: routeUserId } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: currentUser, isLoggedIn, restoring, updateUser } = useAuth();
  const { showToast } = useToast();
  const { openReport } = useReport();

  const isSelf = !routeUserId || routeUserId === currentUser?.id;
  const profileUserId = isSelf ? currentUser?.id : routeUserId;

  const [profile, setProfile] = useState(null);
  const [skills, setSkills] = useState([]);
  const [demands, setDemands] = useState([]);
  const [projects, setProjects] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [applications, setApplications] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState(null);
  const [reviewable, setReviewable] = useState([]);
  const [reviewModal, setReviewModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");

  const [detail, setDetail] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [skillForm, setSkillForm] = useState(null);
  const [demandForm, setDemandForm] = useState(null);
  const [projectForm, setProjectForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const tabs = isSelf ? SELF_TABS : PUBLIC_TABS;
  const requestedTab = searchParams.get("tab");
  const activeTab = tabs.some((item) => item.id === requestedTab) ? requestedTab : "skills";

  const switchTab = (id) => {
    const next = new URLSearchParams(searchParams);
    next.set("tab", id);
    setSearchParams(next, { replace: true });
  };

  // /me 未登录时回到登录页；token 恢复期间（restoring）先等待，避免误踢
  useEffect(() => {
    if (routeUserId || restoring || isLoggedIn) return;
    navigate("/login", {
      state: { notice: "登录后就能查看并编辑你的个人主页。" },
      replace: true,
    });
  }, [routeUserId, restoring, isLoggedIn, navigate]);

  useEffect(() => {
    document.title = profile ? `${profile.name} · SkillLink` : "个人主页 · SkillLink";
    return () => {
      document.title = "SkillLink · 让技能遇见更多可能";
    };
  }, [profile]);

  const loadMock = useCallback(() => {
    setProfile(MOCK_PROFILE);
    setSkills(mockSkills);
    setDemands(mockDemands);
    setProjects([]);
    setFavorites([]);
    setApplications([]);
    setReviews(MOCK_REVIEWS);
    setSummary({ average: 4.9, count: MOCK_REVIEWS.length, dimensions: null });
    setReviewable([]);
  }, []);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!profileUserId) return;
      if (!silent) setLoading(true);
      setError("");

      try {
        if (isSelf) {
          const [
            profileDto,
            skillPage,
            demandPage,
            projectPage,
            favoritePage,
            applicationPage,
            reviewPage,
            summaryDto,
            reviewableDto,
          ] = await Promise.all([
            userApi.getMyProfile(),
            userApi.getMySkills({ pageSize: 24 }),
            userApi.getMyDemands({ pageSize: 24 }),
            projectApi.listProjects({ ownerId: profileUserId, pageSize: 24 }),
            favoriteApi.listFavorites({ pageSize: 24 }),
            userApi.getMyApplications({ pageSize: 24 }),
            userApi.getUserReviews(profileUserId, { pageSize: 24 }),
            userApi.getUserReviewSummary(profileUserId),
            reviewApi.listMyReviewable().catch(() => ({ items: [] })),
          ]);
          setProfile(profileDto);
          setSkills(toSkillViews(skillPage?.items ?? []));
          setDemands(toDemandViews(demandPage?.items ?? []));
          setProjects(toProjectViews(projectPage?.items ?? []));
          setFavorites(favoritePage?.items ?? []);
          setApplications(applicationPage?.items ?? []);
          setReviews(reviewPage?.items ?? []);
          setSummary(summaryDto ?? null);
          setReviewable(reviewableDto?.items ?? []);
        } else {
          const [profileDto, skillPage, demandPage, projectPage, reviewPage, summaryDto] =
            await Promise.all([
              userApi.getPublicProfile(profileUserId),
              userApi.getUserSkills(profileUserId, { pageSize: 24 }),
              demandApi.listDemands({ publisherId: profileUserId, pageSize: 24 }),
              projectApi.listProjects({ ownerId: profileUserId, pageSize: 24 }),
              userApi.getUserReviews(profileUserId, { pageSize: 24 }),
              userApi.getUserReviewSummary(profileUserId),
            ]);
          setProfile(profileDto);
          setSkills(toSkillViews(skillPage?.items ?? []));
          setDemands(toDemandViews(demandPage?.items ?? []));
          setProjects(toProjectViews(projectPage?.items ?? []));
          setFavorites([]);
          setApplications([]);
          setReviews(reviewPage?.items ?? []);
          setSummary(summaryDto ?? null);
          setReviewable([]);
        }
        setOffline(false);
      } catch (loadError) {
        if (isOfflineError(loadError)) {
          loadMock();
          setOffline(true);
        } else {
          setError(loadError?.message ?? "个人主页加载失败，请稍后再试。");
        }
      } finally {
        setLoading(false);
      }
    },
    [isSelf, profileUserId, loadMock]
  );

  useEffect(() => {
    load();
  }, [load]);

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
      // 详情失败保留列表摘要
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

  const openProject = useCallback(async (project) => {
    setDetail({ type: "project", item: project });
    if (!project?.id || project.source !== "api") return;
    try {
      const dto = await projectApi.getProject(project.id);
      setDetail((current) =>
        current?.type === "project" && current.item?.id === project.id
          ? { type: "project", item: toProjectView(dto) }
          : current
      );
    } catch {
      // 详情失败时保留列表摘要
    }
  }, []);

  /** 打开评价弹窗时带上同一合作的全部伙伴，方便连续评价。 */
  const openReviewFor = (entry) => {
    const group = reviewable.filter(
      (item) => item.targetType === entry.targetType && item.targetId === entry.targetId
    );
    setReviewModal({ entries: group });
  };

  const startCreateSkill = () => {
    setSkillForm({ mode: "create", initial: { categoryCode: "development" } });
  };

  const startEditSkill = async (skill) => {
    let initial = {
      ...skill,
      categoryCode: skill.categoryCode ?? mockCategoryCode(skill.category),
    };
    if (skill.source === "api") {
      try {
        initial = toSkillView(await skillApi.getSkill(skill.id));
      } catch {
        // 拉不到详情就用列表摘要预填
      }
    }
    setSkillForm({ mode: "edit", id: skill.id, initial });
  };

  const submitSkill = async (payload) => {
    setSaving(true);
    try {
      if (skillForm.mode === "create") {
        await skillApi.createSkill(payload);
        showToast("技能已发布，同学现在就能看到。", "success");
      } else {
        await skillApi.updateSkill(skillForm.id, payload);
        showToast("技能已更新。", "success");
      }
      setSkillForm(null);
      await load({ silent: true });
    } finally {
      setSaving(false);
    }
  };

  const removeSkill = async (skill) => {
    if (!window.confirm(`确定下架「${skill.title}」吗？下架后首页不再展示。`)) return;
    try {
      await skillApi.removeSkill(skill.id);
      showToast("技能已下架。", "info");
      await load({ silent: true });
    } catch (removeError) {
      showToast(removeError?.message ?? "下架失败，请稍后再试。", "error");
    }
  };

  const startCreateDemand = () => {
    setDemandForm({ mode: "create", initial: { type: "SKILL_HELP", categoryCode: "development" } });
  };

  const startEditDemand = async (demand) => {
    // 编辑要用完整 DTO，避免预算、截止日期等字段在保存时被清空
    let initial = demand;
    if (demand.source === "api") {
      try {
        initial = await demandApi.getDemand(demand.id);
      } catch {
        initial = demand;
      }
    }
    setDemandForm({ mode: "edit", id: demand.id, status: demand.statusCode, initial });
  };

  const submitDemand = async (payload) => {
    setSaving(true);
    try {
      if (demandForm.mode === "create") {
        await demandApi.createDemand(payload);
        showToast(payload.publish === false ? "需求草稿已保存。" : "需求已发布。", "success");
      } else {
        await demandApi.updateDemand(demandForm.id, payload);
        showToast("需求已更新。", "success");
      }
      setDemandForm(null);
      await load({ silent: true });
    } finally {
      setSaving(false);
    }
  };

  const changeDemandStatus = async (demand, action) => {
    try {
      if (action === "publish") await demandApi.publishDemand(demand.id);
      if (action === "close") await demandApi.closeDemand(demand.id);
      if (action === "complete") await demandApi.completeDemand(demand.id);
      showToast("需求状态已更新。", "success");
      await load({ silent: true });
    } catch (statusError) {
      showToast(statusError?.message ?? "操作失败，请稍后再试。", "error");
    }
  };

  const startCreateProject = () => {
    setProjectForm({ mode: "create", initial: { categoryCode: "development" } });
  };

  const startEditProject = async (project) => {
    // 编辑需要完整 DTO（角色表、补充说明），列表摘要不够
    let initial = project;
    if (project.source === "api") {
      try {
        initial = toProjectView(await projectApi.getProject(project.id));
      } catch {
        initial = project;
      }
    }
    setProjectForm({ mode: "edit", id: project.id, initial });
  };

  const submitProject = async (payload) => {
    setSaving(true);
    try {
      if (projectForm.mode === "create") {
        await projectApi.createProject(payload);
        showToast(payload.publish === false ? "项目草稿已保存。" : "项目已发布。", "success");
      } else {
        await projectApi.updateProject(projectForm.id, payload);
        showToast("项目已更新。", "success");
      }
      setProjectForm(null);
      await load({ silent: true });
    } finally {
      setSaving(false);
    }
  };

  const changeProjectStatus = async (project, action) => {
    try {
      if (action === "publish") {
        await projectApi.updateProject(project.id, { status: "RECRUITING" });
        showToast("项目已发布。", "success");
      }
      if (action === "complete") {
        if (!window.confirm("确定把该项目标记为已完成吗？")) return;
        await projectApi.completeProject(project.id);
        showToast("项目已标记完成。", "success");
      }
      if (action === "dissolve") {
        if (!window.confirm("确定解散这个项目吗？解散后不再公开展示。")) return;
        await projectApi.updateProject(project.id, { status: "DISSOLVED" });
        showToast("项目已解散。", "info");
      }
      await load({ silent: true });
    } catch (statusError) {
      showToast(statusError?.message ?? "操作失败，请稍后再试。", "error");
    }
  };

  const cancelFavorite = async (favorite) => {
    try {
      await favoriteApi.removeFavorite(favorite.id);
      setFavorites((current) => current.filter((item) => item.id !== favorite.id));
      showToast("已取消收藏。", "info");
    } catch (favoriteError) {
      showToast(favoriteError?.message ?? "取消收藏失败。", "error");
    }
  };

  const withdraw = async (application) => {
    if (!window.confirm("确定撤回这条申请吗？")) return;
    try {
      await demandApi.withdrawApplication(application.id);
      showToast("申请已撤回。", "info");
      await load({ silent: true });
    } catch (withdrawError) {
      showToast(withdrawError?.message ?? "撤回失败，请稍后再试。", "error");
    }
  };

  const handleProfileSaved = (updatedUser) => {
    setProfile((current) => (current ? { ...current, ...updatedUser } : current));
    updateUser({
      name: updatedUser.name,
      avatar: updatedUser.avatarKey ?? currentUser?.avatar,
      major: [updatedUser.major, updatedUser.grade].filter(Boolean).join(" · "),
      school: updatedUser.school ?? null,
    });
    setEditOpen(false);
  };

  const favoriteCards = useMemo(
    () =>
      favorites.map((favorite) => {
        const target = favorite.target;
        if (!target) return null;
        if (favorite.targetType === "SKILL") {
          const view = toSkillView(target);
          return { key: favorite.id, favorite, kind: "skill", view };
        }
        if (favorite.targetType === "DEMAND") {
          const view = toDemandView(target);
          return { key: favorite.id, favorite, kind: "demand", view };
        }
        if (favorite.targetType === "PROJECT") {
          return { key: favorite.id, favorite, kind: "project", view: toProjectView(target) };
        }
        return { key: favorite.id, favorite, kind: "user", view: target };
      }),
    [favorites]
  );

  const stats = profile?.stats ?? {};
  // 只有真正收到过分项评价才展示维度均分，避免空数据下四条 0.0 进度条
  const hasDimensionSummary =
    Boolean(summary?.dimensions) &&
    REVIEW_DIMENSION_VIEW.some((item) => Number(summary.dimensions[item.key] ?? 0) > 0);

  return (
    <div className="app-page profile-page" id="top">
      <Header activeNav="" onNavigate={() => navigate("/")} />

      <main className="container profile-container">
        {loading ? (
          <div className="profile-loading" role="status">
            <Loader2 size={22} className="profile-loading__spin" />
            <span>正在加载个人主页…</span>
          </div>
        ) : error ? (
          <div className="profile-error">
            <AlertCircle size={22} />
            <strong>个人主页加载失败</strong>
            <span>{error}</span>
            <button type="button" className="btn btn--outline btn--md" onClick={() => load()}>
              <RefreshCw size={15} />
              重新加载
            </button>
          </div>
        ) : profile ? (
          <>
            <ProfileBanner
              profile={profile}
              isSelf={isSelf}
              onEdit={() => setEditOpen(true)}
            />

            {isSelf && <RestrictionNotice />}

            {offline && (
              <div className="inline-alert inline-alert--info profile-offline">
                <AlertCircle size={17} />
                <span>未连接后端服务，当前展示的是本地演示数据，编辑与发布暂不可用。</span>
              </div>
            )}

            <div className="profile-tabs" role="tablist" aria-label="个人主页分区">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`profile-tab ${activeTab === tab.id ? "is-active" : ""}`}
                  onClick={() => switchTab(tab.id)}
                >
                  {tab.label}
                  {tab.id === "skills" && <span>{skills.length}</span>}
                </button>
              ))}
            </div>

            {/* 协议同意留痕：只在自己主页展示，告诉用户注册时同意的是哪一版、什么时候同意的 */}
            {isSelf && (
              <div className="profile-legal">
                <ShieldCheck size={13} aria-hidden="true" />
                <span>
                  已同意
                  <Link to="/terms">《用户协议》</Link>
                  与
                  <Link to="/privacy">《隐私政策》</Link>
                  {currentUser?.agreementVersion && (
                    <em className="profile-legal__version">{currentUser.agreementVersion}</em>
                  )}
                  {currentUser?.agreementAcceptedAt && (
                    <span className="profile-legal__time">
                      {formatRelativeTime(currentUser.agreementAcceptedAt)}
                    </span>
                  )}
                </span>
              </div>
            )}

            {activeTab === "skills" && (
              <section className="profile-panel" aria-label="技能">
                <div className="profile-panel__head">
                  <div>
                    <h2>{isSelf ? "我的技能" : `${profile.name}的技能`}</h2>
                    <p>共 {skills.length} 个技能，点击卡片查看详情</p>
                  </div>
                  {isSelf && !offline && (
                    <button type="button" className="btn btn--primary btn--sm" onClick={startCreateSkill}>
                      <Plus size={15} />
                      新增技能
                    </button>
                  )}
                </div>

                {skills.length === 0 ? (
                  <EmptyBlock
                    title="还没有技能卡片"
                    description={isSelf ? "发布第一个技能，让同学找到你。" : "这位同学还没有公开技能。"}
                  />
                ) : (
                  <div className="skill-grid">
                    {skills.map((skill) => (
                      <div className="profile-item" key={skill.id}>
                        <SkillCard skill={skill} onOpen={openSkill} />
                        {isSelf && !offline && (
                          <div className="profile-item__actions">
                            <button type="button" onClick={() => startEditSkill(skill)}>
                              编辑
                            </button>
                            <button type="button" className="is-danger" onClick={() => removeSkill(skill)}>
                              <Trash2 size={13} />
                              下架
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === "demands" && (
              <section className="profile-panel" aria-label="需求">
                <div className="profile-panel__head">
                  <div>
                    <h2>{isSelf ? "我发布的需求" : `${profile.name}的需求`}</h2>
                    <p>共 {demands.length} 条需求</p>
                  </div>
                  {isSelf && !offline && (
                    <button type="button" className="btn btn--primary btn--sm" onClick={startCreateDemand}>
                      <Plus size={15} />
                      发布需求
                    </button>
                  )}
                </div>

                {demands.length === 0 ? (
                  <EmptyBlock
                    title="还没有发布需求"
                    description={isSelf ? "把想做的事说清楚，更容易遇到对的人。" : "这位同学还没有公开需求。"}
                  />
                ) : (
                  <div className="demand-grid">
                    {demands.map((demand) => (
                      <div className="profile-item" key={demand.id}>
                        <DemandCard demand={demand} onOpen={openDemand} />
                        {isSelf && !offline && (
                          <div className="profile-item__actions">
                            <button type="button" onClick={() => startEditDemand(demand)}>
                              编辑
                            </button>
                            {demand.statusCode === "DRAFT" && (
                              <button type="button" onClick={() => changeDemandStatus(demand, "publish")}>
                                发布
                              </button>
                            )}
                            {["RECRUITING", "IN_PROGRESS", "PENDING_CONFIRM"].includes(demand.statusCode) && (
                              <button
                                type="button"
                                className="is-danger"
                                onClick={() => changeDemandStatus(demand, "close")}
                              >
                                关闭
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === "projects" && (
              <section className="profile-panel" aria-label="项目">
                <div className="profile-panel__head">
                  <div>
                    <h2>{isSelf ? "我的项目" : `${profile.name}的项目`}</h2>
                    <p>共 {projects.length} 个项目，草稿只有你自己能看到</p>
                  </div>
                  {isSelf && !offline && (
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={startCreateProject}
                    >
                      <Plus size={15} />
                      发布项目
                    </button>
                  )}
                </div>

                {projects.length === 0 ? (
                  <EmptyBlock
                    title="还没有组队项目"
                    description={
                      isSelf ? "把想法写成招募，按角色找人。" : "这位同学还没有公开项目。"
                    }
                  />
                ) : (
                  <div className="project-grid">
                    {projects.map((project) => (
                      <div className="profile-item" key={project.id}>
                        <ProjectCard project={project} onOpen={openProject} />
                        {isSelf && !offline && (
                          <div className="profile-item__actions">
                            <button type="button" onClick={() => startEditProject(project)}>
                              编辑
                            </button>
                            {project.statusCode === "DRAFT" && (
                              <button
                                type="button"
                                onClick={() => changeProjectStatus(project, "publish")}
                              >
                                发布
                              </button>
                            )}
                            {["RECRUITING", "TEAM_FORMED", "IN_PROGRESS"].includes(
                              project.statusCode
                            ) && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => changeProjectStatus(project, "complete")}
                                >
                                  完成
                                </button>
                                <button
                                  type="button"
                                  className="is-danger"
                                  onClick={() => changeProjectStatus(project, "dissolve")}
                                >
                                  解散
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === "favorites" && isSelf && (
              <section className="profile-panel" aria-label="收藏">
                <div className="profile-panel__head">
                  <div>
                    <h2>我的收藏</h2>
                    <p>共 {favoriteCards.filter(Boolean).length} 条收藏</p>
                  </div>
                </div>

                {favoriteCards.filter(Boolean).length === 0 ? (
                  <EmptyBlock title="还没有收藏" description="在技能或需求详情里点收藏，就能在这里快速找到。" />
                ) : (
                  <div className="profile-favorites">
                    {favoriteCards.filter(Boolean).map((entry) => (
                      <div className={`profile-fav profile-fav--${entry.kind}`} key={entry.key}>
                        {entry.kind === "skill" && <SkillCard skill={entry.view} onOpen={openSkill} />}
                        {entry.kind === "demand" && <DemandCard demand={entry.view} onOpen={openDemand} />}
                        {entry.kind === "project" && (
                          <article className="profile-simple-card">
                            <span className="profile-simple-card__kind">项目</span>
                            <h3>{entry.view.title}</h3>
                            <p>{entry.view.description}</p>
                            <span className="profile-simple-card__meta">
                              {entry.view.owner} · {entry.view.memberCount} 位成员
                            </span>
                          </article>
                        )}
                        {entry.kind === "user" && (
                          <article className="profile-simple-card">
                            <span className="profile-simple-card__kind">同学</span>
                            <h3>{entry.view.name}</h3>
                            <p>{[entry.view.major, entry.view.school].filter(Boolean).join(" · ") || "暂无资料"}</p>
                          </article>
                        )}
                        <div className="profile-fav__bar">
                          <button
                            type="button"
                            className="profile-fav__remove"
                            onClick={() => cancelFavorite(entry.favorite)}
                          >
                            <Trash2 size={13} />
                            取消收藏
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeTab === "applications" && isSelf && (
              <section className="profile-panel" aria-label="申请记录">
                <div className="profile-panel__head">
                  <div>
                    <h2>我的申请</h2>
                    <p>共 {applications.length} 条申请记录</p>
                  </div>
                </div>

                {applications.length === 0 ? (
                  <EmptyBlock title="还没有申请记录" description="在需求详情里点「响应需求」就能提交申请。" />
                ) : (
                  <ul className="profile-applications">
                    {applications.map((application) => {
                      const status = viewOf(APPLICATION_STATUS_VIEW, application.status);
                      const demandView = application.demand ? toDemandView(application.demand) : null;
                      return (
                        <li key={application.id}>
                          <div className="profile-application__main">
                            <div>
                              <h3>{demandView?.title ?? "需求已下架"}</h3>
                              <p>
                                {application.message || "未填写留言"}
                                {application.availableTime ? ` · 可投入：${application.availableTime}` : ""}
                              </p>
                            </div>
                            <span className={`status-pill status-pill--${status.tone}`}>
                              <span />
                              {status.label}
                            </span>
                          </div>
                          <div className="profile-application__foot">
                            <span>{formatRelativeTime(application.createdAt)}提交</span>
                            {application.status === "PENDING" && (
                              <button type="button" onClick={() => withdraw(application)}>
                                <Undo2 size={13} />
                                撤回申请
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}

            {activeTab === "reviews" && (
              <section className="profile-panel" aria-label="评价">
                <div className="profile-panel__head">
                  <div>
                    <h2>{isSelf ? "我收到的评价" : `${profile.name}收到的评价`}</h2>
                    <p>合作完成后，参与者可以互相评价</p>
                  </div>
                  <div className="profile-rating">
                    <Star size={16} fill="currentColor" />
                    <strong>{formatRating(summary?.average ?? stats.ratingAvg)}</strong>
                    <span>{summary?.count ?? stats.reviewCount ?? 0} 条评价</span>
                  </div>
                </div>

                {hasDimensionSummary && (
                  <div className="profile-dim-summary" aria-label="四项维度均分">
                    {REVIEW_DIMENSION_VIEW.map((item) => {
                      const value = Number(summary.dimensions[item.key] ?? 0);
                      return (
                        <div className="profile-dim-summary__row" key={item.key}>
                          <span>{item.label}</span>
                          <div className="profile-dim-summary__bar" aria-hidden="true">
                            <span style={{ width: `${(value / 5) * 100}%` }} />
                          </div>
                          <strong>{formatRating(value)}</strong>
                        </div>
                      );
                    })}
                  </div>
                )}

                {isSelf && (
                  <div className="profile-reviewable">
                    <div className="profile-reviewable__head">
                      <h3>待评价的合作</h3>
                      <span>{reviewable.filter((item) => !item.reviewed).length} 项待处理</span>
                    </div>
                    {reviewable.length === 0 ? (
                      <p className="profile-reviewable__empty">
                        还没有已完成的合作。合作完成后，就可以在这里给伙伴打分。
                      </p>
                    ) : (
                      <ul className="profile-reviewable__list">
                        {reviewable.map((item) => (
                          <li key={`${item.targetType}:${item.targetId}:${item.reviewee?.id}`}>
                            <div className="profile-reviewable__main">
                              <span className="profile-reviewable__type">
                                {REVIEW_TARGET_VIEW[item.targetType]?.label ?? item.targetType}
                              </span>
                              <strong>{item.title}</strong>
                              <span>评价对象：{item.reviewee?.name ?? "同学"}</span>
                            </div>
                            {item.reviewed ? (
                              <button type="button" className="btn btn--state btn--sm" disabled>
                                <CheckCircle2 size={14} />
                                已评价
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn btn--primary btn--sm"
                                onClick={() => openReviewFor(item)}
                              >
                                去评价
                                <ArrowRight size={14} />
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {reviews.length === 0 ? (
                  <EmptyBlock
                    title="还没有评价"
                    description="完成一次合作后，就可以收到第一条评价。"
                    icon={BadgeCheck}
                  />
                ) : (
                  <ul className="profile-reviews">
                    {reviews.map((review) => (
                      <li key={review.id}>
                        <div className="profile-review__head">
                          <Avatar
                            variant={review.reviewer?.avatarKey ?? "lin"}
                            name={review.reviewer?.name}
                            size={28}
                            masked
                          />
                          <strong>{maskName(review.reviewer?.name)}</strong>
                          <span className="profile-review__anon">匿名评价</span>
                          <span className="profile-review__stars" aria-label={`${review.rating} 星`}>
                            {Array.from({ length: 5 }).map((_, index) => (
                              <Star
                                key={index}
                                size={13}
                                fill={index < Math.round(review.rating) ? "currentColor" : "none"}
                              />
                            ))}
                          </span>
                          <time>{formatRelativeTime(review.createdAt)}</time>
                          <button
                            type="button"
                            className="report-trigger"
                            onClick={() =>
                              openReport({
                                targetType: "REVIEW",
                                targetId: review.id,
                                targetTitle: review.content || `${review.rating} 星评价`,
                              })
                            }
                            aria-label="举报这条评价"
                            title="举报这条评价"
                          >
                            <ShieldAlert size={13} />
                            举报
                          </button>
                        </div>
                        {review.dimensions && (
                          <div className="profile-review__dims">
                            {REVIEW_DIMENSION_VIEW.map((item) => (
                              <span key={item.key}>
                                {item.label} {review.dimensions[item.key]}
                                <Star size={10} fill="currentColor" />
                              </span>
                            ))}
                          </div>
                        )}
                        <p>{review.content || "这位同学没有留下文字评价。"}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {activeTab === "reports" && isSelf && <MyReportsPanel />}
          </>
        ) : null}
      </main>

      <Footer onNavigate={() => navigate("/")} />

      <SkillDetailModal
        skill={detail?.type === "skill" ? detail.item : null}
        open={detail?.type === "skill"}
        onClose={() => setDetail(null)}
      />
      <DemandDetailModal
        demand={detail?.type === "demand" ? detail.item : null}
        open={detail?.type === "demand"}
        onClose={() => setDetail(null)}
        onChanged={() => load({ silent: true })}
      />
      <ProjectDetailModal
        project={detail?.type === "project" ? detail.item : null}
        open={detail?.type === "project"}
        onClose={() => setDetail(null)}
        onEdit={(project) => {
          setDetail(null);
          startEditProject(project);
        }}
        onChanged={() => load({ silent: true })}
      />

      {editOpen && profile && (
        <ProfileEditModal
          open={editOpen}
          profile={profile}
          onClose={() => setEditOpen(false)}
          onSaved={handleProfileSaved}
        />
      )}

      {skillForm && (
        <SkillFormModal
          open={Boolean(skillForm)}
          mode={skillForm.mode}
          initial={skillForm.initial}
          categories={mockCategories}
          saving={saving}
          onClose={() => setSkillForm(null)}
          onSubmit={submitSkill}
        />
      )}

      {demandForm && (
        <DemandFormModal
          open={Boolean(demandForm)}
          mode={demandForm.mode}
          initial={demandForm.initial}
          categories={mockCategories}
          saving={saving}
          onClose={() => setDemandForm(null)}
          onSubmit={submitDemand}
        />
      )}

      {projectForm && (
        <ProjectFormModal
          open={Boolean(projectForm)}
          mode={projectForm.mode}
          initial={projectForm.initial}
          categories={mockCategories}
          saving={saving}
          onClose={() => setProjectForm(null)}
          onSubmit={submitProject}
        />
      )}

      {reviewModal && (
        <ReviewModal
          open
          onClose={() => setReviewModal(null)}
          entries={reviewModal.entries}
          onSubmitted={() => load({ silent: true })}
        />
      )}
    </div>
  );
}
