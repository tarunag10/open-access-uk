// Repair deadlines for the case-builder bundle: the shared rule plus the
// England & Wales bank-holiday dates that the build inlines.

import { repairDeadline } from '../../shared/repairs/deadline.mjs';
import { BANK_HOLIDAYS_ENGLAND_WALES } from './bank-holidays.generated.js';

export function repairCaseDeadline(reportedDate, category) {
  return repairDeadline(reportedDate, category, BANK_HOLIDAYS_ENGLAND_WALES);
}
