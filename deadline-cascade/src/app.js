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

// ===== shared/cascade/index.mjs =====
const __oa_mod_0 = (() => {
const { addWorkingDays, parseLocalDate, toLocalDateString, formatDateForDisplay, buildICS } = __oa_mod_1;


const CASCADE_TEMPLATES = [
  {
    id: 'foi-complaint',
    name: 'FOI Complaint',
    description: 'Track FOI request through internal review and ICO complaint',
    steps: [
      {
        name: 'Initial FOI Request',
        offsetDays: 0,
        workingDays: false,
        description: 'Submit FOI request'
      },
      {
        name: 'Response Deadline',
        offsetDays: 20,
        workingDays: true,
        description: 'Authority must respond within 20 working days'
      },
      {
        name: 'Internal Review',
        offsetDays: 40,
        workingDays: true,
        description: 'Request internal review if unsatisfied'
      },
      {
        name: 'ICO Complaint',
        offsetDays: 60,
        workingDays: true,
        description: 'Complain to ICO if still unsatisfied'
      }
    ],
    source: 'foia-2000'
  },
  {
    id: 'nhs-complaint',
    name: 'NHS Complaint',
    description: 'Track NHS complaint through PALS, formal, and PHSO stages',
    steps: [
      {
        name: 'PALS Contact',
        offsetDays: 0,
        workingDays: false,
        description: 'Contact Patient Advice and Liaison Service'
      },
      {
        name: 'PALS Acknowledgement',
        offsetDays: 3,
        workingDays: true,
        description: 'PALS should acknowledge within 3 working days'
      },
      {
        name: 'PALS Response',
        offsetDays: 25,
        workingDays: true,
        description: 'PALS should respond within 25 working days'
      },
      {
        name: 'Formal Complaint',
        offsetDays: 30,
        workingDays: false,
        description: 'Submit formal written complaint to trust'
      },
      {
        name: 'Trust Response',
        offsetDays: 55,
        workingDays: true,
        description: 'Trust should respond within 25 working days'
      },
      {
        name: 'PHSO Complaint',
        offsetDays: 365,
        workingDays: false,
        description: 'Escalate to Parliamentary and Health Service Ombudsman within 12 months'
      }
    ],
    source: 'nhs-england-complaints'
  },
  {
    id: 'housing-repair',
    name: 'Housing Repair',
    description: 'Track repair request through housing ombudsman stages',
    steps: [
      {
        name: 'Repair Reported',
        offsetDays: 0,
        workingDays: false,
        description: 'Report repair to landlord'
      },
      {
        name: 'Emergency Deadline',
        offsetDays: 1,
        workingDays: false,
        description: 'Emergency repairs should be completed within 24 hours'
      },
      {
        name: 'Urgent Deadline',
        offsetDays: 5,
        workingDays: true,
        description: 'Urgent repairs within 5 working days'
      },
      {
        name: 'Routine Deadline',
        offsetDays: 28,
        workingDays: false,
        description: 'Routine repairs within 28 calendar days'
      },
      {
        name: 'Stage 1 Complaint',
        offsetDays: 56,
        workingDays: false,
        description: 'Landlord Stage 1 investigation (56 days)'
      },
      {
        name: 'Stage 2 Complaint',
        offsetDays: 112,
        workingDays: false,
        description: 'Landlord Stage 2 review (56 days)'
      },
      {
        name: 'Housing Ombudsman',
        offsetDays: 180,
        workingDays: false,
        description: 'Escalate to Housing Ombudsman'
      }
    ],
    source: 'housing-ombudsman-guidance'
  },
  {
    id: 'benefits-appeal',
    name: 'Benefits Appeal',
    description: 'Track benefits appeal through mandatory reconsideration and tribunal',
    steps: [
      {
        name: 'Decision Received',
        offsetDays: 0,
        workingDays: false,
        description: 'Receive benefits decision'
      },
      {
        name: 'Mandatory Reconsideration',
        offsetDays: 30,
        workingDays: false,
        description: 'Request mandatory reconsideration within 1 calendar month'
      },
      {
        name: 'MR Response',
        offsetDays: 56,
        workingDays: false,
        description: 'DWP should respond within 8 weeks'
      },
      {
        name: 'Tribunal Appeal',
        offsetDays: 77,
        workingDays: false,
        description: 'Appeal to First-tier Tribunal within 1 calendar month of MR decision'
      },
      {
        name: 'Tribunal Hearing',
        offsetDays: 180,
        workingDays: false,
        description: 'Tribunal hearing typically scheduled within 6 months'
      }
    ],
    source: 'dwp-appeals-guidance'
  },
  {
    id: 'parking-appeal',
    name: 'Parking Appeal',
    description: 'Track parking PCN through internal review and tribunal stages',
    steps: [
      {
        name: 'PCN Received',
        offsetDays: 0,
        workingDays: false,
        description: 'Receive Penalty Charge Notice'
      },
      {
        name: 'Discount Period',
        offsetDays: 14,
        workingDays: false,
        description: 'Pay within 14 days for 50% discount'
      },
      {
        name: 'Formal Appeal',
        offsetDays: 28,
        workingDays: false,
        description: 'Submit formal appeal to council within 28 days'
      },
      {
        name: 'Appeal Response',
        offsetDays: 56,
        workingDays: false,
        description: 'Council should respond within 56 days'
      },
      {
        name: 'Tribunal Appeal',
        offsetDays: 112,
        workingDays: false,
        description: 'Appeal to Parking and Traffic Tribunal within 28 days of rejection'
      }
    ],
    source: 'traffic-management-act-2004'
  }
];

function getCascadeTemplates() {
  return CASCADE_TEMPLATES;
}

function getTemplate(templateId) {
  const template = CASCADE_TEMPLATES.find((t) => t.id === templateId);
  if (!template) throw new Error(`Unknown template: ${templateId}`);
  return template;
}

function buildCascade(templateId, startDate) {
  const date = parseLocalDate(startDate);
  if (!date) throw new Error('Invalid start date');
  const template = getTemplate(templateId);

  return template.steps.map((step, index) => {
    let deadline;
    if (index === 0) {
      deadline = toLocalDateString(date);
    } else if (step.workingDays) {
      deadline = addWorkingDays(startDate, step.offsetDays);
    } else {
      const result = new Date(date.getTime());
      result.setUTCDate(result.getUTCDate() + step.offsetDays);
      deadline = toLocalDateString(result);
    }

    return {
      name: step.name,
      deadline,
      description: step.description,
      index,
      workingDays: step.workingDays
    };
  });
}

function getStepStatus(step, currentDate) {
  const current = parseLocalDate(currentDate);
  const deadline = parseLocalDate(step.deadline);
  if (!current || !deadline) return 'unknown';

  if (current > deadline) return 'overdue';
  if (current.getTime() === deadline.getTime()) return 'completed';
  return 'current';
}

function calculateCascadeProgress(cascade, currentDate) {
  if (!cascade || cascade.length === 0) return 0;
  const current = parseLocalDate(currentDate);
  if (!current) return 0;

  let completed = 0;
  for (const step of cascade) {
    const deadline = parseLocalDate(step.deadline);
    if (deadline && current >= deadline) completed++;
  }

  return Math.round((completed / cascade.length) * 100);
}

function exportCascadeICS(cascade) {
  if (!cascade || cascade.length === 0) return '';

  const events = [];
  for (const step of cascade) {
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
return { getCascadeTemplates, buildCascade, getStepStatus, calculateCascadeProgress, exportCascadeICS, formatCascadeTimeline, serializeCascade, parseCascade, CASCADE_TEMPLATES, getTemplate };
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
const { getCascadeTemplates, buildCascade, getStepStatus, calculateCascadeProgress, exportCascadeICS, formatCascadeTimeline, serializeCascade, parseCascade } = __oa_mod_0;
const { THEME_STORAGE_KEY, resolveInitialTheme, nextTheme, initTheme } = __oa_mod_3;
const { CASCADE_TEMPLATES } = __oa_mod_0;
const { formatDateForDisplay } = __oa_mod_1;
const { buildICS } = __oa_mod_1;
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
  parseCascade
};


// ===== App logic =====
const STORAGE_KEY = 'open-access-uk:deadline-cascade:cascades';

const form = document.querySelector('#cascade-form');
const list = document.querySelector('#cascade-list');
const summary = document.querySelector('#summary');
const timelinePanel = document.querySelector('#cascade-timeline');
const statusEl = document.querySelector('#form-__app_status');

function loadAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAll(cascades) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cascades));
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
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
    const __app_status = getStepStatus(step, today);
    if (__app_status === 'overdue') return 'overdue';
  }
  const progress = calculateCascadeProgress(cascade, today);
  if (progress === 100) return '__app_completed';
  return 'active';
}

