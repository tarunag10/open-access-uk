// benefits-appeals/src/app.js — generated bundle (all shared modules inlined)
// Do not edit directly. Edit shared/ modules and re-run: node scripts/bundle-tool.mjs benefits-appeals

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

// ===== shared/appeals/index.mjs =====
const __oa_mod_0 = (() => {
const { addWorkingDays } = __oa_mod_1;


const BENEFIT_TYPES = [
  {
    id: 'pip',
    name: 'Personal Independence Payment (PIP)',
    mrDeadlineMonths: 1,
    tribunalDeadlineMonths: 1,
    source: 'govuk-pip'
  },
  {
    id: 'uc',
    name: 'Universal Credit (UC)',
    mrDeadlineMonths: 1,
    tribunalDeadlineMonths: 1,
    source: 'govuk-uc-mandatory-reconsideration'
  },
  {
    id: 'esa',
    name: 'Employment and Support Allowance (ESA)',
    mrDeadlineMonths: 1,
    tribunalDeadlineMonths: 1,
    source: 'govuk-esa'
  }
];

const PIP_DESCRIPTORS = [
  {
    category: 'daily_living',
    label: 'Daily living',
    activities: [
      'Preparing food',
      'Taking nutrition',
      'Managing therapy or monitoring a health condition',
      'Washing and bathing',
      'Dressing and undressing',
      'Communicating verbally',
      'Reading and understanding signs, symbols and words',
      'Engaging with other people face to face',
      'Budgeting and managing money',
      'Coping with social engagement'
    ]
  },
  {
    category: 'mobility',
    label: 'Mobility',
    activities: ['Planning and following journeys', 'Moving around']
  }
];

const ESA_DESCRIPTORS = [
  {
    category: 'coping_with_physical_demands',
    label: 'Coping with physical demands',
    activities: [
      'Mobilising',
      'Standing and sitting',
      'Reaching',
      'Picking up and moving objects',
      'Communication',
      'Manual dexterity',
      'Continence',
      'Consciousness'
    ]
  },
  {
    category: 'coping_with_social_demands',
    label: 'Coping with social demands',
    activities: [
      'Understanding communication',
      'Engaging in social engagement',
      'Coping with social engagement',
      'Appropriateness of behaviour'
    ]
  },
  {
    category: 'coping_with_unpredictable_situations',
    label: 'Coping with unpredictable situations',
    activities: ['Awareness of danger', 'Adapting to change', 'Getting about safely']
  }
];

const UC_DESCRIPTORS = [];

function findBenefit(id) {
  return BENEFIT_TYPES.find((b) => b.id === id) || null;
}

function getAppealTypes() {
  return [...BENEFIT_TYPES];
}

function getMandatoryReconsiderationDeadline(benefitType) {
  const benefit = findBenefit(benefitType);
  if (!benefit) return null;
  return { months: benefit.mrDeadlineMonths, source: benefit.source };
}

function getTribunalDeadline(benefitType) {
  const benefit = findBenefit(benefitType);
  if (!benefit) return null;
  return { months: benefit.tribunalDeadlineMonths, source: benefit.source };
}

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

function findBenefitName(benefitType) {
  const benefit = findBenefit(benefitType);
  return benefit ? benefit.name : benefitType;
}

function generateMRText(data) {
  const { benefitType, decisionDate, nationalInsurance, grounds } = data;
  const benefitName = findBenefitName(benefitType);
  const formattedDate = formatDate(decisionDate);

  return [
    'Mandatory Reconsideration',
    '',
    `Benefit type: ${benefitName}`,
    `Date of decision: ${formattedDate}`,
    `National Insurance number: ${nationalInsurance}`,
    '',
    'Reasons for disagreement:',
    grounds
  ].join('\n');
}

function generateSSCS1Text(data) {
  const { benefitType, decisionDate, mrDecisionDate, nationalInsurance, grounds } = data;
  const benefitName = findBenefitName(benefitType);
  const formattedDecision = formatDate(decisionDate);
  const formattedMR = formatDate(mrDecisionDate);

  return [
    'SSCS1 - Appeal form',
    '',
    `Benefit type: ${benefitName}`,
    `Date of original decision: ${formattedDecision}`,
    `Date of Mandatory Reconsideration notice: ${formattedMR}`,
    `National Insurance number: ${nationalInsurance}`,
    '',
    'Grounds of appeal:',
    grounds
  ].join('\n');
}

function getDescriptorGuidance(benefitType) {
  switch (benefitType) {
    case 'pip':
      return [...PIP_DESCRIPTORS];
    case 'esa':
      return [...ESA_DESCRIPTORS];
    case 'uc':
      return [...UC_DESCRIPTORS];
    default:
      return [];
  }
}

function serializeAppeals(value) {
  return JSON.stringify(value || {});
}

function parseAppeals(value) {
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
return { getAppealTypes, getMandatoryReconsiderationDeadline, getTribunalDeadline, generateMRText, generateSSCS1Text, getDescriptorGuidance, serializeAppeals, parseAppeals, BENEFIT_TYPES, PIP_DESCRIPTORS, ESA_DESCRIPTORS, UC_DESCRIPTORS, findBenefit, formatDate, findBenefitName };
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
const { getAppealTypes, getMandatoryReconsiderationDeadline, getTribunalDeadline, generateMRText, generateSSCS1Text, getDescriptorGuidance, parseAppeals, serializeAppeals } = __oa_mod_0;
const { THEME_STORAGE_KEY, resolveInitialTheme, nextTheme, initTheme } = __oa_mod_3;
const { formatDate } = __oa_mod_0;
const { findBenefitName } = __oa_mod_0;

// ===== src/tracker.js (imports resolved) =====


const APPEAL_STATUSES = [
  { value: 'mr_draft', label: 'MR draft', description: 'Mandatory reconsideration not yet sent.' },
  { value: 'mr_sent', label: 'MR sent', description: 'MR request sent to DWP.' },
  {
    value: 'mr_refused',
    label: 'MR refused',
    description: 'DWP refused the mandatory reconsideration.'
  },
  {
    value: 'mr_allowed',
    label: 'MR allowed',
    description: 'DWP changed the decision at MR stage.'
  },
  { value: 'tribunal_draft', label: 'Tribunal draft', description: 'SSCS1 form not yet sent.' },
  {
    value: 'tribunal_submitted',
    label: 'Tribunal submitted',
    description: 'Appeal submitted to HMCTS.'
  },
  { value: 'tribunal_hearing', label: 'Hearing listed', description: 'Tribunal hearing date set.' },
  {
    value: 'tribunal_allowed',
    label: 'Tribunal allowed',
    description: 'Appeal allowed by tribunal.'
  },
  {
    value: 'tribunal_refused',
    label: 'Tribunal refused',
    description: 'Appeal refused by tribunal.'
  },
  { value: 'closed', label: 'Closed', description: 'Appeal concluded or withdrawn.' }
];

function generateAppealId() {
  const stamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 7);
  return `appeal-${stamp}-${random}`;
}

function createAppeal(data = {}) {
  return {
    id: data.id || generateAppealId(),
    benefitType: data.benefitType || 'pip',
    decisionDate: data.decisionDate || '',
    nationalInsurance: String(data.nationalInsurance || '').trim(),
    grounds: String(data.grounds || '').trim(),
    mrReference: String(data.mrReference || '').trim(),
    mrDecisionDate: data.mrDecisionDate || '',
    status: data.status || 'mr_draft',
    appealName: String(data.appealName || '').trim(),
    appealContact: String(data.appealContact || '').trim(),
    createdAt: data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt || new Date().toISOString()
  };
}

function parseAppealsList(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => createAppeal(item));
  } catch {
    return [];
  }
}

