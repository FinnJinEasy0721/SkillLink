import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Star } from "lucide-react";
import Modal from "./Modal";
import Avatar from "./Avatar";
import { useToast } from "../context/ToastContext";
import { isOfflineError, reviewApi } from "../api";
import { REVIEW_DIMENSION_VIEW } from "../utils/enumMaps";

const emptyDimensions = () =>
  Object.fromEntries(REVIEW_DIMENSION_VIEW.map((item) => [item.key, 0]));

function StarPicker({ label, value, onChange }) {
  return (
    <div className="review-star-picker" role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((score) => (
        <button
          key={score}
          type="button"
          className={`review-star ${score <= value ? "is-on" : ""}`}
          onClick={() => onChange(score)}
          aria-label={`${label} ${score} 星`}
          aria-pressed={score === value}
        >
          <Star size={19} fill={score <= value ? "currentColor" : "none"} />
        </button>
      ))}
      <span className="review-star-picker__value">{value ? `${value} 星` : "未评分"}</span>
    </div>
  );
}

/**
 * 合作完成后的评价弹窗。
 * entries 为同一合作的全部「可评价对象」（来自 /api/me/reviewable），
 * 每位伙伴一条评价，已评过的对象只读，可切换到下一位。
 */
export default function ReviewModal({ open, onClose, entries = [], onSubmitted }) {
  const { showToast } = useToast();
  const [activeId, setActiveId] = useState("");
  const [dimensions, setDimensions] = useState(emptyDimensions);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [reviewedIds, setReviewedIds] = useState(() => new Set());
  const [justSubmitted, setJustSubmitted] = useState(false);

  // 只在弹窗打开时初始化；提交后父组件刷新 entries 不会打断当前表单
  useEffect(() => {
    if (!open) return undefined;
    const reviewed = new Set(
      entries.filter((item) => item.reviewed).map((item) => item.reviewee?.id).filter(Boolean)
    );
    setReviewedIds(reviewed);
    const firstPending = entries.find(
      (item) => item.reviewee?.id && !reviewed.has(item.reviewee.id)
    );
    setActiveId(
      firstPending?.reviewee?.id ??
        entries.find((item) => item.reviewee?.id)?.reviewee?.id ??
        ""
    );
    setDimensions(emptyDimensions());
    setContent("");
    setError("");
    setSubmitting(false);
    setJustSubmitted(false);
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const people = useMemo(
    () => entries.filter((item) => item.reviewee?.id),
    [entries]
  );
  const active = people.find((item) => item.reviewee.id === activeId) ?? null;
  const isReviewed = active ? reviewedIds.has(active.reviewee.id) : false;
  const allRated = REVIEW_DIMENSION_VIEW.every((item) => dimensions[item.key] >= 1);
  const average = allRated
    ? (
        REVIEW_DIMENSION_VIEW.reduce((total, item) => total + dimensions[item.key], 0) /
        REVIEW_DIMENSION_VIEW.length
      ).toFixed(1)
    : null;
  const pendingCount = people.filter((item) => !reviewedIds.has(item.reviewee.id)).length;

  const finish = () => {
    onSubmitted?.();
    onClose?.();
  };

  const resetFor = (id) => {
    setActiveId(id);
    setDimensions(emptyDimensions());
    setContent("");
    setError("");
    setJustSubmitted(false);
  };

  const goNext = () => {
    const next = people.find((item) => !reviewedIds.has(item.reviewee.id));
    if (!next) {
      finish();
      return;
    }
    resetFor(next.reviewee.id);
  };

  const submit = async () => {
    if (!active || !allRated || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await reviewApi.createReview({
        targetType: active.targetType,
        targetId: active.targetId,
        revieweeId: active.reviewee.id,
        dimensions,
        content: content.trim(),
      });
      setReviewedIds((current) => new Set(current).add(active.reviewee.id));
      setJustSubmitted(true);
      showToast("评价已提交，对方会收到通知。", "success");
    } catch (submitError) {
      if (isOfflineError(submitError)) {
        showToast("当前是离线演示数据，启动后端后即可提交评价。", "info");
      } else {
        setError(submitError?.message ?? "提交失败，请稍后再试。");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <Modal
      open={open}
      onClose={finish}
      ariaLabel="评价合作伙伴"
      size="md"
      className="review-modal"
    >
      <div className="review-modal__scroll">
        <header className="review-modal__head">
          <h2>评价合作伙伴</h2>
          <p>{active?.title ?? "合作完成后，可以给每位伙伴留下评价"}</p>
        </header>

        {people.length > 1 && (
          <div className="review-people" role="tablist" aria-label="选择评价对象">
            {people.map((item) => (
              <button
                key={item.reviewee.id}
                type="button"
                role="tab"
                aria-selected={item.reviewee.id === activeId}
                className={`review-person ${item.reviewee.id === activeId ? "is-active" : ""}`}
                onClick={() => resetFor(item.reviewee.id)}
              >
                <Avatar
                  variant={item.reviewee.avatarKey ?? "lin"}
                  name={item.reviewee.name}
                  size={24}
                  decorative
                />
                <span>{item.reviewee.name}</span>
                {reviewedIds.has(item.reviewee.id) && <CheckCircle2 size={13} />}
              </button>
            ))}
          </div>
        )}

        {active ? (
          <div className="review-target">
            <Avatar
              variant={active.reviewee.avatarKey ?? "lin"}
              name={active.reviewee.name}
              size={38}
              decorative
            />
            <div>
              <strong>{active.reviewee.name}</strong>
              <span>
                {[active.reviewee.major, active.reviewee.school].filter(Boolean).join(" · ") ||
                  "校园用户"}
              </span>
            </div>
          </div>
        ) : (
          <p className="review-modal__hint">这次合作暂无可评价的伙伴。</p>
        )}

        {active && justSubmitted ? (
          <div className="review-success">
            <CheckCircle2 size={30} />
            <strong>评价已提交</strong>
            <p>评价会一直展示在对方主页，感谢你的反馈。</p>
            <div className="review-actions">
              {pendingCount > 0 && (
                <button type="button" className="btn btn--primary btn--md" onClick={goNext}>
                  评价下一位伙伴
                  <ArrowRight size={15} />
                </button>
              )}
              <button
                type="button"
                className={`btn ${pendingCount > 0 ? "btn--outline" : "btn--primary"} btn--md`}
                onClick={finish}
              >
                完成
              </button>
            </div>
          </div>
        ) : active && isReviewed ? (
          <div className="review-success review-success--muted">
            <CheckCircle2 size={28} />
            <strong>你已经评价过这位伙伴</strong>
            <p>同一合作对同一位伙伴只能评价一次，可以切换其他伙伴继续。</p>
            <div className="review-actions">
              {pendingCount > 0 && (
                <button type="button" className="btn btn--primary btn--md" onClick={goNext}>
                  评价下一位伙伴
                </button>
              )}
              <button type="button" className="btn btn--outline btn--md" onClick={finish}>
                关闭
              </button>
            </div>
          </div>
        ) : active ? (
          <>
            <div className="review-dims">
              {REVIEW_DIMENSION_VIEW.map((item) => (
                <div className="review-dim" key={item.key}>
                  <div className="review-dim__label">
                    <strong>{item.label}</strong>
                    <span>{item.hint}</span>
                  </div>
                  <StarPicker
                    label={item.label}
                    value={dimensions[item.key]}
                    onChange={(score) =>
                      setDimensions((current) => ({ ...current, [item.key]: score }))
                    }
                  />
                </div>
              ))}
            </div>

            <div className="field review-content">
              <label htmlFor="review-content">文字评价（选填）</label>
              <textarea
                id="review-content"
                className="textarea"
                rows={3}
                maxLength={500}
                value={content}
                onChange={(event) => setContent(event.target.value)}
                placeholder="说说这次合作里让你印象深刻的地方，或给对方一点建议"
              />
              <span className="profile-edit__counter">{content.length} / 500</span>
            </div>

            <div className="review-total">
              <span>综合评分</span>
              <strong>{average ? `${average} 星` : "待评分"}</strong>
              <small>四项维度取平均</small>
            </div>

            {error && <p className="review-error">{error}</p>}

            <div className="review-actions">
              <button type="button" className="btn btn--ghost btn--md" onClick={finish}>
                取消
              </button>
              <button
                type="button"
                className="btn btn--primary btn--md"
                onClick={submit}
                disabled={!allRated || submitting}
              >
                <Star size={15} />
                {submitting
                  ? "正在提交…"
                  : allRated
                    ? "提交评价"
                    : "请先完成四项评分"}
              </button>
            </div>
          </>
        ) : (
          <div className="review-actions">
            <button type="button" className="btn btn--outline btn--md" onClick={finish}>
              关闭
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
