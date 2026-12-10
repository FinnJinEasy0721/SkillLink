import { useCallback, useEffect, useState } from "react";
import { reviewApi } from "../api";

/**
 * 已完成合作的评价入口状态。
 *
 * 数据来自 /api/me/reviewable（我参与的已完成合作 × 每位可评价伙伴），
 * 详情弹窗按 targetType + targetId 过滤，个人中心直接使用全表。
 */
export function useReviewable({ open = true, enabled = false, targetType = null, targetId = null }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    if (!enabled || !targetType || !targetId) {
      setEntries([]);
      return;
    }
    setLoading(true);
    try {
      const data = await reviewApi.listMyReviewable();
      const all = data?.items ?? [];
      setEntries(
        all.filter((item) => item.targetType === targetType && item.targetId === targetId)
      );
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [enabled, targetType, targetId]);

  useEffect(() => {
    if (!open) {
      setEntries([]);
      setModalOpen(false);
      return;
    }
    load();
  }, [open, load]);

  const handleSubmitted = useCallback(() => {
    setRefreshKey((key) => key + 1);
    load();
  }, [load]);

  const pendingCount = entries.filter((item) => !item.reviewed).length;

  return {
    entries,
    loading,
    pendingCount,
    modalOpen,
    openModal: () => setModalOpen(true),
    closeModal: () => setModalOpen(false),
    onSubmitted: handleSubmitted,
    refreshKey,
  };
}

export default useReviewable;
