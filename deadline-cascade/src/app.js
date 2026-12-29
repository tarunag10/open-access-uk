// deadline-cascade/src/app.js — generated bundle (all shared modules inlined)
// Do not edit directly. Edit shared/ modules and re-run: node scripts/bundle-tool.mjs deadline-cascade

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
const __oa_mod_3 = (() => {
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

// ===== shared/cascade/index.mjs =====
const __oa_mod_0 = (() => {
const { addWorkingDays, parseLocalDate, toLocalDateString, formatDateForDisplay, buildICS, loadBankHolidays, coversHolidayYears } = __oa_mod_1;
const { getDeadlineForStage } = __oa_mod_3;



// A later stage cannot be dated from an earlier stage that may never happen.
// Only the recorded start is represented until the relevant event is known.
const CASCADE_TEMPLATES = [
  {
    id: 'foi-complaint',
    name: 'FOI Complaint',
    description: 'Record a request; review and ICO dates depend on later events.',
    source: 'foia-2000',
    steps: [
      {
        name: 'FOI request submitted',
        offsetDays: 0,
        workingDays: false,
        description:
          'Record the actual request date. Check receipt and applicable FOI exceptions separately.'
      }
    ]
  },
  {
    id: 'nhs-complaint',
    name: 'NHS Complaint',
    description:
      'Record an informal or formal NHS complaint; enter confirmed dates in NHS Complaints Tracker.',
    source: 'nhs-england-complaints',
    steps: [
      {
        name: 'Contact recorded',
        offsetDays: 0,
        workingDays: false,
        description:
          'This date is not necessarily formal complaint receipt. PALS is optional; no general 25-working-day response period applies.'
      }
    ]
  },
  {
    id: 'housing-repair',
    name: 'Housing Repair',
    description:
      'Record a repair report; complaint stages depend on actual events and the applicable code.',
    source: 'housing-ombudsman-guidance',
    steps: [
      {
        name: 'Repair reported',
        offsetDays: 0,
        workingDays: false,
        description: 'Check the landlord policy, repair urgency and applicable law.'
      }
    ]
  },
  {
    id: 'benefits-appeal',
    name: 'Benefits Appeal',
    description: 'Record a decision; appeal stages depend on actual notices.',
    source: 'dwp-appeals-guidance',
    steps: [
      {
        name: 'Decision date recorded',
        offsetDays: 0,
        workingDays: false,
        description:
          'Check the decision letter and the applicable reconsideration and appeal rules.'
      }
    ]
  },
  {
    id: 'parking-appeal',
    name: 'Parking Appeal',
    description: 'Record a notice; applicable deadlines depend on notice and jurisdiction.',
    source: 'traffic-management-act-2004',
    steps: [
      {
        name: 'Notice recorded',
        offsetDays: 0,
        workingDays: false,
        description: 'Check the actual notice, legislation and service date.'
      }
    ]
  }
];

// Old generated steps remain in the record for review, but are not active dates.
function migrateCascadeRecord(record) {
  if (
    !record ||
    !CASCADE_TEMPLATES.some((t) => t.id === record.templateId) ||
    record.schemaVersion === 2
  )
    return record;
  return {
    ...record,
    schemaVersion: 2,
    legacyCascade: record.cascade,
    migrationNotice:
      'Earlier calculated dates were withdrawn. Original steps are preserved in the JSON export for review.',
    cascade: parseLocalDate(record.startDate)
      ? buildCascade(record.templateId, record.startDate)
      : []
  };
}

function getCascadeTemplates() {
  return CASCADE_TEMPLATES;
}

function getTemplate(templateId) {
  const template = CASCADE_TEMPLATES.find((t) => t.id === templateId);
  if (!template) throw new Error(`Unknown template: ${templateId}`);
  return template;
}

// Only dates explicitly entered by the user can activate a later calculation.
const EVENT_FIELDS = {
  'foi-complaint': [
    ['received', 'Authority received FOI request'],
    ['response', 'FOI response received'],
    ['reviewReceived', 'Authority received internal review request'],
    ['reviewResponse', 'Internal review response received']
  ],
  'nhs-complaint': [
    ['formalReceived', 'Formal complaint received by organisation'],
    ['acknowledged', 'Formal acknowledgement received'],
    ['responseTarget', 'Agreed or notified response date'],
    ['extensionDate', 'Longer relevant period end'],
    ['extensionAgreedOn', 'Date longer period agreed'],
    ['finalResponse', 'Final response received'],
    ['reminder', 'Personal follow-up reminder']
  ],
  'housing-repair': [
    ['stage1Received', 'Stage 1 complaint received'],
    ['stage1Acknowledged', 'Stage 1 acknowledged'],
    ['stage1Response', 'Stage 1 response received'],
    ['stage2Received', 'Stage 2 request received'],
    ['stage2Acknowledged', 'Stage 2 acknowledged'],
    ['stage2Response', 'Stage 2 response received']
  ],
  'benefits-appeal': [
    ['decisionDate', 'Date on benefit decision'],
    ['reconsiderationRequested', 'Mandatory reconsideration requested'],
    ['noticeDate', 'Date on mandatory reconsideration notice'],
    ['appealSubmitted', 'Tribunal appeal submitted']
  ],
  'parking-appeal': [
    ['noticeDate', 'Date of notice or service, as applicable'],
    ['appealDate', 'Appeal submitted'],
    ['reminder', 'Personal reminder (check the notice)']
  ]
};

function getEventFields(templateId) {
  getTemplate(templateId);
  return EVENT_FIELDS[templateId].map(([id, label]) => ({ id, label }));
}

function monthLater(value) {
  const d = parseLocalDate(value);
  if (!d) return null;
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  const last = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)
  ).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), last));
  return toLocalDateString(target);
}

