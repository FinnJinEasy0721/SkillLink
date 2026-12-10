import { useState } from "react";
import { Cloud, Code2, Mail, Users } from "lucide-react";
import Logo from "./Logo";
import Modal from "./Modal";
import LegalModal from "./LegalModal";
import TechStackModal from "./TechStackModal";
import { useToast } from "../context/ToastContext";

const CONTACT_EMAIL = "3121348826@qq.com";

/** 页脚两个小信息弹窗的文案与图标，增删条目只改这里 */
const INFO_PANELS = {
  about: {
    title: "关于我们",
    sub: "SkillLink · 校园技能互助平台",
    icon: Users,
  },
  contact: {
    title: "联系方式",
    sub: "课程实践中如需反馈，可通过邮箱联系我们",
    icon: Mail,
  },
};

export default function Footer({ onNavigate }) {
  const { showToast } = useToast();
  // 正在阅读的协议：null 表示弹窗关闭，"terms" / "privacy" 表示打开的是哪一份
  const [legalDoc, setLegalDoc] = useState(null);
  // 正在查看的小信息窗口：null / "about" / "contact"
  const [infoKey, setInfoKey] = useState(null);
  // 技术栈弹窗
  const [techOpen, setTechOpen] = useState(false);

  const placeholder = (label) => {
    showToast(`${label}页面正在建设中，敬请期待。`, "info");
  };

  const panel = infoKey ? INFO_PANELS[infoKey] : null;
  const PanelIcon = panel?.icon;

  return (
    <>
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-brand">
              <Logo variant="light" size={30} />
              <p className="footer-brand__intro">
                让技能连接彼此，让合作创造更多可能。
              </p>
              <span className="footer-badge">
                <span />
                该项目仅用于课程实践
              </span>
              <button type="button" className="footer-stack" onClick={() => setTechOpen(true)}>
                <Code2 size={14} aria-hidden="true" />
                查看详细技术栈
              </button>
            </div>

            <div className="footer-column">
              <h3>探索</h3>
              <button type="button" onClick={() => onNavigate?.("skills")}>技能大厅</button>
              <button type="button" onClick={() => onNavigate?.("demands")}>需求大厅</button>
              <button type="button" onClick={() => onNavigate?.("projects")}>项目组队</button>
              <button type="button" onClick={() => placeholder("校园认证")}>校园认证</button>
            </div>

            <div className="footer-column">
              <h3>关于</h3>
              <button type="button" onClick={() => setInfoKey("about")}>关于我们</button>
              <button type="button" onClick={() => setInfoKey("contact")}>联系方式</button>
              <button type="button" onClick={() => setLegalDoc("terms")}>用户协议</button>
              <button type="button" onClick={() => setLegalDoc("privacy")}>隐私政策</button>
            </div>

            <div className="footer-column">
              <h3>联系</h3>
              <a href={`mailto:${CONTACT_EMAIL}`}>
                <Mail size={15} />
                {CONTACT_EMAIL}
              </a>
            </div>
          </div>

          <div className="footer-cloud">
            <Cloud size={17} aria-hidden="true" />
            <span>
              由阿里云服务器提供<strong>云计算支持</strong>
            </span>
          </div>

          <div className="footer-bottom">
            <span>© 2026 SkillLink · 校园技能互助平台</span>
            <span>Made for campus collaboration.</span>
          </div>
        </div>
      </footer>

      <Modal
        open={Boolean(panel)}
        onClose={() => setInfoKey(null)}
        size="sm"
        className="footer-info-modal"
        ariaLabel={panel?.title || "页脚信息"}
      >
        {panel && (
          <>
            <header className="footer-info__head">
              <span className="footer-info__icon">
                <PanelIcon size={19} aria-hidden="true" />
              </span>
              <div>
                <h3 className="footer-info__title">{panel.title}</h3>
                <p className="footer-info__sub">{panel.sub}</p>
              </div>
            </header>

            <div className="footer-info__body">
              {infoKey === "about" ? (
                <p className="footer-info__text">由重庆移通学院费锦意、金昌洋开发</p>
              ) : (
                <>
                  <a className="footer-info__mail" href={`mailto:${CONTACT_EMAIL}`}>
                    <Mail size={17} aria-hidden="true" />
                    {CONTACT_EMAIL}
                  </a>
                  <p className="footer-info__hint">点击邮箱即可直接写信给我们。</p>
                </>
              )}
            </div>

            <footer className="footer-info__foot">
              <button type="button" className="btn btn--primary" onClick={() => setInfoKey(null)}>
                知道了
              </button>
            </footer>
          </>
        )}
      </Modal>

      <LegalModal
        open={Boolean(legalDoc)}
        doc={legalDoc ?? "terms"}
        onClose={() => setLegalDoc(null)}
      />

      <TechStackModal open={techOpen} onClose={() => setTechOpen(false)} />
    </>
  );
}
