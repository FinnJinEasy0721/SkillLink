import { Box, Check, Figma, Gamepad2, Sparkles } from "lucide-react";
import Avatar from "./Avatar";

function PersonLeft() {
  return (
    <svg viewBox="0 0 120 180" fill="none" aria-hidden="true">
      <ellipse cx="61" cy="171" rx="42" ry="6" fill="#C8D5E9" opacity=".55" />
      <path d="M34 168 41 104c1-9 7-14 17-14h12c10 0 16 5 17 14l7 64H34Z" fill="#3978F6" />
      <path d="M49 168 54 126h20l5 42H49Z" fill="#2E5FC4" opacity=".65" />
      <rect x="51" y="78" width="23" height="19" rx="9" fill="#F0BE98" />
      <ellipse cx="62" cy="60" rx="27" ry="28" fill="#F6CBA5" />
      <circle cx="35" cy="61" r="5" fill="#F0BE98" />
      <circle cx="89" cy="61" r="5" fill="#F0BE98" />
      <path
        d="M34 55c-1-18 10-31 28-31 18 0 29 12 28 31-4-4-8-7-13-9-7 6-15 9-26 9-7 0-12 0-17 0Z"
        fill="#25364D"
      />
      <path d="M35 47c-4 6-5 14-3 22 2-6 5-10 9-14l-6-8Z" fill="#25364D" />
      <circle cx="52" cy="61" r="1.7" fill="#253247" />
      <circle cx="72" cy="61" r="1.7" fill="#253247" />
      <path d="M56 72c4 3 9 3 13 0" stroke="#B76C56" strokeWidth="1.6" strokeLinecap="round" />
      <g stroke="#2B3A50" strokeWidth="1.4" opacity=".9">
        <rect x="43" y="55" width="18" height="13" rx="5" />
        <rect x="65" y="55" width="18" height="13" rx="5" />
        <path d="M61 60h4" />
      </g>
      <circle cx="47" cy="70" r="3" fill="#EAA48F" opacity=".35" />
      <circle cx="77" cy="70" r="3" fill="#EAA48F" opacity=".35" />
      <path d="M30 112c-8 8-8 18 0 24" stroke="#3978F6" strokeWidth="15" strokeLinecap="round" />
      <path d="M93 112c8 8 8 18 0 24" stroke="#3978F6" strokeWidth="15" strokeLinecap="round" />
      <rect x="18" y="133" width="86" height="28" rx="5" fill="#fff" stroke="#D8E2F0" strokeWidth="1.5" />
      <rect x="26" y="139" width="70" height="4" rx="2" fill="#D9E5F4" />
      <rect x="26" y="147" width="45" height="4" rx="2" fill="#EDF2FA" />
      <rect x="13" y="159" width="97" height="6" rx="2" fill="#C9D7EA" />
    </svg>
  );
}

function PersonRight() {
  return (
    <svg viewBox="0 0 120 180" fill="none" aria-hidden="true">
      <ellipse cx="60" cy="171" rx="38" ry="6" fill="#D2CAE8" opacity=".55" />
      <path d="M31 170c1-25 7-47 18-59h23c11 12 17 34 18 59H31Z" fill="#8067E8" />
      <path d="M48 170v-42h25v42" fill="#6A53CD" opacity=".55" />
      <rect x="51" y="78" width="22" height="18" rx="9" fill="#F0BE98" />
      <path
        d="M22 68c-5 15-4 31 3 44h8l5-22h44l5 22h8c7-13 8-29 3-44H22Z"
        fill="#3A2D45"
      />
      <ellipse cx="60" cy="58" rx="26" ry="27" fill="#F4C6A2" />
      <path
        d="M35 61c-3-18 8-31 26-31 17 0 28 12 25 31-4-5-8-9-13-12-7 7-16 11-28 11-4 0-7 0-10 1Z"
        fill="#3A2D45"
      />
      <path d="M35 43c-3 4-5 9-5 15 2-3 4-6 7-8l-2-7Z" fill="#3A2D45" />
      <circle cx="60" cy="16" r="12" fill="#3A2D45" />
      <circle cx="51" cy="59" r="1.6" fill="#3A2D45" />
      <circle cx="70" cy="59" r="1.6" fill="#3A2D45" />
      <path d="M54 70c4 3 9 3 13 0" stroke="#B76C56" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="46" cy="68" r="2.8" fill="#EAA48F" opacity=".4" />
      <circle cx="75" cy="68" r="2.8" fill="#EAA48F" opacity=".4" />
      <circle cx="35" cy="64" r="2" fill="#F3C15C" />
      <circle cx="85" cy="64" r="2" fill="#F3C15C" />
      <path d="M33 111c-10 7-12 19-5 26" stroke="#8067E8" strokeWidth="14" strokeLinecap="round" />
      <path d="M87 111c10 7 12 19 5 26" stroke="#8067E8" strokeWidth="14" strokeLinecap="round" />
      <rect x="28" y="128" width="64" height="42" rx="6" fill="#fff" stroke="#D8D3EC" strokeWidth="1.5" transform="rotate(-4 60 149)" />
      <rect x="37" y="138" width="45" height="5" rx="2.5" fill="#D9D3EE" transform="rotate(-4 60 149)" />
      <rect x="37" y="148" width="31" height="4" rx="2" fill="#F0EDF9" transform="rotate(-4 60 149)" />
      <circle cx="47" cy="159" r="3" fill="#8067E8" opacity=".55" transform="rotate(-4 60 149)" />
      <circle cx="58" cy="159" r="3" fill="#3978F6" opacity=".55" transform="rotate(-4 60 149)" />
    </svg>
  );
}

