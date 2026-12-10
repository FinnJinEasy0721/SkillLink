import { useEffect, useState } from "react";
import { AlertCircle, Plus, Trash2 } from "lucide-react";
import Modal from "./Modal";
import { toDateInputValue } from "../utils/format.js";

const MAX_ROLES = 6;

let roleSeed = 0;
function nextRoleKey() {
  roleSeed += 1;
  return `role-new-${roleSeed}`;
}

function emptyRole() {
  return { key: nextRoleKey(), name: "", description: "", headcount: "1" };
}

/** 兼容项目详情视图与接口 DTO：优先取视图字段。 */
function toFormValues(source, mode) {
  const value = source ?? {};
  const roles = Array.isArray(value.roles) ? value.roles : [];
  return {
    title: value.title ?? "",
    description: value.description ?? "",
    longDescription: value.longDescription ?? "",
    categoryCode: value.categoryCode ?? value.category?.code ?? "",
    memberLimit: value.memberLimit ? String(value.memberLimit) : "",
    startAt: toDateInputValue(value.startAt),
    endAt: toDateInputValue(value.endAt),
    roles:
      roles.length > 0
        ? roles.map((role, index) => ({
            key: role.id ?? `role-init-${index}`,
            name: role.name ?? "",
            description: role.description ?? "",
            headcount: String(role.headcount ?? 1),
          }))
        : mode === "create"
          ? [emptyRole()]
          : [],
    publish: mode === "create" ? true : value.statusCode !== "DRAFT",
  };
}