function buildCascade(templateId, startDate, events = {}) {
  const date = parseLocalDate(startDate);
  if (!date) throw new Error('Invalid start date');
  const template = getTemplate(templateId);
  const allowed = getEventFields(templateId);
  for (const { id } of allowed)
    if (events[id] && !parseLocalDate(events[id])) throw new Error(`Invalid date: ${id}`);
  const out = [
    {
      name: template.steps[0].name,
      deadline: toLocalDateString(date),
      description: template.steps[0].description,
      index: 0,
      workingDays: false,
      kind: 'recorded-event'
    }
  ];
  const add = (name, deadline, description, done, workingDays = false, kind = 'deadline') => {
    if (!deadline) return;
    out.push({
      name,
      deadline,
      description,
      done: Boolean(done),
      index: out.length,
      workingDays,
      kind
    });
  };
  const wd = (dateValue, count) => {
    if (!dateValue) return null;
    const holidays = loadBankHolidays()['england-and-wales'];
    const end = addWorkingDays(dateValue, count, holidays);
    if (!coversHolidayYears(holidays, dateValue, end))
      throw new Error('Bank holiday coverage unavailable for this date; calculate manually.');
    return end;
  };
  const ordered = (first, second) => {
    if (events[first] && events[second] && events[second] < events[first])
      throw new Error(`${second} cannot precede ${first}`);
  };
  if (templateId === 'foi-complaint') {
    ordered('received', 'response');
    ordered('reviewReceived', 'reviewResponse');
    add(
      'FOI response: usual statutory period',
      wd(events.received, 20),
      'Usually 20 working days after receipt; exemptions, clarification, fees and permitted extensions may change the period.',
      events.response,
      true
    );
    add(
      'Internal review: usual guidance',
      wd(events.reviewReceived, 20),
      'ICO guidance: normally 20 working days from receipt; longer may be justified. This is guidance, not a universal statutory deadline.',
      events.reviewResponse,
      true
    );
  } else if (templateId === 'nhs-complaint') {
    ordered('formalReceived', 'acknowledged');
    ordered('formalReceived', 'finalResponse');
    const nhs = getDeadlineForStage('formal', events.formalReceived, {
      responseTarget: events.responseTarget,
      extensionDate: events.extensionDate,
      extensionAgreedOn: events.extensionAgreedOn
    });
    if (nhs?.acknowledgementUnavailable) throw new Error(nhs.acknowledgementUnavailable);
    if (nhs?.extensionNeedsReview)
      throw new Error('Check the date the longer NHS period was agreed and its end date.');
    add(
      'Formal complaint acknowledgement',
      nhs?.acknowledgementDate,
      'Generally three working days after receipt.',
      events.acknowledged,
      true
    );
    add(
      'Agreed or notified response date',
      events.responseTarget,
      'Individual response target, not a general statutory deadline.',
      events.finalResponse,
      false,
      'target'
    );
    add(
      'Six-month or agreed longer period review',
      nhs?.relevantPeriodEnd,
      'If no final response by the relevant period, the body must notify and explain the delay and respond as soon as reasonably practicable.',
      events.finalResponse,
      false,
      'review'
    );
    add(
      'Personal follow-up reminder',
      events.reminder,
      'Optional reminder selected by you, not a legal deadline.',
      events.finalResponse,
      false,
      'reminder'
    );
  } else if (templateId === 'housing-repair') {
    for (const [a, b] of [
      ['stage1Received', 'stage1Acknowledged'],
      ['stage1Acknowledged', 'stage1Response'],
      ['stage2Received', 'stage2Acknowledged'],
      ['stage2Acknowledged', 'stage2Response']
    ])
      ordered(a, b);
    add(
      'Stage 1 acknowledgement',
      wd(events.stage1Received, 5),
      'Housing Ombudsman Complaint Handling Code: generally within five working days of receipt; check whether the code applies.',
      events.stage1Acknowledged,
      true
    );
    add(
      'Stage 1 response',
      wd(events.stage1Acknowledged, 10),
      'Code: generally within ten working days of acknowledgement; permitted extensions may apply.',
      events.stage1Response,
      true
    );
    add(
      'Stage 2 acknowledgement',
      wd(events.stage2Received, 5),
      'Code: generally within five working days of escalation request receipt.',
      events.stage2Acknowledged,
      true
    );
    add(
      'Stage 2 response',
      wd(events.stage2Acknowledged, 20),
      'Code: generally within twenty working days of acknowledgement; permitted extensions may apply.',
      events.stage2Response,
      true
    );
  } else if (templateId === 'benefits-appeal') {
    ordered('decisionDate', 'reconsiderationRequested');
    ordered('noticeDate', 'appealSubmitted');
    add(
      'Request mandatory reconsideration',
      monthLater(events.decisionDate),
      'Usually one calendar month from the decision date; exceptions and late requests may apply.',
      events.reconsiderationRequested
    );
    add(
      'Appeal to tribunal',
      monthLater(events.noticeDate),
      'Usually one calendar month from the mandatory reconsideration notice date; check the actual notice and exceptions.',
      events.appealSubmitted
    );
  } else {
    add(
      'Personal reminder',
      events.reminder,
      'User-selected reminder only. Parking deadlines depend on notice, jurisdiction, and service.',
      events.appealDate,
      false,
      'reminder'
    );
  }
  return out;
}

