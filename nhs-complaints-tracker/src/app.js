// nhs-complaints-tracker/src/app.js — generated bundle (all shared modules inlined)
// Do not edit directly. Edit shared/ modules and re-run: node scripts/bundle-tool.mjs nhs-complaints-tracker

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

// ===== shared/complaints/index.mjs =====
const __oa_mod_0 = (() => {
const { addWorkingDays, parseLocalDate, loadBankHolidays, coversHolidayYears } = __oa_mod_1;


const NHS_STAGES = [
  {
    id: 'pals',
    name: 'PALS (Patient Advice and Liaison Service)',
    description: 'Informal resolution through hospital PALS',
    source: 'nhs-england-complaints'
  },
  {
    id: 'formal',
    name: 'Formal Complaint',
    description: 'Written formal complaint to the trust',
    acknowledgementDays: 3,
    source: 'nhs-england-complaints'
  },
  {
    id: 'phso',
    name: 'Parliamentary and Health Service Ombudsman',
    description: 'Escalation to PHSO after trust responds',
    source: 'phso-complaints'
  }
];

function generateId() {
  return 'cmp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

function addMonths(value, months) {
  const parts = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!parts) return null;
  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)
  ).getUTCDate();
  return [
    target.getUTCFullYear(),
    String(target.getUTCMonth() + 1).padStart(2, '0'),
    String(Math.min(day, lastDay)).padStart(2, '0')
  ].join('-');
}

const VALID_STAGES = NHS_STAGES.map((s) => s.id);

function createComplaintRecord(data) {
  if (!data || !data.patientName) {
    throw new Error('patientName is required');
  }
  const stage = data.stage || 'pals';
  if (!VALID_STAGES.includes(stage)) {
    throw new Error(`Invalid stage "${stage}". Must be one of: ${VALID_STAGES.join(', ')}`);
  }
  return {
    ...data,
    id: generateId(),
    createdAt: new Date().toISOString(),
    status: data.status || 'open',
    patientName: data.patientName,
    stage
  };
}

function getComplaintStages() {
  return [...NHS_STAGES];
}

function getNextStage(currentStage) {
  const idx = NHS_STAGES.findIndex((s) => s.id === currentStage);
  if (idx < 0 || idx >= NHS_STAGES.length - 1) return null;
  return NHS_STAGES[idx + 1].id;
}

// Dates supplied here have distinct meanings: a sent date is not a receipt date.
// This function applies only to formal NHS complaints in England.
function getDeadlineForStage(stageId, receiptDate, options = {}) {
  if (!VALID_STAGES.includes(stageId) || !parseLocalDate(receiptDate)) return null;
  const result = { stageId, receiptDate };
  if (stageId !== 'formal') return result;
  const holidays = loadBankHolidays()['england-and-wales'];
  const acknowledgementDate = addWorkingDays(receiptDate, 3, holidays);
  if (coversHolidayYears(holidays, receiptDate, acknowledgementDate)) {
    result.acknowledgementDate = acknowledgementDate;
  } else {
    result.acknowledgementUnavailable = 'Bank holiday coverage unavailable; check manually.';
  }
  result.sixMonthReviewDate = addMonths(receiptDate, 6);
  if (options.responseTarget && parseLocalDate(options.responseTarget)) {
    result.responseTarget = options.responseTarget;
  }
  if (
    options.extensionDate &&
    options.extensionAgreedOn &&
    parseLocalDate(options.extensionDate) &&
    parseLocalDate(options.extensionAgreedOn) &&
    options.extensionAgreedOn >= receiptDate &&
    options.extensionAgreedOn < result.sixMonthReviewDate &&
    options.extensionDate > result.sixMonthReviewDate
  ) {
    result.relevantPeriodEnd = options.extensionDate;
  } else if (options.extensionDate || options.extensionAgreedOn) {
    result.extensionNeedsReview = true;
  } else {
    result.relevantPeriodEnd = result.sixMonthReviewDate;
  }
  return result;
}

