export interface Service<TEntity> {
  getById(id: string): Promise<TEntity | null>;
}