function serializeAppealsList(list) {
  return JSON.stringify(list.map((item) => createAppeal(item)));
}

function getStatusMeta(status) {
  return APPEAL_STATUSES.find((s) => s.value === status) || APPEAL_STATUSES[0];
}

function getBenefitName(benefitType) {
  const types = getAppealTypes();
  const found = types.find((b) => b.id === benefitType);
  return found ? found.name : benefitType;
}

function renderAppeals(appeals, container) {
  container.replaceChildren();
  if (appeals.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent =
      'No appeals tracked yet. Use the form to generate an MR or tribunal letter.';
    container.append(empty);
    return;
  }
  const sorted = [...appeals].sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
  for (const appeal of sorted) {
    container.append(renderAppealCard(appeal));
  }
}

function renderAppealCard(appeal) {
  const item = document.createElement('article');
  item.className = 'request-item';
  if (appeal.id === window.__activeAppealId) item.classList.add('active');

  const head = document.createElement('header');
  const title = document.createElement('h3');
  title.textContent = getBenefitName(appeal.benefitType);
  const status = document.createElement('span');
  status.className = 'status-pill';
  status.textContent = getStatusMeta(appeal.status).label;
  head.append(title, status);

  const meta = document.createElement('p');
  meta.className = 'meta';
  const decided = appeal.decisionDate || 'No date';
  meta.textContent = `Decision: ${decided}`;

  const timeline = renderTimeline(appeal);

  const actions = document.createElement('div');
  actions.className = 'item-actions';
  const viewBtn = document.createElement('button');
  viewBtn.type = 'button';
  viewBtn.textContent = 'View';
  viewBtn.addEventListener('click', () => {
    window.__selectAppeal(appeal.id);
  });
  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'secondary';
  deleteBtn.textContent = 'Delete';
  deleteBtn.addEventListener('click', () => {
    window.__deleteAppeal(appeal.id);
  });
  actions.append(viewBtn, deleteBtn);

  item.append(head, meta, timeline, actions);
  return item;
}