function getNextPendingDate(steps) {
  if (!Array.isArray(steps)) return null;
  const dates = steps
    .filter(
      (step) =>
        step && step.kind !== 'recorded-event' && !step.done && parseLocalDate(step.deadline)
    )
    .map((step) => step.deadline)
    .sort();
  return dates[0] || null;
}

function getStepStatus(step, currentDate) {
  if (step.kind === 'recorded-event') return 'recorded';
  if (step.done) return 'completed';
  const current = parseLocalDate(currentDate);
  const deadline = parseLocalDate(step.deadline);
  if (!current || !deadline) return 'unknown';

  if (current > deadline) return 'overdue';
  if (current.getTime() === deadline.getTime()) return 'due';
  return 'current';
}

function calculateCascadeProgress(cascade, currentDate) {
  if (!cascade || cascade.length === 0) return 0;
  const current = parseLocalDate(currentDate);
  if (!current) return 0;

  const actionable = cascade.filter((step) => step.kind !== 'recorded-event');
  if (!actionable.length) return 0;
  return Math.round((actionable.filter((step) => step.done).length / actionable.length) * 100);
}

function exportCascadeICS(cascade) {
  if (!cascade || cascade.length === 0) return '';

  const events = [];
  for (const step of cascade) {
    if (step.kind === 'recorded-event' || step.done) continue;
    const event = buildICS(step.name, step.deadline, step.description);
    if (event) {
      const lines = event.split('\r\n');
      for (const line of lines) {
        if (
          !line.startsWith('BEGIN:VCALENDAR') &&
          !line.startsWith('VERSION:2.0') &&
          !line.startsWith('PRODID:') &&
          !line.startsWith('END:VCALENDAR')
        ) {
          events.push(line);
        }
      }
    }
  }

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Open Access UK//Cascade//EN',
    ...events,
    'END:VCALENDAR'
  ].join('\r\n');
}

