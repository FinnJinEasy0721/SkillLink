import { useCallback } from "react";
import { useNavigate } from "react-router-dom";

/**
 * 目录页（技能 / 需求 / 项目 / 分类）共用的顶部导航。
 * 首页仍然用页内滚动，这里只负责这些独立页面之间的跳转。
 */
export default function useSiteNavigate() {
  const navigate = useNavigate();

  return useCallback(
    (id) => {
      if (id === "home") {
        navigate("/");
        return;
      }
      if (id === "skills") {
        navigate("/skills");
        return;
      }
      if (id === "demands") {
        navigate("/demands");
        return;
      }
      if (id === "projects") {
        navigate("/projects");
      }
    },
    [navigate]
  );
}
