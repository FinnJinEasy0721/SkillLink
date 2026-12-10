import { createDatabase } from "./db/database.js";
import { AdminRepository, AdminLogRepository } from "./models/admin.repository.js";
import {
  UserRepository,
  UserProfileRepository,
  CampusVerificationRepository,
  TokenRevocationRepository,
} from "./models/user.repository.js";
import { CategoryRepository } from "./models/category.repository.js";
import {
  SkillRepository,
  SkillTagRepository,
  SkillTagLinkRepository,
  SkillWorkRepository,
} from "./models/skill.repository.js";
import {
  DemandRepository,
  DemandRequirementRepository,
  DemandApplicationRepository,
} from "./models/demand.repository.js";
import {
  ProjectRepository,
  ProjectRoleRepository,
  ProjectMemberRepository,
  ProjectApplicationRepository,
} from "./models/project.repository.js";
import {
  ConversationRepository,
  ConversationMemberRepository,
  MessageRepository,
} from "./models/conversation.repository.js";
import { FavoriteRepository, ReviewRepository } from "./models/interaction.repository.js";
import { NotificationRepository } from "./models/notification.repository.js";
import { AttachmentRepository } from "./models/attachment.repository.js";
import { ReportRepository } from "./models/report.repository.js";
import { BanRepository } from "./models/ban.repository.js";

import { createReadModel } from "./services/readModel.service.js";
import { createAuthService } from "./services/auth.service.js";
import { createCategoryService } from "./services/category.service.js";
import { createSkillService } from "./services/skill.service.js";
import { createDemandService } from "./services/demand.service.js";
import { createSearchService } from "./services/search.service.js";
import { createFavoriteService } from "./services/favorite.service.js";
import { createConversationService } from "./services/conversation.service.js";
import { createProjectService } from "./services/project.service.js";
import { createNotificationService } from "./services/notification.service.js";
import { createReviewService } from "./services/review.service.js";
import { createUploadService } from "./services/upload.service.js";
import { createUserService } from "./services/user.service.js";
import { createHomeService } from "./services/home.service.js";
import { createAdminService } from "./services/admin.service.js";
import { createReportService } from "./services/report.service.js";
import { createBanService } from "./services/ban.service.js";

import { createTokenService } from "./utils/token.js";

/**
 * 依赖注入容器：仓储 -> 读模型 -> 服务。
 * 服务之间只通过构造函数参数依赖，便于替换实现与单元测试。
 */
export function buildRepositories(db) {
  return {
    adminRepository: new AdminRepository(db.store("admins")),
    adminLogRepository: new AdminLogRepository(db.store("adminLogs")),
    userRepository: new UserRepository(db.store("users")),
    profileRepository: new UserProfileRepository(db.store("userProfiles")),
    verificationRepository: new CampusVerificationRepository(db.store("campusVerifications")),
    revocationRepository: new TokenRevocationRepository(db.store("tokenRevocations")),
    categoryRepository: new CategoryRepository(db.store("categories")),
    skillRepository: new SkillRepository(db.store("skills")),
    skillTagRepository: new SkillTagRepository(db.store("skillTags")),
    skillTagLinkRepository: new SkillTagLinkRepository(db.store("skillTagLinks")),
    skillWorkRepository: new SkillWorkRepository(db.store("skillWorks")),
    demandRepository: new DemandRepository(db.store("demands")),
    demandRequirementRepository: new DemandRequirementRepository(db.store("demandRequirements")),
    demandApplicationRepository: new DemandApplicationRepository(db.store("demandApplications")),
    projectRepository: new ProjectRepository(db.store("projects")),
    projectRoleRepository: new ProjectRoleRepository(db.store("projectRoles")),
    projectMemberRepository: new ProjectMemberRepository(db.store("projectMembers")),
    projectApplicationRepository: new ProjectApplicationRepository(db.store("projectApplications")),
    conversationRepository: new ConversationRepository(db.store("conversations")),
    conversationMemberRepository: new ConversationMemberRepository(db.store("conversationMembers")),
    messageRepository: new MessageRepository(db.store("messages")),
    favoriteRepository: new FavoriteRepository(db.store("favorites")),
    reviewRepository: new ReviewRepository(db.store("reviews")),
    notificationRepository: new NotificationRepository(db.store("notifications")),
    attachmentRepository: new AttachmentRepository(db.store("attachments")),
    reportRepository: new ReportRepository(db.store("reports")),
    banRepository: new BanRepository(db.store("userBans")),
  };
}

export function buildServices(repositories) {
  const tokenService = createTokenService();

  const readModel = createReadModel(repositories);
  const categoryService = createCategoryService(repositories);
  const notificationService = createNotificationService(repositories);
  const conversationService = createConversationService({ repositories, notificationService });

  const authService = createAuthService({
    ...repositories,
    tokenService,
  });

  const skillService = createSkillService({ repositories, readModel, categoryService });

  const demandService = createDemandService({
    repositories,
    readModel,
    categoryService,
    notificationService,
    conversationService,
  });

  const projectService = createProjectService({
    repositories,
    readModel,
    categoryService,
    notificationService,
  });

  const searchService = createSearchService({ repositories, readModel });
  const favoriteService = createFavoriteService({ repositories, readModel });
  const reviewService = createReviewService({ repositories, notificationService });
  const userService = createUserService({ repositories, readModel });
  const uploadService = createUploadService(repositories);
  const homeService = createHomeService({ repositories, readModel, categoryService });
  const reportService = createReportService({ repositories, notificationService });
  const banService = createBanService({ repositories, notificationService });
  const adminService = createAdminService({
    repositories,
    tokenService,
    reportService,
    banService,
    notificationService,
  });

  return {
    tokenService,
    authService,
    homeService,
    categoryService,
    skillService,
    demandService,
    projectService,
    searchService,
    favoriteService,
    conversationService,
    notificationService,
    reviewService,
    userService,
    uploadService,
    adminService,
    reportService,
    banService,
  };
}

/** 初始化数据库并组装完整容器。 */
export async function createContainer(options = {}) {
  const db = await createDatabase(options);

  if (options.seed !== false) {
    await db.seed({ force: options.forceSeed === true });
  }

  const repositories = buildRepositories(db);
  const services = buildServices(repositories);

  // 首次启动自动建一个管理员账号；已有管理员时不做任何事
  const adminInit = await services.adminService.ensureDefaultAdmin();

  return { db, repositories, services, adminInit };
}

export default createContainer;
