export class BaseService<TEntity> {
  constructor(protected readonly tenantId?: string) {}
}
