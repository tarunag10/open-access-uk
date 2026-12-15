// Repair deadlines for the case-builder bundle: the shared rule plus the
// England & Wales bank-holiday dates that the build inlines.

import { repairDeadline, repairDeadlineResult } from '../../shared/repairs/deadline.mjs';
import { holidayCoverage } from '../../shared/deadlines/working-days.mjs';
import { BANK_HOLIDAYS_ENGLAND_WALES } from './bank-holidays.generated.js';

const coverage = holidayCoverage(BANK_HOLIDAYS_ENGLAND_WALES);

// Last date the inlined holiday data covers, so the form can say when it ends.
export const BANK_HOLIDAY_DATA_END = coverage ? coverage.last : '';

export function repairCaseDeadline(reportedDate, category) {
  return repairDeadline(reportedDate, category, BANK_HOLIDAYS_ENGLAND_WALES);
}

export function repairCaseDeadlineResult(reportedDate, category) {
  return repairDeadlineResult(reportedDate, category, BANK_HOLIDAYS_ENGLAND_WALES);
}