function renderTimeline(appeal) {
  const wrap = document.createElement('div');
  wrap.className = 'appeal-timeline';

  const mrDeadline = getMandatoryReconsiderationDeadline(appeal.benefitType);
  const tribunalDeadline = getTribunalDeadline(appeal.benefitType);

  if (appeal.decisionDate) {
    const d = document.createElement('p');
    d.className = 'timeline-item';
    d.textContent = `Decision date: ${formatDate(appeal.decisionDate)}`;
    wrap.append(d);
  }

  if (appeal.decisionDate && mrDeadline) {
    const deadline = computeMonthsDeadline(appeal.decisionDate, mrDeadline.months);
    const d = document.createElement('p');
    d.className = 'timeline-item';
    const overdue = isOverdue(deadline);
    if (overdue) {
      d.classList.add('overdue');
    }
    d.textContent = `MR deadline: ${deadline || 'unknown'}${overdue ? ' (overdue)' : ''}`;
    wrap.append(d);
  }

  if (appeal.mrDecisionDate && tribunalDeadline) {
    const deadline = computeMonthsDeadline(appeal.mrDecisionDate, tribunalDeadline.months);
    const d = document.createElement('p');
    d.className = 'timeline-item';
    const overdue = isOverdue(deadline);
    if (overdue) {
      d.classList.add('overdue');
    }
    d.textContent = `Tribunal deadline: ${deadline || 'unknown'}${overdue ? ' (overdue)' : ''}`;
    wrap.append(d);
  }

  return wrap;
}

