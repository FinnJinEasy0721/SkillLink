import { addDaysIso, addHoursIso } from "../utils/time.js";

/**
 * 演示种子数据。
 *
 * 口径说明：
 * - 技能、需求、分类、用户与 docs/api/mock-data.json 完全对齐，保证联调时页面文案一致；
 * - categories.skillCount、demands.applicantCount 是缓存统计字段（种子沿用演示口径，
 *   新增/删除技能或申请时做增量更新）；
 * - users.password 只在种子阶段存在，初始化时会被 bcrypt 哈希后替换为 passwordHash。
 */
export function buildSeedData() {
  const now = Date.now();
  const at = (offsetMs) => new Date(now + offsetMs).toISOString();
  const hoursAgo = (hours) => new Date(now - hours * 60 * 60 * 1000).toISOString();
  const daysAgo = (days) => new Date(now - days * 24 * 60 * 60 * 1000).toISOString();

  const demoPassword = "123456";

  const users = [
    { id: "user_student001", account: "student001", password: demoPassword, status: "ACTIVE" },
    { id: "user_mia", account: "mia", password: demoPassword, status: "ACTIVE" },
    { id: "user_ajie", account: "ajie", password: demoPassword, status: "ACTIVE" },
    { id: "user_zhou", account: "zhou", password: demoPassword, status: "ACTIVE" },
    { id: "user_chen", account: "chen", password: demoPassword, status: "ACTIVE" },
    { id: "user_suda", account: "suda", password: demoPassword, status: "ACTIVE" },
    { id: "user_man", account: "man", password: demoPassword, status: "ACTIVE" },
  ].map((user, index) => ({
    ...user,
    lastLoginAt: index === 0 ? hoursAgo(2) : null,
    createdAt: daysAgo(120 - index * 7),
    updatedAt: daysAgo(3),
    deletedAt: null,
  }));

  const userProfiles = [
    {
      userId: "user_student001",
      name: "小林同学",
      avatarKey: "lin",
      avatarUrl: null,
      school: "示例大学",
      major: "计算机专业",
      grade: "大三",
      bio: "喜欢做游戏原型，正在寻找可以长期组队的伙伴。",
    },
    {
      userId: "user_mia",
      name: "Mia",
      avatarKey: "mia",
      avatarUrl: null,
      school: "示例大学",
      major: "数字媒体",
      grade: "大二",
      bio: "移动端 UI 设计与可交互原型。",
    },
    {
      userId: "user_ajie",
      name: "阿杰",
      avatarKey: "ajie",
      avatarUrl: null,
      school: "示例大学",
      major: "艺术设计",
      grade: "大三",
      bio: "低多边形场景与产品级渲染。",
    },
    {
      userId: "user_zhou",
      name: "小周",
      avatarKey: "zhou",
      avatarUrl: null,
      school: "示例大学",
      major: "新闻传播",
      grade: "大二",
      bio: "校园纪录短片与活动宣传片剪辑。",
    },
    {
      userId: "user_chen",
      name: "陈屿",
      avatarKey: "chen",
      avatarUrl: null,
      school: "示例大学",
      major: "计算机专业",
      grade: "研一",
      bio: "在做校园题材的解谜游戏，负责程序与关卡。",
    },
    {
      userId: "user_suda",
      name: "苏打",
      avatarKey: "suda",
      avatarUrl: null,
      school: "示例大学",
      major: "视觉传达",
      grade: "大三",
      bio: "PS 海报与视觉排版，想入门 Blender。",
    },
    {
      userId: "user_man",
      name: "林小满",
      avatarKey: "man",
      avatarUrl: null,
      school: "示例大学",
      major: "市场营销",
      grade: "大二",
      bio: "课程答辩 PPT 需要视觉优化。",
    },
  ].map((profile) => ({
    ...profile,
    profileVisibility: "PUBLIC",
    contactVisibility: "IN_APP",
    updatedAt: daysAgo(3),
  }));

  const campusVerifications = [
    { userId: "user_student001", status: "VERIFIED", schoolEmail: "student001@example.edu" },
    { userId: "user_mia", status: "VERIFIED", schoolEmail: "mia@example.edu" },
    { userId: "user_ajie", status: "VERIFIED", schoolEmail: "ajie@example.edu" },
    { userId: "user_zhou", status: "UNVERIFIED", schoolEmail: null },
    { userId: "user_chen", status: "VERIFIED", schoolEmail: "chen@example.edu" },
    { userId: "user_suda", status: "VERIFIED", schoolEmail: "suda@example.edu" },
    { userId: "user_man", status: "PENDING", schoolEmail: "man@example.edu" },
  ].map((item, index) => ({
    id: `verify_${item.userId.replace("user_", "")}`,
    userId: item.userId,
    method: "EMAIL",
    schoolEmail: item.schoolEmail,
    evidenceUrl: null,
    status: item.status,
    rejectReason: null,
    reviewedBy: item.status === "PENDING" ? null : "user_student001",
    reviewedAt: item.status === "PENDING" ? null : daysAgo(60 - index),
    createdAt: daysAgo(90 - index),
  }));

  const categories = [
    { code: "development", name: "编程开发", iconKey: "Code2", themeKey: "blue", sortOrder: 10, skillCount: 48 },
    { code: "design", name: "平面设计", iconKey: "PenTool", themeKey: "violet", sortOrder: 20, skillCount: 36 },
    { code: "modeling", name: "3D 建模", iconKey: "Box", themeKey: "amber", sortOrder: 30, skillCount: 22 },
    { code: "video", name: "视频创作", iconKey: "Clapperboard", themeKey: "rose", sortOrder: 40, skillCount: 31 },
    { code: "tutoring", name: "学习辅导", iconKey: "GraduationCap", themeKey: "green", sortOrder: 50, skillCount: 27 },
    { code: "other", name: "其他技能", iconKey: "Shapes", themeKey: "slate", sortOrder: 60, skillCount: 19 },
  ].map((category) => ({
    id: `cat_${category.code}`,
    ...category,
    isActive: true,
    createdAt: daysAgo(180),
    updatedAt: daysAgo(10),
  }));

  const categoryIdByCode = Object.fromEntries(categories.map((item) => [item.code, item.id]));

  const skills = [
    {
      id: "skill_lin_unity",
      userId: "user_student001",
      categoryId: categoryIdByCode.development,
      title: "Unity 游戏开发",
      description: "熟悉 Unity 基础开发，正在寻找志同道合的游戏开发伙伴。",
      longDescription:
        "我主要做 2D / 3D 游戏原型开发，熟悉 Unity 场景搭建、角色控制与基础 UI 交互。最近在准备一个校园题材的小游戏，希望认识擅长美术、剧情或音效的同学，一起把想法做成可以玩的作品。",
      availabilityStatus: "AVAILABLE",
      availabilityNote: "周三晚、周末全天",
      responseTime: "通常 2 小时内回复",
      ratingAvg: 4.9,
      ratingCount: 23,
      collabCount: 12,
      isRecommended: true,
      recommendedOrder: 1,
      createdAt: daysAgo(30),
    },
    {
      id: "skill_mia_ui",
      userId: "user_mia",
      categoryId: categoryIdByCode.design,
      title: "UI 界面设计",
      description: "擅长移动端 UI 设计与 Figma 原型制作。",
      longDescription:
        "喜欢把复杂的信息整理成清晰、好用的界面。可以一起做 App 界面、活动视觉和可交互原型，也乐于和开发同学配合，把设计稿真正落地。",
      availabilityStatus: "AVAILABLE",
      availabilityNote: "工作日晚间",
      responseTime: "通常 1 小时内回复",
      ratingAvg: 5.0,
      ratingCount: 31,
      collabCount: 18,
      isRecommended: true,
      recommendedOrder: 2,
      createdAt: daysAgo(26),
    },
    {
      id: "skill_ajie_blender",
      userId: "user_ajie",
      categoryId: categoryIdByCode.modeling,
      title: "Blender 3D 建模",
      description: "可以进行基础建模、材质制作与场景搭建。",
      longDescription:
        "擅长低多边形场景和产品级渲染，熟悉材质、灯光与基础动画。想找一起做独立游戏或短片的朋友，也可以交换 PS 视觉设计技能。",
      availabilityStatus: "LOOKING",
      availabilityNote: "周二、周四下午",
      responseTime: "通常半天内回复",
      ratingAvg: 4.8,
      ratingCount: 17,
      collabCount: 8,
      isRecommended: true,
      recommendedOrder: 3,
      createdAt: daysAgo(22),
    },
    {
      id: "skill_zhou_video",
      userId: "user_zhou",
      categoryId: categoryIdByCode.video,
      title: "视频剪辑",
      description: "熟悉 Premiere 和 After Effects，能够完成视频后期制作。",
      longDescription:
        "做过校园活动纪录、社团招新和课程展示视频，熟悉节奏剪辑、字幕包装和基础动效。希望找到愿意一起拍校园故事的小伙伴。",
      availabilityStatus: "AVAILABLE",
      availabilityNote: "周末可线下拍摄",
      responseTime: "通常 3 小时内回复",
      ratingAvg: 4.9,
      ratingCount: 19,
      collabCount: 15,
      isRecommended: true,
      recommendedOrder: 4,
      createdAt: daysAgo(18),
    },
  ].map((skill) => ({
    ...skill,
    isVisible: true,
    updatedAt: daysAgo(2),
    deletedAt: null,
  }));

  const skillTags = [
    ["Unity", ["skill_lin_unity"]],
    ["C#", ["skill_lin_unity"]],
    ["游戏开发", ["skill_lin_unity"]],
    ["UI设计", ["skill_mia_ui"]],
    ["Figma", ["skill_mia_ui"]],
    ["移动端", ["skill_mia_ui"]],
    ["Blender", ["skill_ajie_blender"]],
    ["3D建模", ["skill_ajie_blender"]],
    ["场景设计", ["skill_ajie_blender"]],
    ["PR", ["skill_zhou_video"]],
    ["AE", ["skill_zhou_video"]],
    ["视频剪辑", ["skill_zhou_video"]],
  ].map(([name, skillIds], index) => ({
    tag: {
      id: `tag_${index + 1}`,
      name,
      normalizedName: name.toLowerCase().replace(/\s+/g, ""),
      createdAt: daysAgo(180),
    },
    skillIds,
  }));

  const normalizedSkillTags = skillTags.map((item) => item.tag);
  const skillTagLinks = skillTags.flatMap((item) =>
    item.skillIds.map((skillId) => ({ skillId, tagId: item.tag.id }))
  );

  const worksBySkill = {
    skill_lin_unity: ["2D 平台跳跃 Demo", "校园跑酷原型", "Unity UI 组件库"],
    skill_mia_ui: ["校园二手交易 App", "音乐社区小程序", "社团活动视觉系统"],
    skill_ajie_blender: ["低多边形校园场景", "桌面静物渲染", "独立游戏概念图"],
    skill_zhou_video: ["校园音乐节纪录短片", "社团招新宣传片", "课程汇报动效包装"],
  };

  const skillWorks = Object.entries(worksBySkill).flatMap(([skillId, titles]) =>
    titles.map((title, index) => ({
      id: `work_${skillId.replace("skill_", "")}_${index + 1}`,
      skillId,
      title,
      description: null,
      url: null,
      coverUrl: null,
      sortOrder: (index + 1) * 10,
      createdAt: daysAgo(40 - index),
    }))
  );

  /**
   * 需求大厅只保留技能交换 / 技能求助。
   * 项目组队已独立到 projects 集合（下面 project_campus_puzzle 等）。
   */
  const demands = [
    {
      id: "demand_blender_exchange",
      publisherId: "user_suda",
      categoryId: categoryIdByCode.modeling,
      type: "SKILL_EXCHANGE",
      status: "RECRUITING",
      title: "寻找 Blender 建模教学伙伴",
      description: "希望学习 Blender 基础建模，可以提供 PS 技能作为交换。",
      longDescription:
        "我有比较丰富的 PS 海报和视觉排版经验，想系统入门 Blender 的基础建模与材质。希望用 4 次一对一的 PS 教学，交换 4 次 Blender 入门指导，线上或校内都可以。",
      rewardText: "PS 技能交换",
      budgetFen: null,
      deadlineAt: addDaysIso(21, now),
      memberSummary: "1 对 1 交换",
      applicantCount: 3,
      viewCount: 41,
      createdAt: hoursAgo(5),
    },
    {
      id: "demand_ppt_design",
      publisherId: "user_man",
      categoryId: categoryIdByCode.design,
      type: "SKILL_HELP",
      status: "RECRUITING",
      title: "寻找 PPT 美化合作伙伴",
      description: "需要帮助优化课程展示 PPT 的视觉排版和整体设计。",
      longDescription:
        "下周有一场课程项目答辩，现有 18 页内容需要统一视觉风格、优化版式和图表呈现。希望找一位擅长 PPT 排版的同学，时间比较紧，可以按页付费或请你喝一周咖啡。",
      rewardText: "¥300 / 可协商",
      budgetFen: 30000,
      deadlineAt: addDaysIso(3, now),
      memberSummary: "18 页 · 3 天",
      applicantCount: 9,
      viewCount: 120,
      createdAt: hoursAgo(18),
    },
  ].map((demand) => ({
    ...demand,
    visibility: "PUBLIC",
    contactPreference: "IN_APP",
    publishedAt: demand.createdAt,
    closedAt: null,
    completedAt: null,
    updatedAt: demand.createdAt,
    deletedAt: null,
  }));

  const requirementTexts = {
    demand_blender_exchange: ["Blender 基础建模", "有耐心、可线上沟通", "每周 1–2 次"],
    demand_ppt_design: ["熟悉 PPT 版式设计", "能做图表美化", "可接受 3 天内交付"],
  };

  const demandRequirements = Object.entries(requirementTexts).flatMap(([demandId, contents]) =>
    contents.map((content, index) => ({
      id: `requirement_${demandId.replace("demand_", "")}_${index + 1}`,
      demandId,
      content,
      sortOrder: (index + 1) * 10,
    }))
  );

  const projects = [
    {
      id: "project_campus_puzzle",
      ownerId: "user_chen",
      categoryId: categoryIdByCode.development,
      title: "校园解谜游戏《回声走廊》",
      description: "以校园生活为背景的轻量解谜游戏，正在补位程序与音效。",
      longDescription:
        "项目从校园真实场景取材，计划做 6 个关卡的可玩 Demo，已有一个关卡可试玩。团队目前 3 人，希望补充 Unity 程序与音效各一名。",
      coverUrl: null,
      status: "RECRUITING",
      memberLimit: 5,
      startAt: daysAgo(30),
      endAt: addDaysIso(45, now),
      createdAt: daysAgo(30),
    },
    {
      id: "project_skill_exchange_week",
      ownerId: "user_student001",
      categoryId: categoryIdByCode.other,
      title: "校园技能交换周",
      description: "一周内完成两次一对一技能交换的活动企划。",
      longDescription:
        "把技能交换做成可复用的活动模板：报名、配对、两次教学、互评。目前已完成第一期。",
      coverUrl: null,
      status: "IN_PROGRESS",
      memberLimit: 6,
      startAt: daysAgo(10),
      endAt: addDaysIso(10, now),
      createdAt: daysAgo(12),
    },
  ].map((project) => ({
    ...project,
    updatedAt: daysAgo(1),
    deletedAt: null,
  }));

  const projectRoles = [
    {
      id: "role_campus_unity",
      projectId: "project_campus_puzzle",
      name: "Unity 程序",
      description: "负责交互与关卡逻辑，每周 6-8 小时。",
      headcount: 1,
      filledCount: 0,
      sortOrder: 10,
    },
    {
      id: "role_campus_audio",
      projectId: "project_campus_puzzle",
      name: "音效设计",
      description: "负责环境音与交互音效。",
      headcount: 1,
      filledCount: 0,
      sortOrder: 20,
    },
    {
      id: "role_exchange_host",
      projectId: "project_skill_exchange_week",
      name: "活动主持",
      description: "组织配对与复盘。",
      headcount: 1,
      filledCount: 1,
      sortOrder: 10,
    },
  ];

  const projectMembers = [
    { projectId: "project_campus_puzzle", userId: "user_chen", roleId: null, status: "ACTIVE", joinedAt: daysAgo(30) },
    { projectId: "project_campus_puzzle", userId: "user_mia", roleId: null, status: "ACTIVE", joinedAt: daysAgo(25) },
    { projectId: "project_campus_puzzle", userId: "user_ajie", roleId: null, status: "ACTIVE", joinedAt: daysAgo(20) },
    { projectId: "project_skill_exchange_week", userId: "user_student001", roleId: null, status: "ACTIVE", joinedAt: daysAgo(12) },
    { projectId: "project_skill_exchange_week", userId: "user_suda", roleId: "role_exchange_host", status: "ACTIVE", joinedAt: daysAgo(9) },
  ];

  const conversations = [
    {
      id: "conversation_chen_unity",
      contextType: "PROJECT",
      contextId: "project_campus_puzzle",
      lastMessageAt: hoursAgo(1),
      createdAt: hoursAgo(2),
      cooperationStatus: "PENDING",
      cooperationInitiatorId: "user_chen",
      cooperationConfirmedAt: null,
      cooperationCancelledAt: null,
      cooperationUpdatedAt: hoursAgo(2),
      cooperationUpdatedBy: "user_chen",
    },
  ];

  const conversationMembers = [
    {
      conversationId: "conversation_chen_unity",
      userId: "user_student001",
      lastReadMessageId: "message_chen_1",
      unreadCount: 1,
      joinedAt: hoursAgo(2),
    },
    {
      conversationId: "conversation_chen_unity",
      userId: "user_chen",
      lastReadMessageId: "message_chen_1",
      unreadCount: 1,
      joinedAt: hoursAgo(2),
    },
  ];

  const messages = [
    {
      id: "message_chen_1",
      conversationId: "conversation_chen_unity",
      senderId: "user_chen",
      type: "TEXT",
      content: "你好，看到你的 Unity 技能，我们项目还缺一名程序，有兴趣聊聊吗？",
      attachmentId: null,
      createdAt: hoursAgo(2),
      deletedAt: null,
    },
    {
      id: "message_chen_2",
      conversationId: "conversation_chen_unity",
      senderId: "user_student001",
      type: "TEXT",
      content: "有兴趣！你们目前做到哪一步了？",
      attachmentId: null,
      createdAt: hoursAgo(1.5),
      deletedAt: null,
    },
    {
      id: "message_chen_3",
      conversationId: "conversation_chen_unity",
      senderId: "user_chen",
      type: "TEXT",
      content: "第一个关卡可试玩了，我把需求和分工发你，方便的话周末开个短会。",
      attachmentId: null,
      createdAt: hoursAgo(1),
      deletedAt: null,
    },
  ];

  const favorites = [
    {
      id: "favorite_demo_skill",
      userId: "user_student001",
      targetType: "SKILL",
      targetId: "skill_mia_ui",
      createdAt: daysAgo(2),
    },
    {
      id: "favorite_demo_project",
      userId: "user_student001",
      targetType: "PROJECT",
      targetId: "project_campus_puzzle",
      createdAt: daysAgo(1),
    },
  ];

  const reviews = [
    {
      id: "review_demo_1",
      targetType: "PROJECT",
      targetId: "project_campus_puzzle",
      reviewerId: "user_mia",
      revieweeId: "user_chen",
      rating: 5,
      content: "沟通顺畅，需求描述清楚，交付节奏也很稳。",
      status: "VISIBLE",
      createdAt: daysAgo(6),
    },
    {
      id: "review_demo_2",
      targetType: "PROJECT",
      targetId: "project_campus_puzzle",
      reviewerId: "user_student001",
      revieweeId: "user_mia",
      rating: 5,
      content: "设计稿完成度很高，配合开发时响应很快。",
      status: "VISIBLE",
      createdAt: daysAgo(5),
    },
  ];

  const notifications = [
    {
      id: "notification_demo_1",
      userId: "user_student001",
      type: "DEMAND_APPLICATION",
      title: "陈屿回复了你的咨询",
      body: "第一个关卡可试玩了，方便的话周末开个短会。",
      linkUrl: "/messages/conversation_chen_unity",
      isRead: false,
      readAt: null,
      createdAt: hoursAgo(1),
    },
    {
      id: "notification_demo_2",
      userId: "user_student001",
      type: "SYSTEM",
      title: "校园认证已通过",
      body: "你的校园邮箱认证已通过，现在可以发起合作了。",
      linkUrl: "/",
      isRead: true,
      readAt: daysAgo(2),
      createdAt: daysAgo(3),
    },
  ];

  return {
    users,
    userProfiles,
    campusVerifications,
    categories,
    skills,
    skillTags: normalizedSkillTags,
    skillTagLinks,
    skillWorks,
    demands,
    demandRequirements,
    demandApplications: [],
    projects,
    projectRoles,
    projectMembers,
    projectApplications: [],
    conversations,
    conversationMembers,
    messages,
    favorites,
    reviews,
    notifications,
    attachments: [],
    reports: [],
    userBans: [],
    tokenRevocations: [],
    _generatedAt: at(0),
  };
}

export default buildSeedData;
