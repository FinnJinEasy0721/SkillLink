import { Router } from "express";
import { success } from "../utils/respond.js";
import { nowIso } from "../utils/time.js";

import { createAuthRouter } from "./auth.routes.js";
import { createHomeRouter } from "./home.routes.js";
import { createCategoryRouter } from "./category.routes.js";
import { createSkillRouter } from "./skill.routes.js";
import { createDemandRouter, createApplicationRouter } from "./demand.routes.js";
import { createSearchRouter } from "./search.routes.js";
import { createFavoriteRouter } from "./favorite.routes.js";
import { createConversationRouter } from "./conversation.routes.js";
import { createProjectRouter, createProjectApplicationRouter } from "./project.routes.js";
import { createNotificationRouter } from "./notification.routes.js";
import { createUserRouter } from "./user.routes.js";
import { createReviewRouter } from "./review.routes.js";
import { createUploadRouter } from "./upload.routes.js";
import { createMeRouter } from "./me.routes.js";
import { createAdminRouter } from "./admin.routes.js";

/**
 * /api 路由汇总。
 * 每个资源一个子路由，鉴权中间件由参数注入，路由层不关心实现。
 */
export function createApiRouter({ controllers, middlewares }) {
  const { authenticate, optionalAuth, authenticateAdmin, loginRateLimiter, registerRateLimiter } =
    middlewares;
  const api = Router();

  api.get("/health", (req, res) => {
    success(res, { status: "ok", time: nowIso(), uptimeSeconds: Math.round(process.uptime()) });
  });

  api.use("/auth", createAuthRouter({
    authController: controllers.auth,
    authenticate,
    loginRateLimiter,
    registerRateLimiter,
  }));
  api.use("/home", createHomeRouter({ homeController: controllers.home }));
  api.use("/categories", createCategoryRouter({ categoryController: controllers.category }));
  api.use("/skills", createSkillRouter({ skillController: controllers.skill, authenticate }));
  api.use("/demands", createDemandRouter({ demandController: controllers.demand, authenticate, optionalAuth }));
  api.use("/applications", createApplicationRouter({ demandController: controllers.demand, authenticate }));
  api.use("/search", createSearchRouter({ searchController: controllers.search }));
  api.use("/favorites", createFavoriteRouter({ favoriteController: controllers.favorite, authenticate }));
  api.use("/conversations", createConversationRouter({
    conversationController: controllers.conversation,
    authenticate,
  }));
  api.use("/projects", createProjectRouter({
    projectController: controllers.project,
    authenticate,
    optionalAuth,
  }));
  api.use("/project-applications", createProjectApplicationRouter({
    projectController: controllers.project,
    authenticate,
  }));
  api.use("/notifications", createNotificationRouter({
    notificationController: controllers.notification,
    authenticate,
  }));
  api.use("/users", createUserRouter({ userController: controllers.user }));
  api.use("/reviews", createReviewRouter({ reviewController: controllers.review, authenticate }));
  api.use("/uploads", createUploadRouter({ uploadController: controllers.upload, authenticate }));
  api.use("/me", createMeRouter({
    userController: controllers.user,
    favoriteController: controllers.favorite,
    demandController: controllers.demand,
    reviewController: controllers.review,
    authenticate,
  }));
  api.use("/admin", createAdminRouter({
    adminController: controllers.admin,
    authenticateAdmin,
    loginRateLimiter,
  }));

  return api;
}

export default createApiRouter;
