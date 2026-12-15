// Repair deadline rules, kept free of filesystem access so the Node modules and
// the case-builder bundle share one calculation.

import {
  addWorkingDays,
  coversHolidayYears,
  holidayCoverage,
  parseLocalDate,
  toLocalDateString
} from '../deadlines/working-days.mjs';

// The single source for the deadline shown on each repair category.
export const REPAIR_DEADLINE_RULES = {
  emergency: { hours: 24 },
  urgent: { workingDays: 5 },
  routine: { calendarDays: 28 }
};

// England & Wales has at most three bank holidays in any twelve days (25 and 26
// December plus New Year's Day), and a five-working-day window never runs longer.
// Adding them all when the holiday set has no data for the window keeps the
// deadline from landing early.
export const UNKNOWN_HOLIDAY_ALLOWANCE = 3;

function ruleDeadline(reportedDate, category, bankHolidays) {
  const coverage = holidayCoverage(bankHolidays);
  const holidayDataEnd = coverage ? coverage.last : '';
  const rule = REPAIR_DEADLINE_RULES[category];
  const start = parseLocalDate(reportedDate);
  if (!rule || !start) return { deadline: '', outsideHolidayData: false, holidayDataEnd };

  if (rule.workingDays) {
    const base = addWorkingDays(reportedDate, rule.workingDays, bankHolidays) || '';
    if (!base) return { deadline: '', outsideHolidayData: false, holidayDataEnd };
    if (coversHolidayYears(bankHolidays, reportedDate, base)) {
      return { deadline: base, outsideHolidayData: false, holidayDataEnd };
    }
    const deadline = addWorkingDays(base, UNKNOWN_HOLIDAY_ALLOWANCE, bankHolidays) || base;
    return { deadline, outsideHolidayData: true, holidayDataEnd };
  }

  if (rule.hours) {
    const deadline = toLocalDateString(new Date(start.getTime() + rule.hours * 60 * 60 * 1000));
    return { deadline, outsideHolidayData: false, holidayDataEnd };
  }

  const calendarDate = new Date(start.getTime());
  calendarDate.setUTCDate(calendarDate.getUTCDate() + rule.calendarDays);
  return { deadline: toLocalDateString(calendarDate), outsideHolidayData: false, holidayDataEnd };
}

/**
 * Deadline for a repair report as YYYY-MM-DD, or '' when the date or category
 * is unknown. Working-day rules skip the supplied bank holidays, and add a
 * safety margin when the holiday set has no data for the window.
 */
export function repairDeadline(reportedDate, category, bankHolidays) {
  return ruleDeadline(reportedDate, category, bankHolidays).deadline;
}

/** The deadline, whether it used the safety margin, and where the data ends. */
export function repairDeadlineResult(reportedDate, category, bankHolidays) {
  return ruleDeadline(reportedDate, category, bankHolidays);
}
