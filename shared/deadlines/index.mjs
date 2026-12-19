/**
 * Deadline calculation engine for UK public-law, complaint, and tribunal time limits.
 *
 * Bank holidays sourced from data/generated/bank-holidays.json (ingested from GOV.UK).
 * Law-change scheduling: rules carry valid_from/valid_until for automatic transitions.
 */

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addWorkingDays as addWorkingDaysWithHolidays,
  coversHolidayYears,
  holidayCoverage,
  parseLocalDate,
  toLocalDateString
} from './working-days.mjs';
import { createResult, verifiedField, humanReviewField } from '../results/index.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..', '..');

// Date parsing, formatting and holiday coverage are shared with the browser bundle.
export { parseLocalDate, toLocalDateString, holidayCoverage, coversHolidayYears };

// ---------------------------------------------------------------------------
// Bank holidays — loaded from generated data, with static fallback
// ---------------------------------------------------------------------------

export function loadBankHolidays() {
  const filePath = join(root, 'data', 'generated', 'bank-holidays.json');
  if (existsSync(filePath)) {
    try {
      const raw = readFileSync(filePath, 'utf8');
      const data = JSON.parse(raw);
      const result = {};
      for (const record of data.records) {
        result[record.jurisdiction] = new Set(record.dates);
      }
      return result;
    } catch {
      // fall through to fallback
    }
  }
  const staticEW = new Set([
    '2024-01-01',
    '2024-03-29',
    '2024-04-01',
    '2024-05-06',
    '2024-05-27',
    '2024-08-26',
    '2024-12-25',
    '2024-12-26',
    '2025-01-01',
    '2025-04-18',
    '2025-04-21',
    '2025-05-05',
    '2025-05-26',
    '2025-08-25',
    '2025-12-25',
    '2025-12-26',
    '2026-01-01',
    '2026-04-03',
    '2026-04-06',
    '2026-05-04',
    '2026-05-25',
    '2026-08-31',
    '2026-12-25',
    '2026-12-28',
    '2027-01-01',
    '2027-03-26',
    '2027-03-29',
    '2027-05-03',
    '2027-05-31',
    '2027-08-30',
    '2027-12-27',
    '2027-12-28',
    '2028-01-03',
    '2028-04-14',
    '2028-04-17',
    '2028-05-01',
    '2028-05-29',
    '2028-08-28',
    '2028-12-25',
    '2028-12-26'
  ]);
  return {
    'england-and-wales': staticEW,
    scotland: staticEW,
    'northern-ireland': staticEW
  };
}

// ---------------------------------------------------------------------------
// Law-change scheduled rules
// ---------------------------------------------------------------------------

export const LAW_CHANGE_RULES = [
  {
    id: 'et-claim-limit-3m',
    name: 'Employment Tribunal claim limit (current: 3 months less one day)',
    months: 3,
    day_type: 'calendar',
    valid_until: '2026-09-30',
    conservative_note:
      'Deadline is "3 months less one day" from the effective date of termination. ACAS Early Conciliation pauses the clock (up to 12 weeks since 1 Dec 2025). From October 2026, the limit extends to 6 months for most claims.',
    explanation:
      'Employment Rights Act 1996 s.111: claim must be presented before the end of 3 months beginning with EDT, less one day.'
  },
  {
    id: 'et-claim-limit-6m',
    name: 'Employment Tribunal claim limit (from October 2026: 6 months)',
    months: 6,
    day_type: 'calendar',
    valid_from: '2026-10-01',
    conservative_note:
      'New 6-month limit under ERA 2025 for most claims with a relevant date on or after 1 October 2026. Transitional and claim-specific exceptions apply; verify the claim type, jurisdiction and current guidance.',
    explanation:
      'Employment Rights Act 2025 extends the unfair dismissal time limit from 3 months to 6 months for most claim types.',
    provisional: true
  }
];

// ---------------------------------------------------------------------------
// Working day helpers
// ---------------------------------------------------------------------------

// Holiday-aware arithmetic lives in working-days.mjs so the browser bundle can
// inline it; this wrapper keeps the Node default of the repo's generated data.
export function addWorkingDays(value, days, bankHolidays) {
  if (!bankHolidays) {
    const all = loadBankHolidays();
    bankHolidays = all['england-and-wales'] || new Set();
  }
  return addWorkingDaysWithHolidays(value, days, bankHolidays);
}

