import { useId } from "react";
import { ANONYMOUS_AVATAR_LABEL } from "../utils/format";

/**
 * 头像配色表：[底色, 主色]。
 * 匿名头像沿用同一套配色，只把图案换成「匿」字，所以每个 variant 都要有一组颜色，
 * 否则匿名头像会全部退化成默认蓝，失去"沿用原头像配色"的意义。
 */
const PALETTES = {
  chen: ["#DCE9FF", "#3978F6"],
  suda: ["#F0E9FF", "#8067E8"],
  man: ["#FFF1DC", "#DD9A32"],
  lin: ["#DCE9FF", "#3978F6"],
  mia: ["#EEE8FF", "#6F57D8"],
  ajie: ["#FFF0DC", "#3F8563"],
  zhou: ["#FFE8EC", "#D44F77"],
};

function LinPortrait() {
  return (
    <>
      <rect width="64" height="64" fill="#DCE9FF" />
      <circle cx="54" cy="9" r="15" fill="#C7DBFF" opacity=".75" />
      <circle cx="12" cy="55" r="18" fill="#C9DCFF" opacity=".55" />
      <path d="M7 64c1.2-12 10.6-18 25-18s23.8 6 25 18H7Z" fill="#3978F6" />
      <path d="M26 51c1.5 3.5 10.5 3.5 12 0l-2-4H28l-2 4Z" fill="#F0BE98" />
      <rect x="27" y="38" width="10" height="10" rx="5" fill="#F0BE98" />
      <ellipse cx="32" cy="27" rx="14" ry="14.8" fill="#F6CBA5" />
      <path
        d="M18 27c0-11 6.2-17 14.6-17 8.7 0 13.4 6 13.4 16.2-3.2-2.8-6.6-4.6-10.2-4.6-5 0-8.2 3.2-12.4 3.2-2.1 0-3.8.7-5.4 2.2Z"
        fill="#27364B"
      />
      <path d="M19 24c-1.8 3-2.3 7.3-1.2 11.2 1.2-2.6 2.8-4.6 5-6.2l-3.8-5Z" fill="#27364B" />
      <circle cx="26.5" cy="28" r="1.5" fill="#253247" />
      <circle cx="37.5" cy="28" r="1.5" fill="#253247" />
      <path d="M28.5 34.2c2 1.6 5 1.6 7 0" stroke="#B76C56" strokeWidth="1.4" strokeLinecap="round" />
      <g stroke="#27364B" strokeWidth="1.2" fill="none" opacity=".9">
        <rect x="22.5" y="25.5" width="7.5" height="6" rx="2.6" />
        <rect x="34" y="25.5" width="7.5" height="6" rx="2.6" />
        <path d="M30 28h4" />
      </g>
      <circle cx="23" cy="33" r="2.2" fill="#EAA48F" opacity=".35" />
      <circle cx="41" cy="33" r="2.2" fill="#EAA48F" opacity=".35" />
      <path d="M28 53h8l-1 11h-6l-1-11Z" fill="#2F63C9" opacity=".8" />
    </>
  );
}

