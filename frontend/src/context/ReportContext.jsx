import { createContext, useCallback, useContext, useMemo, useState } from "react";
import ReportModal from "../components/ReportModal";

/**
 * 全站举报弹窗：只挂一个实例。
 * 技能 / 需求 / 项目 / 评价 / 主页 / 私信等入口统一调用 openReport({...})，
 * 不用在每个卡片和详情弹窗里各挂一份弹窗状态。
 */
const ReportContext = createContext(null);

export function ReportProvider({ children }) {
  const [target, setTarget] = useState(null);

  const openReport = useCallback((payload) => {
    if (!payload?.targetType || !payload?.targetId) return;
    setTarget(payload);
  }, []);

  const closeReport = useCallback(() => setTarget(null), []);

  const value = useMemo(() => ({ openReport, closeReport }), [openReport, closeReport]);

  return (
    <ReportContext.Provider value={value}>
      {children}
      <ReportModal open={Boolean(target)} target={target} onClose={closeReport} />
    </ReportContext.Provider>
  );
}

export function useReport() {
  const context = useContext(ReportContext);
  if (!context) throw new Error("useReport 必须在 ReportProvider 内使用");
  return context;
}

export default ReportProvider;