function renderSummary(cascades) {
  const total = cascades.length;
  const today = new Date().toISOString().slice(0, 10);
  const active = cascades.filter((c) => getOverallStatus(c.cascade, today) === 'active').length;
  const overdue = cascades.filter((c) => getOverallStatus(c.cascade, today) === 'overdue').length;
  const __app_completed = cascades.filter(
    (c) => getOverallStatus(c.cascade, today) === '__app_completed'
  ).length;

  const cards = [
    { label: 'Total cascades', value: total },
    { label: 'Active', value: active },
    { label: 'Overdue', value: overdue, tone: overdue > 0 ? 'warning' : '' },
    { label: 'Completed', value: __app_completed }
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
    const __app_status = getStepStatus(step, today);
    const li = document.createElement('li');
    li.className = `step-${__app_status}`;
    li.setAttribute('role', 'listitem');

    const strong = document.createElement('strong');
    strong.textContent = step.name;

    const span = document.createElement('span');
    span.textContent = `${formatDateForDisplay(step.__app_deadline)} — ${step.description}`;

    if (__app_status === 'overdue') {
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
  const progress = calculateCascadeProgress(cascade, today);
  const __app_status = getOverallStatus(cascade, today);
  const daysLeft = (() => {
    const last = cascade[cascade.length - 1];
    if (!last) return null;
    const __app_deadline = parseLocalDate(last.__app_deadline);
    const __app_current = parseLocalDate(today);
    if (!__app_deadline || !__app_current) return null;
    return Math.round((__app_deadline - __app_current) / (1000 * 60 * 60 * 24));
  })();

  let statusText = `${progress}% complete`;
  if (__app_status === 'overdue') statusText = 'Overdue';
  if (__app_status === '__app_completed') statusText = 'Completed';

  let daysText = '';
  if (daysLeft !== null) {
    if (daysLeft < 0) daysText = ` · ${Math.abs(daysLeft)} day(s) past final __app_deadline`;
    else if (daysLeft === 0) daysText = ' · Final __app_deadline is today';
    else daysText = ` · ${daysLeft} day(s) to final __app_deadline`;
  }

  return `
    <header>
      <h3>${escapeHtml(cascade.name || templateLabel(cascade.templateId))}</h3>
      <span class="__app_status-pill ${templateClass(cascade.templateId)}">${templateLabel(cascade.templateId)}</span>
    </header>
    <p class="meta">Started ${cascade.startDate} · ${cascade.cascade.length} steps${daysText}</p>
    <p class="__app_deadline${__app_status === 'overdue' ? ' __app_status-overdue' : ''}">${statusText}</p>
    <div class="progress-bar" role="progressbar" aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100">
      <div class="progress-bar-fill" style="width:${progress}%"></div>
    </div>
    <div class="item-actions">
      <button type="button" data-action="view" data-id="${cascade.id}">View</button>
      <button type="button" data-action="delete" data-id="${cascade.id}" class="secondary">Delete</button>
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
    const priority = { overdue: 0, active: 1, __app_completed: 2, upcoming: 3 };
    const aP = priority[aStatus] ?? 3;
    const bP = priority[bStatus] ?? 3;
    if (aP !== bP) return aP - bP;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });

  for (const cascade of sorted) {
    const item = document.createElement('article');
    item.className = 'cascade-item';
    const __app_status = getOverallStatus(cascade.cascade, today);
    if (__app_status === 'overdue') item.classList.add('overdue');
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
  timelinePanel.append(renderTimeline(cascade.cascade, today));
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

function handleBuild(__app_event) {
  __app_event.preventDefault();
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
    cascade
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
    const allEvents = [];
    for (const c of cascades) {
      for (const step of c.cascade) {
        const __app_event = buildICS(step.name, step.__app_deadline, step.description);
        if (__app_event) allEvents.push(__app_event);
      }
    }
    if (allEvents.length === 0) {
      statusEl.textContent = 'No events to export.';
      return;
    }
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Open Access UK//Deadline Cascade//EN',
      ...allEvents,
      'END:VCALENDAR'
    ].join('\r\n');
    downloadText(ics, 'deadline-cascade.ics', 'text/calendar');
  } else if (format === 'csv') {
    const headers = ['cascade', 'step', '__app_deadline', 'description', 'workingDays'];
    const rows = [];
    for (const c of cascades) {
      for (const step of c.cascade) {
        rows.push([
          csvField(c.name || templateLabel(c.templateId)),
          csvField(step.name),
          step.__app_deadline,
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

function handleImport(__app_event) {
  const file = __app_event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!Array.isArray(parsed)) throw new Error('not a list');
      const existing = loadAll();
      const merged = [...existing];
      for (const item of parsed) {
        if (!merged.find((e) => e.id === item.id)) merged.push(item);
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
