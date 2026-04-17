import { ParsedQs } from "qs";

export interface ListTenantsQuery extends ParsedQs {
  page?: string;
  limit?: string;
  search?: string;
  isActive?: string;
}

export type TenantSearchField = {
  $regex: string;
  $options: string;
};

export interface TenantListFilter {
  isActive?: boolean;
  $or?: Array<Partial<Record<"name" | "code" | "email", TenantSearchField>>>;
}
