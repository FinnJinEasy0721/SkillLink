import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import Modal from "./Modal";
import { DEMAND_TYPE_VIEW } from "../utils/enumMaps";

// 项目组队已迁移到独立板块，这里只保留技能交换 / 技能求助
const TYPE_OPTIONS = ["SKILL_EXCHANGE", "SKILL_HELP"];

/** 兼容原始 DTO（category.code / budgetFen）与列表视图两种来源。 */
function toFormValues(source) {
  const value = source ?? {};
  const initialType = value.type ?? value.typeCode;
  return {
    type: initialType === "SKILL_EXCHANGE" || initialType === "SKILL_HELP" ? initialType : "SKILL_HELP",
    title: value.title ?? "",
    description: value.description ?? "",
    longDescription: value.longDescription ?? "",
    categoryCode: value.categoryCode ?? value.category?.code ?? "",
    rewardText: value.rewardText ?? "",
    budgetYuan:
      value.budgetFen !== null && value.budgetFen !== undefined
        ? String(Number(value.budgetFen) / 100)
        : "",
    deadlineAt: value.deadlineAt ? String(value.deadlineAt).slice(0, 10) : "",
    memberSummary: value.memberSummary ?? "",
    publish: true,
  };
}

export default function DemandFormModal({
  open,
  mode = "create",
  initial = null,
  categories = [],
  saving = false,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(toFormValues(initial));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setForm(toFormValues(initial));
    setErrors({});
  }, [open, initial]);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key] || errors.form) {
      setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const next = {};
    const title = form.title.trim();
    const description = form.description.trim();
    if (title.length < 4 || title.length > 80) next.title = "需求标题需 4-80 个字符";
    if (description.length < 10 || description.length > 300) next.description = "需求描述需 10-300 个字符";

    const budgetNumber = form.budgetYuan.trim() === "" ? null : Number(form.budgetYuan);
    if (budgetNumber !== null && (!Number.isFinite(budgetNumber) || budgetNumber < 0)) {
      next.budgetYuan = "预算需为不小于 0 的数字";
    }

    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    const payload = {
      type: form.type,
      title,
      description,
      longDescription: form.longDescription.trim(),
      categoryCode: form.categoryCode || undefined,
      rewardText: form.rewardText.trim(),
      budgetFen: budgetNumber === null ? null : Math.round(budgetNumber * 100),
      deadlineAt: form.deadlineAt || null,
      memberSummary: form.memberSummary.trim(),
    };
    if (mode === "create") {
      payload.publish = form.publish;
    }

    setErrors({});
    try {
      await onSubmit(payload);
    } catch (submitError) {
      const field = submitError?.details?.field;
      if (field === "budgetFen") {
        setErrors({ budgetYuan: submitError.message });
      } else if (field && field in form) {
        setErrors({ [field]: submitError.message });
      } else {
        setErrors({ form: submitError?.message ?? "保存失败，请稍后再试。" });
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      ariaLabel={mode === "create" ? "发布需求" : "编辑需求"}
      size="lg"
      className="demand-form-modal"
    >
      <form className="profile-edit__form" onSubmit={submit} noValidate>
        <header className="profile-edit__head">
          <h2>{mode === "create" ? "发布需求" : "编辑需求"}</h2>
          <p>说明你想做的事、需要的技能与时间安排，更容易找到合适的伙伴。</p>
        </header>

        <div className="profile-edit__grid">
          <div className="field">
            <label htmlFor="demand-type">需求类型</label>
            <select
              id="demand-type"
              className="select"
              value={form.type}
              onChange={(event) => update("type", event.target.value)}
            >
              {TYPE_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {DEMAND_TYPE_VIEW[value]?.label ?? value}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="demand-category">技能分类（选填）</label>
            <select
              id="demand-category"
              className="select"
              value={form.categoryCode}
              onChange={(event) => update("categoryCode", event.target.value)}
            >
              <option value="">不限分类</option>
              {categories.map((category) => (
                <option key={category.id} value={category.code ?? category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className={`field ${errors.title ? "has-error" : ""}`}>
          <label htmlFor="demand-title">需求标题</label>
          <div className="input-wrap">
            <input
              id="demand-title"
              value={form.title}
              onChange={(event) => update("title", event.target.value)}
              placeholder="例如：寻找 Unity 伙伴一起做校园解谜游戏"
              maxLength={80}
              aria-invalid={Boolean(errors.title)}
            />
          </div>
          {errors.title && (
            <span className="field-error">
              <AlertCircle size={13} />
              {errors.title}
            </span>
          )}
        </div>

        <div className={`field ${errors.description ? "has-error" : ""}`}>
          <label htmlFor="demand-description">需求描述</label>
          <textarea
            id="demand-description"
            className="textarea"
            value={form.description}
            onChange={(event) => update("description", event.target.value)}
            placeholder="想做什么、需要对方负责什么、希望怎么配合（至少 10 个字）"
            rows={3}
            maxLength={300}
            aria-invalid={Boolean(errors.description)}
          />
          <span className="profile-edit__counter">{form.description.length} / 300</span>
          {errors.description && (
            <span className="field-error">
              <AlertCircle size={13} />
              {errors.description}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor="demand-long">补充说明（选填）</label>
          <textarea
            id="demand-long"
            className="textarea"
            value={form.longDescription}
            onChange={(event) => update("longDescription", event.target.value)}
            placeholder="参考作品、技术栈、时间节点等"
            rows={3}
            maxLength={1000}
          />
        </div>

        <div className="profile-edit__grid">
          <div className="field">
            <label htmlFor="demand-reward">你能提供什么（选填）</label>
            <div className="input-wrap">
              <input
                id="demand-reward"
                value={form.rewardText}
                onChange={(event) => update("rewardText", event.target.value)}
                placeholder="例如：提供 2 次 Blender 入门指导"
                maxLength={60}
              />
            </div>
          </div>

          <div className={`field ${errors.budgetYuan ? "has-error" : ""}`}>
            <label htmlFor="demand-budget">预算（元，选填）</label>
            <div className="input-wrap">
              <input
                id="demand-budget"
                type="number"
                min="0"
                step="1"
                value={form.budgetYuan}
                onChange={(event) => update("budgetYuan", event.target.value)}
                placeholder="留空表示面议"
                aria-invalid={Boolean(errors.budgetYuan)}
              />
            </div>
            {errors.budgetYuan && (
              <span className="field-error">
                <AlertCircle size={13} />
                {errors.budgetYuan}
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="demand-deadline">截止日期（选填）</label>
            <div className="input-wrap">
              <input
                id="demand-deadline"
                type="date"
                value={form.deadlineAt}
                onChange={(event) => update("deadlineAt", event.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="demand-members">队伍情况（选填）</label>
            <div className="input-wrap">
              <input
                id="demand-members"
                value={form.memberSummary}
                onChange={(event) => update("memberSummary", event.target.value)}
                placeholder="例如：已有 2 人，还缺 1 名美术"
                maxLength={60}
              />
            </div>
          </div>
        </div>

        {mode === "create" && (
          <label className="checkbox demand-form__publish">
            <input
              type="checkbox"
              checked={form.publish}
              onChange={(event) => update("publish", event.target.checked)}
            />
            <span className="checkbox__box" aria-hidden="true">
              <svg viewBox="0 0 12 12" fill="none">
                <path
                  d="m2.5 6 2.2 2.2 4.8-5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            立即发布（取消勾选则保存为草稿）
          </label>
        )}

        {errors.form && (
          <div className="inline-alert inline-alert--error" role="alert">
            <AlertCircle size={17} />
            <span>{errors.form}</span>
          </div>
        )}

        <div className="profile-edit__actions">
          <button type="button" className="btn btn--ghost btn--md" onClick={onClose}>
            取消
          </button>
          <button type="submit" className="btn btn--primary btn--md" disabled={saving}>
            {saving ? (
              <>
                <span className="spinner" aria-hidden="true" />
                正在保存…
              </>
            ) : mode === "create" ? (
              "保存需求"
            ) : (
              "保存修改"
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
