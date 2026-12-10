import { DemandStatus, DemandType, ProjectStatus } from "../config/enums.js";

const HOME_SKILL_LIMIT = 4;
const HOME_PROJECT_LIMIT = 3;

/** Fisher-Yates 洗牌：每次请求的补充顺序不同，首页才不会永远是同一批人。 */
function shuffle(list) {
  const items = [...list];
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }
  return items;
}

/** 首页聚合：一次返回分类、推荐技能、最新需求与社区统计。 */
export function createHomeService({ repositories, readModel, categoryService }) {
  const { skillRepository, demandRepository, projectRepository, userRepository } = repositories;

  async function getHome() {
    const [categories, skills, demands, users, projects] = await Promise.all([
      categoryService.list(),
      skillRepository.listVisible(),
      demandRepository.listActive(),
      userRepository.all(),
      projectRepository.listActive(),
    ]);

    // 运营推荐位优先；不足 4 条时从其余可见技能里随机补足。
    // 真实用户新建的技能 isRecommended=false，不补足的话首页会一直是空态。
    const recommended = skills
      .filter((skill) => skill.isRecommended)
      .sort(
        (left, right) =>
          (left.recommendedOrder ?? Number.MAX_SAFE_INTEGER) -
          (right.recommendedOrder ?? Number.MAX_SAFE_INTEGER)
      )
      .slice(0, HOME_SKILL_LIMIT);

    if (recommended.length < HOME_SKILL_LIMIT) {
      const pickedIds = new Set(recommended.map((skill) => skill.id));
      const pool = shuffle(skills.filter((skill) => !pickedIds.has(skill.id)));
      recommended.push(...pool.slice(0, HOME_SKILL_LIMIT - recommended.length));
    }

    // 首页需求区只放技能交换 / 技能求助，项目组队由独立板块承载
    const latest = demands
      .filter(
        (demand) =>
          demand.status === DemandStatus.RECRUITING && demand.type !== DemandType.PROJECT_TEAM
      )
      .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))
      .slice(0, 3);

    // 首页项目区：优先招募中的项目，其次按创建时间；草稿仅发起人可见，不能出现在这里
    const latestProjectRows = projects
      .filter((project) => project.status !== ProjectStatus.DRAFT)
      .sort((left, right) => {
        const leftRecruiting = left.status === ProjectStatus.RECRUITING ? 1 : 0;
        const rightRecruiting = right.status === ProjectStatus.RECRUITING ? 1 : 0;
        if (leftRecruiting !== rightRecruiting) return rightRecruiting - leftRecruiting;
        return String(right.createdAt).localeCompare(String(left.createdAt));
      })
      .slice(0, HOME_PROJECT_LIMIT);

    const [recommendedSkills, latestDemands, latestProjects] = await Promise.all([
      readModel.mapSkills(recommended),
      readModel.mapDemands(latest),
      readModel.mapProjects(latestProjectRows),
    ]);

    // 统计口径：直接反映真实数据，新站为空时就是 0，不叠加宣传数字
    const stats = {
      studentCount: users.length,
      skillCount: skills.length,
      projectCount: projects.length,
    };

    return {
      stats,
      categories,
      recommendedSkills,
      latestDemands,
      latestProjects,
    };
  }

  return { getHome };
}

export default createHomeService;
