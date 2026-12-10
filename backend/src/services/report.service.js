import {
  ReportTargetType,
  ReportStatus,
  ReportAction,
  ENUM_VALUES,
  NotificationType,
} from "../config/enums.js";
import ApiError from "../utils/ApiError.js";
import { assert, assertLength, assertOneOf, assertTruthy } from "../utils/validate.js";
import { asText } from "../utils/text.js";
import { nowIso, toIso } from "../utils/time.js";
import { paginate } from "../utils/pagination.js";
import { toReport, toMineReport } from "../mappers/report.mapper.js";

/**
 * 举报服务。
 *
 * 用户端：提交举报、查看自己的举报。
 * 管理端：列表 / 详情 / 处理状态流转 / 下架被举报内容。
 *
 * 设计要点：举报落库时保存目标标题与归属账号的快照，即使目标后来被删除，
 * 后台仍能看到「当初举报的是什么」。目标是否仍存在由 service 读时判断。
 */
export function createReportService({ repositories, notificationService }) {
  const {
    reportRepository,
    userRepository,
    profileRepository,
    skillRepository,
    demandRepository,
    projectRepository,
    reviewRepository,
    messageRepository,
    adminLogRepository,
  } = repositories;

  async function writeLog({ action, admin, targetType, targetId, targetLabel, detail, ip }) {
    return adminLogRepository.insert({
      adminId: admin?.id ?? null,
      adminAccount: admin?.account ?? null,
      action,
      targetType: targetType ?? null,
      targetId: targetId ?? null,
      targetLabel: targetLabel ?? null,
      detail: detail ?? null,
      ip: ip ?? null,
      createdAt: nowIso(),
    });
  }

  async function accountOf(userId) {
    if (!userId) return null;
    const user = await userRepository.findById(userId);
    if (!user) return null;
    const profile = await profileRepository.findByUserId(userId);
    return { account: user.account, name: profile?.name ?? user.account };
  }

  /** 解析举报对象：校验存在性 + 生成快照。返回 null 表示对象已不存在。 */
  async function resolveTarget(targetType, targetId) {
    if (targetType === ReportTargetType.USER || targetType === ReportTargetType.PROFILE) {
      const user = await userRepository.findById(targetId);
      if (!user || user.deletedAt) return null;
      const profile = await profileRepository.findByUserId(targetId);
      return {
        ownerId: user.id,
        ownerAccount: user.account,
        ownerName: profile?.name ?? user.account,
        title: targetType === ReportTargetType.PROFILE ? `${profile?.name ?? user.account} 的主页资料` : `@${user.account}`,
        link: `/users/${targetId}`,
      };
    }

    if (targetType === ReportTargetType.SKILL) {
      const skill = await skillRepository.findById(targetId);
      if (!skill || skill.deletedAt) return null;
      return {
        ownerId: skill.userId,
        title: skill.title ?? "(未命名技能)",
        link: `/skills`,
      };
    }

    if (targetType === ReportTargetType.DEMAND) {
      const demand = await demandRepository.findById(targetId);
      if (!demand || demand.deletedAt) return null;
      return {
        ownerId: demand.publisherId,
        title: demand.title ?? "(未命名需求)",
        link: `/demands`,
      };
    }

    if (targetType === ReportTargetType.PROJECT) {
      const project = await projectRepository.findById(targetId);
      if (!project || project.deletedAt) return null;
      return {
        ownerId: project.ownerId,
        title: project.title ?? "(未命名项目)",
        link: `/projects/${targetId}`,
      };
    }

    if (targetType === ReportTargetType.REVIEW) {
      const review = await reviewRepository.findById(targetId);
      if (!review || review.deletedAt || review.status === "HIDDEN") return null;
      const text = asText(review.content).slice(0, 40);
      return {
        ownerId: review.reviewerId,
        title: text ? `评价：${text}` : `评价：${review.rating} 星`,
        link: `/users/${review.revieweeId}?tab=reviews`,
      };
    }

    if (targetType === ReportTargetType.MESSAGE) {
      const message = await messageRepository.findById(targetId);
      if (!message || message.deletedAt) return null;
      const text = asText(message.content).slice(0, 40);
      return {
        ownerId: message.senderId,
        title: text ? `私信：${text}` : "私信附件",
        link: message.conversationId ? `/messages/${message.conversationId}` : "/messages",
      };
    }

    return null;
  }

  /** 组装后台视图所需的账号信息。 */
  async function decorate(row) {
    const [reporter, owner] = await Promise.all([
      accountOf(row.reporterId),
      accountOf(row.targetOwnerId),
    ]);
    const target = await resolveTarget(row.targetType, row.targetId);
    return {
      ...row,
      reporterAccount: reporter?.account ?? null,
      reporterName: reporter?.name ?? null,
      targetOwnerAccount: owner?.account ?? null,
      targetOwnerName: owner?.name ?? null,
      targetRemoved: !target,
    };
  }

  async function create(reporterId, payload = {}) {
    const targetType = asText(payload.targetType).toUpperCase();
    const targetId = asText(payload.targetId);
    const reasonsInput = Array.isArray(payload.reasons)
      ? payload.reasons
      : payload.reason
        ? [payload.reason]
        : [];
    const reasons = [...new Set(reasonsInput.map((item) => asText(item).toUpperCase()).filter(Boolean))];
    const detail = asText(payload.detail).trim();

    assertOneOf(targetType, ENUM_VALUES.reportTargetType, "targetType", "举报对象类型不正确");
    assertTruthy(targetId, "targetId", "请选择要举报的对象");
    assert(reasons.length > 0, "请至少选择一个举报理由", { reasons: "至少选择一项" });
    assert(reasons.length <= 3, "最多选择 3 个举报理由", { reasons: "最多 3 项" });
    for (const reason of reasons) {
      assertOneOf(reason, ENUM_VALUES.reportReason, "reasons", "举报理由不正确");
    }
    assertLength(detail, { field: "detail", max: 500, message: "补充说明不能超过 500 字" });

    const target = await resolveTarget(targetType, targetId);
    if (!target) throw ApiError.notFound("举报对象不存在或已被删除");
    assert(target.ownerId !== reporterId, "不能举报自己或自己发布的内容");

    const duplicate = await reportRepository.findPendingDuplicate({
      reporterId,
      targetType,
      targetId,
    });
    if (duplicate) {
      throw ApiError.duplicate("你已举报过该对象，我们正在处理中", {
        reportId: duplicate.id,
      });
    }

    const report = await reportRepository.insert({
      reporterId,
      targetType,
      targetId,
      targetTitle: target.title,
      targetLink: target.link,
      targetOwnerId: target.ownerId ?? null,
      reasons,
      detail: detail || null,
      status: ReportStatus.PENDING,
      handledByAccount: null,
      handledAt: null,
      resolution: null,
    });

    await notificationService.notify({
      userId: reporterId,
      type: NotificationType.REPORT_SUBMITTED,
      title: "举报已提交",
      body: `我们已收到你对「${target.title}」的举报，会在 1-3 个工作日内处理。`,
      linkUrl: "/me?tab=reports",
    });

    return toMineReport(report);
  }

  async function listMine(reporterId, { pagination } = {}) {
    const rows = await reportRepository.listByReporter(reporterId);
    const page = pagination ?? { page: 1, pageSize: 12, offset: 0 };
    return paginate(rows.map(toMineReport), page);
  }

  async function adminList({ status = "", targetType = "", keyword = "", pagination } = {}) {
    if (status) assertOneOf(asText(status).toUpperCase(), ENUM_VALUES.reportStatus, "status");
    if (targetType) {
      assertOneOf(asText(targetType).toUpperCase(), ENUM_VALUES.reportTargetType, "targetType");
    }

    let rows = await reportRepository.listAll({
      status: status ? asText(status).toUpperCase() : null,
      targetType: targetType ? asText(targetType).toUpperCase() : null,
    });

    const needle = asText(keyword).trim().toLowerCase();
    if (needle) {
      const decorated = await Promise.all(rows.map(decorate));
      rows = decorated.filter((row) =>
        [row.targetTitle, row.reporterAccount, row.targetOwnerAccount, row.targetId]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(needle))
      );
    }

    const page = pagination ?? { page: 1, pageSize: 12, offset: 0 };
    const slice = rows.slice(page.offset, page.offset + page.pageSize);
    const items = await Promise.all(slice.map(decorate));
    const total = rows.length;
    return {
      items: items.map(toReport),
      page: page.page,
      pageSize: page.pageSize,
      total,
      hasMore: page.offset + slice.length < total,
    };
  }

  async function adminDetail(id) {
    const row = await reportRepository.findById(id);
    if (!row || row.deletedAt) throw ApiError.notFound("举报不存在");
    return toReport(await decorate(row));
  }

  async function adminResolve(id, { action, note = "", admin, ip } = {}) {
    const normalized = asText(action).toUpperCase();
    assertOneOf(normalized, ENUM_VALUES.reportAction, "action", "处理动作不正确");
    const resolution = asText(note).trim();
    assertLength(resolution, { field: "note", max: 300, message: "处理备注不能超过 300 字" });

    const row = await reportRepository.findById(id);
    if (!row || row.deletedAt) throw ApiError.notFound("举报不存在");
    if (row.status === ReportStatus.RESOLVED || row.status === ReportStatus.REJECTED) {
      throw ApiError.illegalState("该举报已处理完毕，不能重复处理");
    }

    const nextStatus =
      normalized === ReportAction.RESOLVE
        ? ReportStatus.RESOLVED
        : normalized === ReportAction.REJECT
          ? ReportStatus.REJECTED
          : ReportStatus.REVIEWING;

    const updated = await reportRepository.updateById(id, {
      status: nextStatus,
      handledByAccount: admin?.account ?? null,
      handledAt: nowIso(),
      resolution: resolution || null,
    });

    await writeLog({
      action: "REPORT_RESOLVE",
      admin,
      targetType: "REPORT",
      targetId: id,
      targetLabel: row.targetTitle ?? row.targetId,
      detail: `举报处理：${normalized}${resolution ? `；${resolution}` : ""}`,
      ip,
    });

    if (normalized !== ReportAction.REVIEWING) {
      await notificationService.notify({
        userId: row.reporterId,
        type: NotificationType.REPORT_RESOLVED,
        title: "举报处理结果",
        body:
          normalized === ReportAction.RESOLVE
            ? `你举报的「${row.targetTitle}」已核实并处理，感谢反馈。`
            : `你举报的「${row.targetTitle}」经核查未予处理，如有疑问请联系运营方。`,
        linkUrl: "/me?tab=reports",
      });
    }

    return toReport(await decorate(updated));
  }

  /** 处理举报时一并下架被举报内容；账号类目标不提供删除，改为引导封禁。 */
  async function adminRemoveTarget(id, { admin, ip } = {}) {
    const row = await reportRepository.findById(id);
    if (!row || row.deletedAt) throw ApiError.notFound("举报不存在");

    const type = row.targetType;
    if (type === ReportTargetType.USER || type === ReportTargetType.PROFILE) {
      throw ApiError.validation("账号与主页资料请在用户管理中处理，可设置功能限制");
    }

    const target = await resolveTarget(type, row.targetId);
    if (!target) throw ApiError.illegalState("该内容已被删除，无需重复处理");

    if (type === ReportTargetType.SKILL) {
      await skillRepository.updateById(row.targetId, { isVisible: false, deletedAt: nowIso() });
    } else if (type === ReportTargetType.DEMAND) {
      await demandRepository.softDeleteById(row.targetId);
    } else if (type === ReportTargetType.PROJECT) {
      await projectRepository.softDeleteById(row.targetId);
    } else if (type === ReportTargetType.REVIEW) {
      await reviewRepository.updateById(row.targetId, { status: "HIDDEN", deletedAt: nowIso() });
    } else if (type === ReportTargetType.MESSAGE) {
      await messageRepository.softDeleteById(row.targetId);
    }

    const updated = await reportRepository.updateById(id, {
      status: ReportStatus.RESOLVED,
      handledByAccount: admin?.account ?? null,
      handledAt: nowIso(),
      resolution: "已下架被举报内容",
    });

    await writeLog({
      action: "REPORT_TARGET_REMOVE",
      admin,
      targetType: type,
      targetId: row.targetId,
      targetLabel: row.targetTitle ?? row.targetId,
      detail: `处理举报并下架内容（举报 ${id}）`,
      ip,
    });

    await notificationService.notify({
      userId: row.reporterId,
      type: NotificationType.REPORT_RESOLVED,
      title: "举报处理结果",
      body: `你举报的「${row.targetTitle}」已核实并下架，感谢反馈。`,
      linkUrl: "/me?tab=reports",
    });

    return toReport(await decorate(updated));
  }

  /** 概览页用。 */
  async function statsForAdmin() {
    const rows = await reportRepository.listAll();
    return {
      total: rows.length,
      pending: rows.filter((row) => row.status === ReportStatus.PENDING).length,
      reviewing: rows.filter((row) => row.status === ReportStatus.REVIEWING).length,
      resolved: rows.filter((row) => row.status === ReportStatus.RESOLVED).length,
      rejected: rows.filter((row) => row.status === ReportStatus.REJECTED).length,
    };
  }

  return {
    create,
    listMine,
    adminList,
    adminDetail,
    adminResolve,
    adminRemoveTarget,
    statsForAdmin,
  };
}

export default createReportService;
