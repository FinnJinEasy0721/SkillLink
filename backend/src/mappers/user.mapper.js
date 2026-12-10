/**
 * 用户相关 DTO 映射。
 * 只暴露接口需要的字段，passwordHash 永远不进入响应。
 */

export function toUserBrief(user, profile) {
  if (!user) return null;
  return {
    id: user.id,
    name: profile?.name ?? user.account,
    avatarKey: profile?.avatarKey ?? null,
    avatarUrl: profile?.avatarUrl ?? null,
  };
}

export function toUserSummary(user, profile, verificationStatus = "UNVERIFIED") {
  if (!user) return null;
  return {
    id: user.id,
    name: profile?.name ?? user.account,
    avatarKey: profile?.avatarKey ?? null,
    avatarUrl: profile?.avatarUrl ?? null,
    school: profile?.school ?? null,
    major: profile?.major ?? null,
    grade: profile?.grade ?? null,
    verificationStatus,
  };
}

/** 当前登录用户：比摘要多出 account 与简介，供 Header / 个人中心使用。 */
export function toCurrentUser(user, profile, verificationStatus = "UNVERIFIED") {
  if (!user) return null;
  return {
    id: user.id,
    account: user.account,
    name: profile?.name ?? user.account,
    avatarKey: profile?.avatarKey ?? null,
    avatarUrl: profile?.avatarUrl ?? null,
    school: profile?.school ?? null,
    major: profile?.major ?? null,
    grade: profile?.grade ?? null,
    bio: profile?.bio ?? null,
    verificationStatus,
    status: user.status,
    lastLoginAt: user.lastLoginAt ?? null,
    // 协议同意留痕：给个人中心展示「已同意的协议版本与时间」用
    agreementAcceptedAt: user.agreementAcceptedAt ?? null,
    agreementVersion: user.agreementVersion ?? null,
    createdAt: user.createdAt,
  };
}

export function toPublicProfile(user, profile, verificationStatus, stats = {}) {
  const base = toUserSummary(user, profile, verificationStatus);
  if (!base) return null;
  return {
    ...base,
    bio: profile?.bio ?? null,
    profileVisibility: profile?.profileVisibility ?? "PUBLIC",
    stats: {
      skillCount: stats.skillCount ?? 0,
      collabCount: stats.collabCount ?? 0,
      reviewCount: stats.reviewCount ?? 0,
      ratingAvg: stats.ratingAvg ?? 0,
    },
    createdAt: user.createdAt,
  };
}

export default { toUserBrief, toUserSummary, toCurrentUser, toPublicProfile };