function MiaPortrait() {
  return (
    <>
      <rect width="64" height="64" fill="#EEE8FF" />
      <circle cx="10" cy="11" r="16" fill="#DCD3FF" opacity=".8" />
      <circle cx="54" cy="55" r="17" fill="#E2DAFF" opacity=".7" />
      <path d="M8 64c1-12 9.8-18 24-18 14.4 0 23 6 24 18H8Z" fill="#F0B85A" />
      <path d="M26 50.5c1.2 3.2 10.8 3.2 12 0l-2.2-4.5h-7.6l-2.2 4.5Z" fill="#F1BE99" />
      <path
        d="M17 42c-3.2 7-3.6 15-3.1 22h9.5l2-13.5h13.4L41 64h9.2c.4-8-.2-15.3-3.2-22H17Z"
        fill="#3A2D45"
      />
      <rect x="27" y="37" width="10" height="10" rx="5" fill="#F1BE99" />
      <ellipse cx="32" cy="26.5" rx="13.5" ry="14.5" fill="#F4C6A2" />
      <path
        d="M18 28c-.4-11 5.2-17.5 14.2-17.5 9.2 0 14.4 6.4 13.8 17.5-2.8-2.2-5.6-4.8-7.8-8-3.2 3.1-7.4 5-12.6 5-2.6 0-4.4 1-5.6 3Z"
        fill="#3A2D45"
      />
      <path d="M17 23c-1.6 3-2 6.8-1.2 10.4 1-2.8 2.6-4.8 4.8-6.6L17 23Z" fill="#3A2D45" />
      <path d="M47 22.5c1.7 3.2 2 6.8 1.2 10.4-1-2.7-2.6-4.8-4.7-6.6l3.5-3.8Z" fill="#3A2D45" />
      <circle cx="26.5" cy="28" r="1.5" fill="#3A2D45" />
      <circle cx="37.5" cy="28" r="1.5" fill="#3A2D45" />
      <path d="M28.5 34c2 1.7 5 1.7 7 0" stroke="#B76C56" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="23" cy="32.5" r="2.3" fill="#EAA48F" opacity=".4" />
      <circle cx="41" cy="32.5" r="2.3" fill="#EAA48F" opacity=".4" />
      <circle cx="16.7" cy="31" r="1.6" fill="#F3C15C" />
      <circle cx="47.3" cy="31" r="1.6" fill="#F3C15C" />
      <path d="M27 53c2 3 8 3 10 0" stroke="#E0A23D" strokeWidth="1.5" fill="none" opacity=".7" />
    </>
  );
}

function AjiePortrait() {
  return (
    <>
      <rect width="64" height="64" fill="#FFF0DC" />
      <circle cx="54" cy="12" r="15" fill="#FFE3BC" opacity=".8" />
      <circle cx="9" cy="53" r="17" fill="#FFE8C9" opacity=".7" />
      <path d="M7 64c1-12 10.2-18 25-18 14.6 0 23.8 6 25 18H7Z" fill="#4E9F7A" />
      <rect x="27" y="38" width="10" height="10" rx="5" fill="#E5AE84" />
      <ellipse cx="32" cy="27" rx="14" ry="14.8" fill="#EFBE97" />
      <path
        d="M18 28c-1-10 4.8-17 14.4-17 9.2 0 14.5 6.8 13.6 17-1.8-3.2-4.2-5.2-7-6.1-4.2-1.3-9.2-.2-13.4 2-3 1.5-5.4 1.9-7.6 4.1Z"
        fill="#26364D"
      />
      <g fill="#26364D">
        <circle cx="20" cy="22" r="4.3" />
        <circle cx="25" cy="16.8" r="4.7" />
        <circle cx="33" cy="14" r="4.9" />
        <circle cx="41" cy="16.5" r="4.7" />
        <circle cx="46" cy="22" r="4.2" />
      </g>
      <path d="M20 35c-1.8 3-2.1 6.4-1.4 9.8 1-2.4 2.4-4.3 4.4-5.8L20 35Z" fill="#26364D" />
      <path d="M44 35c1.8 3 2.1 6.4 1.4 9.8-1-2.4-2.4-4.3-4.4-5.8L44 35Z" fill="#26364D" />
      <circle cx="26.5" cy="27.5" r="1.5" fill="#26364D" />
      <circle cx="37.5" cy="27.5" r="1.5" fill="#26364D" />
      <path d="M28.5 34c2 1.6 5 1.6 7 0" stroke="#A9614B" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="23" cy="32.5" r="2.2" fill="#E49A7A" opacity=".35" />
      <circle cx="41" cy="32.5" r="2.2" fill="#E49A7A" opacity=".35" />
      <path d="M27 53c2 2.6 8 2.6 10 0" stroke="#3B7D60" strokeWidth="1.5" fill="none" opacity=".8" />
    </>
  );
}

