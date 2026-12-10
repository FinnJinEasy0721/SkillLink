import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Ban,
  Flag,
  FolderKanban,
  MessagesSquare,
  ScrollText,
  Sparkles,
  Star,
  UserPlus,
  Users,
} from "lucide-react";
import { adminApi } from "../../api";
import {
  AdminEmpty,
  AdminError,
  AdminHead,
  AdminLoading,
  Pill,
  actionView,
  formatDateTime,
  useAdminTitle,
} from "./adminShared";

/**
 * 后台概览。
 * 数据来自 /admin/stats：一组计数 + 最近注册的 6 人 + 最近 8 条操作日志。
 * 集合本身很小，后端直接全量读，这里不做额外缓存。
 */

function StatCard({ icon: Icon, tone, label, value, foot }) {
  return (
    <div className="admin-stat">
      <div className="admin-stat__main">
        <span className="admin-stat__label">{label}</span>
        <strong className="admin-stat__value">{value}</strong>
        <span className="admin-stat__foot">{foot ?? "\u00a0"}</span>
      </div>
      <span className={`admin-stat__icon is-${tone}`}>
        <Icon size={18} />
      </span>
    </div>
  );
}

export default function AdminDashboardPage() {
  useAdminTitle("概览");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await adminApi.stats());
    } catch (loadError) {
      setError(loadError?.message ?? "加载失败，请稍后再试");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="admin-page">
      <AdminHead
        title="概览"
        lead="平台当前的注册规模、内容数量与最近的管理动作。"
        actions={
          <button type="button" className="btn btn--outline btn--sm" onClick={load} disabled={loading}>
            刷新数据
          </button>
        }
      />

      {error && <AdminError message={error} onRetry={load} />}

      {loading && !data && <AdminLoading label="正在读取平台数据…" />}

      {data && (
        <>
          <section className="admin-stats" aria-label="平台数据">
            <StatCard
              icon={Users}
              tone="brand"
              label="注册用户"
              value={data.users.total}
              foot={`今日新增 ${data.users.today} · 今日活跃 ${data.users.activeToday}`}
            />
            <StatCard
              icon={Sparkles}
              tone="violet"
              label="技能"
              value={data.skills.total}
              foot={`已隐藏 ${data.skills.hidden}`}
            />
            <StatCard
              icon={UserPlus}
              tone="warn"
              label="需求"
              value={data.demands.total}
              foot={`招募中 ${data.demands.open}`}
            />
            <StatCard
              icon={FolderKanban}
              tone="ok"
              label="项目"
              value={data.projects.total}
              foot={`招募中 ${data.projects.recruiting}`}
            />
          </section>

          <section className="admin-metabar" aria-label="互动数据">
            <span>
              <MessagesSquare size={14} />
              私信
              <strong>{data.messages.total}</strong>
              条
            </span>
            <span>
              <Star size={14} />
              评价
              <strong>{data.reviews.total}</strong>
              条
            </span>
            <span>
              <Activity size={14} />
              今日活跃
              <strong>{data.users.activeToday}</strong>
              人
            </span>
            <Link to="/admin/reports" className="admin-metabar__link">
              <Flag size={14} />
              待处理举报
              <strong>{data.reports?.pending ?? 0}</strong>
              条
            </Link>
            <Link to="/admin/bans" className="admin-metabar__link">
              <Ban size={14} />
              生效中限制
              <strong>{data.restrictions?.active ?? 0}</strong>
              个
            </Link>
          </section>

          <div className="admin-columns">
            <section className="admin-card">
              <header className="admin-card__head">
                <div>
                  <h2>最近注册</h2>
                  <p>按注册时间倒序，最多显示 6 人。</p>
                </div>
                <Link to="/admin/users" className="admin-card__more">
                  全部用户
                  <ArrowUpRight size={14} />
                </Link>
              </header>

              {data.latestUsers.length === 0 ? (
                <AdminEmpty title="还没有注册用户" desc="新用户注册后会出现在这里。" />
              ) : (
                <ul className="admin-userlist">
                  {data.latestUsers.map((user) => (
                    <li key={user.id}>
                      <Link to={`/admin/users/${user.id}`} className="admin-userlist__row">
                        <span className="admin-avatar" aria-hidden="true">
                          {(user.name || user.account || "?").slice(0, 1).toUpperCase()}
                        </span>
                        <span className="admin-userlist__text">
                          <strong>{user.name}</strong>
                          <small>
                            @{user.account}
                            {user.school ? ` · ${user.school}` : ""}
                          </small>
                        </span>
                        <span className="admin-userlist__time">{formatDateTime(user.createdAt)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="admin-card">
              <header className="admin-card__head">
                <div>
                  <h2>最近操作</h2>
                  <p>后台只记录改变了数据的动作。</p>
                </div>
                <Link to="/admin/logs" className="admin-card__more">
                  全部日志
                  <ArrowUpRight size={14} />
                </Link>
              </header>

              {data.recentLogs.length === 0 ? (
                <AdminEmpty
                  icon={ScrollText}
                  title="还没有操作记录"
                  desc="登录、重置密码、删除账号都会写入日志。"
                />
              ) : (
                <ul className="admin-loglist">
                  {data.recentLogs.map((log) => {
                    const view = actionView(log.action);
                    return (
                      <li key={log.id}>
                        <Pill tone={view.tone}>{view.label}</Pill>
                        <div className="admin-loglist__text">
                          <strong>{log.targetLabel || "—"}</strong>
                          <small>
                            {log.adminAccount ? `${log.adminAccount} · ` : ""}
                            {formatDateTime(log.createdAt)}
                          </small>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
