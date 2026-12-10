import { BaseRepository } from "./base.repository.js";

export class AttachmentRepository extends BaseRepository {
  constructor(store) {
    super(store, { idPrefix: "attachment" });
  }

  async listByOwner(ownerId) {
    const rows = await this.filter((item) => item.ownerId === ownerId);
    return rows.sort((left, right) =>
      String(right.createdAt).localeCompare(String(left.createdAt))
    );
  }
}

export default { AttachmentRepository };