function stageName(stageId) {
  const stage = NHS_STAGES.find((s) => s.id === stageId);
  return stage ? stage.name : stageId;
}

function generateComplaintSummary(complaint) {
  const lines = [];
  lines.push(`Complaint: ${complaint.patientName}`);
  lines.push(`Stage: ${stageName(complaint.stage)}`);
  if (complaint.trustName) lines.push(`Trust: ${complaint.trustName}`);
  if (complaint.reference) lines.push(`Reference: ${complaint.reference}`);
  if (complaint.sentDate) lines.push(`Sent: ${complaint.sentDate}`);
  if (complaint.notes) lines.push(`Notes: ${complaint.notes}`);
  return lines.join('\n');
}

function serializeComplaints(complaints) {
  return JSON.stringify(complaints);
}

function parseComplaints(value) {
  if (!value || typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
return { createComplaintRecord, getComplaintStages, getNextStage, getDeadlineForStage, generateComplaintSummary, serializeComplaints, parseComplaints, NHS_STAGES, generateId, addMonths, VALID_STAGES, stageName };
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
const { createComplaintRecord, getComplaintStages, getNextStage, getDeadlineForStage, generateComplaintSummary, serializeComplaints, parseComplaints } = __oa_mod_0;
const { THEME_STORAGE_KEY, resolveInitialTheme, nextTheme, initTheme } = __oa_mod_3;
const { NHS_STAGES } = __oa_mod_0;
const { stageName } = __oa_mod_0;
const { parseLocalDate } = __oa_mod_2;
const { toLocalDateString } = __oa_mod_2;
const { isWorkingDay } = __oa_mod_2;

// ===== src/tracker.js (imports resolved) =====


const ORGANISATION_TYPES = [
  { value: 'gp', label: 'GP Practice' },
  { value: 'hospital', label: 'Hospital' },
  { value: 'trust', label: 'NHS Trust' },
  { value: 'ccg', label: 'Clinical Commissioning Group' }
];

function addWorkingDaysLocal(date, days) {
  const result = new Date(date);
  let remaining = days;
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    if (isWorkingDay(result)) remaining -= 1;
  }
  result.setHours(0, 0, 0, 0);
  return result;
}

function calculateDaysRemaining(receiptDate, stageId, today = new Date(), responseTarget = '') {
  if (stageId !== 'formal' || !responseTarget || !parseLocalDate(responseTarget)) return null;
  const targetDate = parseLocalDate(responseTarget);
  const today_ = new Date(today);
  today_.setHours(0, 0, 0, 0);
  return Math.round((targetDate - today_) / (1000 * 60 * 60 * 24));
}

function filterByStage(complaints, stageId) {
  if (!stageId) return complaints;
  return complaints.filter((c) => c.stage === stageId);
}

function renderTimeline(complaint) {
  const stages = getComplaintStages();
  const currentIdx = stages.findIndex((s) => s.id === complaint.stage);

  let html = '<ol class="timeline" aria-label="Complaint stages">';
  for (let i = 0; i < stages.length; i++) {
    const stage = stages[i];
    const isComplete = i < currentIdx;
    const isCurrent = i === currentIdx;
    const cls = isComplete
      ? 'timeline-complete'
      : isCurrent
        ? 'timeline-current'
        : 'timeline-future';
    html += `<li class="${cls}" aria-current="${isCurrent ? 'step' : 'false'}">`;
    html += `<strong>${stage.name}</strong>`;
    html += `<span>${stage.description}</span>`;
    html += '</li>';
  }
  html += '</ol>';
  return html;
}

function renderComplaintCard(complaint) {
  const stage = getComplaintStages().find((s) => s.id === complaint.stage);
  const days = calculateDaysRemaining(
    complaint.receiptDate,
    complaint.stage,
    new Date(),
    complaint.finalResponseDate ? '' : complaint.responseTarget
  );

  let deadlineText = complaint.finalResponseDate
    ? 'Final response recorded.'
    : 'No response target recorded. There is no general fixed NHS response period.';
  if (days !== null) {
    if (days < 0) {
      deadlineText = `Response target passed ${Math.abs(days)} day(s) ago. Ask for an update or contact the ombudsman for guidance.`;
    } else if (days === 0) {
      deadlineText = 'Recorded response target is today.';
    } else {
      deadlineText = `${days} day(s) until the recorded response target.`;
    }
  }

  const statusCls = days !== null && days < 0 ? ' status-overdue' : '';

  return `
    <header>
      <h3>${escapeHtml(complaint.trustName || 'Untitled complaint')}</h3>
      <span class="status-pill stage-${escapeHtml(complaint.stage)}">${escapeHtml(stage ? stage.name : complaint.stage)}</span>
    </header>
    <p class="meta">${escapeHtml(complaint.description || 'No description')} — ${escapeHtml(complaint.sentDate || 'not sent')}</p>
    <p class="deadline${statusCls}">${deadlineText}</p>
    <div class="item-actions">
      <button type="button" data-action="view" data-id="${escapeHtml(complaint.id)}">View</button>
      <button type="button" data-action="delete" data-id="${escapeHtml(complaint.id)}" class="secondary">Delete</button>
    </div>`;
}

function renderComplaints(complaints, container) {
  container.replaceChildren();
  if (complaints.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent =
      'No NHS complaints yet. Add one using the form to start tracking complaint stages.';
    container.append(empty);
    return;
  }
  const sorted = [...complaints].sort((a, b) => {
    const aDays = calculateDaysRemaining(a.receiptDate, a.stage, new Date(), a.responseTarget);
    const bDays = calculateDaysRemaining(b.receiptDate, b.stage, new Date(), b.responseTarget);
    const aOverdue = aDays !== null && aDays < 0 ? 0 : 1;
    const bOverdue = bDays !== null && bDays < 0 ? 0 : 1;
    if (aOverdue !== bOverdue) return aOverdue - bOverdue;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });

  for (const complaint of sorted) {
    const item = document.createElement('article');
    item.className = 'complaint-item';
    const days = calculateDaysRemaining(
      complaint.receiptDate,
      complaint.stage,
      new Date(),
      complaint.finalResponseDate ? '' : complaint.responseTarget
    );
    if (days !== null && days < 0) item.classList.add('overdue');
    item.innerHTML = renderComplaintCard(complaint);
    container.append(item);
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export {
  ORGANISATION_TYPES,
  calculateDaysRemaining,
  filterByStage,
  renderTimeline,
  renderComplaintCard,
  renderComplaints,
  escapeHtml,
  createComplaintRecord,
  getComplaintStages,
  getNextStage,
  getDeadlineForStage,
  generateComplaintSummary,
  serializeComplaints,
  parseComplaints
};


// ===== App logic =====
const STORAGE_KEY = 'open-access-uk:nhs-complaints-tracker:complaints';
const FORM_KEY = 'open-access-uk:nhs-complaints-tracker:form-draft';

const form = document.querySelector('#complaint-form');
const list = document.querySelector('#complaint-list');
const summary = document.querySelector('#summary');
const statusEl = document.querySelector('#form-status');
const detailPanel = document.querySelector('#detail-panel');
const detailContent = document.querySelector('#detail-content');
let activeId = null;

function loadAll() {
  return parseComplaints(localStorage.getItem(STORAGE_KEY));
}

function saveAll(complaints) {
  localStorage.setItem(STORAGE_KEY, serializeComplaints(complaints));
}

function values() {
  return Object.fromEntries(new FormData(form).entries());
}

function renderSummary(complaints) {
  const total = complaints.length;
  const open = complaints.filter((c) => c.status === 'open').length;
  const pals = complaints.filter((c) => c.stage === 'pals').length;
  const formal = complaints.filter((c) => c.stage === 'formal').length;
  const phso = complaints.filter((c) => c.stage === 'phso').length;

  const cards = [
    { label: 'Total complaints', value: total, tone: 'default' },
    { label: 'Open', value: open, tone: 'default' },
    { label: 'PALS', value: pals, tone: 'default' },
    { label: 'Formal', value: formal, tone: 'default' },
    { label: 'PHSO', value: phso, tone: 'default' }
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

  const breakdownPanel = document.querySelector('#stage-breakdown');
  if (breakdownPanel) {
    breakdownPanel.replaceChildren(
      ...NHS_STAGES.map((s) => {
        const row = document.createElement('div');
        row.className = 'breakdown-row';
        const label = document.createElement('span');
        label.textContent = s.name;
        const value = document.createElement('span');
        value.textContent = complaints.filter((c) => c.stage === s.id).length;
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
  const stage = NHS_STAGES.find((s) => s.id === complaint.stage);
  const days = calculateDaysRemaining(complaint.receiptDate, complaint.stage, new Date(), complaint.finalResponseDate ? '' : complaint.responseTarget);
  const orgType = ORGANISATION_TYPES.find((t) => t.value === complaint.organisationType);

  const header = document.createElement('div');
  const title = document.createElement('h2');
  title.textContent = complaint.trustName || 'Untitled complaint';
  const status = document.createElement('span');
  status.className = `status-pill stage-${complaint.stage}`;
  status.textContent = stage ? stage.name : complaint.stage;
  header.append(title, status);

  const grid = document.createElement('dl');
  grid.className = 'detail-grid';
  const fields = [
    ['Organisation type', orgType ? orgType.label : complaint.organisationType || 'Not specified'],
    ['Description', complaint.description || 'Not specified'],
    ['Reference', complaint.reference || 'Not provided'],
    ['Sent date', complaint.sentDate || 'Not recorded'],
    ['Formal complaint received', complaint.receiptDate || 'Not confirmed'],
    ['Agreed or notified response date', complaint.responseTarget || 'Not recorded'],
    ['Personal reminder (not a legal deadline)', complaint.reminderDate || 'Not recorded'],
    ['Final response received', complaint.finalResponseDate || 'Not recorded'],
    ['Formal acknowledgement by', (complaint.stage === 'formal' && getDeadlineForStage('formal', complaint.receiptDate)?.acknowledgementDate) || 'Not calculated; check receipt date and bank holiday coverage'],
    ['Delay notification trigger', complaint.finalResponseDate ? 'Final response recorded' : (complaint.stage === 'formal' && getDeadlineForStage('formal', complaint.receiptDate, complaint)?.relevantPeriodEnd) || 'Not calculated; check receipt and extension details'],
    [
      'Deadline',
      days === null
        ? 'No agreed or notified response date recorded'
        : days < 0
          ? `Response target passed ${Math.abs(days)} day(s) ago`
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

  const dateEditor = document.createElement('form');
  const dateHeading = document.createElement('h3');
  dateHeading.textContent = 'Update confirmed formal complaint dates';
  dateEditor.append(dateHeading);
  for (const [key, labelText] of [
    ['receiptDate', 'Date received by organisation'], ['responseTarget', 'Agreed or notified response date'],
    ['extensionDate', 'Longer relevant period end'], ['extensionAgreedOn', 'Date longer period was agreed'],
    ['reminderDate', 'Personal follow-up reminder (not a legal deadline)'],
    ['finalResponseDate', 'Final response received']
  ]) {
    const label = document.createElement('label');
    label.textContent = labelText;
    const input = document.createElement('input');
    input.type = 'date'; input.name = key; input.value = complaint[key] || '';
    label.append(input); dateEditor.append(label);
  }
  const saveDates = document.createElement('button');
  saveDates.type = 'submit'; saveDates.textContent = 'Save dates'; dateEditor.append(saveDates);
  dateEditor.addEventListener('submit', (event) => {
    event.preventDefault();
    const dates = Object.fromEntries(new FormData(dateEditor).entries());
    const all = loadAll();
    const index = all.findIndex(c => c.id === complaint.id);
    if (index < 0) return;
    all[index] = { ...all[index], ...dates, updatedAt: new Date().toISOString() };
    saveAll(all); statusEl.textContent = 'Complaint dates saved locally.'; renderAll();
  });
  const timelineSection = document.createElement('section');
  const timelineHeading = document.createElement('h3');
  timelineHeading.textContent = 'Complaint timeline';
  timelineSection.append(timelineHeading);
  timelineSection.insertAdjacentHTML('beforeend', renderTimeline(complaint));

  const notesSection = document.createElement('section');
  const notesHeading = document.createElement('h3');
  notesHeading.textContent = 'Outcome / Response';
  const notesText = document.createElement('p');
  notesText.className = 'body-text';
  notesText.textContent = complaint.outcome || complaint.notes || 'No outcome recorded yet.';
  notesSection.append(notesHeading, notesText);

  const summarySection = document.createElement('section');
  const summaryHeading = document.createElement('h3');
  summaryHeading.textContent = 'Complaint summary';
  const summaryText = document.createElement('pre');
  summaryText.className = 'code-window';
  summaryText.textContent = generateComplaintSummary(complaint);
  summarySection.append(summaryHeading, summaryText);

  const actions = document.createElement('div');
  actions.className = 'detail-actions';

  const stageForm = document.createElement('div');
  stageForm.className = 'status-form';
  const stageLabel = document.createElement('label');
  stageLabel.htmlFor = 'detail-stage';
  stageLabel.textContent = 'Update stage';
  const stageSelect = document.createElement('select');
  stageSelect.id = 'detail-stage';
  for (const s of NHS_STAGES) {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = s.name;
    stageSelect.append(opt);
  }
  stageSelect.value = complaint.stage;
  stageSelect.addEventListener('change', () => updateStage(complaint.id, stageSelect.value));
  stageForm.append(stageLabel, stageSelect);

  const nextStage = getNextStage(complaint.stage);
  const advanceBtn = document.createElement('button');
  advanceBtn.type = 'button';
  advanceBtn.textContent = nextStage ? `Advance to ${stageName(nextStage)}` : 'Final stage reached';
  advanceBtn.disabled = !nextStage;
  advanceBtn.addEventListener('click', () => {
    if (nextStage) updateStage(complaint.id, nextStage);
  });

  const copySummary = document.createElement('button');
  copySummary.type = 'button';
  copySummary.className = 'secondary';
  copySummary.textContent = 'Copy summary';
  copySummary.addEventListener('click', () =>
    copyText(generateComplaintSummary(complaint), 'Summary copied locally.')
  );

  const copyPalsLetter = document.createElement('button');
  copyPalsLetter.type = 'button';
  copyPalsLetter.className = 'secondary';
  copyPalsLetter.textContent = 'Copy PALS letter';
  copyPalsLetter.addEventListener('click', () =>
    copyText(buildPalsLetter(complaint), 'PALS letter copied locally.')
  );

  const copyPhsoLetter = document.createElement('button');
  copyPhsoLetter.type = 'button';
  copyPhsoLetter.className = 'secondary';
  copyPhsoLetter.textContent = 'Copy PHSO escalation letter';
  copyPhsoLetter.addEventListener('click', () =>
    copyText(buildPhsoLetter(complaint), 'PHSO letter copied locally.')
  );

  actions.append(stageForm, advanceBtn, copySummary, copyPalsLetter, copyPhsoLetter);
  detailContent.append(header, grid, dateEditor, timelineSection, notesSection, summarySection, actions);
}

function buildPalsLetter(complaint) {
  const today = new Date().toISOString().slice(0, 10);
  const body = [
    `To: ${complaint.trustName || '[Trust name]'} PALS`,
    `Date: ${today}`,
    `Reference: ${complaint.reference || 'Not provided'}`,
    '',
    `Dear PALS,`,
    '',
    `I am writing to raise a concern regarding my care / the care of ${complaint.patientName || '[Patient name]'}.`,
    '',
    `Organisation: ${complaint.trustName || 'Not specified'}`,
    `Date sent: ${complaint.sentDate || 'Not recorded'}`,
    '',
    `Details of concern:`,
    complaint.description || '[Description of concern]',
    '',
    `I would appreciate it if you could look into this matter and get back to me.`,
    '',
    `Yours sincerely,`,
    complaint.patientName || '[Your name]'
  ];
  return body.join('\n');
}

function buildPhsoLetter(complaint) {
  const today = new Date().toISOString().slice(0, 10);
  const body = [
    `To: Parliamentary and Health Service Ombudsman`,
    `Date: ${today}`,
    '',
    `Dear PHSO,`,
    '',
    `I am writing to complain about the handling of my complaint by ${complaint.trustName || '[Trust name]'}.`,
    '',
    `Complainant: ${complaint.patientName || '[Your name]'}`,
    `Trust: ${complaint.trustName || 'Not specified'}`,
    `Original complaint date: ${complaint.sentDate || 'Not recorded'}`,
    `Trust reference: ${complaint.reference || 'Not provided'}`,
    `Current stage: ${stageName(complaint.stage)}`,
    '',
    `Summary of the complaint:`,
    complaint.description || '[Description of complaint]',
    '',
    `Outcome received:`,
    complaint.outcome || complaint.notes || 'No satisfactory response received.',
    '',
    `I would like the PHSO to investigate whether the trust has handled this complaint properly.`,
    '',
    `Yours sincerely,`,
    complaint.patientName || '[Your name]'
  ];
  return body.join('\n');
}

function updateStage(id, stage) {
  const complaints = loadAll();
  const idx = complaints.findIndex((c) => c.id === id);
  if (idx === -1) return;
  complaints[idx] = { ...complaints[idx], stage, updatedAt: new Date().toISOString() };
  saveAll(complaints);
  statusEl.textContent = `Stage updated to ${stageName(stage)}.`;
  renderAll();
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
  if (!data.organisationName?.trim()) {
    statusEl.textContent = 'Add an organisation name before saving.';
    return;
  }
  const complaints = loadAll();
  const now = new Date().toISOString();
  const newComplaint = createComplaintRecord({
    patientName: data.organisationName,
    trustName: data.organisationName,
    organisationType: data.organisationType,
    stage: data.stage,
    sentDate: data.sentDate,
    receiptDate: data.receiptDate,
    responseTarget: data.responseTarget,
    extensionDate: data.extensionDate,
    extensionAgreedOn: data.extensionAgreedOn,
    finalResponseDate: data.finalResponseDate,
    reminderDate: data.reminderDate,
    reference: data.reference,
    description: data.description,
    notes: data.description,
    outcome: data.outcome,
    createdAt: now,
    updatedAt: now
  });
  complaints.push(newComplaint);
  saveAll(complaints);
  form.reset();
  clearFormDraft();
  activeId = newComplaint.id;
  statusEl.textContent = `Saved complaint for ${newComplaint.trustName}.`;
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
      'trustName',
      'organisationType',
      'stage',
      'sentDate',
      'reference',
      'status',
      'createdAt'
    ];
    const rows = complaints.map((c) => [
      c.id,
      csvField(c.trustName),
      c.organisationType || '',
      c.stage,
      c.sentDate,
      csvField(c.reference),
      c.status,
      c.createdAt
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    downloadText(csv, 'nhs-complaints.csv', 'text/csv');
  } else {
    downloadText(
      serializeComplaints(complaints),
      'nhs-complaints.json',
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
      const parsed = JSON.parse(reader.result);
      if (!Array.isArray(parsed)) throw new Error('not a list');
      const existing = loadAll();
      const merged = [...existing];
      for (const item of parsed) {
        const c = item;
        if (!c || typeof c.id !== 'string' || !c.id || typeof c.patientName !== 'string' || !c.patientName || !getComplaintStages().some(stage => stage.id === c.stage)) throw new Error('invalid complaint');
        if (!merged.find((e) => e.id === c.id)) merged.push(c);
      }
      saveAll(merged);
      statusEl.textContent = `Imported ${parsed.length} complaint(s) locally.`;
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
