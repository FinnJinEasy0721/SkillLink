import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { reportApi } from "../api";
import { BAN_CAPABILITY_VIEW } from "../utils/enumMaps";

function formatLocal(iso) {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

/**
 * 账号功能受限提示。
 * 封禁不阻止登录与浏览，但用户需要清楚知道自己哪些功能被限制、到什么时候恢复。
 */
export default function RestrictionNotice() {
  const [restriction, setRestriction] = useState(null);

  useEffect(() => {
    let active = true;
    reportApi
      .myRestrictions()
      .then((data) => {
        if (active) setRestriction(data);
      })
      .catch(() => {
        if (active) setRestriction(null);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!restriction?.restricted) return null;

  return (
    <div className="inline-alert inline-alert--error restriction-notice" role="alert">
      <ShieldAlert size={17} />
      <div>
        <strong>账号功能受限</strong>
        <p>
          当前无法使用：
          {restriction.items
            .map((item) => BAN_CAPABILITY_VIEW[item.capability]?.label ?? item.capability)
            .join("、")}
          。浏览与登录不受影响。
        </p>
        <p>
          {restriction.items.some((item) => item.expiresAt)
            ? `解除时间：${restriction.items
                .filter((item) => item.expiresAt)
                .map((item) => formatLocal(item.expiresAt))
                .join("、")}`
            : "解除时间：由运营方手动解除"}
          {restriction.reason ? `；原因：${restriction.reason}` : ""}
        </p>
      </div>
    </div>
  );
}
