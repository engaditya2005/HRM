import ShiftModel from "../../app/modules/shift/shift.model";

export async function runMigrations(): Promise<void> {
  // Keep this migration focused and idempotent.
  // It upgrades legacy shift indexes so branch-scoped shifts can reuse the same
  // name/code inside the same company while still staying unique per branch.
  await ShiftModel.syncIndexes();
}