function formatCascadeTimeline(cascade, currentDate) {
  if (!cascade || cascade.length === 0) return '';

  const lines = [];
  for (const step of cascade) {
    const status = getStepStatus(step, currentDate);
    const indicator = status === 'completed' ? '[x]' : status === 'overdue' ? '[!]' : '[ ]';
    lines.push(`${indicator} ${step.name} - ${step.deadline}`);
  }

  return lines.join('\n');
}

function serializeCascade(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

function parseCascade(value) {
  if (value === null || value === undefined) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
return { migrateCascadeRecord, getCascadeTemplates, getEventFields, buildCascade, getNextPendingDate, getStepStatus, calculateCascadeProgress, exportCascadeICS, formatCascadeTimeline, serializeCascade, parseCascade, CASCADE_TEMPLATES, getTemplate, EVENT_FIELDS, monthLater };
})();

// ===== shared/theme/index.mjs =====
const __oa_mod_4 = (() => {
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
const { getCascadeTemplates, buildCascade, getStepStatus, calculateCascadeProgress, exportCascadeICS, formatCascadeTimeline, serializeCascade, parseCascade, migrateCascadeRecord, getEventFields, getNextPendingDate } = __oa_mod_0;
const { THEME_STORAGE_KEY, resolveInitialTheme, nextTheme, initTheme } = __oa_mod_4;
const { CASCADE_TEMPLATES } = __oa_mod_0;
const { formatDateForDisplay } = __oa_mod_1;
const { parseLocalDate } = __oa_mod_2;

// ===== src/tracker.js (imports resolved) =====


export {
  getCascadeTemplates,
  buildCascade,
  getStepStatus,
  calculateCascadeProgress,
  exportCascadeICS,
  formatCascadeTimeline,
  serializeCascade,
  parseCascade,
  migrateCascadeRecord,
  getEventFields,
  getNextPendingDate
};


// ===== App logic =====
const STORAGE_KEY = 'open-access-uk:deadline-cascade:cascades';

const form = document.querySelector('#cascade-form');
const list = document.querySelector('#cascade-list');
const summary = document.querySelector('#summary');
const timelinePanel = document.querySelector('#cascade-timeline');
const statusEl = document.querySelector('#form-status');

function loadAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(migrateCascadeRecord) : [];
  } catch {
    return [];
  }
}

function saveAll(cascades) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cascades));
}

