/**
 * lib/sameHome.ts
 *
 * Whether two written addresses can be one home. "12 Oak Street" and "12 Oak
 * St, Austin" can; another number, unit, ZIP code or city cannot.
 */

import { unitsOf } from "./listingComparables";
import { isInAnotherPlace, type PropertyAddress } from "./marketRecords";
import { addressKey } from "./valuations";

export const isSameHome = (a: PropertyAddress, b: PropertyAddress): boolean =>
  addressKey(a.title) === addressKey(b.title) && unitsOf(a.title) === unitsOf(b.title) && !isInAnotherPlace(a, b);
