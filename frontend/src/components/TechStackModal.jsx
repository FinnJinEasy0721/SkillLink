import { useEffect, useRef, useState } from "react";
import {
  Check,
  Cloud,
  Copy,
  Database,
  Layers,
  MonitorSmartphone,
  PlugZap,
  ShieldCheck,
  TriangleAlert,
  Zap,
} from "lucide-react";
import Modal from "./Modal";
import { TECH_META, TECH_METRICS, TECH_TABS } from "../content/techStack";

const TAB_ICONS = {
  layers: Layers,
  shield: ShieldCheck,
  database: Database,
  cloud: Cloud,
  alert: TriangleAlert,
};

const CARD_ICONS = {
  plug: PlugZap,
  zap: Zap,
  shield: ShieldCheck,
  monitor: MonitorSmartphone,
};

/** MVC 架构示意图：四层横向排列，用编号与横切带表达流向，全程不使用箭头。 */
const MVC_LAYERS = [
  {
    no: "1",
    role: "V",
    title: "View 视图层",
    line1: "React 18 组件与页面路由",
    line2: "负责渲染与交互",
    path: "src/pages · src/components",
  },
  {
    no: "2",
    role: "C",
    title: "Controller 控制器",
    line1: "校验入参、调用服务",
    line2: "输出统一信封",
    path: "src/routes · src/controllers",
  },
  {
    no: "3",
    role: "M",
    title: "Model 业务规则",
    line1: "状态机与业务规则",
    line2: "不依赖 HTTP 上下文",
    path: "src/services（15 个）",
  },
  {
    no: "4",
    role: "M",
    title: "Model 数据访问",
    line1: "仓储操作与集合读写",
    line2: "屏蔽存储细节",
    path: "src/models · src/db（26 集合）",
  },
];

function MvcDiagram() {
  return (
    <svg
      className="tech-diagram"
      viewBox="0 0 880 226"
      role="img"
      aria-label="MVC 架构示意图：依次为视图层、控制器、模型业务规则、模型数据访问，下方为中间件横切关注点"
    >
      <text x="4" y="14" className="tech-diagram__group">
        浏览器（前端）
      </text>
      <text x="228" y="14" className="tech-diagram__group">
        Express 应用（后端）
      </text>
      <rect x="4" y="20" width="200" height="2" rx="1" fill="#dbe6f8" />
      <rect x="228" y="20" width="648" height="2" rx="1" fill="#dbe6f8" />

      {MVC_LAYERS.map((item, index) => {
        const x = 4 + index * 224;
        return (
          <g key={item.no}>
            <rect
              x={x}
              y={30}
              width={200}
              height={100}
              rx="12"
              fill="#f6f9ff"
              stroke="#dbe6f8"
            />
            <circle cx={x + 19} cy={51} r="9" fill="#3978f6" />
            <text
              x={x + 19}
              y={54.5}
              textAnchor="middle"
              fill="#ffffff"
              fontSize="10"
              fontWeight="700"
            >
              {item.no}
            </text>
            <rect
              x={x + 168}
              y={42}
              width={22}
              height={18}
              rx="5"
              fill="#e3edff"
            />
            <text
              x={x + 179}
              y={55}
              textAnchor="middle"
              fill="#2865dc"
              fontSize="10"
              fontWeight="700"
            >
              {item.role}
            </text>
            <text x={x + 36} y={55} fontSize="12" fontWeight="600" fill="#202a3b">
              {item.title}
            </text>
            <text x={x + 16} y={78} fontSize="10.5" fill="#4f5b6d">
              {item.line1}
            </text>
            <text x={x + 16} y={96} fontSize="10.5" fill="#4f5b6d">
              {item.line2}
            </text>
            <text x={x + 16} y={118} className="tech-diagram__path">
              {item.path}
            </text>
            {index > 0 ? (
              <rect
                x={x - 12}
                y={77}
                width={6}
                height={6}
                rx={3}
                fill="#cfdcf0"
              />
            ) : null}
          </g>
        );
      })}

      <rect
        x="4"
        y="152"
        width="872"
        height="60"
        rx="12"
        fill="#f8fafd"
        stroke="#e6ecf6"
        strokeDasharray="5 4"
      />
      <text x="20" y="175" fontSize="10.5" fill="#5e6a7e">
        横切关注点（中间件）：请求上下文与 requestId、安全响应头、CORS 白名单、限流、统一错误处理
      </text>
      <text x="20" y="195" fontSize="10.5" fill="#7a8497">
        优势：顺序即安全边界，新增路由自动继承鉴权、限流与错误出口
      </text>
    </svg>
  );
}

/**
 * 把一行代码拆成“代码 + 行尾注释”。
 * 只认字符串外的 // 与 #，避免把 "http://..." 这类内容误判成注释。
 */
function splitComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quote) {
      if (char === "\\") i += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      continue;
    }
    if (
      (char === "/" && line[i + 1] === "/") ||
      (char === "#" && (i === 0 || line[i - 1] === " "))
    ) {
      return [line.slice(0, i), line.slice(i)];
    }
  }
  return [line, ""];
}