function escapeHtml(str) {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function templateClass(templateId) {
  const map = {
    'foi-complaint': 'template-foi',
    'nhs-complaint': 'template-nhs',
    'housing-repair': 'template-housing',
    'benefits-appeal': 'template-benefits'
  };
  return map[templateId] || '';
}

function templateLabel(templateId) {
  const t = CASCADE_TEMPLATES.find((x) => x.id === templateId);
  return t ? t.name : templateId;
}

function getOverallStatus(cascade, today) {
  const todayDate = parseLocalDate(today);
  if (!todayDate) return 'upcoming';
  for (const step of cascade) {
    const status = getStepStatus(step, today);
    if (status === 'overdue') return 'overdue';
  }
  const progress = calculateCascadeProgress(cascade, today);
  if (progress === 100) return 'completed';
  return 'active';
}

function renderSummary(cascades) {
  const total = cascades.length;
  const today = new Date().toISOString().slice(0, 10);
  const active = cascades.filter((c) => getOverallStatus(c.cascade, today) === 'active').length;
  const overdue = cascades.filter((c) => getOverallStatus(c.cascade, today) === 'overdue').length;
  const completed = cascades.filter(
    (c) => getOverallStatus(c.cascade, today) === 'completed'
  ).length;

  const cards = [
    { label: 'Total cascades', value: total },
    { label: 'Active', value: active },
    { label: 'Overdue', value: overdue, tone: overdue > 0 ? 'warning' : '' },
    { label: 'Completed', value: completed }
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

function renderTimeline(cascade, today) {
  const container = document.createElement('div');
  container.className = 'cascade-timeline';
  container.setAttribute('role', 'list');
  container.setAttribute('aria-label', 'Deadline timeline');

  const progress = calculateCascadeProgress(cascade, today);

  const progressBar = document.createElement('div');
  progressBar.className = 'progress-bar';
  progressBar.setAttribute('role', 'progressbar');
  progressBar.setAttribute('aria-valuenow', String(progress));
  progressBar.setAttribute('aria-valuemin', '0');
  progressBar.setAttribute('aria-valuemax', '100');
  progressBar.setAttribute('aria-label', `Cascade progress: ${progress}%`);
  const fill = document.createElement('div');
  fill.className = 'progress-bar-fill';
  fill.style.width = `${progress}%`;
  progressBar.append(fill);
  container.append(progressBar);

  for (const step of cascade) {
    const status = getStepStatus(step, today);
    const li = document.createElement('li');
    li.className = `step-${status}`;
    li.setAttribute('role', 'listitem');

    const strong = document.createElement('strong');
    strong.textContent = step.name;

    const span = document.createElement('span');
    span.textContent = `${formatDateForDisplay(step.deadline)} — ${step.description}`;

    if (status === 'overdue') {
      const badge = document.createElement('span');
      badge.textContent = ' [OVERDUE]';
      badge.style.color = 'var(--danger)';
      badge.style.fontWeight = '700';
      strong.append(badge);
    }

    li.append(strong, span);
    container.append(li);
  }

  return container;
}

function renderCascadeCard(cascade, today) {
  const steps = cascade.cascade;
  const progress = calculateCascadeProgress(steps, today);
  const status = getOverallStatus(steps, today);
  const daysLeft = (() => {
    const next = getNextPendingDate(steps);
    if (!next) return null;
    const deadline = parseLocalDate(next);
    const current = parseLocalDate(today);
    if (!deadline || !current) return null;
    return Math.round((deadline - current) / (1000 * 60 * 60 * 24));
  })();

  let statusText = cascade.migrationNotice || 'Record events to calculate the applicable next dates.';
  if (status === 'overdue') statusText = 'Overdue';
  if (status === 'completed') statusText = 'Completed';

  let daysText = '';
  if (daysLeft !== null) {
    if (daysLeft < 0) daysText = ` · ${Math.abs(daysLeft)} day(s) past next date`;
    else if (daysLeft === 0) daysText = ' · Next date is today';
    else daysText = ` · ${daysLeft} day(s) to next date`;
  }

  return `
    <header>
      <h3>${escapeHtml(cascade.name || templateLabel(cascade.templateId))}</h3>
      <span class="status-pill ${templateClass(cascade.templateId)}">${escapeHtml(templateLabel(cascade.templateId))}</span>
    </header>
    <p class="meta">Started ${escapeHtml(cascade.startDate)} · ${cascade.cascade.length} steps${daysText}</p>
    <p class="deadline${status === 'overdue' ? ' status-overdue' : ''}">${escapeHtml(statusText)}</p>
    <div class="progress-bar" role="progressbar" aria-label="Cascade progress" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100">
      <div class="progress-bar-fill" style="width:${progress}%"></div>
    </div>
    <div class="item-actions">
      <button type="button" data-action="view" data-id="${escapeHtml(cascade.id)}">View</button>
      <button type="button" data-action="delete" data-id="${escapeHtml(cascade.id)}" class="secondary">Delete</button>
    </div>`;
}

function renderList(cascades) {
  list.replaceChildren();
  if (cascades.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent =
      'No cascades yet. Build one using the form above to start tracking deadlines.';
    list.append(empty);
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const sorted = [...cascades].sort((a, b) => {
    const aStatus = getOverallStatus(a.cascade, today);
    const bStatus = getOverallStatus(b.cascade, today);
    const priority = { overdue: 0, active: 1, completed: 2, upcoming: 3 };
    const aP = priority[aStatus] ?? 3;
    const bP = priority[bStatus] ?? 3;
    if (aP !== bP) return aP - bP;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });

  for (const cascade of sorted) {
    const item = document.createElement('article');
    item.className = 'cascade-item';
    const status = getOverallStatus(cascade.cascade, today);
    if (status === 'overdue') item.classList.add('overdue');
    item.innerHTML = renderCascadeCard(cascade, today);
    list.append(item);
  }

  list.querySelectorAll('[data-action="view"]').forEach((btn) => {
    btn.addEventListener('click', () => selectCascade(btn.dataset.id));
  });
  list.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', () => deleteCascade(btn.dataset.id));
  });
}

let activeId = null;

function selectCascade(id) {
  activeId = id;
  const cascades = loadAll();
  const cascade = cascades.find((c) => c.id === id);
  if (!cascade) return;
  const today = new Date().toISOString().slice(0, 10);
  timelinePanel.replaceChildren();
  const editor = document.createElement('form');
  const heading = document.createElement('h3');
  heading.textContent = 'Record dates as events occur';
  editor.append(heading);
  const help = document.createElement('p');
  help.textContent = 'Leave unknown dates empty. Saved dates are kept on this device. Calculations depend on the exact event and may have exceptions.';
  editor.append(help);
  for (const field of getEventFields(cascade.templateId)) {
    const label = document.createElement('label'); label.textContent = field.label;
    const input = document.createElement('input'); input.type = 'date'; input.name = field.id;
    input.value = cascade.events?.[field.id] || ''; label.append(input); editor.append(label);
  }
  const save = document.createElement('button'); save.type = 'submit'; save.textContent = 'Save event dates'; editor.append(save);
  editor.addEventListener('submit', event => {
    event.preventDefault();
    const dates = Object.fromEntries(new FormData(editor).entries());
    let steps;
    try { steps = buildCascade(cascade.templateId, cascade.startDate, dates); }
    catch (error) { statusEl.textContent = `Could not save: ${error.message}`; return; }
    const all = loadAll(); const index = all.findIndex(item => item.id === id);
    if (index < 0) return;
    all[index] = { ...all[index], events: dates, cascade: steps, schemaVersion: 2 };
    saveAll(all); statusEl.textContent = 'Event dates saved locally.'; renderAll();
  });
  timelinePanel.append(editor, renderTimeline(cascade.cascade, today));
  renderList(cascades);
}

function deleteCascade(id) {
  const cascades = loadAll().filter((c) => c.id !== id);
  saveAll(cascades);
  if (activeId === id) {
    activeId = null;
    timelinePanel.replaceChildren();
  }
  statusEl.textContent = 'Cascade deleted locally.';
  renderAll();
}

function renderAll() {
  const cascades = loadAll();
  renderSummary(cascades);
  renderList(cascades);
  if (activeId) selectCascade(activeId);
}

function handleBuild(event) {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form).entries());
  if (!data.startDate) {
    statusEl.textContent = 'Select a start date before building.';
    return;
  }

  let cascade;
  try {
    cascade = buildCascade(data.template, data.startDate);
  } catch (err) {
    statusEl.textContent = `Error: ${err.message}`;
    return;
  }

  const record = {
    id: 'csc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
    createdAt: new Date().toISOString(),
    templateId: data.template,
    name: data.cascadeName || '',
    startDate: data.startDate,
    cascade,
    schemaVersion: 2
  };

  const cascades = loadAll();
  cascades.push(record);
  saveAll(cascades);

  activeId = record.id;
  statusEl.textContent = `Built ${templateLabel(data.template)} cascade with ${cascade.length} steps.`;
  renderAll();
  selectCascade(record.id);
}

