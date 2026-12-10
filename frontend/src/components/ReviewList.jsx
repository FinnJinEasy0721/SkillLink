import { useEffect, useState } from "react";
import { ShieldAlert, Star } from "lucide-react";
import Avatar from "./Avatar";
import { reviewApi } from "../api";
import { useReport } from "../context/ReportContext";
import { REVIEW_DIMENSION_VIEW } from "../utils/enumMaps";
import { formatRating, formatRelativeTime, maskName } from "../utils/format";

/** 某次合作的评价列表，供需求 / 项目详情弹窗共用。评价者一律匿名展示。 */
export default function ReviewList({ targetType, targetId, enabled = false, refreshKey = 0 }) {
  const { openReport } = useReport();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!enabled || !targetType || !targetId) {
      setItems([]);
      return undefined;
    }

    let active = true;
    setLoading(true);
    reviewApi
      .listReviews(targetType, targetId, { pageSize: 20 })
      .then((data) => {
        if (active) setItems(data?.items ?? []);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [enabled, targetType, targetId, refreshKey]);

  if (!enabled) return null;

  return (
    <div className="detail-section detail-reviews">
      <h4>
        本次合作的评价
        {items.length > 0 && <span className="detail-section__badge">{items.length}</span>}
      </h4>

      {loading ? (
        <p className="detail-copy">正在加载评价…</p>
      ) : items.length === 0 ? (
        <p className="detail-copy">还没有评价，合作完成后给伙伴打个分吧。</p>
      ) : (
        <ul className="detail-review-list">
          {items.map((review) => (
            <li key={review.id}>
              <div className="detail-review__head">
                <Avatar
                  variant={review.reviewer?.avatarKey ?? "lin"}
                  name={review.reviewer?.name}
                  size={24}
                  masked
                />
                <strong>{maskName(review.reviewer?.name)}</strong>
                <span className="detail-review__anon">匿名评价</span>
                <span className="detail-review__stars" aria-label={`${review.rating} 星`}>
                  {Array.from({ length: 5 }).map((_, index) => (
                    <Star
                      key={index}
                      size={12}
                      fill={index < Math.round(review.rating) ? "currentColor" : "none"}
                    />
                  ))}
                </span>
                <span className="detail-review__score">{formatRating(review.rating)} 分</span>
                <time>{formatRelativeTime(review.createdAt)}</time>
                <button
                  type="button"
                  className="report-trigger"
                  onClick={() =>
                    openReport({
                      targetType: "REVIEW",
                      targetId: review.id,
                      targetTitle: review.content || `${review.rating} 星评价`,
                    })
                  }
                  aria-label="举报这条评价"
                  title="举报这条评价"
                >
                  <ShieldAlert size={13} />
                  举报
                </button>
              </div>

              {review.dimensions && (
                <div className="detail-review__dims">
                  {REVIEW_DIMENSION_VIEW.map((item) => (
                    <span key={item.key}>
                      {item.label} {review.dimensions[item.key]}
                      <Star size={10} fill="currentColor" />
                    </span>
                  ))}
                </div>
              )}

              {review.content && <p>{review.content}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
