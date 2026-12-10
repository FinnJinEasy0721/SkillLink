import { useEffect, useState } from "react";
import { BadgeCheck, Briefcase, Clock3, Pencil, ShieldAlert, ShieldQuestion, Star, Wrench } from "lucide-react";
import Avatar from "./Avatar";
import { resolveMediaUrl } from "../api";
import { useReport } from "../context/ReportContext";
import { formatRating } from "../utils/format";

const VERIFICATION_VIEW = {
  VERIFIED: { label: "校园已认证", tone: "verified", Icon: BadgeCheck },
  PENDING: { label: "认证审核中", tone: "pending", Icon: Clock3 },
  REJECTED: { label: "认证未通过", tone: "rejected", Icon: ShieldQuestion },
  UNVERIFIED: { label: "未认证", tone: "none", Icon: ShieldQuestion },
};

export default function ProfileBanner({ profile, isSelf, onEdit }) {
  const { openReport } = useReport();
  const [avatarBroken, setAvatarBroken] = useState(false);
  const avatarSrc = resolveMediaUrl(profile.avatarUrl);
  const profileUserId = profile.id ?? profile.userId ?? null;

  // 更换头像后重新尝试加载，避免沿用上一次的加载失败状态
  useEffect(() => {
    setAvatarBroken(false);
  }, [profile.avatarUrl]);

  const verification = VERIFICATION_VIEW[profile.verificationStatus] ?? VERIFICATION_VIEW.UNVERIFIED;
  const { Icon } = verification;
  const stats = profile.stats ?? {};
  const meta = [profile.school, profile.major, profile.grade].filter(Boolean).join(" · ");

  const statItems = [
    { key: "skills", label: "技能", value: stats.skillCount ?? 0, icon: Wrench },
    { key: "collab", label: "合作", value: stats.collabCount ?? 0, icon: Briefcase },
    { key: "reviews", label: "评价", value: stats.reviewCount ?? 0, icon: Star },
    { key: "rating", label: "评分", value: formatRating(stats.ratingAvg), icon: Star },
  ];

  return (
    <section className="profile-banner" aria-label={`${profile.name}的个人主页`}>
      <span className="profile-banner__glow profile-banner__glow--one" aria-hidden="true" />
      <span className="profile-banner__glow profile-banner__glow--two" aria-hidden="true" />

      <div className="profile-banner__identity">
        <div className="profile-avatar">
          {avatarSrc && !avatarBroken ? (
            <img
              src={avatarSrc}
              alt={`${profile.name}的头像`}
              onError={() => setAvatarBroken(true)}
            />
          ) : (
            <Avatar variant={profile.avatarKey ?? "lin"} name={profile.name} size={92} />
          )}
          {isSelf && (
            <button
              type="button"
              className="profile-avatar__edit"
              onClick={onEdit}
              aria-label="编辑头像与资料"
            >
              <Pencil size={14} />
            </button>
          )}
        </div>

        <div className="profile-banner__text">
          <div className="profile-banner__name-row">
            <h1>{profile.name}</h1>
            <span className={`profile-badge profile-badge--${verification.tone}`}>
              <Icon size={13} />
              {verification.label}
            </span>
          </div>
          <p className="profile-banner__meta">{meta || "尚未填写学校与专业"}</p>
          <p className="profile-banner__bio">
            {profile.bio || (isSelf ? "写一句简介，让同学更快认识你。" : "这位同学还没有填写简介。")}
          </p>
          {!isSelf && profileUserId && (
            <button
              type="button"
              className="report-trigger profile-banner__report-link"
              onClick={() =>
                openReport({
                  targetType: "PROFILE",
                  targetId: profileUserId,
                  targetTitle: `${profile.name} 的主页资料`,
                })
              }
            >
              <ShieldAlert size={13} />
              举报主页资料
            </button>
          )}
        </div>

        {isSelf && (
          <button type="button" className="btn btn--outline btn--md profile-banner__edit" onClick={onEdit}>
            <Pencil size={15} />
            编辑资料
          </button>
        )}
        {!isSelf && profileUserId && (
          <button
            type="button"
            className="btn btn--outline btn--md profile-banner__edit"
            onClick={() =>
              openReport({
                targetType: "USER",
                targetId: profileUserId,
                targetTitle: `@${profile.account ?? profile.name}`,
              })
            }
          >
            <ShieldAlert size={15} />
            举报账号
          </button>
        )}
      </div>

      <ul className="profile-stats">
        {statItems.map((item) => {
          const StatIcon = item.icon;
          return (
            <li key={item.key}>
              <span className="profile-stats__icon">
                <StatIcon size={16} />
              </span>
              <strong>{item.value}</strong>
              <span className="profile-stats__label">{item.label}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