function handleExport(format) {
  const cascades = loadAll();
  if (cascades.length === 0) {
    statusEl.textContent = 'No cascades to export.';
    return;
  }

  if (format === 'ics') {
    const ics = exportCascadeICS(cascades.flatMap(c => c.cascade));
    if (!ics || !ics.includes('BEGIN:VEVENT')) { statusEl.textContent = 'No dated reminders to export.'; return; }
    downloadText(ics, 'deadline-cascade.ics', 'text/calendar');
  } else if (format === 'csv') {
    const headers = ['cascade', 'step', 'deadline', 'description', 'workingDays'];
    const rows = [];
    for (const c of cascades) {
      for (const step of c.cascade) {
        rows.push([
          csvField(c.name || templateLabel(c.templateId)),
          csvField(step.name),
          step.deadline,
          csvField(step.description),
          step.workingDays ? 'yes' : 'no'
        ]);
      }
    }
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    downloadText(csv, 'deadline-cascade.csv', 'text/csv');
  } else {
    downloadText(serializeCascade(cascades), 'deadline-cascade.json', 'application/json');
  }
}

function csvField(value) {
  const str = String(value || '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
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

function handleImport(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!Array.isArray(parsed) || parsed.some(r => !r || typeof r.id !== 'string' || !Array.isArray(r.cascade))) throw new Error('invalid cascade list');
      const existing = loadAll();
      const merged = [...existing];
      for (const item of parsed) {
        if (!merged.find((e) => e.id === item.id)) merged.push(migrateCascadeRecord(item));
      }
      saveAll(merged);
      statusEl.textContent = `Imported ${parsed.length} cascade(s) locally.`;
      renderAll();
    } catch {
      statusEl.textContent = 'Could not import file. Expected a JSON list of cascades.';
    }
  };
  reader.readAsText(file);
}

