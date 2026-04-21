export interface OffsetPaginationInput {
  page?: number;
  limit?: number;
}

export function toOffsetPagination(input: OffsetPaginationInput) {
  const page = Math.max(1, Number(input.page ?? 1));
  const limit = Math.max(1, Math.min(100, Number(input.limit ?? 10)));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}
