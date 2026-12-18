import type { MutationEntity } from "@/lib/data/offline/types";
import { COMMERCIAL_COLUMNS } from "./mappers/commercial";
import { CORE_COLUMNS } from "./mappers/core";
import { INVENTORY_COLUMNS } from "./mappers/inventory";
import { PAYROLL_COLUMNS } from "./mappers/payroll";
import { TREASURY_COLUMNS } from "./mappers/treasury";

const COLUMN_LISTS: Record<MutationEntity, readonly string[]> = {
  ...CORE_COLUMNS,
  ...COMMERCIAL_COLUMNS,
  ...TREASURY_COLUMNS,
  ...INVENTORY_COLUMNS,
  ...PAYROLL_COLUMNS,
};

export const SYNC_SELECT_COLUMNS: Record<MutationEntity, string> = Object.fromEntries(
  (Object.entries(COLUMN_LISTS) as Array<[MutationEntity, readonly string[]]>).map(
    ([entity, cols]) => [entity, cols.join(",")],
  ),
) as Record<MutationEntity, string>;

export function getSelectColumns(entidad: MutationEntity): string {
  return SYNC_SELECT_COLUMNS[entidad];
}
