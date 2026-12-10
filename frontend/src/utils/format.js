/** 展示层格式化工具：相对时间、截止日期、专业年级、评分。 */

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function pad(value) {
  return String(value).padStart(2, "0");
}

/** 把 ISO 时间转成"刚刚 / 12 分钟前 / 5 小时前 / 昨天 18:40 / 12月7日"。 */
export function formatRelativeTime(isoString, now = Date.now()) {
  if (!isoString) return "";
  const time = new Date(isoString).getTime();
  if (Number.isNaN(time)) return "";

  const diff = now - time;
  if (diff < MINUTE) return "刚刚";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} 分钟前`;

  const date = new Date(time);
  const nowDate = new Date(now);
  const isSameDay =
    date.getFullYear() === nowDate.getFullYear() &&
    date.getMonth() === nowDate.getMonth() &&
    date.getDate() === nowDate.getDate();

  if (isSameDay) {
    if (diff < 12 * HOUR) return `${Math.floor(diff / HOUR)} 小时前`;
    return `今天 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  const yesterday = new Date(now - DAY);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (isYesterday) return `昨天 ${pad(date.getHours())}:${pad(date.getMinutes())}`;

  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

/** 需求截止展示：招募至 12 月 20 日 / 12 月 5 日前 / 时间可协商。 */
export function formatDeadline(isoString, { status = "RECRUITING" } = {}) {
  if (!isoString) return "时间可协商";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "时间可协商";

  const label = `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
  if (["CANCELLED", "EXPIRED", "COMPLETED"].includes(status)) return label;
  return `招募至 ${label}`;
}

/** "计算机专业 · 大三" */
export function formatMajor(major, grade) {
  return [major, grade].filter(Boolean).join(" · ");
}

function toShortDate(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

/** 项目周期："7 月 1 日 - 9 月 30 日" / "7 月 1 日起" / "长期招募"。 */
export function formatDateRange(startAt, endAt) {
  const start = toShortDate(startAt);
  const end = toShortDate(endAt);
  if (!start && !end) return "长期招募";
  if (start && !end) return `${start} 起`;
  if (!start && end) return `截止 ${end}`;
  return `${start} - ${end}`;
}

/** 表单日期回填：ISO -> yyyy-MM-dd。 */
export function toDateInputValue(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 评分保留一位小数，字符串形式交给现有 UI。 */
export function formatRating(value) {
  const number = Number(value ?? 0);
  if (!Number.isFinite(number)) return "0.0";
  return number.toFixed(1);
}

/**
 * 评价者匿名展示：只保留首字，其余字符全部替换为 *。
 * 张三丰 -> 张**，李明 -> 李*，王 -> 王*，空值兜底为「匿」。
 * 服务端已做同一套打码，这里再兜一次底，避免旧缓存数据漏出真实姓名。
 */
export function maskName(rawName) {
  const text = String(rawName ?? "").trim();
  if (!text) return "匿";
  const chars = Array.from(text);
  if (chars.length === 1) return `${chars[0]}*`;
  return chars[0] + "*".repeat(chars.length - 1);
}

/** 匿名头像里的字，与用户名一起构成"这个人匿名了"的唯一提示。 */
export const ANONYMOUS_AVATAR_LABEL = "匿";

/** 分类技能数文案："48 个技能" */
export function formatSkillCount(count) {
  return `${Number(count ?? 0)} 个技能`;
}

/** 大数字加千分位："2,800+" */
export function formatStatValue(value, suffix = "+") {
  const number = Number(value ?? 0);
  if (!Number.isFinite(number)) return `0${suffix}`;
  return `${number.toLocaleString("zh-CN")}${suffix}`;
}

/** 金额（分）转显示："¥300"；为空时返回 null。 */
export function formatFen(fen) {
  if (fen === null || fen === undefined) return null;
  const number = Number(fen);
  if (!Number.isFinite(number)) return null;
  return `¥${(number / 100).toFixed(number % 100 === 0 ? 0 : 2)}`;
}
