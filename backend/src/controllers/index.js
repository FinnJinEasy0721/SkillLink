import { createAuthController } from "./auth.controller.js";
import { createHomeController } from "./home.controller.js";
import { createCategoryController } from "./category.controller.js";
import { createSkillController } from "./skill.controller.js";
import { createDemandController } from "./demand.controller.js";
import { createSearchController } from "./search.controller.js";
import { createFavoriteController } from "./favorite.controller.js";
import { createConversationController } from "./conversation.controller.js";
import { createProjectController } from "./project.controller.js";
import { createNotificationController } from "./notification.controller.js";
import { createReviewController } from "./review.controller.js";
import { createUserController } from "./user.controller.js";
import { createUploadController } from "./upload.controller.js";
import { createAdminController } from "./admin.controller.js";
import { createReportController } from "./report.controller.js";
import { createBanController } from "./ban.controller.js";

/** controller 装配点：服务注入后返回按资源分组的方法集合。 */
export function createControllers(services) {
  return {
    auth: createAuthController(services),
    home: createHomeController(services),
    category: createCategoryController(services),
    skill: createSkillController(services),
    demand: createDemandController(services),
    search: createSearchController(services),
    favorite: createFavoriteController(services),
    conversation: createConversationController(services),
    project: createProjectController(services),
    notification: createNotificationController(services),
    review: createReviewController(services),
    user: createUserController(services),
    upload: createUploadController(services),
    admin: createAdminController(services),
    report: createReportController(services),
    ban: createBanController(services),
  };
}

export default createControllers;