export default function ProjectFormModal({
  open,
  mode = "create",
  initial = null,
  categories = [],
  saving = false,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(toFormValues(initial, mode));
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setForm(toFormValues(initial, mode));
    setErrors({});
  }, [open, initial, mode]);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key] || errors.form) {
      setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
    }
  };

  const updateRole = (key, patch) => {
    setForm((current) => ({
      ...current,
      roles: current.roles.map((role) => (role.key === key ? { ...role, ...patch } : role)),
    }));
    if (errors.roles) setErrors((current) => ({ ...current, roles: undefined }));
  };

  const addRole = () => {
    setForm((current) =>
      current.roles.length >= MAX_ROLES
        ? current
        : { ...current, roles: [...current.roles, emptyRole()] }
    );
  };

  const removeRole = (key) => {
    setForm((current) => ({ ...current, roles: current.roles.filter((role) => role.key !== key) }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const next = {};
    const title = form.title.trim();
    const description = form.description.trim();
    if (title.length < 2 || title.length > 80) next.title = "项目名称需 2-80 个字符";
    if (description.length < 5 || description.length > 300) {
      next.description = "项目简介需 5-300 个字符";
    }
    if (form.longDescription.trim().length > 1000) {
      next.longDescription = "补充说明最多 1000 个字符";
    }

    const memberLimitText = form.memberLimit.trim();
    const memberLimit = memberLimitText === "" ? null : Number.parseInt(memberLimitText, 10);
    if (memberLimit !== null && (!Number.isFinite(memberLimit) || memberLimit < 2 || memberLimit > 50)) {
      next.memberLimit = "队伍人数上限需在 2-50 之间";
    }

    const roles = form.roles
      .map((role) => ({
        name: role.name.trim(),
        description: role.description.trim(),
        headcount: Number.parseInt(role.headcount, 10) || 1,
      }))
      .filter((role) => role.name);

    if (roles.length > MAX_ROLES) next.roles = `最多设置 ${MAX_ROLES} 个招募角色`;
    if (roles.some((role) => role.name.length > 20)) next.roles = "角色名称最多 20 个字符";
    if (roles.some((role) => role.headcount < 1 || role.headcount > 20)) {
      next.roles = "单个角色招募人数需在 1-20 之间";
    }

    if (form.startAt && form.endAt && form.endAt < form.startAt) {
      next.endAt = "结束时间不能早于开始时间";
    }

    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    const payload = {
      title,
      description,
      longDescription: form.longDescription.trim(),
      categoryCode: form.categoryCode || undefined,
      memberLimit,
      startAt: form.startAt || null,
      endAt: form.endAt || null,
      roles,
    };

    if (mode === "create") {
      payload.publish = form.publish;
    } else if (initial?.statusCode === "DRAFT") {
      payload.status = form.publish ? "RECRUITING" : "DRAFT";
    }

    setErrors({});
    try {
      await onSubmit(payload);
    } catch (submitError) {
      const field = submitError?.details?.field;
      if (field && field in form) {
        setErrors({ [field]: submitError.message });
      } else if (field === "roles") {
        setErrors({ roles: submitError.message });
      } else {
        setErrors({ form: submitError?.message ?? "保存失败，请稍后再试。" });
      }
    }
  };

  const submitLabel =
    mode === "create"
      ? form.publish
        ? "发布项目"
        : "保存草稿"
      : initial?.statusCode === "DRAFT" && form.publish
        ? "保存并发布"
        : "保存修改";

  return (
    <Modal
      open={open}
      onClose={onClose}
      ariaLabel={mode === "create" ? "发布项目" : "编辑项目"}
      size="lg"
      className="project-form-modal"
    >
      <form className="profile-edit__form" onSubmit={submit} noValidate>
        <header className="profile-edit__head">
          <h2>{mode === "create" ? "发布组队项目" : "编辑项目"}</h2>
          <p>写清楚要做什么、缺什么人、什么时候做，比一句“求队友”更容易等到回应。</p>
        </header>

        <div className={`field ${errors.title ? "has-error" : ""}`}>
          <label htmlFor="project-title">项目名称</label>
          <div className="input-wrap">
            <input
              id="project-title"
              value={form.title}
              onChange={(event) => update("title", event.target.value)}
              placeholder="例如：校园解谜游戏《回声走廊》"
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
          <label htmlFor="project-description">一句话简介</label>
          <div className="input-wrap">
            <input
              id="project-description"
              value={form.description}
              onChange={(event) => update("description", event.target.value)}
              placeholder="例如：以校园生活为背景的轻量解谜游戏，正在补位程序与音效"
              maxLength={300}
              aria-invalid={Boolean(errors.description)}
            />
          </div>
          <span className="profile-edit__counter">{form.description.length} / 300</span>
          {errors.description && (
            <span className="field-error">
              <AlertCircle size={13} />
              {errors.description}
            </span>
          )}
        </div>

        <div className={`field ${errors.longDescription ? "has-error" : ""}`}>
          <label htmlFor="project-long">补充说明（选填）</label>
          <textarea
            id="project-long"
            className="textarea"
            value={form.longDescription}
            onChange={(event) => update("longDescription", event.target.value)}
            placeholder="项目背景、目前进度、技术栈、协作方式、时间节点都可以写在这里"
            rows={4}
            maxLength={1000}
          />
          <span className="profile-edit__counter">{form.longDescription.length} / 1000</span>
        </div>

        <div className="profile-edit__grid">
          <div className="field">
            <label htmlFor="project-category">技能分类</label>
            <select
              id="project-category"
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

          <div className={`field ${errors.memberLimit ? "has-error" : ""}`}>
            <label htmlFor="project-limit">队伍人数上限（选填）</label>
            <div className="input-wrap">
              <input
                id="project-limit"
                type="number"
                min="2"
                max="50"
                step="1"
                value={form.memberLimit}
                onChange={(event) => update("memberLimit", event.target.value)}
                placeholder="留空表示不限"
                aria-invalid={Boolean(errors.memberLimit)}
              />
            </div>
            {errors.memberLimit && (
              <span className="field-error">
                <AlertCircle size={13} />
                {errors.memberLimit}
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="project-start">开始时间（选填）</label>
            <div className="input-wrap">
              <input
                id="project-start"
                type="date"
                value={form.startAt}
                onChange={(event) => update("startAt", event.target.value)}
              />
            </div>
          </div>

          <div className={`field ${errors.endAt ? "has-error" : ""}`}>
            <label htmlFor="project-end">结束时间（选填）</label>
            <div className="input-wrap">
              <input
                id="project-end"
                type="date"
                value={form.endAt}
                onChange={(event) => update("endAt", event.target.value)}
                aria-invalid={Boolean(errors.endAt)}
              />
            </div>
            {errors.endAt && (
              <span className="field-error">
                <AlertCircle size={13} />
                {errors.endAt}
              </span>
            )}
          </div>
        </div>

        <div className={`field ${errors.roles ? "has-error" : ""}`}>
          <label>招募角色</label>
          <div className="role-editor">
            {form.roles.length === 0 && (
              <p className="role-editor__empty">还没有角色，点下面的按钮添加一个。</p>
            )}
            {form.roles.map((role, index) => (
              <div className="role-editor__row" key={role.key}>
                <span className="role-editor__index">{index + 1}</span>
                <div className="input-wrap">
                  <input
                    value={role.name}
                    onChange={(event) => updateRole(role.key, { name: event.target.value })}
                    placeholder="角色名称，如 Unity 程序"
                    maxLength={20}
                    aria-label={`第 ${index + 1} 个角色名称`}
                  />
                </div>
                <div className="input-wrap role-editor__headcount">
                  <input
                    type="number"
                    min="1"
                    max="20"
                    step="1"
                    value={role.headcount}
                    onChange={(event) => updateRole(role.key, { headcount: event.target.value })}
                    aria-label={`第 ${index + 1} 个角色招募人数`}
                  />
                  <span className="role-editor__unit">人</span>
                </div>
                <div className="input-wrap">
                  <input
                    value={role.description}
                    onChange={(event) => updateRole(role.key, { description: event.target.value })}
                    placeholder="职责说明（选填）"
                    maxLength={60}
                    aria-label={`第 ${index + 1} 个角色说明`}
                  />
                </div>
                <button
                  type="button"
                  className="role-editor__remove"
                  onClick={() => removeRole(role.key)}
                  aria-label={`删除第 ${index + 1} 个角色`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="role-editor__add"
            onClick={addRole}
            disabled={form.roles.length >= MAX_ROLES}
          >
            <Plus size={15} />
            添加角色
          </button>
          <span className="field-hint">
            最多 {MAX_ROLES} 个角色；人数用于详情页展示“已招 X / Y”进度。
          </span>
          {errors.roles && (
            <span className="field-error">
              <AlertCircle size={13} />
              {errors.roles}
            </span>
          )}
        </div>

        {(mode === "create" || initial?.statusCode === "DRAFT") && (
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
            {mode === "create" ? "立即发布（取消勾选则保存为草稿）" : "保存后立即发布"}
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
            ) : (
              submitLabel
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
