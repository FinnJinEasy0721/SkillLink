import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * 全局页码导航。
 * 页数超过 7 页时把中间折叠成省略号，保证页码条始终一行放得下。
 */
function buildPageItems(current, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  const items = [1];

  if (start > 2) items.push("gap-start");
  for (let page = start; page <= end; page += 1) items.push(page);
  if (end < totalPages - 1) items.push("gap-end");
  items.push(totalPages);

  return items;
}

export default function Pagination({ page, pageSize, total, onChange, unit = "条" }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (!total) return null;

  return (
    <nav className="pagination" aria-label="分页">
      <span className="pagination__summary">
        共 {total} {unit} · 第 {page} / {totalPages} 页
      </span>

      <div className="pagination__controls">
        <button
          type="button"
          className="pagination__arrow"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
        >
          <ChevronLeft size={16} />
          上一页
        </button>

        {buildPageItems(page, totalPages).map((item) =>
          typeof item === "number" ? (
            <button
              key={item}
              type="button"
              className={`pagination__page ${item === page ? "is-active" : ""}`}
              onClick={() => onChange(item)}
              aria-current={item === page ? "page" : undefined}
              aria-label={`第 ${item} 页`}
            >
              {item}
            </button>
          ) : (
            <span key={item} className="pagination__gap" aria-hidden="true">
              …
            </span>
          )
        )}

        <button
          type="button"
          className="pagination__arrow"
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
        >
          下一页
          <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}