/** 代码块：文件名 + 一键复制；注释单独降饱和，扫读时能先跳过。 */
function CodeBlock({ file, note, code }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Clipboard API 不可用（非安全上下文等）时退回 textarea + execCommand
      const area = document.createElement("textarea");
      area.value = code;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <figure className="tech-code">
      <figcaption className="tech-code__bar">
        <code className="tech-code__file">{file}</code>
        <button type="button" className="tech-code__copy" onClick={handleCopy}>
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? "已复制" : "复制"}
        </button>
      </figcaption>
      <pre className="tech-code__pre">
        {code.split("\n").map((line, index) => {
          const [source, comment] = splitComment(line);
          return (
            <span className="tech-code__line" key={index}>
              {source || " "}
              {comment ? <span className="tech-code__comment">{comment}</span> : null}
            </span>
          );
        })}
      </pre>
      {note ? <p className="tech-code__note">{note}</p> : null}
    </figure>
  );
}

function Section({ title, children }) {
  return (
    <section className="tech-section">
      {title ? <h3 className="tech-section__title">{title}</h3> : null}
      {children}
    </section>
  );
}

function Block({ block }) {
  switch (block.kind) {
    case "diagram":
      return (
        <Section title={block.title}>
          <figure className="tech-diagram-figure">
            <MvcDiagram />
            <figcaption className="tech-diagram__caption">{block.caption}</figcaption>
          </figure>
        </Section>
      );

    case "p":
      return (
        <Section title={block.title}>
          <p className="tech-text">{block.text}</p>
        </Section>
      );

    case "kv":
      return (
        <Section title={block.title}>
          <dl className="tech-kv">
            {block.items.map((item) => (
              <div className="tech-kv__row" key={item.k}>
                <dt>{item.k}</dt>
                <dd>{item.v}</dd>
              </div>
            ))}
          </dl>
        </Section>
      );

    case "layers":
      return (
        <Section title={block.title}>
          <ol className="tech-layers">
            {block.items.map((item, index) => (
              <li className="tech-layer" key={item.name}>
                <span className="tech-layer__index">{String(index + 1).padStart(2, "0")}</span>
                <div className="tech-layer__body">
                  <div className="tech-layer__head">
                    <code className="tech-layer__name">{item.name}</code>
                    <span className="tech-layer__file">{item.file}</span>
                  </div>
                  <p className="tech-layer__desc">{item.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>
      );

    case "cards":
      return (
        <Section title={block.title}>
          <div className="tech-cards">
            {block.items.map((item) => {
              const Icon = CARD_ICONS[item.icon] ?? Zap;
              return (
                <article className="tech-card" key={item.title}>
                  <span className="tech-card__icon">
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  <h4 className="tech-card__title">{item.title}</h4>
                  <p className="tech-card__desc">{item.desc}</p>
                </article>
              );
            })}
          </div>
        </Section>
      );

    case "checks":
      return (
        <Section title={block.title}>
          <ul className="tech-checks">
            {block.items.map((item) => (
              <li key={item}>
                <Check size={13} aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Section>
      );

    case "limits":
      return (
        <Section title={block.title}>
          <ul className="tech-limits">
            {block.items.map((item) => (
              <li className="tech-limit" key={item.title}>
                <h4 className="tech-limit__title">{item.title}</h4>
                <p className="tech-limit__row">
                  <span className="tech-limit__tag tech-limit__tag--now">现状</span>
                  {item.now}
                </p>
                <p className="tech-limit__row">
                  <span className="tech-limit__tag tech-limit__tag--next">演进</span>
                  {item.next}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      );

    case "code":
      return <CodeBlock file={block.file} note={block.note} code={block.code} />;

    default:
      return null;
  }
}

export default function TechStackModal({ open, onClose }) {
  const [activeId, setActiveId] = useState(TECH_TABS[0].id);
  const scrollRef = useRef(null);

  // 每次打开都回到第一页，避免上次停在“工程边界”、这次点进来还是它
  useEffect(() => {
    if (open) setActiveId(TECH_TABS[0].id);
  }, [open]);

  const activeTab = TECH_TABS.find((tab) => tab.id === activeId) ?? TECH_TABS[0];

  const selectTab = (id) => {
    setActiveId(id);
    scrollRef.current?.scrollTo({ top: 0 });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      className="tech-modal"
      ariaLabel={TECH_META.title}
    >
      <header className="tech-modal__head">
        <span className="tech-modal__eyebrow">{TECH_META.eyebrow}</span>
        <h2 className="tech-modal__title">{TECH_META.title}</h2>
        <p className="tech-modal__meta">{TECH_META.meta}</p>
      </header>

      <div className="tech-modal__tabs" role="tablist" aria-label="技术栈分组">
        {TECH_TABS.map((tab) => {
          const Icon = TAB_ICONS[tab.icon] ?? Layers;
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`tech-tab${active ? " is-active" : ""}`}
              onClick={() => selectTab(tab.id)}
            >
              <Icon size={14} aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="tech-modal__scroll" role="tabpanel" ref={scrollRef}>
        {activeTab.id === "architecture" ? (
          <div className="tech-metrics">
            {TECH_METRICS.map((item) => (
              <div className="tech-metric" key={item.label}>
                <strong>{item.value}</strong>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        ) : null}

        <p className="tech-lead">{activeTab.lead}</p>

        {activeTab.blocks.map((block, index) => (
          <Block block={block} key={`${activeTab.id}-${index}`} />
        ))}
      </div>

      <footer className="tech-modal__foot">
        <span className="tech-modal__hint">
          代码摘录自交付包中的 backend 与 frontend，<code>// …</code> 处为删减
        </span>
        <button type="button" className="btn btn--primary tech-modal__ok" onClick={onClose}>
          关闭
        </button>
      </footer>
    </Modal>
  );
}
