import { useCallback, useEffect, useState } from "react";
import { ScrollText } from "lucide-react";
import { adminApi } from "../../api";
import Pagination from "../../components/Pagination";
import {
  AdminEmpty,
  AdminError,
  AdminHead,
  AdminLoading,
  Pill,
  TARGET_TYPE_LABEL,
  actionView,
  formatDateTime,
  useAdminTitle,
} from "./adminShared";

const PAGE_SIZE = 20;

export default function AdminLogsPage() {
  useAdminTitle("操作日志");

  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await adminApi.logs({ page, pageSize: PAGE_SIZE }));
    } catch (loadError) {
      setError(loadError?.message ?? "加载失败，请稍后再试");
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const items = data?.items ?? [];

  return (
    <div className="admin-page">
      <AdminHead
        title="操作日志"
        lead="只记录改变数据的动作：登录、改密码、重置密码、删除。浏览不会写入日志。"
        actions={
          <button type="button" className="btn btn--outline btn--sm" onClick={load} disabled={loading}>
            刷新
          </button>
        }
      />

      {error && <AdminError message={error} onRetry={load} />}

      <div className="admin-table-wrap">
        {loading && !data ? (
          <AdminLoading label="正在读取日志…" />
        ) : items.length === 0 ? (
          <AdminEmpty
            icon={ScrollText}
            title="还没有操作记录"
            desc="管理员登录后，这里会出现第一条日志。"
          />
        ) : (
          <>
            <div className="admin-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>操作</th>
                    <th>对象</th>
                    <th>详情</th>
                    <th>管理员</th>
                    <th>IP</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((log) => {
                    const view = actionView(log.action);
                    const targetType = TARGET_TYPE_LABEL[log.targetType] ?? log.targetType;
                    return (
                      <tr key={log.id}>
                        <td className="is-nowrap" title={formatDateTime(log.createdAt)}>
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td>
                          <Pill tone={view.tone}>{view.label}</Pill>
                        </td>
                        <td>
                          <div className="admin-mutedcell">
                            <span>{log.targetLabel || "—"}</span>
                            <small>
                              {targetType || "—"}
                              {log.targetId ? ` · ${log.targetId}` : ""}
                            </small>
                          </div>
                        </td>
                        <td>
                          <div className="admin-detailcell" title={log.detail || ""}>
                            {log.detail || "—"}
                          </div>
                        </td>
                        <td>{log.adminAccount ? `@${log.adminAccount}` : "—"}</td>
                        <td className="is-mono is-nowrap">{log.ip || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="admin-table-foot">
              <span className="admin-table-foot__hint">
                日志按时间倒序，保留最近 {data.total} 条；不包含任何密码明文。
              </span>
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                unit="条记录"
                onChange={setPage}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
