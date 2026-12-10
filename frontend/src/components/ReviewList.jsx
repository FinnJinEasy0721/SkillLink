import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { reviewApi } from "../api";
import { REVIEW_DIMENSION_VIEW } from "../utils/enumMaps";
import { formatRating, formatRelativeTime } from "../utils/format";

/** 某次合作的评价列表，供需求 / 项目详情弹窗共用。 */
export default function ReviewList({ targetType, targetId, enabled = false, refreshKey = 0 }) {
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
                <strong>{review.reviewer?.name ?? "同学"}</strong>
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
