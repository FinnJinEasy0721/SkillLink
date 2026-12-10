/**
 * 评价者匿名化。
 *
 * 评价是合作完成后的互评，平台不对外暴露"谁给谁打了分"：
 * 姓名只保留首字，其余字符一律替换为 *；单字名补一位 *，避免直接露出完整姓名。
 * 头像由前端按原配色渲染成「匿」字圆形头像，服务端只保留 avatarKey。
 */

/** 张三丰 -> 张**，李明 -> 李*，王 -> 王*，空值 -> 匿。 */
export function maskName(rawName) {
  const text = String(rawName ?? "").trim();
  if (!text) return "匿";
  const chars = Array.from(text);
  if (chars.length === 1) return `${chars[0]}*`;
  return chars[0] + "*".repeat(chars.length - 1);
}

/**
 * 匿名评价人摘要。
 *
 * 只返回打码姓名与头像配色 key，不返回用户 id、学校、专业与认证状态，
 * 否则前端仍能通过主页跳转或资料反查出评价人身份。
 */
export function toAnonymousReviewer(user, profile) {
  if (!user && !profile) return null;
  return {
    id: null,
    name: maskName(profile?.name ?? user?.account ?? "同学"),
    avatarKey: profile?.avatarKey ?? null,
    avatarUrl: null,
    school: null,
    major: null,
    grade: null,
    verificationStatus: null,
    anonymous: true,
  };
}

export default { maskName, toAnonymousReviewer };
