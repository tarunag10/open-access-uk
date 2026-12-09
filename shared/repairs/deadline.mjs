// Repair deadline rules, kept free of filesystem access so the Node modules and
// the case-builder bundle share one calculation.

import { addWorkingDays, parseLocalDate, toLocalDateString } from '../deadlines/working-days.mjs';

// The single source for the deadline shown on each repair category.
export const REPAIR_DEADLINE_RULES = {
  emergency: { hours: 24 },
  urgent: { workingDays: 5 },
  routine: { calendarDays: 28 }
};

/**
 * Deadline for a repair report as YYYY-MM-DD, or '' when the date or category
 * is unknown. Working-day categories additionally skip the supplied bank
 * holidays.
 */
export function repairDeadline(reportedDate, category, bankHolidays) {
  const rule = REPAIR_DEADLINE_RULES[category];
  const start = parseLocalDate(reportedDate);
  if (!rule || !start) return '';

  if (rule.workingDays) {
    return addWorkingDays(reportedDate, rule.workingDays, bankHolidays) || '';
  }

  if (rule.hours) {
    return toLocalDateString(new Date(start.getTime() + rule.hours * 60 * 60 * 1000));
  }

  const calendarDate = new Date(start.getTime());
  calendarDate.setUTCDate(calendarDate.getUTCDate() + rule.calendarDays);
  return toLocalDateString(calendarDate);
}
