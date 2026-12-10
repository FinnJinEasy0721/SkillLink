import { useEffect, useState } from "react";
import { ExternalLink, ShieldCheck } from "lucide-react";
import Modal from "./Modal";
import LegalBody from "./LegalBody";
import { LEGAL_DOCS, LEGAL_ORDER, getLegalDoc } from "../content/legal";

/**
 * 协议阅读弹窗。
 *
 * 登录页与注册页共用：从「《用户协议》」「《隐私政策》」的文字点进来，
 * 阅读期间注册表单的填写状态完全保留，关掉弹窗就能接着勾选提交。
 * 弹窗内可以在两份文件之间直接切换，不用关掉再点另一个。
 */
export default function LegalModal({ open, doc = "terms", onClose }) {
  const [activeKey, setActiveKey] = useState(doc);

  // 每次打开都回到调用方指定的那份，避免上次看的是隐私政策、这次点用户协议却还停在上次
  useEffect(() => {
    if (open) setActiveKey(doc);
  }, [open, doc]);

  const activeDoc = getLegalDoc(activeKey);
  if (!activeDoc) return null;

  return (
    <Modal open={open} onClose={onClose} size="lg" className="legal-modal" ariaLabel={activeDoc.title}>
      <header className="legal-modal__head">
        <span className="legal-modal__eyebrow">{activeDoc.eyebrow}</span>
        <h2 className="legal-modal__title">{activeDoc.title}</h2>
        <p className="legal-modal__meta">
          版本 {activeDoc.version} · 生效日期 {activeDoc.effectiveAt}
        </p>
      </header>

      <div className="legal-modal__tabs" role="tablist" aria-label="协议文件切换">
        {LEGAL_ORDER.map((key) => {
          const item = LEGAL_DOCS[key];
          const active = key === activeKey;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              className={`legal-tab ${active ? "is-active" : ""}`.trim()}
              onClick={() => setActiveKey(key)}
            >
              {item.shortTitle}
            </button>
          );
        })}
      </div>

      <div className="legal-modal__scroll" role="tabpanel">
        <div className="legal-modal__summary">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>{activeDoc.summary}</span>
        </div>
        <LegalBody doc={activeDoc} />
      </div>

      <footer className="legal-modal__foot">
        <a
          className="legal-modal__newpage"
          href={activeKey === "terms" ? "/terms" : "/privacy"}
          target="_blank"
          rel="noreferrer"
        >
          <ExternalLink size={14} aria-hidden="true" />
          在新页面打开
        </a>
        <button type="button" className="btn btn--primary legal-modal__ok" onClick={onClose}>
          我已阅读
        </button>
      </footer>
    </Modal>
  );
}
