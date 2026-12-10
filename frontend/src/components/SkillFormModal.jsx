import { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import Modal from "./Modal";
import { AVAILABILITY_VIEW } from "../utils/enumMaps";

const AVAILABILITY_OPTIONS = ["AVAILABLE", "LOOKING", "BUSY", "CLOSED"];

export default function SkillFormModal({
  open,
  mode = "create",
  initial = null,
  categories = [],
  saving = false,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState({
    title: "",
    description: "",
    longDescription: "",
    categoryCode: "other",
    tags: "",
    availabilityStatus: "AVAILABLE",
    responseTime: "",
    availabilityNote: "",
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setForm({
      title: initial?.title ?? "",
      description: initial?.description ?? "",
      longDescription: initial?.longDescription ?? "",
      categoryCode: initial?.categoryCode ?? "other",
      tags: Array.isArray(initial?.tags) ? initial.tags.join("、") : "",
      availabilityStatus: initial?.availabilityStatus ?? "AVAILABLE",
      responseTime: initial?.responseTime ?? "",
      availabilityNote: initial?.availabilityNote ?? "",
    });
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
    if (title.length < 2 || title.length > 60) next.title = "技能标题需 2-60 个字符";
    if (description.length < 2 || description.length > 200) next.description = "技能描述需 2-200 个字符";
    if (form.longDescription.length > 1000) next.longDescription = "详细说明最多 1000 个字符";
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    const tags = form.tags
      .split(/[,，、\s]+/)
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, 8);

    setErrors({});
    try {
      await onSubmit({
        title,
        description,
        longDescription: form.longDescription.trim(),
        categoryCode: form.categoryCode,
        tags,
        availabilityStatus: form.availabilityStatus,
        responseTime: form.responseTime.trim(),
        availabilityNote: form.availabilityNote.trim(),
      });
    } catch (submitError) {
      const field = submitError?.details?.field;
      if (field && field in form) {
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
      ariaLabel={mode === "create" ? "新增技能" : "编辑技能"}
      size="lg"
      className="skill-form-modal"
    >
      <form className="profile-edit__form" onSubmit={submit} noValidate>
        <header className="profile-edit__head">
          <h2>{mode === "create" ? "新增技能" : "编辑技能"}</h2>
          <p>写清楚你能提供什么，同学才能在技能大厅找到你。</p>
        </header>

        <div className={`field ${errors.title ? "has-error" : ""}`}>
          <label htmlFor="skill-title">技能标题</label>
          <div className="input-wrap">
            <input
              id="skill-title"
              value={form.title}
              onChange={(event) => update("title", event.target.value)}
              placeholder="例如：Unity 游戏开发"
              maxLength={60}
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
          <label htmlFor="skill-description">一句话描述</label>
          <div className="input-wrap">
            <input
              id="skill-description"
              value={form.description}
              onChange={(event) => update("description", event.target.value)}
              placeholder="例如：熟悉 Unity 基础开发，可以帮做 2D 原型"
              maxLength={200}
              aria-invalid={Boolean(errors.description)}
            />
          </div>
          {errors.description && (
            <span className="field-error">
              <AlertCircle size={13} />
              {errors.description}
            </span>
          )}
        </div>

        <div className={`field ${errors.longDescription ? "has-error" : ""}`}>
          <label htmlFor="skill-long">详细说明（选填）</label>
          <textarea
            id="skill-long"
            className="textarea"
            value={form.longDescription}
            onChange={(event) => update("longDescription", event.target.value)}
            placeholder="擅长哪些工具、做过什么、希望怎样的合作方式"
            rows={4}
            maxLength={1000}
          />
          <span className="profile-edit__counter">{form.longDescription.length} / 1000</span>
        </div>

        <div className="profile-edit__grid">
          <div className="field">
            <label htmlFor="skill-category">技能分类</label>
            <select
              id="skill-category"
              className="select"
              value={form.categoryCode}
              onChange={(event) => update("categoryCode", event.target.value)}
            >
              {categories.map((category) => (
                <option key={category.id} value={category.code ?? category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="skill-availability">合作状态</label>
            <select
              id="skill-availability"
              className="select"
              value={form.availabilityStatus}
              onChange={(event) => update("availabilityStatus", event.target.value)}
            >
              {AVAILABILITY_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {AVAILABILITY_VIEW[value]?.label ?? value}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="skill-tags">标签（选填）</label>
            <div className="input-wrap">
              <input
                id="skill-tags"
                value={form.tags}
                onChange={(event) => update("tags", event.target.value)}
                placeholder="用逗号分隔，最多 8 个"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="skill-response">回复速度（选填）</label>
            <div className="input-wrap">
              <input
                id="skill-response"
                value={form.responseTime}
                onChange={(event) => update("responseTime", event.target.value)}
                placeholder="例如：通常 1 天内回复"
                maxLength={30}
              />
            </div>
          </div>
        </div>

        <div className="field">
          <label htmlFor="skill-note">可合作时间（选填）</label>
          <div className="input-wrap">
            <input
              id="skill-note"
              value={form.availabilityNote}
              onChange={(event) => update("availabilityNote", event.target.value)}
              placeholder="例如：工作日晚上与周末"
              maxLength={60}
            />
          </div>
        </div>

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
              "发布技能"
            ) : (
              "保存修改"
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
