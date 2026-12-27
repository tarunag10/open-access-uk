// immigration-complaints/src/app.js — generated bundle (all shared modules inlined)
// Do not edit directly. Edit shared/ modules and re-run: node scripts/bundle-tool.mjs immigration-complaints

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

// ===== shared/immigration/index.mjs =====
const __oa_mod_0 = (() => {
const { addWorkingDays } = __oa_mod_1;


const COMPLAINT_TYPES = [
  {
    id: 'visa-delay',
    name: 'Visa Processing Delay',
    deadlineWorkingDays: 20,
    escalationLevel: 1,
    source: 'home-office-complaints',
    description: 'Delay in processing visa applications'
  },
  {
    id: 'brp-issue',
    name: 'Biometric Residence Permit Issue',
    deadlineWorkingDays: 20,
    escalationLevel: 1,
    source: 'home-office-complaints',
    description: 'Issues with BRP card (incorrect details, not received, damaged)'
  },
  {
    id: 'sponsorship-complaint',
    name: 'Sponsorship Complaint',
    deadlineWorkingDays: 20,
    escalationLevel: 1,
    source: 'home-office-complaints',
    description: 'Complaints about sponsor licence decisions'
  },
  {
    id: 'right-to-rent',
    name: 'Right to Rent Dispute',
    deadlineWorkingDays: 20,
    escalationLevel: 1,
    source: 'home-office-complaints',
    description: 'Disputes about right to rent checks'
  },
  {
    id: 'asylum-support',
    name: 'Asylum Support Complaint',
    deadlineWorkingDays: 20,
    escalationLevel: 1,
    source: 'home-office-complaints',
    description: 'Complaints about asylum support decisions'
  },
  {
    id: 'immigration-detention',
    name: 'Immigration Detention Complaint',
    deadlineWorkingDays: 20,
    escalationLevel: 1,
    source: 'home-office-complaints',
    description: 'Complaints about detention conditions or decisions'
  }
];

const ESCALATION_ROUTE = ['Home Office', 'ICIBI', 'Parliamentary Ombudsman'];

const REQUIRED_DOCUMENTS = {
  'visa-delay': [
    'Copy of visa application and confirmation email',
    'Application reference number',
    'Proof of submission date',
    'Any correspondence with Home Office',
    'Evidence of urgency (e.g. travel bookings, employment start date)'
  ],
  'brp-issue': [
    'Copy of BRP card (front and back)',
    'Passport or travel document',
    'Application reference number',
    'Proof of collection or delivery attempt',
    'Any correspondence with Home Office'
  ],
  'sponsorship-complaint': [
    'Sponsor licence reference number',
    'Worker reference number',
    'Copy of sponsorship documents',
    'Any correspondence with Home Office',
    'Evidence of financial or reputational impact'
  ],
  'right-to-rent': [
    'Right to Rent check code or share code',
    'Passport or immigration document',
    'Tenancy agreement',
    'Any correspondence with landlord or agent',
    'Evidence of right to rent status'
  ],
  'asylum-support': [
    'Asylum support application reference',
    'National Asylum Support Service (NASS) letter',
    'Evidence of financial hardship',
    'Any correspondence with Home Office',
    'Medical or welfare evidence (if relevant)'
  ],
  'immigration-detention': [
    'Detention centre name and location',
    'Date of detention',
    'Immigration detention reference number',
    'Any correspondence with Home Office',
    'Medical or welfare evidence (if relevant)',
    'Legal representation details'
  ]
};

const HOME_OFFICE_CONTACTS = {
  'visa-delay': {
    email: 'ukvisafree@fcdo.gov.uk',
    phone: '0300 123 2241',
    post: 'UK Visas and Immigration, PO Box 306, Liverpool, L2 8PJ'
  },
  'brp-issue': {
    email: 'BRPcollection@homeoffice.gov.uk',
    phone: '0300 123 2241',
    post: 'Biometric Residence Permits, PO Box 583, Glasgow, G3 8HN'
  },
  'sponsorship-complaint': {
    email: 'sponsorshipcomplaints@homeoffice.gov.uk',
    phone: '0300 123 2241',
    post: 'Sponsorship and Licensing, PO Box 306, Liverpool, L2 8PJ'
  },
  'right-to-rent': {
    email: 'righttorent@homeoffice.gov.uk',
    phone: '0300 123 2241',
    post: 'Immigration Enforcement, PO Box 306, Liverpool, L2 8PJ'
  },
  'asylum-support': {
    email: 'asylumsupport@homeoffice.gov.uk',
    phone: '0808 801 0800',
    post: 'Asylum Support, PO Box 306, Liverpool, L2 8PJ'
  },
  'immigration-detention': {
    email: 'irc@homeoffice.gov.uk',
    phone: '0808 801 0800',
    post: 'Immigration Enforcement, PO Box 306, Liverpool, L2 8PJ'
  }
};

function typeById(id) {
  return COMPLAINT_TYPES.find((t) => t.id === id) || null;
}

function getComplaintTypes() {
  return [...COMPLAINT_TYPES];
}

function getComplaintDeadlines(typeId, startDate) {
  const type = typeById(typeId);
  if (!type || !startDate) return null;
  const deadlineDate = addWorkingDays(startDate, type.deadlineWorkingDays);
  return {
    type: type.id,
    typeName: type.name,
    deadlineWorkingDays: type.deadlineWorkingDays,
    startDate,
    deadlineDate,
    varies: typeId === 'asylum-support'
  };
}

function generateComplaintText(data) {
  if (!data || !data.complainantName) throw new Error('complainantName is required');
  if (!data.type) throw new Error('type is required');
  const type = typeById(data.type);
  const typeName = type ? type.name : data.type;
  const lines = [
    'COMPLAINT TO THE HOME OFFICE',
    '',
    `Date: ${new Date().toISOString().slice(0, 10)}`,
    '',
    `To: Home Office Complaints`,
    '',
    `I am writing to make a formal complaint regarding: ${typeName}.`,
    '',
    `Complainant Name: ${data.complainantName}`,
    `Complainant Address: ${data.complainantAddress || 'Not provided'}`,
    `Application Reference: ${data.applicationReference || 'Not provided'}`,
    `Date Submitted: ${data.dateSubmitted || 'Not provided'}`,
    '',
    'Description of Issue:',
    `${data.descriptionOfIssue || 'Not provided'}`,
    '',
    'Desired Outcome:',
    `${data.desiredOutcome || 'Not provided'}`,
    '',
    'I look forward to receiving your acknowledgement within 5 working days and a full response within 20 working days.',
    '',
    'Yours sincerely,',
    data.complainantName
  ];
  return lines.join('\n');
}

function getEscalationRoute(typeId) {
  const type = typeById(typeId);
  if (!type) return null;
  return [...ESCALATION_ROUTE];
}

function getRequiredDocuments(typeId) {
  const docs = REQUIRED_DOCUMENTS[typeId];
  if (!docs) return null;
  return [...docs];
}

function generateICIBIText(data) {
  if (!data || !data.complainantName) throw new Error('complainantName is required');
  const lines = [
    'ICIBI COMPLAINT ESCALATION',
    '',
    `Date: ${new Date().toISOString().slice(0, 10)}`,
    '',
    'To: Independent Chief Inspector of Borders and Immigration (ICIBI)',
    '',
    'I am escalating a complaint that has not been resolved through the standard Home Office complaints process.',
    '',
    `Complainant Name: ${data.complainantName}`,
    `Original Complaint Date: ${data.originalComplaintDate || 'Not provided'}`,
    `Home Office Reference: ${data.homeOfficeReference || 'Not provided'}`,
    `Complaint Type: ${data.complaintType || 'Not provided'}`,
    '',
    'Summary of Complaint:',
    `${data.summary || 'Not provided'}`,
    '',
    'The Home Office has failed to provide a satisfactory response within the required timeframe. I request that the ICIBI investigate this matter.',
    '',
    'Yours sincerely,',
    data.complainantName
  ];
  return lines.join('\n');
}

function getHomeOfficeContactInfo(typeId) {
  const info = HOME_OFFICE_CONTACTS[typeId];
  if (!info) return null;
  return { ...info };
}

function serializeImmigration(value) {
  return JSON.stringify(value);
}

function parseImmigration(value) {
  if (!value || typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
return { getComplaintTypes, getComplaintDeadlines, generateComplaintText, getEscalationRoute, getRequiredDocuments, generateICIBIText, getHomeOfficeContactInfo, serializeImmigration, parseImmigration, COMPLAINT_TYPES, ESCALATION_ROUTE, REQUIRED_DOCUMENTS, HOME_OFFICE_CONTACTS, typeById };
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
const { getComplaintTypes, getComplaintDeadlines, generateComplaintText, getEscalationRoute, getRequiredDocuments, generateICIBIText, getHomeOfficeContactInfo, serializeImmigration, parseImmigration } = __oa_mod_0;
const { THEME_STORAGE_KEY, resolveInitialTheme, nextTheme, initTheme } = __oa_mod_3;
const { COMPLAINT_TYPES } = __oa_mod_0;
const { typeById } = __oa_mod_0;

// ===== src/tracker.js (imports resolved) =====



function calculateDaysRemaining(sentDate, typeId, today = new Date()) {
  const deadline = getComplaintDeadlines(typeId, sentDate);
  if (!deadline || !deadline.deadlineDate) return null;

  const match = String(deadline.deadlineDate).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const target = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today_ = new Date(today);
  today_.setHours(0, 0, 0, 0);
  return Math.round((target - today_) / (1000 * 60 * 60 * 24));
}

function filterByType(complaints, typeId) {
  if (!typeId) return complaints;
  return complaints.filter((c) => c.complaintType === typeId);
}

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

function renderComplaintCard(complaint) {
  const type = typeById(complaint.complaintType);
  const days = calculateDaysRemaining(complaint.dateSubmitted, complaint.complaintType);

  let deadlineText = 'Add a submission date to see the deadline.';
  if (days !== null) {
    if (days < 0) {
      deadlineText = `Overdue by ${Math.abs(days)} day(s). Consider escalating.`;
    } else if (days === 0) {
      deadlineText = 'Deadline is today.';
    } else {
      deadlineText = `${days} day(s) remaining.`;
    }
  }

  const statusCls = days !== null && days < 0 ? ' status-overdue' : '';

  return `
    <header>
      <h3>${escapeHtml(complaint.complainantName || 'Untitled complaint')}</h3>
      <span class="status-pill type-${complaint.complaintType}">${type ? type.name : complaint.complaintType}</span>
    </header>
    <p class="meta">${escapeHtml(complaint.description || 'No description')} — ${complaint.dateSubmitted || 'not submitted'}</p>
    <p class="deadline${statusCls}">${deadlineText}</p>
    <div class="item-actions">
      <button type="button" data-action="view" data-id="${complaint.id}">View</button>
      <button type="button" data-action="delete" data-id="${complaint.id}" class="secondary">Delete</button>
    </div>`;
}

function renderComplaints(complaints, container) {
  container.replaceChildren();
  if (complaints.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = 'No immigration complaints yet. Add one using the form to start tracking.';
    container.append(empty);
    return;
  }
  const sorted = [...complaints].sort((a, b) => {
    const aDays = calculateDaysRemaining(a.dateSubmitted, a.complaintType);
    const bDays = calculateDaysRemaining(b.dateSubmitted, b.complaintType);
    const aOverdue = aDays !== null && aDays < 0 ? 0 : 1;
    const bOverdue = bDays !== null && bDays < 0 ? 0 : 1;
    if (aOverdue !== bOverdue) return aOverdue - bOverdue;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });

  for (const complaint of sorted) {
    const item = document.createElement('article');
    item.className = 'complaint-item';
    const days = calculateDaysRemaining(complaint.dateSubmitted, complaint.complaintType);
    if (days !== null && days < 0) item.classList.add('overdue');
    item.innerHTML = renderComplaintCard(complaint);
    container.append(item);
  }
}

export {
  COMPLAINT_TYPES,
  typeById,
  calculateDaysRemaining,
  filterByType,
  renderComplaintCard,
  renderComplaints,
  escapeHtml,
  getComplaintTypes,
  getComplaintDeadlines,
  generateComplaintText,
  getEscalationRoute,
  getRequiredDocuments,
  generateICIBIText,
  getHomeOfficeContactInfo,
  serializeImmigration,
  parseImmigration
};


// ===== App logic =====
const STORAGE_KEY = 'open-access-uk:immigration-complaints:complaints';
const FORM_KEY = 'open-access-uk:immigration-complaints:form-draft';

const form = document.querySelector('#complaint-form');
const list = document.querySelector('#complaint-list');
const summary = document.querySelector('#summary');
const statusEl = document.querySelector('#form-status');
const detailPanel = document.querySelector('#detail-panel');
const detailContent = document.querySelector('#detail-content');
let activeId = null;

function loadAll() {
  return parseImmigration(localStorage.getItem(STORAGE_KEY));
}

function saveAll(complaints) {
  localStorage.setItem(STORAGE_KEY, serializeImmigration(complaints));
}

function values() {
  return Object.fromEntries(new FormData(form).entries());
}

function generateComplaintId() {
  return 'icmp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function createImmigrationComplaint(data) {
  return {
    id: generateComplaintId(),
    createdAt: new Date().toISOString(),
    status: 'open',
    complaintType: data.complaintType || 'visa-delay',
    complainantName: data.complainantName,
    complainantAddress: data.complainantAddress || '',
    applicationReference: data.applicationReference || '',
    dateSubmitted: data.dateSubmitted || '',
    description: data.description || '',
    desiredOutcome: data.desiredOutcome || ''
  };
}

function renderSummary(complaints) {
  const total = complaints.length;
  const open = complaints.filter((c) => c.status === 'open').length;
  const visaDelay = complaints.filter((c) => c.complaintType === 'visa-delay').length;
  const brpIssue = complaints.filter((c) => c.complaintType === 'brp-issue').length;
  const sponsorship = complaints.filter((c) => c.complaintType === 'sponsorship-complaint').length;

  const cards = [
    { label: 'Total complaints', value: total, tone: 'default' },
    { label: 'Open', value: open, tone: 'default' },
    { label: 'Visa delays', value: visaDelay, tone: 'default' },
    { label: 'BRP issues', value: brpIssue, tone: 'default' },
    { label: 'Sponsorship', value: sponsorship, tone: 'default' }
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

  const breakdownPanel = document.querySelector('#__app_type-breakdown');
  if (breakdownPanel) {
    breakdownPanel.replaceChildren(
      ...COMPLAINT_TYPES.map((t) => {
        const row = document.createElement('div');
        row.className = 'breakdown-row';
        const label = document.createElement('span');
        label.textContent = t.name;
        const value = document.createElement('span');
        value.textContent = complaints.filter((c) => c.complaintType === t.id).length;
        row.append(label, value);
        return row;
      })
    );
  }
}

function renderList(complaints) {
  renderComplaints(complaints, list);
  list.querySelectorAll('[data-action="view"]').forEach((btn) => {
    btn.addEventListener('click', () => selectComplaint(btn.dataset.id));
  });
  list.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', () => deleteComplaint(btn.dataset.id));
  });
}

function selectComplaint(id) {
  activeId = id;
  const complaints = loadAll();
  const complaint = complaints.find((c) => c.id === id);
  if (!complaint) {
    detailPanel.hidden = true;
    return;
  }
  detailPanel.hidden = false;
  renderDetail(complaint);
  renderList(complaints);
}

function renderDetail(complaint) {
  detailContent.replaceChildren();
  const __app_type = typeById(complaint.complaintType);
  const days = calculateDaysRemaining(complaint.dateSubmitted, complaint.complaintType);
  const contacts = getHomeOfficeContactInfo(complaint.complaintType);
  const __app_docs = getRequiredDocuments(complaint.complaintType);

  const header = document.createElement('div');
  const title = document.createElement('h2');
  title.textContent = complaint.complainantName || 'Untitled complaint';
  const status = document.createElement('span');
  status.className = `status-pill __app_type-${complaint.complaintType}`;
  status.textContent = __app_type ? __app_type.name : complaint.complaintType;
  header.append(title, status);

  const grid = document.createElement('dl');
  grid.className = 'detail-grid';
  const fields = [
    ['Complaint __app_type', __app_type ? __app_type.name : complaint.complaintType],
    ['Application reference', complaint.applicationReference || 'Not provided'],
    ['Date submitted', complaint.dateSubmitted || 'Not recorded'],
    ['Description', complaint.description || 'Not specified'],
    ['Desired outcome', complaint.desiredOutcome || 'Not specified'],
    [
      'Deadline',
      days === null
        ? 'Add a submission date'
        : days < 0
          ? `Overdue by ${Math.abs(days)} day(s)`
          : `${days} day(s) remaining`
    ],
    ['Created', new Date(complaint.createdAt).toLocaleString()]
  ];
  for (const [label, value] of fields) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    grid.append(dt, dd);
  }

  const contactSection = document.createElement('section');
  const contactHeading = document.createElement('h3');
  contactHeading.textContent = 'Home Office contact';
  contactSection.append(contactHeading);
  if (contacts) {
    const contactList = document.createElement('div');
    contactList.className = 'body-text';
    contactList.textContent = `Email: ${contacts.email}\nPhone: ${contacts.phone}\nPost: ${contacts.post}`;
    contactSection.append(contactList);
  }

  const docsSection = document.createElement('section');
  const docsHeading = document.createElement('h3');
  docsHeading.textContent = 'Document checklist';
  docsSection.append(docsHeading);
  if (__app_docs) {
    const ul = document.createElement('ul');
    ul.className = 'body-text';
    for (const doc of __app_docs) {
      const li = document.createElement('li');
      li.textContent = doc;
      ul.append(li);
    }
    docsSection.append(ul);
  }

  const escalationSection = document.createElement('section');
  const escalationHeading = document.createElement('h3');
  escalationHeading.textContent = 'Escalation route';
  escalationSection.append(escalationHeading);
  const route = getEscalationRoute(complaint.complaintType);
  if (route) {
    const routeText = document.createElement('div');
    routeText.className = 'body-text';
    routeText.textContent = route.join(' → ');
    escalationSection.append(routeText);
  }

  const actions = document.createElement('div');
  actions.className = 'detail-actions';

  const copyComplaint = document.createElement('button');
  copyComplaint.__app_type = 'button';
  copyComplaint.textContent = 'Copy complaint letter';
  copyComplaint.addEventListener('click', () =>
    copyText(buildComplaintLetter(complaint), 'Complaint letter copied locally.')
  );

  const copyICIBI = document.createElement('button');
  copyICIBI.__app_type = 'button';
  copyICIBI.className = 'secondary';
  copyICIBI.textContent = 'Copy ICIBI escalation';
  copyICIBI.addEventListener('click', () =>
    copyText(buildICIBILetter(complaint), 'ICIBI letter copied locally.')
  );

  actions.append(copyComplaint, copyICIBI);
  detailContent.append(header, grid, contactSection, docsSection, escalationSection, actions);
}

function buildComplaintLetter(complaint) {
  return generateComplaintText({
    complainantName: complaint.complainantName,
    __app_type: complaint.complaintType,
    complainantAddress: complaint.complainantAddress,
    applicationReference: complaint.applicationReference,
    dateSubmitted: complaint.dateSubmitted,
    descriptionOfIssue: complaint.description,
    desiredOutcome: complaint.desiredOutcome
  });
}

function buildICIBILetter(complaint) {
  return generateICIBIText({
    complainantName: complaint.complainantName,
    originalComplaintDate: complaint.dateSubmitted,
    homeOfficeReference: complaint.applicationReference,
    complaintType: typeById(complaint.complaintType)?.name || complaint.complaintType,
    summary: complaint.description
  });
}

function deleteComplaint(id) {
  const complaints = loadAll();
  const remaining = complaints.filter((c) => c.id !== id);
  saveAll(remaining);
  if (activeId === id) {
    activeId = null;
    detailPanel.hidden = true;
  }
  statusEl.textContent = 'Complaint deleted locally.';
  renderAll();
}

function renderAll() {
  const complaints = loadAll();
  renderSummary(complaints);
  renderList(complaints);
  if (activeId) {
    const complaint = complaints.find((c) => c.id === activeId);
    if (complaint) renderDetail(complaint);
  }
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
  const blob = new Blob([text], { __app_type: mimeType });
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
  if (!data.complainantName?.trim()) {
    statusEl.textContent = 'Add a complainant name before saving.';
    return;
  }
  const complaints = loadAll();
  const newComplaint = createImmigrationComplaint({
    complaintType: data.complaintType,
    complainantName: data.complainantName,
    complainantAddress: data.complainantAddress,
    applicationReference: data.applicationReference,
    dateSubmitted: data.dateSubmitted,
    description: data.description,
    desiredOutcome: data.desiredOutcome
  });
  complaints.push(newComplaint);
  saveAll(complaints);
  form.reset();
  clearFormDraft();
  activeId = newComplaint.id;
  statusEl.textContent = `Saved complaint for ${newComplaint.complainantName}.`;
  renderAll();
}

function handleExport(format) {
  const complaints = loadAll();
  if (complaints.length === 0) {
    statusEl.textContent = 'No complaints to export.';
    return;
  }
  if (format === 'csv') {
    const headers = [
      'id',
      'complainantName',
      'complaintType',
      'applicationReference',
      'dateSubmitted',
      'status',
      'createdAt'
    ];
    const rows = complaints.map((c) => [
      c.id,
      csvField(c.complainantName),
      c.complaintType,
      csvField(c.applicationReference),
      c.dateSubmitted,
      c.status,
      c.createdAt
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    downloadText(csv, 'immigration-complaints.csv', 'text/csv');
  } else {
    downloadText(
      serializeImmigration(complaints),
      'immigration-complaints.json',
      'application/json'
    );
  }
}

function csvField(value) {
  const str = String(value || '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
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
        const c = createImmigrationComplaint(item);
        if (!merged.find((e) => e.id === c.id)) merged.push(c);
      }
      saveAll(merged);
      statusEl.textContent = `Imported ${__app_parsed.length} complaint(s) locally.`;
      renderAll();
    } catch {
      statusEl.textContent = 'Could not import file. Expected a JSON list of complaints.';
    }
  };
  reader.readAsText(file);
}

function handleClearAll() {
  const complaints = loadAll();
  if (complaints.length === 0) {
    statusEl.textContent = 'No complaints to clear.';
    return;
  }
  if (!confirm(`Delete all ${complaints.length} complaint(s) from this browser?`)) return;
  localStorage.removeItem(STORAGE_KEY);
  activeId = null;
  detailPanel.hidden = true;
  statusEl.textContent = 'All complaints cleared from this browser.';
  renderAll();
}

// ===== Initialise =====
restoreFormDraft();

form.addEventListener('submit', handleAdd);
form.addEventListener('input', saveFormDraft);

const exportCsvBtn = document.querySelector('#exportCsv');
const exportJsonBtn = document.querySelector('#exportJson');
const importInput = document.querySelector('#importJson');
const clearAllBtn = document.querySelector('#clearAll');

exportCsvBtn?.addEventListener('click', () => handleExport('csv'));
exportJsonBtn?.addEventListener('click', () => handleExport('json'));
importInput?.addEventListener('change', handleImport);
clearAllBtn?.addEventListener('click', handleClearAll);


renderAll();
initTheme('#theme-toggle');

const navToggle = document.querySelector('.nav-toggle');
const primaryNav = document.querySelector('#primary-nav');
navToggle?.addEventListener('click', () => {
  const open = navToggle.getAttribute('aria-expanded') !== 'true';
  navToggle.setAttribute('aria-expanded', String(open));
  primaryNav?.classList.toggle('is-open', open);
});
