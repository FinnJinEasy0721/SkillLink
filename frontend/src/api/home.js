import http from "./http.js";

/** 首页聚合：{ stats, categories, recommendedSkills, latestDemands } */
export function getHome() {
  return http.get("/home");
}

export default { getHome };
