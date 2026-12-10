import ApiError from "../utils/ApiError.js";
import { paginate } from "../utils/pagination.js";
import { assertOneOf } from "../utils/validate.js";
import { ENUM_VALUES, FavoriteTargetType } from "../config/enums.js";
import { toFavorite } from "../mappers/interaction.mapper.js";
import { toUserSummary } from "../mappers/user.mapper.js";

/**
 * 收藏。
 * 目标对象可以是技能 / 需求 / 项目 / 用户，收藏时校验目标存在，避免脏数据。
 */
export function createFavoriteService({ repositories, readModel }) {
  const {
    favoriteRepository,
    skillRepository,
    demandRepository,
    projectRepository,
    userRepository,
    profileRepository,
    verificationRepository,
  } = repositories;

  async function resolveTargetExists(targetType, targetId) {
    if (targetType === FavoriteTargetType.SKILL) {
      return Boolean(await skillRepository.findVisibleById(targetId));
    }
    if (targetType === FavoriteTargetType.DEMAND) {
      return Boolean(await demandRepository.findActiveById(targetId));
    }
    if (targetType === FavoriteTargetType.PROJECT) {
      return Boolean(await projectRepository.findActiveById(targetId));
    }
    if (targetType === FavoriteTargetType.USER) {
      return Boolean(await userRepository.findActiveById(targetId));
    }
    return false;
  }

  async function buildTargetDto(favorite) {
    if (favorite.targetType === FavoriteTargetType.SKILL) {
      const skill = await skillRepository.findVisibleById(favorite.targetId);
      return skill ? readModel.mapSkill(skill) : null;
    }
    if (favorite.targetType === FavoriteTargetType.DEMAND) {
      const demand = await demandRepository.findActiveById(favorite.targetId);
      return demand ? readModel.mapDemand(demand) : null;
    }
    if (favorite.targetType === FavoriteTargetType.PROJECT) {
      const project = await projectRepository.findActiveById(favorite.targetId);
      return project ? readModel.mapProject(project) : null;
    }
    if (favorite.targetType === FavoriteTargetType.USER) {
      const user = await userRepository.findActiveById(favorite.targetId);
      if (!user) return null;
      const profile = await profileRepository.findByUserId(user.id);
      const verificationStatus = await verificationRepository.statusOf(user.id);
      return toUserSummary(user, profile, verificationStatus);
    }
    return null;
  }

  async function add(userId, payload = {}) {
    const targetType = payload.targetType;
    const targetId = payload.targetId;

    assertOneOf(targetType, ENUM_VALUES.favoriteTargetType, "targetType");
    if (!targetId) {
      throw ApiError.validation("targetId 不能为空", { field: "targetId" });
    }

    const exists = await resolveTargetExists(targetType, targetId);
    if (!exists) {
      throw ApiError.notFound("要收藏的内容不存在");
    }

    const existing = await favoriteRepository.findActive(userId, targetType, targetId);
    if (existing) {
      throw ApiError.duplicate("你已经收藏过了");
    }

    const favorite = await favoriteRepository.insert({
      userId,
      targetType,
      targetId,
      deletedAt: null,
    });

    return toFavorite({ favorite, target: await buildTargetDto(favorite) });
  }

  async function listMine(userId, { targetType = null, pagination } = {}) {
    if (targetType) {
      assertOneOf(targetType, ENUM_VALUES.favoriteTargetType, "targetType");
    }

    const rows = await favoriteRepository.listByUser(userId, { targetType });
    const items = [];
    for (const favorite of rows) {
      items.push(toFavorite({ favorite, target: await buildTargetDto(favorite) }));
    }

    const page = pagination ?? { page: 1, pageSize: 12, offset: 0 };
    const { items: slice, ...meta } = paginate(items, page);
    return { items: slice, ...meta };
  }

  async function remove(userId, favoriteId) {
    const favorite = await favoriteRepository.findById(favoriteId);
    if (!favorite || favorite.deletedAt) {
      throw ApiError.notFound("收藏记录不存在");
    }
    if (favorite.userId !== userId) {
      throw ApiError.forbidden("只能取消自己的收藏");
    }
    await favoriteRepository.updateById(favoriteId, { deletedAt: new Date().toISOString() });
    return { id: favoriteId, removed: true };
  }

  async function removeByTarget(userId, { targetType, targetId }) {
    assertOneOf(targetType, ENUM_VALUES.favoriteTargetType, "targetType");
    const removed = await favoriteRepository.softDeleteByTarget(userId, targetType, targetId);
    if (!removed) {
      throw ApiError.notFound("没有找到对应的收藏记录");
    }
    return { targetType, targetId, removed: true };
  }

  async function isFavorited(userId, targetType, targetId) {
    if (!userId) return false;
    return Boolean(await favoriteRepository.findActive(userId, targetType, targetId));
  }

  return { add, listMine, remove, removeByTarget, isFavorited };
}

export default createFavoriteService;
