import { toSkillSummary, toSkillDetail } from "../mappers/skill.mapper.js";
import { toDemandSummary, toDemandDetail } from "../mappers/demand.mapper.js";
import { toProjectSummary, toProjectDetail } from "../mappers/project.mapper.js";

function indexBy(rows, key) {
  const map = new Map();
  for (const row of rows) {
    map.set(row[key], row);
  }
  return map;
}

function groupBy(rows, key) {
  const map = new Map();
  for (const row of rows) {
    const bucket = map.get(row[key]);
    if (bucket) bucket.push(row);
    else map.set(row[key], [row]);
  }
  return map;
}

/**
 * 读模型装配器。
 * 负责把分散在多个集合里的实体拼成接口 DTO，避免每个 service 重复补关联字段。
 */
export function createReadModel(repositories) {
  const {
    userRepository,
    profileRepository,
    verificationRepository,
    categoryRepository,
    skillRepository,
    skillTagRepository,
    skillTagLinkRepository,
    skillWorkRepository,
    demandRepository,
    demandRequirementRepository,
    projectRepository,
    projectRoleRepository,
    projectMemberRepository,
  } = repositories;

  async function loadUserContexts() {
    const [users, profiles, verifications] = await Promise.all([
      userRepository.all(),
      profileRepository.all(),
      verificationRepository.all(),
    ]);
    return {
      userMap: indexBy(users, "id"),
      profileMap: indexBy(profiles, "userId"),
      verificationMap: indexBy(verifications, "userId"),
    };
  }

  function userContextOf(userId, context) {
    return {
      owner: context.userMap.get(userId) ?? null,
      profile: context.profileMap.get(userId) ?? null,
      verificationStatus: context.verificationMap.get(userId)?.status ?? "UNVERIFIED",
    };
  }

  async function mapSkills(skills) {
    if (skills.length === 0) return [];

    const [userContext, categories, tags, links] = await Promise.all([
      loadUserContexts(),
      categoryRepository.all(),
      skillTagRepository.all(),
      skillTagLinkRepository.all(),
    ]);

    const categoryMap = indexBy(categories, "id");
    const tagMap = indexBy(tags, "id");
    const linksBySkill = groupBy(links, "skillId");

    return skills.map((skill) => {
      const context = userContextOf(skill.userId, userContext);
      const tagIds = (linksBySkill.get(skill.id) ?? []).map((link) => link.tagId);
      return toSkillSummary({
        skill,
        owner: context.owner,
        profile: context.profile,
        verificationStatus: context.verificationStatus,
        category: categoryMap.get(skill.categoryId) ?? null,
        tags: tagIds.map((tagId) => tagMap.get(tagId)?.name).filter(Boolean),
      });
    });
  }

  async function mapSkill(skill) {
    const [summary] = await mapSkills([skill]);
    return summary;
  }

  async function mapSkillDetail(skill) {
    const [userContext, categories, tags, links, works] = await Promise.all([
      loadUserContexts(),
      categoryRepository.all(),
      skillTagRepository.all(),
      skillTagLinkRepository.all(),
      skillWorkRepository.listBySkillId(skill.id),
    ]);

    const categoryMap = indexBy(categories, "id");
    const tagMap = indexBy(tags, "id");
    const tagIds = links.filter((link) => link.skillId === skill.id).map((link) => link.tagId);
    const context = userContextOf(skill.userId, userContext);

    return toSkillDetail({
      skill,
      owner: context.owner,
      profile: context.profile,
      verificationStatus: context.verificationStatus,
      category: categoryMap.get(skill.categoryId) ?? null,
      tags: tagIds.map((tagId) => tagMap.get(tagId)?.name).filter(Boolean),
      works,
    });
  }

  async function mapDemands(demands) {
    if (demands.length === 0) return [];

    const [userContext, categories] = await Promise.all([
      loadUserContexts(),
      categoryRepository.all(),
    ]);
    const categoryMap = indexBy(categories, "id");

    return demands.map((demand) => {
      const context = userContextOf(demand.publisherId, userContext);
      return toDemandSummary({
        demand,
        publisher: context.owner,
        profile: context.profile,
        verificationStatus: context.verificationStatus,
        category: categoryMap.get(demand.categoryId) ?? null,
      });
    });
  }

  async function mapDemand(demand) {
    const [summary] = await mapDemands([demand]);
    return summary;
  }

  async function mapDemandDetail(demand) {
    const [userContext, categories, requirements] = await Promise.all([
      loadUserContexts(),
      categoryRepository.all(),
      demandRequirementRepository.listByDemandId(demand.id),
    ]);
    const categoryMap = indexBy(categories, "id");
    const context = userContextOf(demand.publisherId, userContext);

    return toDemandDetail({
      demand,
      publisher: context.owner,
      profile: context.profile,
      verificationStatus: context.verificationStatus,
      category: categoryMap.get(demand.categoryId) ?? null,
      requirements,
    });
  }

  async function mapProjects(projects) {
    if (projects.length === 0) return [];

    const [userContext, categories, roles, members] = await Promise.all([
      loadUserContexts(),
      categoryRepository.all(),
      projectRoleRepository.all(),
      projectMemberRepository.all(),
    ]);
    const categoryMap = indexBy(categories, "id");
    const rolesByProject = groupBy(roles, "projectId");
    const activeMembersByProject = groupBy(
      members.filter((member) => member.status === "ACTIVE"),
      "projectId"
    );

    return projects.map((project) => {
      const context = userContextOf(project.ownerId, userContext);
      return toProjectSummary({
        project,
        owner: context.owner,
        profile: context.profile,
        verificationStatus: context.verificationStatus,
        category: categoryMap.get(project.categoryId) ?? null,
        roles: rolesByProject.get(project.id) ?? [],
        memberCount: (activeMembersByProject.get(project.id) ?? []).length,
      });
    });
  }

  async function mapProject(project) {
    const [summary] = await mapProjects([project]);
    return summary;
  }

  async function mapProjectDetail(project) {
    const [userContext, categories, roles, memberRows] = await Promise.all([
      loadUserContexts(),
      categoryRepository.all(),
      projectRoleRepository.listByProjectId(project.id),
      projectMemberRepository.listByProjectId(project.id),
    ]);

    const categoryMap = indexBy(categories, "id");
    const context = userContextOf(project.ownerId, userContext);
    const members = memberRows
      .filter((member) => member.status === "ACTIVE")
      .map((member) => {
        const memberContext = userContextOf(member.userId, userContext);
        return {
          user: memberContext.owner,
          profile: memberContext.profile,
          verificationStatus: memberContext.verificationStatus,
          roleId: member.roleId,
          status: member.status,
          joinedAt: member.joinedAt,
        };
      });

    return toProjectDetail({
      project,
      owner: context.owner,
      profile: context.profile,
      verificationStatus: context.verificationStatus,
      category: categoryMap.get(project.categoryId) ?? null,
      roles,
      members,
    });
  }

  return {
    loadUserContexts,
    mapSkill,
    mapSkills,
    mapSkillDetail,
    mapDemand,
    mapDemands,
    mapDemandDetail,
    mapProject,
    mapProjects,
    mapProjectDetail,
  };
}

export default createReadModel;
