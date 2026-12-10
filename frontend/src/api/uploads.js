import http from "./http.js";

/** 上传附件（头像 / 作品图 / 消息图片），返回 { id, url, mimeType, sizeBytes }。 */
export function uploadFile(file) {
  const form = new FormData();
  form.append("file", file);
  return http.upload("/uploads", form);
}

export default { uploadFile };
