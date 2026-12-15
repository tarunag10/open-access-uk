/**
 * Working-day arithmetic shared by the Node deadline engine and browser tools.
 *
 * Kept free of filesystem access: callers pass the bank-holiday set to apply,
 * so the same code runs under Node, in the tests and inside the case-builder
 * bundle. An absent set counts weekends only. The coverage helpers let callers
 * spot years the set has no dates for.
 */

export function parseLocalDate(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export function toLocalDateString(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const d = date.getUTCDate();
  return [y, String(m + 1).padStart(2, '0'), String(d).padStart(2, '0')].join('-');
}

// First and last dates in the set, or null when it holds none.
export function holidayCoverage(bankHolidays) {
  if (!bankHolidays || bankHolidays.size === 0) return null;
  let first = '';
  let last = '';
  for (const value of bankHolidays) {
    const date = String(value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    if (!first || date < first) first = date;
    if (!last || date > last) last = date;
  }
  return first ? { first, last } : null;
}

// True when the set holds dates for every year between two dates. The GOV.UK
// records list each covered year in full, so a year counts as known.
export function coversHolidayYears(bankHolidays, from, to) {
  const coverage = holidayCoverage(bankHolidays);
  if (!coverage) return false;
  const fromYear = Number(String(from).slice(0, 4));
  const toYear = Number(String(to).slice(0, 4));
  if (!fromYear || !toYear) return false;
  return (
    fromYear >= Number(coverage.first.slice(0, 4)) && toYear <= Number(coverage.last.slice(0, 4))
  );
}

export function isWorkingDay(date, bankHolidays) {
  const day = date.getUTCDay();
  if (day === 0 || day === 6) return false;
  if (!bankHolidays) return true;
  return !bankHolidays.has(toLocalDateString(date));
}

export function addWorkingDays(value, days, bankHolidays) {
  let date;
  if (typeof value === 'string') {
    date = parseLocalDate(value);
    if (!date) return null;
  } else {
    date = value instanceof Date ? new Date(value.getTime()) : null;
  }
  if (!date) return null;

  let remaining = Number(days);
  if (remaining < 0) {
    while (remaining < 0) {
      date.setUTCDate(date.getUTCDate() - 1);
      if (isWorkingDay(date, bankHolidays)) remaining += 1;
    }
    return toLocalDateString(date);
  }

  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + 1);
    if (isWorkingDay(date, bankHolidays)) remaining -= 1;
  }
  return toLocalDateString(date);
}