function computeMonthsDeadline(dateStr, months) {
  if (!dateStr) return null;
  const match = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  d.setUTCMonth(d.getUTCMonth() + months);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${d.getUTCFullYear()}-${mm}-${dd}`;
}

function isOverdue(dateStr) {
  if (!dateStr) return false;
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return todayStr > dateStr;
}

function generateLetterPreview(appeal) {
  const data = {
    benefitType: appeal.benefitType,
    decisionDate: appeal.decisionDate,
    nationalInsurance: appeal.nationalInsurance,
    grounds: appeal.grounds,
    mrDecisionDate: appeal.mrDecisionDate
  };

  if (appeal.status === 'mr_draft' || appeal.status === 'mr_sent') {
    return generateMRText(data);
  }
  return generateSSCS1Text(data);
}

export {
  APPEAL_STATUSES,
  createAppeal,
  parseAppealsList,
  serializeAppealsList,
  getStatusMeta,
  getBenefitName,
  renderAppeals,
  renderAppealCard,
  renderTimeline,
  generateLetterPreview,
  getDescriptorGuidance,
  getAppealTypes,
  getMandatoryReconsiderationDeadline,
  getTribunalDeadline
};


// ===== App logic =====
const STORAGE_KEY = 'open-access-uk:benefits-appeals:appeals';
const FORM_KEY = 'open-access-uk:benefits-appeals:form-draft';

const form = document.querySelector('#appeal-form');
const listEl = document.querySelector('#appeal-list');
const summaryEl = document.querySelector('#summary');
const statusEl = document.querySelector('#status');
const letterPreview = document.querySelector('#letter-preview');
const letterActions = document.querySelector('#letter-actions');
let activeAppealId = null;

function loadAll() {
  return parseAppealsList(localStorage.getItem(STORAGE_KEY));
}

function saveAll(appeals) {
  localStorage.setItem(STORAGE_KEY, serializeAppealsList(appeals));
}

function values() {
  return Object.fromEntries(new FormData(form).entries());
}

function selectAppeal(id) {
  activeAppealId = id;
  const appeals = loadAll();
  const appeal = appeals.find((a) => a.id === id);
  if (!appeal) {
    letterPreview.textContent = '';
    letterActions.hidden = true;
    renderAll();
    return;
  }
  const text = generateLetterPreview(appeal);
  letterPreview.textContent = text;
  letterActions.hidden = false;
  renderAll();
}

function deleteAppeal(id) {
  const appeals = loadAll();
  const remaining = appeals.filter((a) => a.id !== id);
  saveAll(remaining);
  if (activeAppealId === id) {
    activeAppealId = null;
    letterPreview.textContent = '';
    letterActions.hidden = true;
  }
  statusEl.textContent = 'Appeal deleted locally.';
  renderAll();
}

function renderSummary(appeals) {
  const stats = {
    total: appeals.length,
    mrDraft: appeals.filter((a) => a.status === 'mr_draft').length,
    mrSent: appeals.filter((a) => a.status === 'mr_sent').length,
    mrRefused: appeals.filter((a) => a.status === 'mr_refused').length,
    tribunalReady: appeals.filter((a) => ['mr_refused', 'tribunal_draft'].includes(a.status)).length,
    closed: appeals.filter((a) => a.status === 'closed').length
  };

  summaryEl.replaceChildren(
    ...[
      { label: 'Total appeals', value: stats.total, tone: 'default' },
      { label: 'MR drafts', value: stats.mrDraft, tone: 'default' },
      { label: 'MR sent', value: stats.mrSent, tone: 'default' },
      { label: 'MR refused', value: stats.mrRefused, tone: stats.mrRefused > 0 ? 'warning' : 'default' },
      { label: 'Tribunal ready', value: stats.tribunalReady, tone: stats.tribunalReady > 0 ? 'warning' : 'default' },
      { label: 'Closed', value: stats.closed, tone: 'default' }
    ].map((c) => {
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

function renderAll() {
  const appeals = loadAll();
  renderSummary(appeals);
  renderAppeals(appeals, listEl);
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
  if (!data.decisionDate) {
    statusEl.textContent = 'Add a decision date before saving.';
    return;
  }
  const appeals = loadAll();
  const now = new Date().toISOString();
  const newAppeal = createAppeal({ ...data, createdAt: now, updatedAt: now });
  appeals.push(newAppeal);
  saveAll(appeals);
  form.reset();
  clearFormDraft();
  activeAppealId = newAppeal.id;
  statusEl.textContent = `Saved appeal for ${findBenefitName(newAppeal.benefitType)}.`;
  const text = generateLetterPreview(newAppeal);
  letterPreview.textContent = text;
  letterActions.hidden = false;
  renderAll();
}

function handleExport() {
  const appeals = loadAll();
  if (appeals.length === 0) {
    statusEl.textContent = 'No appeals to export.';
    return;
  }
  downloadText(serializeAppealsList(appeals), 'benefits-appeals.json', 'application/json');
}

function handleImport(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const __app_parsed = JSON.parse(reader.result);
      if (!Array.isArray(__app_parsed)) throw new Error('not a list');
      const existing = loadAll();
      const merged = [...existing];
      for (const item of __app_parsed) {
        const a = createAppeal(item);
        if (!merged.find((e) => e.id === a.id)) merged.push(a);
      }
      saveAll(merged);
      statusEl.textContent = `Imported ${__app_parsed.length} appeal(s) locally.`;
      renderAll();
    } catch {
      statusEl.textContent = 'Could not import file. Expected a JSON list of appeals.';
    }
  };
  reader.readAsText(file);
}

function handleClearAll() {
  const appeals = loadAll();
  if (appeals.length === 0) {
    statusEl.textContent = 'No appeals to clear.';
    return;
  }
  if (!confirm(`Delete all ${appeals.length} appeal(s) from this browser?`)) return;
  localStorage.removeItem(STORAGE_KEY);
  activeAppealId = null;
  letterPreview.textContent = '';
  letterActions.hidden = true;
  statusEl.textContent = 'All appeals cleared from this browser.';
  renderAll();
}

// Initialise
restoreFormDraft();
renderAll();
initTheme('#theme-toggle');

form?.addEventListener('submit', handleAdd);
form?.addEventListener('input', saveFormDraft);

document.querySelector('#copyLetter')?.addEventListener('click', () => {
  copyText(letterPreview.textContent, 'Letter copied locally.');
});

document.querySelector('#downloadLetter')?.addEventListener('click', () => {
  downloadText(letterPreview.textContent, 'benefits-appeal-letter.txt', 'text/plain');
});

document.querySelector('#printLetter')?.addEventListener('click', () => {
  window.print();
});

document.querySelector('#exportJson')?.addEventListener('click', handleExport);
document.querySelector('#importJson')?.addEventListener('change', handleImport);
document.querySelector('#clearAll')?.addEventListener('click', handleClearAll);

const navToggle = document.querySelector('.nav-toggle');
const primaryNav = document.querySelector('#primary-nav');
navToggle?.addEventListener('click', () => {
  const open = navToggle.getAttribute('aria-expanded') !== 'true';
  navToggle.setAttribute('aria-expanded', String(open));
  primaryNav?.classList.toggle('is-open', open);
});
