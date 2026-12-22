import { withMemoryFallback } from "../../../lib/ownDraft";
import { factStore } from "../usePropertyFacts";

/** Shared by everything that reads or writes monitoring data, so what the browser refuses to keep is still seen for this visit. */
export const monitoringStore = withMemoryFallback(factStore);

/** Announces a new entry or setting to the rest of this page. */
export const MONITORING_CHANGED_EVENT = "evalative:monitoring-changed";
