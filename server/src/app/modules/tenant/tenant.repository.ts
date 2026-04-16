import Tenant, { ITenant } from "./tenant.model";

export class TenantRepository {
  async findAllActive() {
    return Tenant.find({ isDeleted: false }).lean().exec();
  }

  async count(filter: Record<string, unknown>) {
    return Tenant.countDocuments({ ...filter, isDeleted: false }).exec();
  }

  async findById(id: string) {
    return Tenant.findById(id).select("-__v").populate("createdBy", "name email").lean().exec();
  }
}