export default function CampusScene({ variant = "hero" }) {
  return (
    <div className={`campus-scene campus-scene--${variant}`} aria-hidden="true">
      <div className="scene-blob scene-blob--one" />
      <div className="scene-blob scene-blob--two" />
      <svg className="scene-lines" viewBox="0 0 560 320" preserveAspectRatio="none">
        <path d="M30 235C116 160 184 151 267 184c65 26 135 22 259-48" />
        <path d="M72 90c64 27 135 31 197 13 82-24 135-18 220 28" />
      </svg>

      <div className="scene-board">
        <div className="scene-board__bar">
          <span className="scene-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="scene-board__app">SkillLink Studio</span>
          <span className="scene-board__live">
            <span />
            协作中
          </span>
        </div>
        <div className="scene-board__body">
          <span className="scene-board__kicker">校园协作项目</span>
          <div className="scene-board__title-row">
            <h3>技能交换 App</h3>
            <span className="scene-board__check">
              <Check size={10} strokeWidth={3} />
            </span>
          </div>
          <div className="scene-board__progress">
            <span style={{ width: "72%" }} />
          </div>
          <div className="scene-board__meta">
            <span>本周进度 72%</span>
            <span>4 人协作</span>
          </div>
          <div className="scene-board__roles">
            <span><i className="role-dot role-dot--blue" />设计</span>
            <span><i className="role-dot role-dot--violet" />开发</span>
            <span><i className="role-dot role-dot--amber" />视频</span>
          </div>
          <div className="scene-board__foot">
            <div className="scene-avatars">
              <Avatar variant="mia" size={22} decorative />
              <Avatar variant="lin" size={22} decorative />
              <Avatar variant="zhou" size={22} decorative />
              <span className="scene-avatars__more">+2</span>
            </div>
            <span className="scene-board__hint">刚刚更新</span>
          </div>
        </div>
      </div>

      <div className="scene-person scene-person--left">
        <PersonLeft />
      </div>
      <div className="scene-person scene-person--right">
        <PersonRight />
      </div>

      <div className="scene-chip scene-chip--figma">
        <span className="scene-chip__icon scene-chip__icon--violet">
          <Figma size={14} />
        </span>
        <span className="scene-chip__copy">
          <strong>Figma</strong>
          <small>原型协作</small>
        </span>
      </div>

      <div className="scene-chip scene-chip--unity">
        <span className="scene-chip__icon scene-chip__icon--blue">
          <Gamepad2 size={14} />
        </span>
        <span className="scene-chip__copy">
          <strong>Unity</strong>
          <small>C# 开发</small>
        </span>
      </div>

      <div className="scene-chip scene-chip--blender">
        <span className="scene-chip__icon scene-chip__icon--amber">
          <Box size={14} />
        </span>
        <span className="scene-chip__copy">
          <strong>Blender</strong>
          <small>3D 建模</small>
        </span>
      </div>

      <span className="scene-spark scene-spark--one"><Sparkles size={16} /></span>
      <span className="scene-spark scene-spark--two"><Sparkles size={12} /></span>
      <span className="scene-plus scene-plus--one">+</span>
      <span className="scene-plus scene-plus--two">+</span>
    </div>
  );
}
