import ApiError from "../utils/ApiError.js";
import config from "../config/index.js";
import { DemandType } from "../config/enums.js";
import { normalizeKeyword, includesKeyword, joinSearchable } from "../utils/text.js";
import { toUserSummary } from "../mappers/user.mapper.js";

const SEARCH_TYPES = new Set(["all", "skills", "demands", "users", "projects"]);

/**
 * 聚合搜索。
 * 各分组独立截断，total 为返回条数之和；无结果返回空数组而不是 404。
 */
export function createSearchService({ repositories, readModel }) {
  const { skillRepository, demandRepository, projectRepository, userRepository, profileRepository, verificationRepository } =
    repositories;

  async function searchSkills(keyword, limit) {
    const skills = await skillRepository.listVisible();
    const summaries = await readModel.mapSkills(skills);
    return summaries
      .filter((item) =>
        includesKeyword(
          joinSearchable(item.title, item.description, item.owner?.name, item.category?.name, item.tags),
          keyword
        )
      )
      .slice(0, limit);
  }

  async function searchDemands(keyword, limit) {
    const demands = (await demandRepository.listActive()).filter(
      (demand) => demand.type !== DemandType.PROJECT_TEAM
    );
    const summaries = await readModel.mapDemands(demands);
    return summaries
      .filter((item) =>
        includesKeyword(
          joinSearchable(
            item.title,
            item.description,
            item.type,
            item.publisher?.name,
            item.category?.name,
            item.rewardText
          ),
          keyword
        )
      )
      .slice(0, limit);
  }

  async function searchUsers(keyword, limit) {
    const [users, profiles, verifications] = await Promise.all([
      userRepository.all(),
      profileRepository.all(),
      verificationRepository.all(),
    ]);
    const profileMap = new Map(profiles.map((item) => [item.userId, item]));
    const verificationMap = new Map(verifications.map((item) => [item.userId, item.status]));

    return users
      .filter((user) => user.status === "ACTIVE" && !user.deletedAt)
      .map((user) => {
        const profile = profileMap.get(user.id) ?? null;
        return {
          dto: toUserSummary(user, profile, verificationMap.get(user.id) ?? "UNVERIFIED"),
          text: joinSearchable(profile?.name, profile?.major, profile?.school, profile?.grade, user.account),
        };
      })
      .filter((item) => includesKeyword(item.text, keyword))
      .slice(0, limit)
      .map((item) => item.dto);
  }

  async function searchProjects(keyword, limit) {
    const projects = await projectRepository.listActive();
    const summaries = await readModel.mapProjects(projects);
    return summaries
      .filter((item) =>
        includesKeyword(
          joinSearchable(item.title, item.description, item.owner?.name, item.status),
          keyword
        )
      )
      .slice(0, limit);
  }

  async function search({ q = "", type = "all", limit } = {}) {
    const keyword = normalizeKeyword(q, config.search.maxQueryLength);
    if (!keyword) {
      throw ApiError.validation("请输入搜索关键词", { field: "q" });
    }
    if (!SEARCH_TYPES.has(type)) {
      throw ApiError.validation("type 取值只能是 all / skills / demands / users / projects", {
        field: "type",
      });
    }

    const groupLimit = Math.min(
      Math.max(Number.parseInt(limit, 10) || config.search.defaultGroupLimit, 1),
      config.search.maxGroupLimit
    );

    const wantSkills = type === "all" || type === "skills";
    const wantDemands = type === "all" || type === "demands";
    const wantUsers = type === "users";
    const wantProjects = type === "projects";

    const [skills, demands, users, projects] = await Promise.all([
      wantSkills ? searchSkills(keyword, groupLimit) : Promise.resolve([]),
      wantDemands ? searchDemands(keyword, groupLimit) : Promise.resolve([]),
      wantUsers ? searchUsers(keyword, groupLimit) : Promise.resolve([]),
      wantProjects ? searchProjects(keyword, groupLimit) : Promise.resolve([]),
    ]);

    const groups = { skills, demands, users, projects };
    const total = skills.length + demands.length + users.length + projects.length;

    return { query: keyword, type, total, groups };
  }

  return { search };
}

export default createSearchService;
