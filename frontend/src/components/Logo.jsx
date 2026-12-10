import { useId } from "react";

export default function Logo({ variant = "dark", size = 32, className = "" }) {
  const gradientId = `logo-gradient-${useId().replace(/:/g, "")}`;
  const light = variant === "light";

  return (
    <span className={`logo ${light ? "logo--light" : ""} ${className}`.trim()}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="logo__mark"
      >
        <defs>
          <linearGradient id={gradientId} x1="4" y1="3" x2="32" y2="34" gradientUnits="userSpaceOnUse">
            <stop stopColor="#3978F6" />
            <stop offset="1" stopColor="#8067E8" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="34" height="34" rx="10" fill={`url(#${gradientId})`} />
        <path
          d="M23.2 11.8c-1.9-1.7-5.1-1.3-5.1 1.4 0 2.6 4 2.1 4 4.6 0 2.2-2.7 3.1-4.7 1.5"
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M12.8 24.2c1.9 1.7 5.1 1.3 5.1-1.4 0-2.6-4-2.1-4-4.6 0-2.2 2.7-3.1 4.7-1.5"
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="26.4" cy="9.8" r="1.35" fill="white" fillOpacity=".92" />
      </svg>
      <span className="logo__word">
        Skill<span className="logo__accent">Link</span>
      </span>
    </span>
  );
}
