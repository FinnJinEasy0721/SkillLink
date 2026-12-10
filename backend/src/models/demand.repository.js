import { BaseRepository } from "./base.repository.js";
import { nowIso } from "../utils/time.js";

export class DemandRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "demand" });
  }

  async listActive() {
    return this.filter((demand) => !demand.deletedAt);
  }

  async findActiveById(id) {
    return this.findOne((demand) => demand.id === id && !demand.deletedAt);
  }

  async incrementApplicantCount(demandId, delta = 1) {
    return this.updateById(demandId, (demand) => ({
      ...demand,
      applicantCount: Math.max(0, (demand.applicantCount ?? 0) + delta),
      updatedAt: nowIso(),
    }));
  }

  async incrementViewCount(demandId, delta = 1) {
    return this.updateById(demandId, (demand) => ({
      ...demand,
      viewCount: Math.max(0, (demand.viewCount ?? 0) + delta),
      updatedAt: nowIso(),
    }));
  }
}

export class DemandRequirementRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "requirement" });
  }

  async listByDemandId(demandId) {
    const rows = await this.filter((item) => item.demandId === demandId);
    return rows.sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0));
  }

  async replaceDemandRequirements(demandId, contents = []) {
    await this.deleteWhere((item) => item.demandId === demandId);
    const cleaned = contents.map((item) => String(item ?? "").trim()).filter(Boolean);
    if (cleaned.length === 0) return [];
    return this.insertMany(
      cleaned.map((content, index) => ({
        demandId,
        content,
        sortOrder: (index + 1) * 10,
      }))
    );
  }
}

export class DemandApplicationRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "application" });
  }

  async listByDemandId(demandId) {
    const rows = await this.filter((item) => item.demandId === demandId);
    return rows.sort((left, right) => String(left.createdAt).localeCompare(String(right.createdAt)));
  }

  async listByApplicantId(applicantId) {
    const rows = await this.filter((item) => item.applicantId === applicantId);
    return rows.sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)));
  }

  async findActiveByDemandAndApplicant(demandId, applicantId) {
    return this.findOne(
      (item) =>
        item.demandId === demandId &&
        item.applicantId === applicantId &&
        ["PENDING", "APPROVED"].includes(item.status)
    );
  }

  async countPending(demandId) {
    return this.count((item) => item.demandId === demandId && item.status === "PENDING");
  }
}

export default { DemandRepository, DemandRequirementRepository, DemandApplicationRepository };
