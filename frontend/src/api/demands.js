import http, { toQuery } from "./http.js";

export function listDemands({
  type,
  status,
  categoryCode,
  q,
  publisherId,
  page = 1,
  pageSize = 12,
} = {}) {
  return http.get(
    `/demands${toQuery({ type, status, categoryCode, q, publisherId, page, pageSize })}`,
    { auth: false }
  );
}

export function getDemand(id) {
  return http.get(`/demands/${encodeURIComponent(id)}`, { auth: false });
}

/** 响应需求：提交申请说明与可投入时间。 */
export function applyToDemand(id, { message, availableTime } = {}) {
  return http.post(`/demands/${encodeURIComponent(id)}/applications`, { message, availableTime });
}

export function listDemandApplications(id) {
  return http.get(`/demands/${encodeURIComponent(id)}/applications`);
}

export function reviewApplication(applicationId, action) {
  return http.patch(`/applications/${encodeURIComponent(applicationId)}`, { action });
}

export function withdrawApplication(applicationId) {
  return http.delete(`/applications/${encodeURIComponent(applicationId)}`);
}

export function createDemand(payload) {
  return http.post("/demands", payload);
}

export function updateDemand(id, payload) {
  return http.patch(`/demands/${encodeURIComponent(id)}`, payload);
}

export function publishDemand(id) {
  return http.post(`/demands/${encodeURIComponent(id)}/publish`, {});
}

export function closeDemand(id) {
  return http.post(`/demands/${encodeURIComponent(id)}/close`, {});
}

export function completeDemand(id) {
  return http.post(`/demands/${encodeURIComponent(id)}/complete`, {});
}

export function confirmDemand(id) {
  return http.post(`/demands/${encodeURIComponent(id)}/confirm`, {});
}

export default {
  listDemands,
  getDemand,
  applyToDemand,
  listDemandApplications,
  reviewApplication,
  withdrawApplication,
  createDemand,
  updateDemand,
  publishDemand,
  closeDemand,
  completeDemand,
  confirmDemand,
};
