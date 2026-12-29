/**
 * lib/personalSlots.ts
 *
 * Storage keys for the personal parts of the workspace. The ones kept per
 * home are removed with it by lib/propertySlots.ts.
 */

const slot = (prefix: string, propertyId: string): string => `${prefix}:${encodeURIComponent(propertyId)}`;

/** The former renovation projects of one property. No longer read; the key stays so they go when the property is removed. */
export const renovationProjectsKey = (propertyId: string): string => slot("evalative.renovation.projects.v1", propertyId);
export const ENTERED_VALUES_NAME = "evalative.monitoring.enteredValues.v1";
/** The prices the user entered for one browser-kept home, over time. */
export const enteredValueLogKey = (propertyId: string): string => slot(ENTERED_VALUES_NAME, propertyId);
/** What the user chose to watch for one home. */
export const monitorSettingsKey = (propertyId: string): string => slot("evalative.monitoring.settings.v1", propertyId);

/** Figures the user typed that equal the model's starting ones; see lib/enteredFigures.ts. */
export const confirmedFiguresKey = (propertyId: string): string => slot("evalative.home.confirmedFigures.v1", propertyId);

/** Figures the agent said are right as they stand; see lib/checkedFigures.ts. */
export const checkedFiguresKey = (propertyId: string): string => slot("evalative.home.checkedFigures.v1", propertyId);

/** One array of month snapshots, each holding figures of several homes. */
export const MONTHLY_REPORTS_KEY = "evalative.monthlyReports.v1";

/** One record per signed-in account, so two people on one computer do not share a profile. */
export const profileKey = (accountId: string | null): string => slot("evalative.profile.v1", accountId ?? "guest");
/** Id of the profile photo in lib/photoStore.ts. */
export const profilePhotoId = (accountId: string | null): string => `profile:${accountId ?? "guest"}`;

export const perHomePersonalKeys = (propertyId: string): string[] => [renovationProjectsKey(propertyId), enteredValueLogKey(propertyId), monitorSettingsKey(propertyId), confirmedFiguresKey(propertyId), checkedFiguresKey(propertyId)];
