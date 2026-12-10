import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  Bookmark,
  ChevronDown,
  ClipboardList,
  LogOut,
  Menu,
  MessageCircle,
  UserRound,
  X,
} from "lucide-react";
import Logo from "./Logo";
import Avatar from "./Avatar";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { notificationApi } from "../api";
import { NOTIFICATION_TYPE_VIEW, viewOf } from "../utils/enumMaps";
import { formatRelativeTime } from "../utils/format";

const NAV_ITEMS = [
  { id: "home", label: "首页" },
  { id: "skills", label: "技能大厅" },
  { id: "demands", label: "需求大厅" },
  { id: "projects", label: "项目组队" },
];

const NOTIFICATION_POLL_MS = 30000;

export default function Header({ activeNav = "home", onNavigate }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const accountRef = useRef(null);
  const bellRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const onPointerDown = (event) => {
      if (accountRef.current && !accountRef.current.contains(event.target)) {
        setAccountOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [accountOpen]);

  useEffect(() => {
    if (!notificationOpen) return undefined;
    const onPointerDown = (event) => {
      if (bellRef.current && !bellRef.current.contains(event.target)) {
        setNotificationOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setNotificationOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [notificationOpen]);

  // 登录后定期刷新未读数；退出登录时清空，避免把上一个账号的角标带过去
  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      setNotifications([]);
      setNotificationOpen(false);
      return undefined;
    }

    let active = true;
    const loadUnread = async () => {
      try {
        const data = await notificationApi.getUnreadCount();
        if (!active) return;
        const count = Number(data?.count ?? data?.unreadCount ?? data ?? 0);
        if (Number.isFinite(count)) setUnreadCount(count);
      } catch {
        // 后端未启动时静默降级，不影响页面其它功能
      }
    };

    loadUnread();
    const timer = window.setInterval(loadUnread, NOTIFICATION_POLL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user]);

  // 打开面板时拉一次完整列表
  useEffect(() => {
    if (!notificationOpen || !user) return undefined;
    let active = true;
    setNotifLoading(true);
    notificationApi
      .listNotifications({ pageSize: 20 })
      .then((data) => {
        if (!active) return;
        setNotifications(data?.items ?? []);
        const count = Number(data?.unreadCount ?? 0);
        if (Number.isFinite(count)) setUnreadCount(count);
      })
      .catch(() => {
        if (active) setNotifications([]);
      })
      .finally(() => {
        if (active) setNotifLoading(false);
      });
    return () => {
      active = false;
    };
  }, [notificationOpen, user]);

  const go = (id) => {
    setMenuOpen(false);
    onNavigate?.(id);
  };

  const openLogin = () => {
    setMenuOpen(false);
    navigate("/login");
  };

  const openRegister = () => {
    setMenuOpen(false);
    navigate("/register");
  };

  const handleLogout = () => {
    logout();
    setAccountOpen(false);
    setNotificationOpen(false);
    setMenuOpen(false);
    showToast("已退出登录，期待下次见。", "info");
  };

  const openProfile = () => {
    setAccountOpen(false);
    setMenuOpen(false);
    navigate("/me");
  };

  const openFavorites = () => {
    setAccountOpen(false);
    setMenuOpen(false);
    navigate("/me?tab=favorites");
  };

  const openMessages = () => {
    setAccountOpen(false);
    setMenuOpen(false);
    navigate("/messages");
  };

  const openRecords = () => {
    setAccountOpen(false);
    setMenuOpen(false);
    navigate("/records");
  };

  const toggleNotifications = () => {
    setAccountOpen(false);
    setNotificationOpen((open) => !open);
  };

  const markAllRead = async () => {
    try {
      await notificationApi.markAllNotificationsRead();
      setNotifications((list) => list.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
    } catch {
      showToast("标记已读失败，请稍后再试。", "error");
    }
  };

  const openNotification = async (item) => {
    setNotificationOpen(false);
    try {
      if (!item.isRead) {
        await notificationApi.markNotificationRead(item.id);
        setNotifications((list) =>
          list.map((entry) => (entry.id === item.id ? { ...entry, isRead: true } : entry))
        );
        setUnreadCount((count) => Math.max(0, count - 1));
      }
    } catch {
      // 已读标记失败不阻断跳转
    }
    if (item.linkUrl) navigate(item.linkUrl);
  };

  return (
    <header className={`site-header ${scrolled ? "is-scrolled" : ""}`}>
      <div className="container site-header__inner">
        <button
          type="button"
          className="brand-button"
          onClick={() => go("home")}
          aria-label="SkillLink 首页"
        >
          <Logo size={32} />
        </button>

        <nav className="main-nav" aria-label="主导航">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-link ${activeNav === item.id ? "is-active" : ""}`}
              onClick={() => go(item.id)}
              aria-current={activeNav === item.id ? "page" : undefined}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="header-actions">
          {user && (
            <div className="notif" ref={bellRef}>
              <button
                type="button"
                className={`notif__trigger ${notificationOpen ? "is-active" : ""}`}
                onClick={toggleNotifications}
                aria-label="消息通知"
                aria-expanded={notificationOpen}
                aria-haspopup="menu"
              >
                <Bell size={19} />
                {unreadCount > 0 && (
                  <span className="notif__badge">{unreadCount > 99 ? "99+" : unreadCount}</span>
                )}
              </button>

              {notificationOpen && (
                <div className="notif__panel" role="region" aria-label="通知列表">
                  <header className="notif__head">
                    <strong>消息通知</strong>
                    {unreadCount > 0 && (
                      <button type="button" onClick={markAllRead}>
                        全部标为已读
                      </button>
                    )}
                  </header>
                  <div className="notif__list">
                    {notifLoading ? (
                      <p className="notif__empty">正在加载通知…</p>
                    ) : notifications.length === 0 ? (
                      <p className="notif__empty">暂时没有新通知</p>
                    ) : (
                      notifications.map((item) => {
                        const view = viewOf(NOTIFICATION_TYPE_VIEW, item.type);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className={`notif__item ${item.isRead ? "" : "is-unread"}`}
                            onClick={() => openNotification(item)}
                          >
                            <span className={`notif__tag notif__tag--${view.tone}`}>{view.label}</span>
                            <strong>{item.title}</strong>
                            {item.body && <span className="notif__body">{item.body}</span>}
                            <time>{formatRelativeTime(item.createdAt)}</time>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {user ? (
            <div className="account" ref={accountRef}>
              <button
                type="button"
                className="account__trigger"
                onClick={() => {
                  setNotificationOpen(false);
                  setAccountOpen((open) => !open);
                }}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
              >
                <Avatar variant={user.avatar} name={user.name} size={30} decorative />
                <span>{user.name}</span>
                <ChevronDown size={14} className={accountOpen ? "is-rotated" : ""} />
              </button>
              {accountOpen && (
                <div className="account__menu" role="menu">
                  <div className="account__summary">
                    <Avatar variant={user.avatar} name={user.name} size={38} decorative />
                    <div>
                      <strong>{user.name}</strong>
                      <span>{user.major}</span>
                    </div>
                  </div>
                  <button type="button" role="menuitem" onClick={openProfile}>
                    <UserRound size={16} />
                    个人主页
                  </button>
                  <button type="button" role="menuitem" onClick={openFavorites}>
                    <Bookmark size={16} />
                    我的收藏
                  </button>
                  <button type="button" role="menuitem" onClick={openMessages}>
                    <MessageCircle size={16} />
                    合作消息
                  </button>
                  <button type="button" role="menuitem" onClick={openRecords}>
                    <ClipboardList size={16} />
                    SkillLink记录
                  </button>
                  <div className="account__divider" />
                  <button type="button" role="menuitem" className="is-danger" onClick={handleLogout}>
                    <LogOut size={16} />
                    退出登录
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <button type="button" className="btn btn--ghost btn--sm" onClick={openLogin}>
                登录
              </button>
              <button type="button" className="btn btn--primary btn--sm" onClick={openRegister}>
                注册
              </button>
            </>
          )}

          <button
            type="button"
            className="icon-btn mobile-menu-toggle"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "关闭菜单" : "打开菜单"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <>
          <button
            type="button"
            className="mobile-menu-scrim"
            onClick={() => setMenuOpen(false)}
            aria-label="关闭菜单"
          />
          <div className="mobile-menu">
            <nav className="mobile-menu__nav" aria-label="移动端主导航">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`mobile-nav-link ${activeNav === item.id ? "is-active" : ""}`}
                  onClick={() => go(item.id)}
                  aria-current={activeNav === item.id ? "page" : undefined}
                >
                  {item.label}
                  {activeNav === item.id && <span className="mobile-nav-link__dot" />}
                </button>
              ))}
            </nav>
            <div className="mobile-menu__auth">
              {user ? (
                <>
                  <div className="mobile-menu__user">
                    <Avatar variant={user.avatar} name={user.name} size={38} decorative />
                    <div>
                      <strong>{user.name}</strong>
                      <span>{user.major}</span>
                    </div>
                  </div>
                  <button type="button" className="btn btn--outline btn--md" onClick={openMessages}>
                    合作消息
                  </button>
                  <button type="button" className="btn btn--outline btn--md" onClick={openRecords}>
                    SkillLink记录
                  </button>
                  <button type="button" className="btn btn--outline btn--md" onClick={handleLogout}>
                    退出登录
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn btn--outline btn--md" onClick={openLogin}>
                    登录
                  </button>
                  <button type="button" className="btn btn--primary btn--md" onClick={openRegister}>
                    注册
                  </button>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  );
}
