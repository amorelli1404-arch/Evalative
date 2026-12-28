/**
 * lib/monthlyReport/index.ts
 *
 * The client update's public functions. The shell loads this with a dynamic
 * import, so none of it is part of the first load.
 */

export { captureMonthlyReport, type CaptureInput, type CaptureResult } from "./capture";
export { compareMonthlyReports, type MonthComparison } from "./compare";
export { MONTHLY_REPORT_TITLE, buildMonthlyDocument, reportForProperties, type MonthlyDocument, type MonthlySection } from "./document";
export { tasksBeforeSending, type PaperTable } from "./sections";
export { monthOf, readMonthlyReports, removeHomeFromMonthlyReports, reportsOf } from "./store";
export type { HomeSnapshot, MonthlyReport } from "./types";
