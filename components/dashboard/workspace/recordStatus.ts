import type { RecordStatus } from "../../../lib/propertyRecords";
import { COLORS } from "../theme";

/** The dot beside a property's state, the same wherever it is listed. */
export const RECORD_STATUS_COLOR: Record<RecordStatus, string> = {
  pending: COLORS.ochre,
  synced: COLORS.moss,
  failed: COLORS.clay,
  own: COLORS.accent,
};
