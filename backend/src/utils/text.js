/** 文本归一化与模糊匹配工具，搜索与标签去重共用。 */

export function asText(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeKeyword(value, maxLength = 30) {
  return asText(value).slice(0, maxLength);
}

export function normalizeTag(value) {
  return asText(value).toLowerCase().replace(/\s+/g, "");
}

export function includesKeyword(haystack, keyword) {
  if (!keyword) return true;
  const target = String(keyword).toLowerCase();
  return String(haystack ?? "").toLowerCase().includes(target);
}

/** 把多个字段拼成一段可搜索文本。 */
export function joinSearchable(...parts) {
  return parts
    .flat()
    .filter((part) => part !== null && part !== undefined)
    .join(" ")
    .toLowerCase();
}

export function uniqueValues(list) {
  return [...new Set(list.filter((item) => item !== null && item !== undefined && item !== ""))];
}

export default { asText, normalizeKeyword, normalizeTag, includesKeyword, joinSearchable, uniqueValues };