function ZhouPortrait() {
  return (
    <>
      <rect width="64" height="64" fill="#FFE8EC" />
      <circle cx="12" cy="11" r="16" fill="#FFD6DF" opacity=".8" />
      <circle cx="55" cy="54" r="18" fill="#FFDDE5" opacity=".75" />
      <path d="M8 64c1-12 9.8-18 24-18 14.4 0 23 6 24 18H8Z" fill="#E96C8D" />
      <rect x="27" y="38" width="10" height="10" rx="5" fill="#F1BE99" />
      <ellipse cx="32" cy="27" rx="13.6" ry="14.6" fill="#F7CBA7" />
      <path
        d="M18 32c-1.2-3.4-1.2-8 .4-11.5 2.3-5 7-8 13.6-8 7 0 12 3.5 13.8 9 1.2 3.7.8 7.8-.5 10.8-1.8-4.2-3.8-7-6-8.5-3.3 2.8-7.4 4.2-12.4 4.2-3.3 0-5.8 1.2-8.9 4Z"
        fill="#2E2A35"
      />
      <path d="M17 32c-2.2 4.2-2.6 8.8-1.8 13.2 1.5-3.6 3.4-6.3 5.8-8.2L17 32Z" fill="#2E2A35" />
      <path d="M47 31c2.3 4.2 2.8 8.8 2 13.2-1.6-3.6-3.5-6.3-6-8.2l4-5Z" fill="#2E2A35" />
      <circle cx="26.5" cy="28" r="1.5" fill="#2E2A35" />
      <circle cx="37.5" cy="28" r="1.5" fill="#2E2A35" />
      <path d="M28.5 34c2 1.7 5 1.7 7 0" stroke="#B76C56" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="23" cy="32.5" r="2.3" fill="#EAA48F" opacity=".42" />
      <circle cx="41" cy="32.5" r="2.3" fill="#EAA48F" opacity=".42" />
      <path d="M27 53c2 2.6 8 2.6 10 0" stroke="#C74F72" strokeWidth="1.5" fill="none" opacity=".8" />
    </>
  );
}

const PORTRAITS = {
  lin: LinPortrait,
  mia: MiaPortrait,
  ajie: AjiePortrait,
  zhou: ZhouPortrait,
};

export default function Avatar({
  variant = "lin",
  name = "同学",
  size = 48,
  className = "",
  decorative = false,
  masked = false,
}) {
  const rawId = useId().replace(/:/g, "");
  const clipId = `avatar-clip-${rawId}`;
  const Portrait = PORTRAITS[variant];
  const palette = PALETTES[variant] ?? ["#EAF0FA", "#3978F6"];
  const initial = name?.trim()?.slice(0, 1) || "同";
  const label = masked ? "匿名用户" : name;

  return (
    <span
      className={`avatar ${masked ? "avatar--masked" : ""} ${className}`.trim()}
      style={{ width: size, height: size, flexBasis: size }}
    >
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : label}
        aria-hidden={decorative ? "true" : undefined}
      >
        <defs>
          <clipPath id={clipId}>
            <circle cx="32" cy="32" r="32" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          {masked ? (
            <>
              {/* 匿名头像：沿用该用户的配色，用统一的「匿」字覆盖掉所有身份特征。
                  小尺寸（22-26px）下要靠字号撑起辨识度，所以不加人物轮廓等细节。 */}
              <rect width="64" height="64" fill={palette[0]} />
              <circle cx="53" cy="10" r="17" fill="#fff" opacity=".3" />
              <circle cx="11" cy="57" r="19" fill="#fff" opacity=".2" />
              <circle cx="32" cy="32" r="30" fill="none" stroke={palette[1]} strokeWidth="2" opacity=".14" />
              <text
                x="32"
                y="43"
                textAnchor="middle"
                fontSize="33"
                fontWeight="800"
                fill={palette[1]}
                fontFamily="Inter, Microsoft YaHei, sans-serif"
              >
                {ANONYMOUS_AVATAR_LABEL}
              </text>
            </>
          ) : Portrait ? (
            <Portrait />
          ) : (
            <>
              <rect width="64" height="64" fill={palette[0]} />
              <circle cx="52" cy="12" r="16" fill="#fff" opacity=".25" />
              <circle cx="12" cy="54" r="18" fill="#fff" opacity=".18" />
              <text
                x="32"
                y="40"
                textAnchor="middle"
                fontSize="25"
                fontWeight="700"
                fill={palette[1]}
                fontFamily="Inter, Microsoft YaHei, sans-serif"
              >
                {initial}
              </text>
            </>
          )}
        </g>
      </svg>
    </span>
  );
}
