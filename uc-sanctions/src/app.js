// uc-sanctions/src/app.js — generated bundle (all shared modules inlined)
// Do not edit directly. Edit shared/ modules and re-run: node scripts/bundle-tool.mjs uc-sanctions

// ===== shared/deadlines/working-days.mjs =====
const __oa_mod_2 = (() => {
/**
 * Working-day arithmetic shared by the Node deadline engine and browser tools.
 *
 * Kept free of filesystem access: callers pass the bank-holiday set to apply,
 * so the same code runs under Node, in the tests and inside the case-builder
 * bundle. An absent set counts weekends only. The coverage helpers let callers
 * spot years the set has no dates for.
 */

function parseLocalDate(value) {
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

function toLocalDateString(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const d = date.getUTCDate();
  return [y, String(m + 1).padStart(2, '0'), String(d).padStart(2, '0')].join('-');
}

// First and last dates in the set, or null when it holds none.
function holidayCoverage(bankHolidays) {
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
function coversHolidayYears(bankHolidays, from, to) {
  const coverage = holidayCoverage(bankHolidays);
  if (!coverage) return false;
  const fromYear = Number(String(from).slice(0, 4));
  const toYear = Number(String(to).slice(0, 4));
  if (!fromYear || !toYear) return false;
  return (
    fromYear >= Number(coverage.first.slice(0, 4)) && toYear <= Number(coverage.last.slice(0, 4))
  );
}

function isWorkingDay(date, bankHolidays) {
  const day = date.getUTCDay();
  if (day === 0 || day === 6) return false;
  if (!bankHolidays) return true;
  return !bankHolidays.has(toLocalDateString(date));
}

function addWorkingDays(value, days, bankHolidays) {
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
return { parseLocalDate, toLocalDateString, holidayCoverage, coversHolidayYears, isWorkingDay, addWorkingDays };
})();

// ===== shared/deadlines/index.mjs =====
const __oa_mod_1 = (() => {
const { readFileSync, existsSync } = { readFileSync: () => { throw new Error("fs unavailable in browser"); }, existsSync: () => false };
const { join, dirname } = { join: (...parts) => parts.filter(Boolean).join('/').replace(/\/+/g, '/'), dirname: (value) => String(value).replace(/\/[^/]*$/, '') };
const { fileURLToPath } = { fileURLToPath: (value) => String(value).replace(/^file:\/\//, '') };
const { addWorkingDays: addWorkingDaysWithHolidays, coversHolidayYears, holidayCoverage, parseLocalDate, toLocalDateString } = __oa_mod_2;
/**
 * Deadline calculation engine for UK public-law, complaint, and tribunal time limits.
 *
 * Bank holidays sourced from data/generated/bank-holidays.json (ingested from GOV.UK).
 * Law-change scheduling: rules carry valid_from/valid_until for automatic transitions.
 */






// Resolved lazily so the same module runs in the browser bundle, where the
// node imports above are stripped by scripts/bundle-tool.mjs.
const root = (() => {
  if (
    typeof join !== 'function' ||
    typeof dirname !== 'function' ||
    typeof fileURLToPath !== 'function'
  ) {
    return '';
  }
  try {
    return join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  } catch {
    return '';
  }
})();

// Date parsing, formatting and holiday coverage are shared with the browser bundle.


// ---------------------------------------------------------------------------
// Bank holidays — loaded from generated data, with static fallback
// ---------------------------------------------------------------------------

function loadBankHolidays() {
  if (root) {
    try {
      const filePath = join(root, 'data', 'generated', 'bank-holidays.json');
      if (existsSync(filePath)) {
        const raw = readFileSync(filePath, 'utf8');
        const data = JSON.parse(raw);
        const result = {};
        for (const record of data.records) {
          result[record.jurisdiction] = new Set(record.dates);
        }
        return result;
      }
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
    '2028-12-26',
    '2029-01-01',
    '2029-03-30',
    '2029-04-02',
    '2029-05-07',
    '2029-05-28',
    '2029-08-27',
    '2029-12-25',
    '2029-12-26'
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

const LAW_CHANGE_RULES = [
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
function addWorkingDays(value, days, bankHolidays) {
  if (!bankHolidays) {
    const all = loadBankHolidays();
    bankHolidays = all['england-and-wales'] || new Set();
  }
  return addWorkingDaysWithHolidays(value, days, bankHolidays);
}

function addMonthsCorresponding(date, months) {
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

function calculateDeadline(startDate, rule, jurisdiction) {
  const date = parseLocalDate(startDate);
  if (!date || !rule) return null;

  const today = toLocalDateString(new Date());

  if (rule.valid_until && today > rule.valid_until) {
    return {
      ruleId: rule.id,
      targetDate: null,
      explanation: rule.explanation,
      conservative_note:
        rule.conservative_note || 'This time limit may have changed. Check current legislation.',
      expired: true
    };
  }

  if (rule.valid_from && today < rule.valid_from) {
    return {
      ruleId: rule.id,
      targetDate: null,
      explanation: `This new time limit takes effect from ${rule.valid_from}. Until then, the previous limit applies.`,
      conservative_note: rule.conservative_note,
      not_yet_effective: true,
      effective_from: rule.valid_from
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
    return removeUndefined({
      ruleId: rule.id,
      targetDate: addWorkingDays(startDate, Number(rule.days), bankHolidays),
      explanation: rule.explanation,
      conservative_note: rule.conservative_note
    });
  }

  let result = new Date(date.getTime());
  if (rule.days) result.setUTCDate(result.getUTCDate() + Number(rule.days));
  if (rule.weeks) result.setUTCDate(result.getUTCDate() + Number(rule.weeks) * 7);
  if (rule.months) result = addMonthsCorresponding(result, rule.months);

  return removeUndefined({
    ruleId: rule.id,
    targetDate: toLocalDateString(result),
    explanation: rule.explanation,
    conservative_note: rule.conservative_note
  });
}

function removeUndefined(obj) {
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) result[key] = value;
  }
  return result;
}

function calculateETDeadline(effectiveDateOfTermination, earlyConciliationDays = 0) {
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

  return {
    targetDate: toLocalDateString(deadline),
    months,
    earlyConciliationDays,
    note: useSixMonth
      ? '6-month limit under ERA 2025 (from October 2026). Check if a 3-month limit applies to your claim type.'
      : '3 months less one day from effective date of termination. ACAS Early Conciliation pauses the clock.'
  };
}

function formatDateForDisplay(value) {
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

function buildICS(title, dateStr, description = '') {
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
  const escapeText = (value) =>
    String(value)
      .replace(/\\/g, '\\\\')
      .replace(/\r\n|\r|\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Open Access UK//Deadline//EN',
    'BEGIN:VEVENT',
    `UID:${dt}-${slug(safeTitle)}@open-access-uk`,
    `DTSTART;VALUE=DATE:${dt}`,
    `SUMMARY:${escapeText(safeTitle)}`,
    `DESCRIPTION:${escapeText(safeDesc)}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
}
return { loadBankHolidays, LAW_CHANGE_RULES, addWorkingDays, addMonthsCorresponding, calculateDeadline, calculateETDeadline, formatDateForDisplay, buildICS, parseLocalDate, toLocalDateString, holidayCoverage, coversHolidayYears, root, removeUndefined, slug };
})();

// ===== shared/uc-sanctions/index.mjs =====
const __oa_mod_0 = (() => {
const { addWorkingDays } = __oa_mod_1;


const SANCTION_TYPES = [
  {
    id: 'higher-level',
    name: 'Higher-Level Sanction',
    deductionRate: 1.0,
    maxWeeks: 26,
    deductionDurationDays: 91,
    description:
      'Serious failure to comply — 91-day fixed period for first failure, 182 days for repeat failures within 365 days. Deduction continues until compliance or end of fixed period.',
    source: 'welfare-reform-act-2012'
  },
  {
    id: 'medium-level',
    name: 'Medium-Level Sanction',
    deductionRate: 0.4,
    maxWeeks: 13,
    description:
      'Medium-level failure — 14-day open period, deduction continues until compliance. Applies to failures such as not taking up an employment placement.',
    source: 'welfare-reform-act-2012'
  },
  {
    id: 'standard',
    name: 'Standard Sanction',
    deductionRate: 0.2,
    maxWeeks: 4,
    description:
      'Failure to comply with claimant commitment — 7-day open period, deduction continues until compliance.',
    source: 'welfare-reform-act-2012'
  },
  {
    id: 'lower-level',
    name: 'Lower-Level Sanction',
    deductionRate: 0,
    deductionAmount: 'equivalent-to-missed-appointment',
    description:
      'Failure to attend mandatory appointment without good reason — deduction equal to the missed appointment amount.',
    source: 'welfare-reform-act-2012'
  }
];

const GOOD_REASONS = [
  {
    id: 'hospital-appointment',
    label: 'Hospital or medical appointment',
    description:
      'You had a hospital appointment, GP visit, or other medical commitment that you could not rearrange.'
  },
  {
    id: 'caring-responsibility',
    label: 'Caring responsibility',
    description:
      'You had to care for a child, vulnerable adult, or family member and there was no alternative care available.'
  },
  {
    id: 'interview-running-late',
    label: 'Interview running late',
    description:
      'Your previous appointment ran over or you were kept waiting, causing you to miss the next one.'
  },
  {
    id: 'transport-failure',
    label: 'Transport failure',
    description:
      'Your transport was cancelled, broke down, or was severely delayed through no fault of your own.'
  },
  {
    id: 'mental-health-episode',
    label: 'Mental health episode',
    description:
      'You experienced a mental health crisis, severe anxiety episode, or other mental health condition that prevented you attending.'
  }
];

function formatDate(dateStr) {
  if (!dateStr) return '';
  const match = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateStr;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(d);
}

function findSanctionType(id) {
  return SANCTION_TYPES.find((t) => t.id === id) || null;
}

function getSanctionTypes() {
  return [...SANCTION_TYPES];
}

function getSanctionDeductionRates(type) {
  const sanction = findSanctionType(type);
  if (!sanction) return null;
  return { ...sanction };
}

function getMandatoryReconsiderationDeadline() {
  return { months: 1, source: 'welfare-reform-act-2012' };
}

function getTribunalDeadline() {
  return { months: 1, source: 'welfare-reform-act-2012' };
}

function generateMRText(data) {
  const {
    claimantName,
    sanctionType,
    decisionDate,
    reasonForSanction,
    groundsForChallenge,
    goodReasons
  } = data;
  const sanction = findSanctionType(sanctionType);
  const sanctionName = sanction ? sanction.name : sanctionType;
  const formattedDate = formatDate(decisionDate);

  const lines = [
    'Mandatory Reconsideration',
    '',
    `Claimant: ${claimantName}`,
    `Sanction type: ${sanctionName}`,
    `Date of decision: ${formattedDate}`,
    '',
    'Reason for sanction as stated by DWP:',
    reasonForSanction,
    '',
    'Grounds for challenge:',
    groundsForChallenge
  ];

  if (goodReasons) {
    lines.push('');
    lines.push('Good reasons for non-compliance:');
    lines.push(goodReasons);
  }

  return lines.join('\n');
}

function getGoodReasonsLibrary() {
  return [...GOOD_REASONS];
}

function getHardshipPaymentEligibility(data) {
  const { isUCClaimant, sanctionInForce, cannotMeetBasicNeeds } = data;
  if (!isUCClaimant) {
    return {
      eligible: false,
      reason: 'You must be a Universal Credit claimant to apply for a hardship payment.'
    };
  }
  if (!sanctionInForce) {
    return {
      eligible: false,
      reason: 'A hardship payment requires an active sanction to be in force.'
    };
  }
  if (!cannotMeetBasicNeeds) {
    return {
      eligible: false,
      reason:
        'You must demonstrate that you cannot meet your basic needs (rent, food, heating) due to the sanction.'
    };
  }
  return { eligible: true, reason: '' };
}

function generateHardshipPaymentRequest(data) {
  const { claimantName, sanctionType, decisionDate, reasonForHardship } = data;
  const sanction = findSanctionType(sanctionType);
  const sanctionName = sanction ? sanction.name : sanctionType;
  const formattedDate = formatDate(decisionDate);

  return [
    'Hardship Payment Request',
    '',
    `Claimant: ${claimantName}`,
    `Sanction type: ${sanctionName}`,
    `Date of sanction decision: ${formattedDate}`,
    '',
    'Reason for hardship:',
    reasonForHardship,
    '',
    'I am requesting an advance hardship payment as I am unable to meet my basic needs due to the sanction deduction from my Universal Credit.'
  ].join('\n');
}

function serializeUCSanctions(value) {
  return JSON.stringify(value || {});
}

function parseUCSanctions(value) {
  try {
    const parsed = JSON.parse(value || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean = {};
    for (const [name, entries] of Object.entries(parsed)) {
      if (Array.isArray(entries)) clean[name] = entries;
    }
    return clean;
  } catch {
    return {};
  }
}
return { getSanctionTypes, getSanctionDeductionRates, getMandatoryReconsiderationDeadline, getTribunalDeadline, generateMRText, getGoodReasonsLibrary, getHardshipPaymentEligibility, generateHardshipPaymentRequest, serializeUCSanctions, parseUCSanctions, SANCTION_TYPES, GOOD_REASONS, formatDate, findSanctionType };
})();

// ===== shared/theme/index.mjs =====
const __oa_mod_3 = (() => {
// shared/theme/index.mjs
const THEME_STORAGE_KEY = 'open-access-uk:theme';

const VALID = new Set(['light', 'dark']);

function resolveInitialTheme({ stored, prefersDark } = {}) {
  if (VALID.has(stored)) return stored;
  return prefersDark ? 'dark' : 'light';
}

function nextTheme(current) {
  return current === 'dark' ? 'light' : 'dark';
}

/**
 * Wires the theme toggle button and restores the saved theme. Safe to call in
 * Node (no-ops when document is absent) so bundles and tests share one
 * implementation.
 */
function initTheme(toggleSelector = '#theme-toggle') {
  if (typeof document === 'undefined') return null;
  const prefersDark = globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  const toggle = document.querySelector(toggleSelector);
  let stored = null;
  try {
    stored = globalThis.localStorage?.getItem(THEME_STORAGE_KEY) ?? null;
  } catch {
    // storage can be blocked by browser settings
  }
  let theme = resolveInitialTheme({ stored, prefersDark });
  const apply = () => {
    document.documentElement.setAttribute('data-theme', theme);
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(theme === 'dark'));
      toggle.textContent = theme === 'dark' ? 'Light theme' : 'Dark theme';
    }
  };
  apply();

  toggle?.addEventListener('click', () => {
    theme = nextTheme(theme);
    apply();
    try {
      globalThis.localStorage?.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // storage can be blocked by browser settings
    }
  });
  return theme;
}
return { THEME_STORAGE_KEY, resolveInitialTheme, nextTheme, initTheme, VALID };
})();

// ===== shared imports =====
const { getSanctionTypes, getSanctionDeductionRates, getMandatoryReconsiderationDeadline, getTribunalDeadline, generateMRText, getGoodReasonsLibrary, getHardshipPaymentEligibility, generateHardshipPaymentRequest, serializeUCSanctions, parseUCSanctions } = __oa_mod_0;
const { THEME_STORAGE_KEY, resolveInitialTheme, nextTheme, initTheme } = __oa_mod_3;

// ===== src/tracker.js (imports resolved) =====


function escapeHtml(str) {
  if (typeof document !== 'undefined') {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createChallengeRecord(data) {
  if (!data || !data.claimantName) {
    throw new Error('claimantName is required');
  }
  const validTypes = getSanctionTypes().map((t) => t.id);
  const sanctionType = data.sanctionType || 'standard';
  if (!validTypes.includes(sanctionType)) {
    throw new Error(
      `Invalid sanction type "${sanctionType}". Must be one of: ${validTypes.join(', ')}`
    );
  }
  return {
    id: 'uc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
    createdAt: new Date().toISOString(),
    status: 'draft',
    claimantName: data.claimantName,
    nino: data.nino || '',
    sanctionType,
    decisionDate: data.decisionDate || '',
    reasonForSanction: data.reasonForSanction || '',
    groundsForChallenge: data.groundsForChallenge || '',
    goodReasons: data.goodReasons || '',
    hardshipReason: data.hardshipReason || '',
    mrText: '',
    hardshipText: '',
    ...data
  };
}

function renderChallengeCard(challenge) {
  const sanction = getSanctionDeductionRates(challenge.sanctionType);
  const statusCls = challenge.status === 'submitted' ? 'status-submitted' : '';

  return `
    <header>
      <h3>${escapeHtml(challenge.claimantName)}</h3>
      <span class="status-pill sanction-${challenge.sanctionType}">${sanction ? sanction.name : challenge.sanctionType}</span>
    </header>
    <p class="meta">Decision: ${challenge.decisionDate || 'Not recorded'} — Status: ${challenge.status}</p>
    <p class="deadline${statusCls}">${challenge.reasonForSanction ? escapeHtml(challenge.reasonForSanction.slice(0, 100)) : 'No reason recorded'}</p>
    <div class="item-actions">
      <button type="button" data-action="view" data-id="${challenge.id}">View</button>
      <button type="button" data-action="delete" data-id="${challenge.id}" class="secondary">Delete</button>
    </div>`;
}

function renderChallenges(challenges, container) {
  if (typeof document === 'undefined') return;
  container.replaceChildren();
  if (challenges.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent =
      'No UC sanctions challenges yet. Add one using the form to start building your MR request.';
    container.append(empty);
    return;
  }
  const sorted = [...challenges].sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );
  for (const challenge of sorted) {
    const item = document.createElement('article');
    item.className = 'complaint-item';
    item.innerHTML = renderChallengeCard(challenge);
    container.append(item);
  }
}

export {
  getSanctionTypes,
  getSanctionDeductionRates,
  getMandatoryReconsiderationDeadline,
  getTribunalDeadline,
  generateMRText,
  getGoodReasonsLibrary,
  getHardshipPaymentEligibility,
  generateHardshipPaymentRequest,
  serializeUCSanctions,
  parseUCSanctions,
  escapeHtml,
  createChallengeRecord,
  renderChallengeCard,
  renderChallenges
};


// ===== App logic =====
const STORAGE_KEY = 'open-access-uk:uc-sanctions:challenges';
const FORM_KEY = 'open-access-uk:uc-sanctions:form-draft';

const form = document.querySelector('#challenge-form');
const list = document.querySelector('#challenge-list');
const summary = document.querySelector('#summary');
const statusEl = document.querySelector('#form-status');
const detailPanel = document.querySelector('#detail-panel');
const detailContent = document.querySelector('#detail-content');
const outputWindow = document.querySelector('#output-window');
let activeId = null;
let currentOutput = '';

function loadAll() {
  const stored = parseUCSanctions(localStorage.getItem(STORAGE_KEY));
  return Array.isArray(stored.challenges) ? stored.challenges : [];
}

function saveAll(challenges) {
  localStorage.setItem(STORAGE_KEY, serializeUCSanctions({ challenges }));
}

function values() {
  return Object.fromEntries(new FormData(form).entries());
}

function renderSummary(challenges) {
  const total = challenges.length;
  const draft = challenges.filter((c) => c.status === 'draft').length;
  const submitted = challenges.filter((c) => c.status === 'submitted').length;
  const higherLevel = challenges.filter((c) => c.sanctionType === 'higher-level').length;
  const standard = challenges.filter((c) => c.sanctionType === 'standard').length;
  const lowerLevel = challenges.filter((c) => c.sanctionType === 'lower-level').length;

  const cards = [
    { label: 'Total challenges', value: total, tone: 'default' },
    { label: 'Draft', value: draft, tone: 'default' },
    { label: 'Submitted', value: submitted, tone: 'default' },
    { label: 'Higher-level', value: higherLevel, tone: 'default' },
    { label: 'Standard', value: standard, tone: 'default' },
    { label: 'Lower-level', value: lowerLevel, tone: 'default' }
  ];

  summary.replaceChildren(
    ...cards.map((c) => {
      const card = document.createElement('article');
      card.className = `summary-card ${c.tone === 'warning' ? 'warning' : ''}`;
      const label = document.createElement('p');
      label.className = 'summary-label';
      label.textContent = c.label;
      const value = document.createElement('p');
      value.className = 'summary-value';
      value.textContent = String(c.value);
      card.append(label, value);
      return card;
    })
  );
}

function renderList(challenges) {
  renderChallenges(challenges, list);
  list.querySelectorAll('[data-action="view"]').forEach((btn) => {
    btn.addEventListener('click', () => selectChallenge(btn.dataset.id));
  });
  list.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', () => deleteChallenge(btn.dataset.id));
  });
}

function selectChallenge(id) {
  activeId = id;
  const challenges = loadAll();
  const challenge = challenges.find((c) => c.id === id);
  if (!challenge) {
    detailPanel.hidden = true;
    return;
  }
  detailPanel.hidden = false;
  renderDetail(challenge);
  renderList(challenges);
}

function renderDetail(challenge) {
  detailContent.replaceChildren();
  const __app_sanction = getSanctionDeductionRates(challenge.sanctionType);

  const header = document.createElement('div');
  const title = document.createElement('h2');
  title.textContent = challenge.claimantName;
  const status = document.createElement('span');
  status.className = `status-pill __app_sanction-${challenge.sanctionType}`;
  status.textContent = __app_sanction ? __app_sanction.name : challenge.sanctionType;
  header.append(title, status);

  const grid = document.createElement('dl');
  grid.className = 'detail-grid';
  const fields = [
    ['NINO', challenge.nino || 'Not provided'],
    ['Decision date', challenge.decisionDate || 'Not recorded'],
    ['Deduction rate', __app_sanction ? `${__app_sanction.deductionRate * 100}% of standard allowance` : 'N/A'],
    ['Max duration', __app_sanction ? `${__app_sanction.maxWeeks || 'N/A'} weeks` : 'N/A'],
    ['Status', challenge.status],
    ['Created', new Date(challenge.createdAt).toLocaleString()]
  ];
  for (const [label, value] of fields) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    grid.append(dt, dd);
  }

  const reasonSection = document.createElement('section');
  const reasonHeading = document.createElement('h3');
  reasonHeading.textContent = 'Reason for __app_sanction (DWP)';
  const reasonText = document.createElement('p');
  reasonText.className = 'body-text';
  reasonText.textContent = challenge.reasonForSanction || 'No reason recorded.';
  reasonSection.append(reasonHeading, reasonText);

  const groundsSection = document.createElement('section');
  const groundsHeading = document.createElement('h3');
  groundsHeading.textContent = 'Grounds for challenge';
  const groundsText = document.createElement('p');
  groundsText.className = 'body-text';
  groundsText.textContent = challenge.groundsForChallenge || 'No grounds recorded.';
  groundsSection.append(groundsHeading, groundsText);

  const goodReasonsSection = document.createElement('section');
  const goodReasonsHeading = document.createElement('h3');
  goodReasonsHeading.textContent = 'Good reasons';
  const goodReasonsText = document.createElement('p');
  goodReasonsText.className = 'body-text';
  goodReasonsText.textContent = challenge.goodReasons || 'No good reasons recorded.';
  goodReasonsSection.append(goodReasonsHeading, goodReasonsText);

  const actions = document.createElement('div');
  actions.className = 'detail-actions';

  const statusForm = document.createElement('div');
  statusForm.className = 'status-form';
  const statusLabel = document.createElement('label');
  statusLabel.htmlFor = 'detail-status';
  statusLabel.textContent = 'Update status';
  const statusSelect = document.createElement('select');
  statusSelect.id = 'detail-status';
  for (const s of ['draft', 'submitted', 'won', 'lost']) {
    const opt = document.createElement('option');
    opt.value = s;
    opt.textContent = s.charAt(0).toUpperCase() + s.slice(1);
    statusSelect.append(opt);
  }
  statusSelect.value = challenge.status;
  statusSelect.addEventListener('change', () => updateStatus(challenge.id, statusSelect.value));
  statusForm.append(statusLabel, statusSelect);

  const copyMrBtn = document.createElement('button');
  copyMrBtn.type = 'button';
  copyMrBtn.className = 'secondary';
  copyMrBtn.textContent = 'Copy MR request';
  copyMrBtn.addEventListener('click', () => {
    const text = generateMRText(challenge);
    copyText(text, 'MR request copied.');
  });

  const copyHardshipBtn = document.createElement('button');
  copyHardshipBtn.type = 'button';
  copyHardshipBtn.className = 'secondary';
  copyHardshipBtn.textContent = 'Copy hardship request';
  copyHardshipBtn.addEventListener('click', () => {
    const text = generateHardshipPaymentRequest({
      claimantName: challenge.claimantName,
      sanctionType: challenge.sanctionType,
      decisionDate: challenge.decisionDate,
      reasonForHardship:
        challenge.hardshipReason || 'I cannot meet my basic needs due to the __app_sanction.'
    });
    copyText(text, 'Hardship request copied.');
  });

  actions.append(statusForm, copyMrBtn, copyHardshipBtn);
  detailContent.append(header, grid, reasonSection, groundsSection, goodReasonsSection, actions);
}

function updateStatus(id, status) {
  const challenges = loadAll();
  const idx = challenges.findIndex((c) => c.id === id);
  if (idx === -1) return;
  challenges[idx] = { ...challenges[idx], status, updatedAt: new Date().toISOString() };
  saveAll(challenges);
  statusEl.textContent = `Status updated to ${status}.`;
  renderAll();
}

function deleteChallenge(id) {
  const challenges = loadAll();
  const remaining = challenges.filter((c) => c.id !== id);
  saveAll(remaining);
  if (activeId === id) {
    activeId = null;
    detailPanel.hidden = true;
  }
  statusEl.textContent = 'Challenge deleted locally.';
  renderAll();
}

function renderAll() {
  const challenges = loadAll();
  renderSummary(challenges);
  renderList(challenges);
  if (activeId) {
    const challenge = challenges.find((c) => c.id === activeId);
    if (challenge) renderDetail(challenge);
  }
}

function renderGoodReasons() {
  const container = document.querySelector('#good-reasons-list');
  if (!container) return;
  const reasons = getGoodReasonsLibrary();
  container.replaceChildren(
    ...reasons.map((r) => {
      const item = document.createElement('article');
      item.className = 'good-reason-item';
      const title = document.createElement('strong');
      title.textContent = r.label;
      const desc = document.createElement('p');
      desc.textContent = r.description;
      item.append(title, desc);
      return item;
    })
  );
}

function saveFormDraft() {
  if (!form) return;
  try {
    localStorage.setItem(FORM_KEY, JSON.stringify(values()));
  } catch {
    /* ignore */
  }
}

function restoreFormDraft() {
  if (!form) return;
  try {
    const raw = localStorage.getItem(FORM_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    for (const [name, value] of Object.entries(data)) {
      const field = form.elements.namedItem(name);
      if (field && value) field.value = value;
    }
  } catch {
    /* ignore */
  }
}

function clearFormDraft() {
  localStorage.removeItem(FORM_KEY);
}

async function copyText(text, message) {
  try {
    await navigator.clipboard?.writeText(text);
    statusEl.textContent = message;
  } catch {
    statusEl.textContent = 'Copy failed. You can still select and copy the text manually.';
  }
}

function downloadText(text, filename, mimeType) {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  statusEl.textContent = `Downloaded ${filename}. Nothing was sent to a server.`;
}

function handleAdd(event) {
  event.preventDefault();
  const data = values();
  if (!data.claimantName?.trim()) {
    statusEl.textContent = 'Add a claimant name before saving.';
    return;
  }
  const challenges = loadAll();
  const now = new Date().toISOString();
  const newChallenge = createChallengeRecord({
    ...data,
    createdAt: now,
    updatedAt: now
  });
  challenges.push(newChallenge);
  saveAll(challenges);
  form.reset();
  clearFormDraft();
  activeId = newChallenge.id;
  statusEl.textContent = `Saved challenge for ${newChallenge.claimantName}.`;
  renderAll();
}

function handleGenerateMr() {
  const data = values();
  if (!data.claimantName?.trim()) {
    statusEl.textContent = 'Add a claimant name before generating.';
    return;
  }
  const text = generateMRText(data);
  currentOutput = text;
  outputWindow.textContent = text;
  statusEl.textContent = 'MR request generated. Copy or download it below.';
}

function handleGenerateHardship() {
  const data = values();
  if (!data.claimantName?.trim()) {
    statusEl.textContent = 'Add a claimant name before generating.';
    return;
  }
  const text = generateHardshipPaymentRequest({
    claimantName: data.claimantName,
    sanctionType: data.sanctionType,
    decisionDate: data.decisionDate,
    reasonForHardship: data.hardshipReason || 'I cannot meet my basic needs due to the __app_sanction.'
  });
  currentOutput = text;
  outputWindow.textContent = text;
  statusEl.textContent = 'Hardship payment request generated. Copy or download it below.';
}

function handleExport() {
  const challenges = loadAll();
  if (challenges.length === 0) {
    statusEl.textContent = 'No challenges to export.';
    return;
  }
  downloadText(
    serializeUCSanctions({ challenges }),
    'uc-sanctions-challenges.json',
    'application/json'
  );
}

function handleImport(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const __app_parsed = JSON.parse(reader.result);
      const incoming = Array.isArray(__app_parsed)
        ? __app_parsed
        : Array.isArray(__app_parsed?.challenges)
          ? __app_parsed.challenges
          : __app_parsed && typeof __app_parsed === 'object'
            ? Object.values(__app_parsed).flat()
            : null;
      if (!Array.isArray(incoming)) throw new Error('not a challenge list');
      const merged = [...loadAll()];
      for (const entry of incoming) {
        if (entry && typeof entry === 'object' && !merged.find((e) => e.id === entry.id)) {
          merged.push(entry);
        }
      }
      saveAll(merged);
      statusEl.textContent = 'Imported challenges locally.';
      renderAll();
    } catch {
      statusEl.textContent = 'Could not import file. Expected exported JSON from this tool.';
    }
  };
  reader.readAsText(file);
}

function handleClearAll() {
  const challenges = loadAll();
  if (challenges.length === 0) {
    statusEl.textContent = 'No challenges to clear.';
    return;
  }
  if (!confirm(`Delete all challenges from this browser?`)) return;
  localStorage.removeItem(STORAGE_KEY);
  activeId = null;
  detailPanel.hidden = true;
  statusEl.textContent = 'All challenges cleared from this browser.';
  renderAll();
}

// ===== Initialise =====
restoreFormDraft();
renderGoodReasons();

form.addEventListener('submit', handleAdd);
form.addEventListener('input', saveFormDraft);

const generateMrBtn = document.querySelector('#generateMr');
const generateHardshipBtn = document.querySelector('#generateHardship');
const exportJsonBtn = document.querySelector('#exportJson');
const importInput = document.querySelector('#importJson');
const clearAllBtn = document.querySelector('#clearAll');
const copyOutputBtn = document.querySelector('#copyOutput');
const downloadOutputBtn = document.querySelector('#downloadOutput');
const printOutputBtn = document.querySelector('#printOutput');

generateMrBtn?.addEventListener('click', handleGenerateMr);
generateHardshipBtn?.addEventListener('click', handleGenerateHardship);
exportJsonBtn?.addEventListener('click', handleExport);
importInput?.addEventListener('change', handleImport);
clearAllBtn?.addEventListener('click', handleClearAll);

copyOutputBtn?.addEventListener('click', () => {
  if (currentOutput) copyText(currentOutput, 'Output copied.');
  else statusEl.textContent = 'No output to copy. Generate an MR or hardship request first.';
});

downloadOutputBtn?.addEventListener('click', () => {
  if (currentOutput) downloadText(currentOutput, 'uc-sanctions-output.txt', 'text/plain');
  else statusEl.textContent = 'No output to download.';
});

printOutputBtn?.addEventListener('click', () => {
  if (currentOutput) {
    const win = window.open('', '_blank');
    win.document.write(`<pre>${escapeHtml(currentOutput)}</pre>`);
    win.print();
  } else {
    statusEl.textContent = 'No output to print.';
  }
});



renderAll();
initTheme('#theme-toggle');

const navToggle = document.querySelector('.nav-toggle');
const primaryNav = document.querySelector('#primary-nav');
navToggle?.addEventListener('click', () => {
  const open = navToggle.getAttribute('aria-expanded') !== 'true';
  navToggle.setAttribute('aria-expanded', String(open));
  primaryNav?.classList.toggle('is-open', open);
});
