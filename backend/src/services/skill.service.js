import ApiError from "../utils/ApiError.js";
import { paginate } from "../utils/pagination.js";
import { asText, includesKeyword, joinSearchable } from "../utils/text.js";
import { assert, assertLength, assertOneOf, assertOwner } from "../utils/validate.js";
import { ENUM_VALUES, AvailabilityStatus } from "../config/enums.js";

const SORTABLE = new Set(["recommended", "latest", "rating"]);

/**
 * 技能列表 / 详情 / 增删改。
 * 详情返回完整字段，列表只返回摘要，避免一次传输过多内容。
 */
export function createSkillService({ repositories, readModel, categoryService }) {
  const {
    skillRepository,
    skillTagRepository,
    skillTagLinkRepository,
    skillWorkRepository,
    categoryRepository,
  } = repositories;

  function sortSkills(skills, sort) {
    const list = [...skills];
    if (sort === "latest") {
      return list.sort((left, right) =>
        String(right.createdAt).localeCompare(String(left.createdAt))
      );
    }
    if (sort === "rating") {
      return list.sort((left, right) => (right.ratingAvg ?? 0) - (left.ratingAvg ?? 0));
    }
    // 推荐位有显式顺序（recommendedOrder），未配置的按评分兜底
    return list.sort((left, right) => {
      const orderDelta =
        (left.recommendedOrder ?? Number.MAX_SAFE_INTEGER) -
        (right.recommendedOrder ?? Number.MAX_SAFE_INTEGER);
      if (orderDelta !== 0) return orderDelta;
      return (right.rating ?? 0) - (left.rating ?? 0);
    });
  }

  async function list({
    categoryCode = null,
    q = "",
    sort = "recommended",
    pagination,
    ownerId = null,
  } = {}) {
    const keyword = asText(q);
    assert(!sort || SORTABLE.has(sort), "排序方式不支持", { sort });

    let skills = await skillRepository.listVisible();
    if (ownerId) {
      skills = skills.filter((skill) => skill.userId === ownerId);
    }

    if (categoryCode) {
      const category = await categoryRepository.findByCode(categoryCode);
      if (!category) {
        throw ApiError.notFound("分类不存在");
      }
      skills = skills.filter((skill) => skill.categoryId === category.id);
    }

    let summaries = await readModel.mapSkills(skills);
    if (keyword) {
      summaries = summaries.filter((item) =>
        includesKeyword(
          joinSearchable(
            item.title,
            item.description,
            item.owner?.name,
            item.owner?.major,
            item.category?.name,
            item.tags
          ),
          keyword
        )
      );
    }

    summaries = sortSkills(summaries, sort);

    // 排序后再分页，保证翻页结果稳定
    const page = pagination ?? { page: 1, pageSize: 12, offset: 0 };
    const { items, ...meta } = paginate(summaries, page);

    return { items, ...meta };
  }

  async function detail(id) {
    const skill = await skillRepository.findVisibleById(id);
    if (!skill) {
      throw ApiError.notFound("技能不存在或已下架");
    }
    return readModel.mapSkillDetail(skill);
  }

  function normalizeWorks(works) {
    if (!Array.isArray(works)) return [];
    return works
      .slice(0, 10)
      .map((work) => {
        if (typeof work === "string") {
          return { title: asText(work) };
        }
        return {
          title: asText(work?.title),
          description: asText(work?.description) || null,
          url: asText(work?.url) || null,
          coverUrl: asText(work?.coverUrl) || null,
          sortOrder: Number.isFinite(work?.sortOrder) ? work.sortOrder : undefined,
        };
      })
      .filter((work) => work.title);
  }

  async function create(userId, payload = {}) {
    const title = asText(payload.title);
    const description = asText(payload.description);
    const longDescription = asText(payload.longDescription);
    const availabilityStatus = payload.availabilityStatus ?? AvailabilityStatus.AVAILABLE;

    assert(title.length >= 2 && title.length <= 60, "技能标题需 2-60 个字符", { field: "title" });
    assert(description.length >= 2 && description.length <= 200, "技能描述需 2-200 个字符", {
      field: "description",
    });
    assertLength(longDescription, { field: "longDescription", min: 0, max: 1000 });
    assertOneOf(availabilityStatus, ENUM_VALUES.availabilityStatus, "availabilityStatus");

    const category = await categoryService.getByCode(payload.categoryCode ?? "other");
    const tags = Array.isArray(payload.tags) ? payload.tags.slice(0, 8) : [];
    const works = normalizeWorks(payload.works);

    const skill = await skillRepository.insert({
      userId,
      categoryId: category.id,
      title,
      description,
      longDescription: longDescription || null,
      availabilityStatus,
      availabilityNote: asText(payload.availabilityNote) || null,
      responseTime: asText(payload.responseTime) || null,
      ratingAvg: 0,
      ratingCount: 0,
      collabCount: 0,
      isVisible: true,
      isRecommended: false,
      recommendedOrder: null,
      deletedAt: null,
    });

    const tagRows = await skillTagRepository.ensureMany(tags);
    await skillTagLinkRepository.replaceSkillTags(skill.id, tagRows.map((tag) => tag.id));
    if (works.length > 0) {
      await skillWorkRepository.replaceSkillWorks(skill.id, works);
    }
    await categoryRepository.incrementSkillCount(category.id, 1);

    return readModel.mapSkillDetail(skill);
  }

  async function update(id, userId, payload = {}) {
    const skill = await skillRepository.findVisibleById(id);
    if (!skill) {
      throw ApiError.notFound("技能不存在或已下架");
    }
    assertOwner(skill.userId === userId, "只能编辑自己发布的技能");

    const patch = {};

    if (payload.title !== undefined) {
      const title = asText(payload.title);
      assert(title.length >= 2 && title.length <= 60, "技能标题需 2-60 个字符", { field: "title" });
      patch.title = title;
    }

    if (payload.description !== undefined) {
      const description = asText(payload.description);
      assert(description.length >= 2 && description.length <= 200, "技能描述需 2-200 个字符", {
        field: "description",
      });
      patch.description = description;
    }

    if (payload.longDescription !== undefined) {
      const longDescription = asText(payload.longDescription);
      assertLength(longDescription, { field: "longDescription", min: 0, max: 1000 });
      patch.longDescription = longDescription || null;
    }

    if (payload.availabilityStatus !== undefined) {
      assertOneOf(payload.availabilityStatus, ENUM_VALUES.availabilityStatus, "availabilityStatus");
      patch.availabilityStatus = payload.availabilityStatus;
    }

    if (payload.availabilityNote !== undefined) {
      patch.availabilityNote = asText(payload.availabilityNote) || null;
    }

    if (payload.responseTime !== undefined) {
      patch.responseTime = asText(payload.responseTime) || null;
    }

    if (payload.categoryCode !== undefined) {
      const nextCategory = await categoryService.getByCode(payload.categoryCode);
      if (nextCategory.id !== skill.categoryId) {
        await categoryRepository.incrementSkillCount(skill.categoryId, -1);
        await categoryRepository.incrementSkillCount(nextCategory.id, 1);
        patch.categoryId = nextCategory.id;
      }
    }

    const updated = Object.keys(patch).length > 0
      ? await skillRepository.updateById(id, patch)
      : skill;

    if (payload.tags !== undefined) {
      const tags = Array.isArray(payload.tags) ? payload.tags.slice(0, 8) : [];
      const tagRows = await skillTagRepository.ensureMany(tags);
      await skillTagLinkRepository.replaceSkillTags(id, tagRows.map((tag) => tag.id));
    }

    if (payload.works !== undefined) {
      await skillWorkRepository.replaceSkillWorks(id, normalizeWorks(payload.works));
    }

    return readModel.mapSkillDetail(updated);
  }

  async function remove(id, userId) {
    const skill = await skillRepository.findVisibleById(id);
    if (!skill) {
      throw ApiError.notFound("技能不存在或已下架");
    }
    assertOwner(skill.userId === userId, "只能下架自己发布的技能");

    await skillRepository.updateById(id, {
      isVisible: false,
      deletedAt: new Date().toISOString(),
    });
    await categoryRepository.incrementSkillCount(skill.categoryId, -1);

    return { id, removed: true };
  }

  return { list, detail, create, update, remove };
}

export default createSkillService;
