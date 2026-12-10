import { Fragment } from "react";

/**
 * 协议正文渲染器。
 *
 * 正文数据里用 **文字** 表示加粗、用【文字】表示待填写的占位符，
 * 在这里统一解析成 <strong> 和 <mark>，避免把 HTML 标签混进内容数据。
 * 邮箱地址自动转成 mailto 链接，方便用户直接写信联系运营方。
 * 弹窗与独立页面共用同一套渲染，保证两处排版完全一致。
 */

const RICH_PATTERN =
  /(\*\*[^*]+\*\*|【[^】]+】|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

function renderRich(text, keyPrefix) {
  return String(text ?? "")
    .split(RICH_PATTERN)
    .filter(Boolean)
    .map((part, index) => {
      const key = `${keyPrefix}-${index}`;
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={key}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("【") && part.endsWith("】")) {
        return (
          <mark key={key} className="legal-placeholder" title="此处需要填写实际信息">
            {part}
          </mark>
        );
      }
      if (EMAIL_PATTERN.test(part)) {
        return (
          <a key={key} className="legal-mail" href={`mailto:${part}`}>
            {part}
          </a>
        );
      }
      return <Fragment key={key}>{part}</Fragment>;
    });
}

function Paragraphs({ items, idPrefix }) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return items.map((text, index) => (
    <p key={`${idPrefix}-p-${index}`}>{renderRich(text, `${idPrefix}-p-${index}`)}</p>
  ));
}

function Bullets({ items, idPrefix }) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return (
    <ul className="legal-body__list">
      {items.map((text, index) => (
        <li key={`${idPrefix}-li-${index}`}>{renderRich(text, `${idPrefix}-li-${index}`)}</li>
      ))}
    </ul>
  );
}

export default function LegalBody({ doc, headingLevel = "h3" }) {
  if (!doc) return null;
  const Heading = headingLevel;

  return (
    <div className="legal-body">
      {Array.isArray(doc.intro) && doc.intro.length > 0 && (
        <div className="legal-body__intro">
          <Paragraphs items={doc.intro} idPrefix="intro" />
        </div>
      )}

      {doc.sections.map((section) => (
        <section className="legal-body__section" key={section.id} id={`legal-${section.id}`}>
          <Heading className="legal-body__title">{section.title}</Heading>

          <Paragraphs items={section.paragraphs} idPrefix={section.id} />
          <Bullets items={section.list} idPrefix={section.id} />

          {Array.isArray(section.subsections) &&
            section.subsections.map((sub, subIndex) => (
              <div className="legal-body__sub" key={`${section.id}-sub-${subIndex}`}>
                <h4 className="legal-body__subtitle">{sub.title}</h4>
                <Bullets items={sub.list} idPrefix={`${section.id}-sub-${subIndex}`} />
              </div>
            ))}

          <Paragraphs items={section.tail} idPrefix={`${section.id}-tail`} />
        </section>
      ))}

      {doc.footer && <p className="legal-body__footer">{doc.footer}</p>}
    </div>
  );
}