export function addMonthsCorresponding(date, months) {
  const result = new Date(date.getTime());
  const targetMonth = result.getUTCMonth() + Number(months);
  result.setUTCMonth(targetMonth);
  if (result.getUTCMonth() !== ((targetMonth % 12) + 12) % 12) {
    result.setUTCDate(0);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Main deadline calculator
// ---------------------------------------------------------------------------

const DEFAULT_REVIEW_NOTE =
  'Check the start date, service, and any exceptions against current official guidance.';

function deadlineResult(rule, targetDate, options = {}) {
  const reason = options.reason || 'check_rule_and_facts';
  const fields = {
    ruleId: verifiedField(rule.id),
    targetDate: targetDate
      ? verifiedField(targetDate)
      : humanReviewField(null, { reason, note: options.reviewNote }),
    explanation: verifiedField(options.explanation || rule.explanation)
  };
  const reviewNote = rule.conservative_note || options.reviewNote || DEFAULT_REVIEW_NOTE;
  fields.conservative_note = humanReviewField(reviewNote, { reason });
  if (options.expired) fields.expired = verifiedField(true);
  if (options.notYetEffective) fields.not_yet_effective = verifiedField(true);
  if (options.effectiveFrom) fields.effective_from = verifiedField(options.effectiveFrom);
  return createResult(fields);
}

export function calculateDeadline(startDate, rule, jurisdiction) {
  const date = parseLocalDate(startDate);
  if (!date || !rule) return null;

  const today = toLocalDateString(new Date());

  if (rule.valid_until && today > rule.valid_until) {
    const conservativeNote =
      rule.conservative_note || 'This time limit may have changed. Check current legislation.';
    return {
      ruleId: rule.id,
      targetDate: null,
      explanation: rule.explanation,
      conservative_note: conservativeNote,
      expired: true,
      result: deadlineResult(rule, null, {
        reason: 'rule_expired',
        reviewNote: conservativeNote,
        expired: true
      })
    };
  }

  if (rule.valid_from && today < rule.valid_from) {
    const explanation = `This new time limit takes effect from ${rule.valid_from}. Until then, the previous limit applies.`;
    const conservativeNote =
      rule.conservative_note || 'Wait for the rule to take effect, then check the dates again.';
    return {
      ruleId: rule.id,
      targetDate: null,
      explanation,
      conservative_note: rule.conservative_note,
      not_yet_effective: true,
      effective_from: rule.valid_from,
      result: deadlineResult(rule, null, {
        reason: 'rule_not_yet_effective',
        explanation,
        reviewNote: conservativeNote,
        notYetEffective: true,
        effectiveFrom: rule.valid_from
      })
    };
  }

  let bankHolidays;
  if (rule.day_type === 'working') {
    const all = loadBankHolidays();
    const jKey =
      jurisdiction === 'scotland'
        ? 'scotland'
        : jurisdiction === 'northern-ireland'
          ? 'northern-ireland'
          : 'england-and-wales';
    bankHolidays = all[jKey] || all['england-and-wales'];
  }

  if (rule.days && rule.day_type === 'working') {
    const targetDate = addWorkingDays(startDate, Number(rule.days), bankHolidays);
    return removeUndefined({
      ruleId: rule.id,
      targetDate,
      explanation: rule.explanation,
      conservative_note: rule.conservative_note,
      result: deadlineResult(rule, targetDate)
    });
  }

  let result = new Date(date.getTime());
  if (rule.days) result.setUTCDate(result.getUTCDate() + Number(rule.days));
  if (rule.weeks) result.setUTCDate(result.getUTCDate() + Number(rule.weeks) * 7);
  if (rule.months) result = addMonthsCorresponding(result, rule.months);
  const targetDate = toLocalDateString(result);

  return removeUndefined({
    ruleId: rule.id,
    targetDate,
    explanation: rule.explanation,
    conservative_note: rule.conservative_note,
    result: deadlineResult(rule, targetDate)
  });
}

function removeUndefined(obj) {
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) result[key] = value;
  }
  return result;
}

export function calculateETDeadline(effectiveDateOfTermination, earlyConciliationDays = 0) {
  const date = parseLocalDate(effectiveDateOfTermination);
  if (!date) return null;

  const sixMonthRule = LAW_CHANGE_RULES.find((r) => r.id === 'et-claim-limit-6m');
  const relevantDate = toLocalDateString(date);
  const useSixMonth = sixMonthRule && relevantDate >= sixMonthRule.valid_from;

  const months = useSixMonth ? 6 : 3;
  const deadline = addMonthsCorresponding(date, months);
  deadline.setUTCDate(deadline.getUTCDate() - 1);

  if (earlyConciliationDays > 0) {
    deadline.setUTCDate(deadline.getUTCDate() + Number(earlyConciliationDays));
  }

  const targetDate = toLocalDateString(deadline);
  const note = useSixMonth
    ? '6-month limit under ERA 2025 (from October 2026). Check if a 3-month limit applies to your claim type.'
    : '3 months less one day from effective date of termination. ACAS Early Conciliation pauses the clock.';
  return {
    targetDate,
    months,
    earlyConciliationDays,
    note,
    result: createResult({
      targetDate: verifiedField(targetDate),
      months: verifiedField(months),
      note: humanReviewField(note, { reason: 'check_claim_type_and_jurisdiction' })
    })
  };
}

export function formatDateForDisplay(value) {
  const date = value instanceof Date ? value : parseLocalDate(value);
  if (!date) return 'No date set';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(date);
}

function slug(value, fallback = 'deadline') {
  const text = String(value || fallback)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
  return text || fallback;
}

export function buildICS(title, dateStr, description = '') {
  const d = parseLocalDate(dateStr);
  if (!d) return '';
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const dt = `${y}${m}${day}`;
  const safeTitle = title || 'Follow-up';
  const safeDesc =
    (description || 'Open Access UK deadline') +
    ' (Generated locally. Nothing was sent to a server.)';
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Open Access UK//Deadline//EN',
    'BEGIN:VEVENT',
    `UID:${dt}-${slug(safeTitle)}@open-access-uk`,
    `DTSTART;VALUE=DATE:${dt}`,
    `SUMMARY:${safeTitle}`,
    `DESCRIPTION:${safeDesc.replace(/\n/g, '\\n')}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
}
