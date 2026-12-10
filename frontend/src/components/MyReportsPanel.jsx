import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { reportApi } from "../api";
import {
  REPORT_REASON_VIEW,
  REPORT_STATUS_VIEW,
  REPORT_TARGET_VIEW,
  viewOf,
} from "../utils/enumMaps";
import { formatRelativeTime } from "../utils/format";

/** 个人中心「我的举报」：自己提交的举报与处理进度。举报本身只在后台处理。 */
export default function MyReportsPanel() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    reportApi
      .listMyReports({ page: 1, pageSize: 20 })
      .then((data) => {
        if (active) setItems(data?.items ?? []);
      })
      .catch((requestError) => {
        if (active) setError(requestError?.message ?? "加载失败");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="profile-panel" aria-label="我的举报">
      <div className="profile-panel__head">
        <div>
          <h2>我的举报</h2>
          <p>共 {items.length} 条记录，运营方会在 1-3 个工作日内处理</p>
        </div>
      </div>

      {loading ? (
        <p className="detail-copy">正在加载举报记录…</p>
      ) : error ? (
        <p className="detail-copy">{error}</p>
      ) : items.length === 0 ? (
        <div className="my-reports__empty">
          <ShieldAlert size={26} />
          <strong>还没有提交过举报</strong>
          <span>在技能、需求、项目、评价或主页里发现问题时，可以点「举报」告诉我们。</span>
        </div>
      ) : (
        <ul className="my-reports">
          {items.map((item) => {
            const status = viewOf(REPORT_STATUS_VIEW, item.status);
            const target = viewOf(REPORT_TARGET_VIEW, item.targetType);
            return (
              <li key={item.id}>
                <div className="my-reports__head">
                  <strong>{item.targetTitle || target.label}</strong>
                  <span className={`status-pill status-pill--${status.tone}`}>{status.label}</span>
                  <time>{formatRelativeTime(item.createdAt)}</time>
                </div>
                <div className="my-reports__reasons">
                  {item.reasons.map((reason) => (
                    <span key={reason}>{REPORT_REASON_VIEW[reason]?.label ?? reason}</span>
                  ))}
                </div>
                {item.detail && <p className="my-reports__detail">{item.detail}</p>}
                {item.resolution && (
                  <p className="my-reports__resolution">处理结果：{item.resolution}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
