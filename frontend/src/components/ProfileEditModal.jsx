import { useEffect, useRef, useState } from "react";
import { AlertCircle, Camera, Check, Loader2, Upload } from "lucide-react";
import Modal from "./Modal";
import Avatar from "./Avatar";
import { resolveMediaUrl, uploadApi, userApi } from "../api";

const AVATAR_KEYS = ["lin", "mia", "ajie", "zhou", "chen", "suda", "man"];

export default function ProfileEditModal({ open, profile, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: "",
    school: "",
    major: "",
    grade: "",
    bio: "",
    avatarKey: "lin",
    avatarUrl: null,
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewBroken, setPreviewBroken] = useState(false);
  const fileRef = useRef(null);
  const previewSrc = resolveMediaUrl(form.avatarUrl);

  useEffect(() => {
    if (!open) return;
    setForm({
      name: profile.name ?? "",
      school: profile.school ?? "",
      major: profile.major ?? "",
      grade: profile.grade ?? "",
      bio: profile.bio ?? "",
      avatarKey: profile.avatarKey ?? "lin",
      avatarUrl: profile.avatarUrl ?? null,
    });
    setErrors({});
    setSaving(false);
  }, [open, profile]);

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === "avatarUrl") setPreviewBroken(false);
    if (errors[key] || errors.form) {
      setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
    }
  };

  const pickFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const result = await uploadApi.uploadFile(file);
      if (result?.url) {
        setForm((current) => ({ ...current, avatarUrl: result.url }));
      } else {
        setErrors({ form: "上传成功但没有拿到图片地址，请重试。" });
      }
    } catch (uploadError) {
      setErrors({ form: uploadError?.message ?? "头像上传失败，请稍后再试。" });
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const next = {};
    const name = form.name.trim();
    if (!name) next.name = "请输入昵称";
    else if (name.length > 30) next.name = "昵称最多 30 个字符";
    if (form.bio.length > 300) next.bio = "简介最多 300 个字符";
    if (Object.keys(next).length > 0) {
      setErrors(next);
      return;
    }

    setErrors({});
    setSaving(true);

    try {
      const dto = await userApi.updateMyProfile({
        name,
        school: form.school.trim(),
        major: form.major.trim(),
        grade: form.grade.trim(),
        bio: form.bio.trim(),
        avatarKey: form.avatarKey,
        avatarUrl: form.avatarUrl ?? "",
      });
      onSaved?.(dto);
    } catch (saveError) {
      const details =
        saveError?.details && typeof saveError.details === "object" ? saveError.details : null;
      const fieldErrors = details
        ? Object.fromEntries(Object.entries(details).filter(([key]) => key in form))
        : {};
      setErrors(
        Object.keys(fieldErrors).length > 0
          ? fieldErrors
          : { form: saveError?.message ?? "保存失败，请稍后再试。" }
      );
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} ariaLabel="编辑个人资料" size="lg" className="profile-edit">
      <form className="profile-edit__form" onSubmit={submit} noValidate>
        <header className="profile-edit__head">
          <h2>编辑资料</h2>
          <p>这些信息会展示在你的个人主页，方便同学了解你。</p>
        </header>

        <div className="profile-edit__avatar">
          <div className="profile-edit__avatar-preview">
            {previewSrc && !previewBroken ? (
              <img
                src={previewSrc}
                alt="当前头像"
                onError={() => setPreviewBroken(true)}
              />
            ) : (
              <Avatar variant={form.avatarKey} name={form.name || "同学"} size={76} />
            )}
          </div>
          <div className="profile-edit__avatar-side">
            <span className="profile-edit__label">头像</span>
            <div className="profile-edit__avatar-options">
              {AVATAR_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`profile-edit__avatar-option ${
                    !form.avatarUrl && form.avatarKey === key ? "is-active" : ""
                  }`}
                  onClick={() => {
                    update("avatarKey", key);
                    update("avatarUrl", null);
                  }}
                  aria-label={`使用内置头像 ${key}`}
                  aria-pressed={!form.avatarUrl && form.avatarKey === key}
                >
                  <Avatar variant={key} size={34} decorative />
                  {!form.avatarUrl && form.avatarKey === key && (
                    <span className="profile-edit__avatar-check">
                      <Check size={11} strokeWidth={3} />
                    </span>
                  )}
                </button>
              ))}
              <button
                type="button"
                className="profile-edit__avatar-upload"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? <Loader2 size={15} className="profile-loading__spin" /> : <Upload size={15} />}
                {uploading ? "上传中…" : "上传图片"}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                hidden
                onChange={pickFile}
              />
            </div>
            <span className="profile-edit__hint">
              <Camera size={12} />
              支持 JPG / PNG / WebP，单张不超过 5MB
            </span>
          </div>
        </div>

        <div className="profile-edit__grid">
          <div className={`field ${errors.name ? "has-error" : ""}`}>
            <label htmlFor="profile-name">昵称</label>
            <div className="input-wrap">
              <input
                id="profile-name"
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                placeholder="同学们怎么称呼你"
                maxLength={30}
                aria-invalid={Boolean(errors.name)}
              />
            </div>
            {errors.name && (
              <span className="field-error">
                <AlertCircle size={13} />
                {errors.name}
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="profile-grade">年级</label>
            <div className="input-wrap">
              <input
                id="profile-grade"
                value={form.grade}
                onChange={(event) => update("grade", event.target.value)}
                placeholder="例如：大三"
                maxLength={20}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="profile-school">学校</label>
            <div className="input-wrap">
              <input
                id="profile-school"
                value={form.school}
                onChange={(event) => update("school", event.target.value)}
                placeholder="例如：示例大学"
                maxLength={40}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="profile-major">专业</label>
            <div className="input-wrap">
              <input
                id="profile-major"
                value={form.major}
                onChange={(event) => update("major", event.target.value)}
                placeholder="例如：软件工程"
                maxLength={40}
              />
            </div>
          </div>
        </div>

        <div className={`field ${errors.bio ? "has-error" : ""}`}>
          <label htmlFor="profile-bio">个人简介</label>
          <textarea
            id="profile-bio"
            className="textarea"
            value={form.bio}
            onChange={(event) => update("bio", event.target.value)}
            placeholder="介绍一下你擅长的技能、想找什么样的伙伴"
            rows={4}
            maxLength={300}
            aria-invalid={Boolean(errors.bio)}
          />
          <span className="profile-edit__counter">{form.bio.length} / 300</span>
          {errors.bio && (
            <span className="field-error">
              <AlertCircle size={13} />
              {errors.bio}
            </span>
          )}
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
          <button type="submit" className="btn btn--primary btn--md" disabled={saving || uploading}>
            {saving ? (
              <>
                <span className="spinner" aria-hidden="true" />
                正在保存…
              </>
            ) : (
              "保存资料"
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
