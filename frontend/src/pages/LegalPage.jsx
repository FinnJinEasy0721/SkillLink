import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import Logo from "../components/Logo";
import LegalBody from "../components/LegalBody";
import { LEGAL_DOCS } from "../content/legal";

const DOC_LINKS = {
  terms: { path: "/terms", label: "用户协议" },
  privacy: { path: "/privacy", label: "隐私政策" },
};

/**
 * 协议的独立整页版本。
 * 弹窗适合「边填表边看一眼」，整页适合分享链接和慢慢读，两份内容完全同源。
 */
export default function LegalPage({ docKey = "terms" }) {
  const navigate = useNavigate();
  const doc = LEGAL_DOCS[docKey] ?? LEGAL_DOCS.terms;
  const otherKey = docKey === "terms" ? "privacy" : "terms";

  useEffect(() => {
    document.title = `${doc.title} · SkillLink`;
    return () => {
      document.title = "SkillLink · 让技能遇见更多可能";
    };
  }, [doc.title]);

  return (
    <div className="legal-page">
      <header className="legal-page__bar">
        <div className="legal-page__bar-inner container">
          <Link to="/" className="brand-button" aria-label="返回 SkillLink 首页">
            <Logo size={30} />
          </Link>
          <button
            type="button"
            className="legal-page__back"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
          >
            <ArrowLeft size={16} />
            返回
          </button>
        </div>
      </header>

      <main className="legal-page__main container">
        <article className="legal-page__article">
          <span className="legal-page__eyebrow">
            <FileText size={14} aria-hidden="true" />
            {doc.eyebrow}
          </span>
          <h1 className="legal-page__title">{doc.title}</h1>
          <p className="legal-page__meta">
            版本 {doc.version} · 生效日期 {doc.effectiveAt}
          </p>

          <div className="legal-page__summary">
            <ShieldCheck size={17} aria-hidden="true" />
            <span>{doc.summary}</span>
          </div>

          <LegalBody doc={doc} headingLevel="h2" />
        </article>

        <aside className="legal-page__aside">
          <div className="legal-page__toc">
            <p className="legal-page__toc-title">目录</p>
            <nav aria-label="协议目录">
              {doc.sections.map((section) => (
                <a key={section.id} href={`#legal-${section.id}`}>
                  {section.title}
                </a>
              ))}
            </nav>
          </div>

          <div className="legal-page__switch">
            <p>还需阅读</p>
            <Link to={DOC_LINKS[otherKey].path}>{DOC_LINKS[otherKey].label}</Link>
          </div>
        </aside>
      </main>

      <footer className="legal-page__foot">
        <span>© 2026 SkillLink · 校园技能互助平台</span>
        <span>
          <Link to="/terms">用户协议</Link>
          <i aria-hidden="true">·</i>
          <Link to="/privacy">隐私政策</Link>
        </span>
      </footer>
    </div>
  );
}
