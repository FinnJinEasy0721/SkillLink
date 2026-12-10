import ApiError from "../utils/ApiError.js";

/** 分类列表：code 由前端映射图标与配色。 */
export function createCategoryService({ categoryRepository }) {
  function toDto(category) {
    return {
      id: category.id,
      code: category.code,
      name: category.name,
      skillCount: category.skillCount ?? 0,
      sortOrder: category.sortOrder ?? 0,
    };
  }

  async function list() {
    const categories = await categoryRepository.listActive();
    return categories.map(toDto);
  }

  async function getByCode(code) {
    const category = await categoryRepository.findByCode(code);
    if (!category) {
      throw ApiError.notFound("分类不存在");
    }
    return category;
  }

  return { list, getByCode, toDto };
}

export default createCategoryService;