function handleClearAll() {
  const cascades = loadAll();
  if (cascades.length === 0) {
    statusEl.textContent = 'No cascades to clear.';
    return;
  }
  if (!confirm(`Delete all ${cascades.length} cascade(s) from this browser?`)) return;
  localStorage.removeItem(STORAGE_KEY);
  activeId = null;
  timelinePanel.replaceChildren();
  statusEl.textContent = 'All cascades cleared from this browser.';
  renderAll();
}

// ===== Initialise =====
form.addEventListener('submit', handleBuild);

document.querySelector('#exportIcs')?.addEventListener('click', () => handleExport('ics'));
document.querySelector('#exportCsv')?.addEventListener('click', () => handleExport('csv'));
document.querySelector('#exportJson')?.addEventListener('click', () => handleExport('json'));
document.querySelector('#importJson')?.addEventListener('change', handleImport);
document.querySelector('#clearAll')?.addEventListener('click', handleClearAll);
document.querySelector('#loadSample')?.addEventListener('click', () => {
  const sample = [
    {
      id: 'csc-sample-1',
      createdAt: new Date().toISOString(),
      templateId: 'foi-complaint',
      name: 'Sample FOI to City Council',
      startDate: '2026-06-01',
      cascade: buildCascade('foi-complaint', '2026-06-01')
    },
    {
      id: 'csc-sample-2',
      createdAt: new Date().toISOString(),
      templateId: 'nhs-complaint',
      name: 'Sample NHS complaint',
      startDate: '2026-05-15',
      cascade: buildCascade('nhs-complaint', '2026-05-15')
    }
  ];
  const existing = loadAll();
  const merged = [...existing];
  for (const s of sample) {
    if (!merged.find((e) => e.id === s.id)) merged.push(s);
  }
  saveAll(merged);
  statusEl.textContent = 'Loaded sample cascades.';
  renderAll();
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
