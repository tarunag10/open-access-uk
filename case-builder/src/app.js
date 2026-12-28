// ===== ../shared/deadlines/working-days.mjs =====
const __m1_shared_deadlines_working_days_mjs = (() => {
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

return {
  parseLocalDate,
  toLocalDateString,
  isWorkingDay,
  addWorkingDays,
  holidayCoverage,
  coversHolidayYears
};
})();

// ===== ../shared/repairs/deadline.mjs =====
const __m2_shared_repairs_deadline_mjs = (() => {
const { addWorkingDays: addWorkingDays, coversHolidayYears: coversHolidayYears, holidayCoverage: holidayCoverage, parseLocalDate: parseLocalDate, toLocalDateString: toLocalDateString } = __m1_shared_deadlines_working_days_mjs;
// Repair deadline rules, kept free of filesystem access so the Node modules and
// the case-builder bundle share one calculation.


// The single source for the deadline shown on each repair category.
const REPAIR_DEADLINE_RULES = {
  emergency: { hours: 24 },
  urgent: { workingDays: 5 },
  routine: { calendarDays: 28 }
};

// England & Wales has at most three bank holidays in any twelve days (25 and 26
// December plus New Year's Day), and a five-working-day window never runs longer.
// Adding them all when the holiday set has no data for the window keeps the
// deadline from landing early.
const UNKNOWN_HOLIDAY_ALLOWANCE = 3;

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
function repairDeadline(reportedDate, category, bankHolidays) {
  return ruleDeadline(reportedDate, category, bankHolidays).deadline;
}

/** The deadline, whether it used the safety margin, and where the data ends. */
function repairDeadlineResult(reportedDate, category, bankHolidays) {
  return ruleDeadline(reportedDate, category, bankHolidays);
}

return { REPAIR_DEADLINE_RULES, UNKNOWN_HOLIDAY_ALLOWANCE, repairDeadline, repairDeadlineResult };
})();

// ===== src/bank-holidays.generated.js =====
const __m3_src_bank_holidays_generated_js = (() => {
// Generated by scripts/build-static.mjs from data/generated/bank-holidays.json.
// Do not edit by hand: run `npm run build` to refresh the England & Wales dates.
const BANK_HOLIDAYS_ENGLAND_WALES = new Set(["2021-01-01","2021-04-02","2021-04-05","2021-05-03","2021-05-31","2021-08-30","2021-12-27","2021-12-28","2022-01-03","2022-04-15","2022-04-18","2022-05-02","2022-06-02","2022-06-03","2022-08-29","2022-09-19","2022-12-26","2022-12-27","2023-01-02","2023-04-07","2023-04-10","2023-05-01","2023-05-08","2023-05-29","2023-08-28","2023-12-25","2023-12-26","2024-01-01","2024-03-29","2024-04-01","2024-05-06","2024-05-27","2024-08-26","2024-12-25","2024-12-26","2025-01-01","2025-04-18","2025-04-21","2025-05-05","2025-05-26","2025-08-25","2025-12-25","2025-12-26","2026-01-01","2026-04-03","2026-04-06","2026-05-04","2026-05-25","2026-08-31","2026-12-25","2026-12-28","2027-01-01","2027-03-26","2027-03-29","2027-05-03","2027-05-31","2027-08-30","2027-12-27","2027-12-28","2028-01-03","2028-04-14","2028-04-17","2028-05-01","2028-05-29","2028-08-28","2028-12-25","2028-12-26","2029-01-01","2029-03-30","2029-04-02","2029-05-07","2029-05-28","2029-08-27","2029-12-25","2029-12-26"]);

return { BANK_HOLIDAYS_ENGLAND_WALES };
})();

// ===== src/repair-deadlines.js =====
const __m4_src_repair_deadlines_js = (() => {
const { repairDeadline: repairDeadline, repairDeadlineResult: repairDeadlineResult } = __m2_shared_repairs_deadline_mjs;
const { holidayCoverage: holidayCoverage } = __m1_shared_deadlines_working_days_mjs;
const { BANK_HOLIDAYS_ENGLAND_WALES: BANK_HOLIDAYS_ENGLAND_WALES } = __m3_src_bank_holidays_generated_js;
// Repair deadlines for the case-builder bundle: the shared rule plus the
// England & Wales bank-holiday dates that the build inlines.

const coverage = holidayCoverage(BANK_HOLIDAYS_ENGLAND_WALES);

// Last date the inlined holiday data covers, so the form can say when it ends.
const BANK_HOLIDAY_DATA_END = coverage ? coverage.last : '';

function repairCaseDeadline(reportedDate, category) {
  return repairDeadline(reportedDate, category, BANK_HOLIDAYS_ENGLAND_WALES);
}

function repairCaseDeadlineResult(reportedDate, category) {
  return repairDeadlineResult(reportedDate, category, BANK_HOLIDAYS_ENGLAND_WALES);
}

return { BANK_HOLIDAY_DATA_END, repairCaseDeadline, repairCaseDeadlineResult };
})();

const { BANK_HOLIDAY_DATA_END: BANK_HOLIDAY_DATA_END, repairCaseDeadline: repairCaseDeadline, repairCaseDeadlineResult: repairCaseDeadlineResult } = __m4_src_repair_deadlines_js;

// ===== src/theme.js =====
const __m1_src_theme_js =
  (() => {
    // <app>/src/theme.js

    function readStored() {
      try {
        return window.localStorage.getItem(THEME_STORAGE_KEY);
      } catch {
        return null;
      }
    }

    function writeStored(value) {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, value);
      } catch {
        /* private mode: theme still applies for this session */
      }
    }

    function apply(theme, toggle) {
      document.documentElement.setAttribute('data-theme', theme);
      if (toggle) {
        toggle.setAttribute('aria-pressed', String(theme === 'dark'));
        toggle.textContent = theme === 'dark' ? 'Light theme' : 'Dark theme';
      }
    }

    function initTheme(toggleSelector = '#theme-toggle') {
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
      const toggle = document.querySelector(toggleSelector);
      let theme = resolveInitialTheme({ stored: readStored(), prefersDark });
      apply(theme, toggle);

      toggle?.addEventListener('click', () => {
        theme = nextTheme(theme);
        apply(theme, toggle);
        writeStored(theme);
      });
    }

    return { initTheme };
  })();

// ===== ../shared/theme/index.mjs =====
const __m2_shared_theme_index_mjs =
  (() => {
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

    return { THEME_STORAGE_KEY, resolveInitialTheme, nextTheme };
  })();

// ===== ../shared/citations/index.mjs =====
const __citations_index = (() => {
/**
 * shared/citations/index.mjs
 *
 * Checks quoted text and links in letters, packs, and source notes against
 * data/sources.yml. Each result gets one label: verified, partial, or
 * needs_review. No network calls and no LLM judge: unmatched text goes to
 * manual review.
 */

const CITATION_STATUS = {
  VERIFIED: 'verified',
  PARTIAL: 'partial',
  NEEDS_REVIEW: 'needs_review'
};

const CITATION_LABELS = {
  verified: 'verified',
  partial: 'partial',
  needs_review: 'needs review'
};

const STATUS_RANK = { verified: 0, partial: 1, needs_review: 2 };
const DEFAULT_PARTIAL_THRESHOLD = 0.7;

/**
 * Normalises text for comparison: case, smart quotes, dashes, accents, and
 * repeated whitespace are folded.
 */
function normaliseText(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u2018\u2019\u201a\u201b\u2032\u0060\u00b4]/g, "'")
    .replace(/[\u201c\u201d\u201e\u201f\u2033]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.,;:!?'"]+|[.,;:!?'"]+$/g, '');
}

function tokenise(value) {
  const normalised = normaliseText(value);
  if (!normalised) return [];
  return normalised.split(/[^a-z0-9']+/).filter(Boolean);
}

function worstStatus(statuses) {
  return statuses.reduce(
    (worst, next) => (STATUS_RANK[next] > STATUS_RANK[worst] ? next : worst),
    CITATION_STATUS.VERIFIED
  );
}

/**
 * Builds the searchable text for one source record in data/sources.yml.
 */
function sourceTextFor(source) {
  if (!source) return '';
  return [source.name, source.publisher, source.notes].filter(Boolean).join(' ');
}

/**
 * Checks one quote against a source text.
 * Exact match after normalising -> verified.
 * Most words present -> partial.
 * Otherwise -> needs_review.
 */
function checkQuote(quote, sourceText, options = {}) {
  const threshold = options.partialThreshold ?? DEFAULT_PARTIAL_THRESHOLD;
  const quoteNorm = normaliseText(quote);
  if (!quoteNorm) {
    return {
      status: CITATION_STATUS.NEEDS_REVIEW,
      reason: 'no_quote',
      label: CITATION_LABELS.needs_review
    };
  }

  const sourceNorm = normaliseText(sourceText);
  if (!sourceNorm) {
    return {
      status: CITATION_STATUS.NEEDS_REVIEW,
      reason: 'no_source_text',
      label: CITATION_LABELS.needs_review,
      quote
    };
  }

  if (sourceNorm.includes(quoteNorm)) {
    return {
      status: CITATION_STATUS.VERIFIED,
      reason: 'exact_match',
      label: CITATION_LABELS.verified,
      quote,
      score: 1
    };
  }

  const quoteTokens = tokenise(quote);
  const sourceTokens = new Set(tokenise(sourceText));
  const matched = quoteTokens.filter((token) => sourceTokens.has(token)).length;
  const score = quoteTokens.length ? matched / quoteTokens.length : 0;

  if (score >= threshold) {
    return {
      status: CITATION_STATUS.PARTIAL,
      reason: 'close_match',
      label: CITATION_LABELS.partial,
      quote,
      score: Number(score.toFixed(2)),
      matchedTokens: matched,
      totalTokens: quoteTokens.length
    };
  }

  return {
    status: CITATION_STATUS.NEEDS_REVIEW,
    reason: 'quote_not_found',
    label: CITATION_LABELS.needs_review,
    quote,
    score: Number(score.toFixed(2))
  };
}

/**
 * Normalises a URL for comparison: lower-case host, https, no fragment,
 * no query, no trailing slash.
 */
function normaliseUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const path = url.pathname.replace(/\/+$/, '');
    return `https://${host}${path}`;
  } catch {
    return '';
  }
}

/**
 * Checks one link against the source list.
 * Exact source URL -> verified.
 * Same site as a known source -> partial.
 * Unknown site -> needs_review.
 */
function checkLink(url, sources = []) {
  const norm = normaliseUrl(url);
  if (!norm) {
    return {
      status: CITATION_STATUS.NEEDS_REVIEW,
      reason: 'invalid_or_missing_url',
      label: CITATION_LABELS.needs_review,
      url
    };
  }

  const list = Array.isArray(sources) ? sources : [];
  const exact = list.find((source) => normaliseUrl(source.url) === norm);
  if (exact) {
    return {
      status: CITATION_STATUS.VERIFIED,
      reason: 'known_source_url',
      label: CITATION_LABELS.verified,
      url,
      matchedUrl: exact.url,
      sourceId: exact.id
    };
  }

  const host = new URL(norm).hostname;
  const sameSite = list.find((source) => {
    const sourceNorm = normaliseUrl(source.url);
    return sourceNorm && new URL(sourceNorm).hostname === host;
  });
  if (sameSite) {
    return {
      status: CITATION_STATUS.PARTIAL,
      reason: 'same_site_unknown_page',
      label: CITATION_LABELS.partial,
      url,
      matchedUrl: sameSite.url,
      sourceId: sameSite.id
    };
  }

  return {
    status: CITATION_STATUS.NEEDS_REVIEW,
    reason: 'unknown_link',
    label: CITATION_LABELS.needs_review,
    url
  };
}

/**
 * Picks the source whose record text best matches a quote. Used when a quote
 * has no explicit source id.
 */
function findSourceForQuote(quote, sources = []) {
  const list = Array.isArray(sources) ? sources : [];
  let best = null;
  for (const source of list) {
    const result = checkQuote(quote, sourceTextFor(source));
    if (!best || STATUS_RANK[result.status] < STATUS_RANK[best.result.status]) {
      best = { source, result };
    } else if (
      result.status === best.result.status &&
      (result.score || 0) > (best.result.score || 0)
    ) {
      best = { source, result };
    }
    if (best && best.result.status === CITATION_STATUS.VERIFIED) break;
  }
  return best;
}

/**
 * Checks one citation: { quote?, url?, sourceId?, sourceText? }.
 * The overall label is the worst label of its parts.
 */
function checkCitation(citation = {}, sources = []) {
  const list = Array.isArray(sources) ? sources : [];
  const { quote, url, sourceId, sourceText } = citation;
  const parts = [];
  let source = null;

  if (sourceId) {
    source = list.find((entry) => entry.id === sourceId) || null;
    if (!source) {
      parts.push({
        kind: 'source',
        status: CITATION_STATUS.NEEDS_REVIEW,
        reason: 'unknown_source_id',
        label: CITATION_LABELS.needs_review,
        sourceId
      });
    }
  }

  let quoteResult = null;
  if (quote) {
    if (sourceText || source) {
      quoteResult = checkQuote(quote, sourceText || sourceTextFor(source));
    } else {
      const found = findSourceForQuote(quote, list);
      if (found) {
        source = source || found.source;
        quoteResult = found.result;
      } else {
        quoteResult = {
          status: CITATION_STATUS.NEEDS_REVIEW,
          reason: 'no_source_text',
          label: CITATION_LABELS.needs_review,
          quote
        };
      }
    }
    parts.push({ kind: 'quote', ...quoteResult });
  }

  let linkResult = null;
  if (url) {
    linkResult = checkLink(url, list);
    if (!source && linkResult.sourceId) {
      source = list.find((entry) => entry.id === linkResult.sourceId) || null;
    }
    parts.push({ kind: 'link', ...linkResult });
  }

  if (parts.length === 0) {
    return {
      status: CITATION_STATUS.NEEDS_REVIEW,
      reason: 'empty_citation',
      label: CITATION_LABELS.needs_review,
      quote: quote || null,
      url: url || null,
      sourceId: sourceId || null,
      source: null,
      parts: []
    };
  }

  const status = worstStatus(parts.map((part) => part.status));
  const worstPart = parts.find((part) => part.status === status);
  return {
    status,
    reason: worstPart.reason,
    label: CITATION_LABELS[status],
    quote: quote || null,
    url: url || null,
    sourceId: source ? source.id : sourceId || null,
    source,
    parts,
    quoteResult,
    linkResult
  };
}

/**
 * Checks a list of citations.
 */
function checkCitations(citations = [], sources = []) {
  return (Array.isArray(citations) ? citations : []).map((citation) =>
    checkCitation(citation, sources)
  );
}

/**
 * Counts results by status.
 */
function summariseCitations(results = []) {
  const summary = { verified: 0, partial: 0, needs_review: 0, total: 0 };
  for (const result of Array.isArray(results) ? results : []) {
    if (Object.prototype.hasOwnProperty.call(summary, result.status)) {
      summary[result.status] += 1;
      summary.total += 1;
    }
  }
  return summary;
}

/**
 * Extracts http(s) links from free text.
 */
function extractLinks(text) {
  const matches = String(text || '').match(/https?:\/\/[^\s<>"')]+/g) || [];
  return matches.map((link) => link.replace(/[.,;:!?]+$/, ''));
}

/**
 * Extracts straight or curly double-quoted text from free text.
 */
function extractQuotes(text) {
  const quotes = [];
  const value = String(text || '');
  const pattern = /"([^"]+)"|\u201c([^\u201d]+)\u201d/g;
  let match;
  while ((match = pattern.exec(value)) !== null) {
    const quote = (match[1] || match[2] || '').trim();
    if (quote) quotes.push(quote);
  }
  return quotes;
}

/**
 * Scans free text for links and quotes and labels each one against the
 * source list.
 */
function checkText(text, sources = []) {
  const results = [];
  for (const quote of extractQuotes(text)) {
    const found = findSourceForQuote(quote, sources);
    if (found) {
      results.push({
        kind: 'quote',
        quote,
        sourceId: found.source.id,
        source: found.source,
        ...found.result
      });
    } else {
      results.push({
        kind: 'quote',
        quote,
        sourceId: null,
        source: null,
        status: CITATION_STATUS.NEEDS_REVIEW,
        reason: 'no_source_text',
        label: CITATION_LABELS.needs_review
      });
    }
  }
  for (const url of extractLinks(text)) {
    const result = checkLink(url, sources);
    results.push({
      kind: 'link',
      url,
      source: result.sourceId
        ? (sources || []).find((entry) => entry.id === result.sourceId) || null
        : null,
      ...result
    });
  }
  return results;
}

/**
 * Checks one source note. A note can have an explicit quote, a link, a source
 * id, or plain text. Returns the same shape as checkCitation.
 */
function checkSourceNote(note = {}, sources = []) {
  const citation = {};
  if (note.sourceId) citation.sourceId = note.sourceId;
  if (note.quote) citation.quote = note.quote;
  if (note.url) citation.url = note.url;
  if (!citation.quote && !citation.url && !citation.sourceId) {
    citation.quote = note.text || note.detail || note.title || '';
  }
  return checkCitation(citation, sources);
}

/**
 * Checks a list of source notes and adds citation status and label fields.
 */
function checkSourceNotes(notes = [], sources = []) {
  return (Array.isArray(notes) ? notes : []).map((note) => {
    const citation = checkSourceNote(note, sources);
    return { ...note, citation, status: citation.status, label: citation.label };
  });
}

/**
 * One-line count of citation labels.
 */
function citationSummaryText(results = []) {
  const summary = summariseCitations(results);
  return `${summary.verified} verified, ${summary.partial} partial, ${summary.needs_review} needs review`;
}

/**
 * Builds a Markdown source notes section with a label on each note.
 */
function sourceNotesMarkdown(notes = [], sources = [], options = {}) {
  const checked = checkSourceNotes(notes, sources);
  const heading = options.heading || '## Current source notes';
  const lines = [heading, '', `Citation labels: ${citationSummaryText(checked)}.`, ''];
  if (checked.length === 0) {
    lines.push('- No source notes.');
  } else {
    for (const item of checked) {
      const parts = [];
      if (item.title) parts.push(`**${item.title}**`);
      if (item.detail) parts.push(item.detail);
      if (item.source) parts.push(`Source: ${item.source}`);
      if (item.url) parts.push(item.url);
      lines.push(`- [${item.label}] ${parts.join(' — ')}`);
    }
  }
  return lines.join('\n');
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Builds a Markdown citation check section from quotes and links in text.
 */
function citationCheckMarkdown(text, sources = [], options = {}) {
  const results = checkText(text, sources);
  const lines = [
    options.heading || '## Citation check',
    '',
    'Labels: verified = matches data/sources.yml. partial = close match or same site. needs review = check manually.',
    ''
  ];
  if (results.length === 0) {
    lines.push('- No quotes or links found to check.');
  } else {
    for (const result of results) {
      const detail =
        result.kind === 'quote' ? `Quote: "${result.quote}"` : `Link: ${result.url}`;
      lines.push(`- **${result.label}** — ${detail}`);
    }
  }
  lines.push('', `Summary: ${citationSummaryText(results)}.`);
  return lines.join('\n');
}

/**
 * Adds a citation check section to a Markdown export pack.
 */
function appendCitationCheck(text, sources = [], options = {}) {
  const body = String(text || '').trimEnd();
  const section = citationCheckMarkdown(body, sources, options);
  return body ? `${body}\n\n${section}` : section;
}

/**
 * Builds an HTML citation check section for print and export packs.
 */
function citationCheckHtml(text, sources = [], options = {}) {
  const results = checkText(text, sources);
  const heading = escapeHtml(options.heading || 'Citation check');
  const items = results.length
    ? results
        .map((result) => {
          const detail =
            result.kind === 'quote'
              ? `Quote: &quot;${escapeHtml(result.quote)}&quot;`
              : `Link: ${escapeHtml(result.url)}`;
          return `<li><strong>${escapeHtml(result.label)}</strong> — ${detail}</li>`;
        })
        .join('\n      ')
    : '<li>No quotes or links found to check.</li>';
  return `<section class="citation-check" aria-label="Citation check">
    <h2>${heading}</h2>
    <p>Labels: verified = matches data/sources.yml. partial = close match or same site. needs review = check manually.</p>
    <ul>
      ${items}
    </ul>
    <p>Summary: ${escapeHtml(citationSummaryText(results))}.</p>
  </section>`;
}

/**
 * Parses data/sources.yml without a YAML dependency. Mirrors
 * scripts/yaml-records.mjs for the simple list-of-records format.
 */
function parseSourcesYaml(text) {
  const records = [];
  let current = null;
  let activeList = null;
  const scalar = (value) =>
    String(value || '')
      .trim()
      .replace(/^"|"$/g, '')
      .replace(/^'|'$/g, '');

  for (const rawLine of String(text || '').split(/\r?\n/)) {
    if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue;

    const recordStart = rawLine.match(/^-\s+([^:]+):\s*(.*)$/);
    if (recordStart) {
      current = { [recordStart[1]]: scalar(recordStart[2]) };
      records.push(current);
      activeList = null;
      continue;
    }

    if (!current) continue;

    const listItem = rawLine.match(/^\s+-\s+(.*)$/);
    if (listItem && activeList) {
      current[activeList].push(scalar(listItem[1]));
      continue;
    }

    const field = rawLine.match(/^\s*([^:]+):\s*(.*)$/);
    if (!field) continue;

    const [, key, value] = field;
    if (value.trim() === '') {
      current[key] = [];
      activeList = key;
    } else {
      current[key] = scalar(value);
      activeList = null;
    }
  }

  return records;
}
return { CITATION_STATUS, CITATION_LABELS, normaliseText, sourceTextFor, checkQuote, normaliseUrl, checkLink, findSourceForQuote, checkCitation, checkCitations, summariseCitations, extractLinks, extractQuotes, checkText, checkSourceNote, checkSourceNotes, citationSummaryText, sourceNotesMarkdown, citationCheckMarkdown, appendCitationCheck, citationCheckHtml, parseSourcesYaml };
})();

// ===== ../shared/citations/source-records.mjs =====
const __citations_sources = (() => {
// Generated by scripts/sync-static-metadata.mjs from data/sources.yml. Do not edit by hand.
const sourceRecords = [
  {
    "id": "govuk-equality-act-guidance",
    "name": "GOV.UK Equality Act 2010 guidance",
    "publisher": "GOV.UK",
    "url": "https://www.gov.uk/guidance/equality-act-2010-guidance",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "letter-generator",
      "legal-templates",
      "public-service-directory"
    ],
    "risk_level": "high",
    "last_checked": "2026-06-02",
    "review_due": "2026-09-02",
    "reviewer": "tarunag10",
    "notes": "Used for reasonable-adjustment and public-service equality context. Not legal advice."
  },
  {
    "id": "govuk-accessibility-requirements",
    "name": "GOV.UK accessibility requirements for public sector websites and apps",
    "publisher": "GOV.UK",
    "url": "https://www.gov.uk/guidance/accessibility-requirements-for-public-sector-websites-and-apps",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "accessible-forms",
      "design-system",
      "open-access-uk-site"
    ],
    "risk_level": "medium",
    "last_checked": "2026-06-02",
    "review_due": "2026-09-02",
    "reviewer": "tarunag10",
    "notes": "Used for WCAG 2.2 AA and accessibility statement expectations."
  },
  {
    "id": "ico-subject-access-request",
    "name": "ICO subject access request guidance",
    "publisher": "Information Commissioner's Office",
    "url": "https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/subject-access-requests/a-guide-to-subject-access/",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "letter-generator",
      "legal-templates"
    ],
    "risk_level": "high",
    "last_checked": "2026-06-02",
    "review_due": "2026-09-02",
    "reviewer": "tarunag10",
    "notes": "Used for SAR timing and request wording guidance. Not legal advice."
  },
  {
    "id": "govuk-foi-request",
    "name": "GOV.UK freedom of information request guidance",
    "publisher": "GOV.UK",
    "url": "https://www.gov.uk/make-a-freedom-of-information-request/how-to-make-an-foi-request",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "letter-generator",
      "legal-templates",
      "public-service-directory"
    ],
    "risk_level": "high",
    "last_checked": "2026-06-02",
    "review_due": "2026-09-02",
    "reviewer": "tarunag10",
    "notes": "Used for FOI timing and accessible-help context. Not legal advice."
  },
  {
    "id": "govuk-council-complaints",
    "name": "GOV.UK council complaints guidance",
    "publisher": "GOV.UK",
    "url": "https://www.gov.uk/understand-how-your-council-works/make-a-complaint",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "public-service-directory",
      "legal-templates"
    ],
    "risk_level": "high",
    "last_checked": "2026-06-02",
    "review_due": "2026-09-02",
    "reviewer": "tarunag10",
    "notes": "Used for council complaint route ordering."
  },
  {
    "id": "financial-ombudsman-complaint-checker",
    "name": "Financial Ombudsman complaint checker",
    "publisher": "Financial Ombudsman Service",
    "url": "https://www.financial-ombudsman.org.uk/consumers/how-to-complain/complaint-checker",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "public-service-directory",
      "legal-templates"
    ],
    "risk_level": "high",
    "last_checked": "2026-06-02",
    "review_due": "2026-09-02",
    "reviewer": "tarunag10",
    "notes": "Used for finance complaint escalation timing. Not legal advice."
  },
  {
    "id": "oia-time-limits",
    "name": "OIA time limits guidance",
    "publisher": "Office of the Independent Adjudicator",
    "url": "https://www.oiahe.org.uk/about-us/our-scheme/our-rules/guidance-on-the-rules/rule-8/",
    "jurisdiction": "England and Wales",
    "licence": "to-be-confirmed",
    "used_by": [
      "public-service-directory"
    ],
    "risk_level": "high",
    "last_checked": "2026-06-02",
    "review_due": "2026-09-02",
    "reviewer": "tarunag10",
    "notes": "Used for student complaint deadline context."
  },
  {
    "id": "rail-ombudsman-faq",
    "name": "Rail Ombudsman FAQ",
    "publisher": "Rail Ombudsman",
    "url": "https://www.railombudsman.org/faq",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "public-service-directory",
      "letter-generator"
    ],
    "risk_level": "high",
    "last_checked": "2026-06-02",
    "review_due": "2026-09-02",
    "reviewer": "tarunag10",
    "notes": "Used for deadlock and 40 working day route context."
  },
  {
    "id": "govuk-design-system-error-summary",
    "name": "GOV.UK Design System error summary",
    "publisher": "GOV.UK Design System",
    "url": "https://design-system.service.gov.uk/components/error-summary/",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "accessible-forms",
      "design-system"
    ],
    "risk_level": "low",
    "last_checked": "2026-06-02",
    "review_due": "2026-12-02",
    "reviewer": "tarunag10",
    "notes": "Used for accessible error summary and field error behaviour."
  },
  {
    "id": "github-good-first-issue-labels",
    "name": "GitHub Docs good first issue labels guidance",
    "publisher": "GitHub Docs",
    "url": "https://docs.github.com/en/communities/setting-up-your-project-for-healthy-contributions/encouraging-helpful-contributions-to-your-project-with-labels",
    "jurisdiction": "Global",
    "licence": "to-be-confirmed",
    "used_by": [
      "maintainer-helper"
    ],
    "risk_level": "low",
    "last_checked": "2026-06-02",
    "review_due": "2026-12-02",
    "reviewer": "tarunag10",
    "notes": "Used for maintainer-helper onboarding guidance."
  },
  {
    "id": "housing-ombudsman-guidance",
    "name": "Housing Ombudsman guidance for residents",
    "publisher": "Housing Ombudsman",
    "url": "https://www.housing-ombudsman.org.uk/residents/make-a-complaint/",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "public-service-directory",
      "legal-templates"
    ],
    "risk_level": "high",
    "last_checked": "2026-06-05",
    "review_due": "2026-09-05",
    "reviewer": "tarunag10",
    "notes": "Used for housing complaint stages, evidence, and escalation timing. Not legal advice."
  },
  {
    "id": "citizens-advice-consumer",
    "name": "Citizens Advice consumer rights and complaints",
    "publisher": "Citizens Advice",
    "url": "https://www.citizensadvice.org.uk/consumer/get-more-help/if-you-need-more-help-about-a-consumer-issue/",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "public-service-directory",
      "legal-templates"
    ],
    "risk_level": "medium",
    "last_checked": "2026-06-05",
    "review_due": "2026-12-05",
    "reviewer": "tarunag10",
    "notes": "Used for consumer complaint routes and Trading Standards signposting."
  },
  {
    "id": "govuk-benefits-appeals",
    "name": "GOV.UK benefits and appeals guidance",
    "publisher": "GOV.UK",
    "url": "https://www.gov.uk/appeal-benefit-decision",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "accessible-forms",
      "public-service-directory"
    ],
    "risk_level": "high",
    "last_checked": "2026-06-05",
    "review_due": "2026-09-05",
    "reviewer": "tarunag10",
    "notes": "Used for benefits evidence upload patterns and escalation. Not legal advice."
  },
  {
    "id": "ico-foi-complaint",
    "name": "ICO complaint to a public authority guidance",
    "publisher": "Information Commissioner's Office",
    "url": "https://ico.org.uk/make-a-complaint/your-information-rights-complaint/",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "foi-tracker"
    ],
    "risk_level": "high",
    "last_checked": "2026-06-02",
    "review_due": "2026-09-02",
    "reviewer": "tarunag10",
    "notes": "Used for FOI complaint route and ICO escalation timing."
  },
  {
    "id": "govuk-foi-time-limits",
    "name": "GOV.UK freedom of information request time limits",
    "publisher": "GOV.UK",
    "url": "https://www.gov.uk/make-a-freedom-of-information-request/time-limits-for-responding",
    "jurisdiction": "UK",
    "licence": "to-be-confirmed",
    "used_by": [
      "foi-tracker"
    ],
    "risk_level": "high",
    "last_checked": "2026-06-02",
    "review_due": "2026-09-02",
    "reviewer": "tarunag10",
    "notes": "Used for FOI 20 working day deadline context and exception handling."
  }
];
return { sourceRecords };
})();

// ===== src/builder.js =====
const __m3_src_builder_js =
  (() => {
    const { appendCitationCheck: appendCitationCheck } = __citations_index;
    const { sourceRecords: sourceRecords } = __citations_sources;
    // Case Builder - core case management logic
    // Combines letters, evidence, deadlines, and escalation into portable case files.

    const ISSUE_CATEGORIES = [
      {
        value: 'access',
        label: 'Access or reasonable adjustment',
        description: 'Barriers in services, employment, education, or premises.'
      },
      {
        value: 'complaint',
        label: 'Complaint or service failure',
        description: 'Service has failed or treated you unfairly.'
      },
      {
        value: 'foi',
        label: 'Freedom of Information',
        description: 'Request information from a public authority.'
      },
      {
        value: 'sar',
        label: 'Subject access request',
        description: 'Request your personal data from an organisation.'
      },
      {
        value: 'housing',
        label: 'Housing or disrepair',
        description: 'Repairs, landlord issues, council housing.'
      },
      {
        value: 'consumer',
        label: 'Consumer or financial',
        description: 'Refunds, chargebacks, banking, utilities.'
      },
      {
        value: 'travel',
        label: 'Travel or transport',
        description: 'Rail, airline, bus, or other transport issues.'
      },
      {
        value: 'employment',
        label: 'Employment or workplace',
        description: 'Workplace issues, grievance, dismissal.'
      },
      {
        value: 'education',
        label: 'Education or SEND',
        description: 'School, university, SEND, exams.'
      },
      {
        value: 'health',
        label: 'Health or social care',
        description: 'NHS, social care, accessibility.'
      },
      { value: 'other', label: 'Other', description: 'Something not covered above.' }
    ];

    const CASE_STATUS = [
      {
        value: 'planning',
        label: 'Planning',
        description: 'Gathering facts and deciding next steps.'
      },
      { value: 'drafting', label: 'Drafting', description: 'Writing the request or complaint.' },
      { value: 'sent', label: 'Sent', description: 'Initial request or complaint sent.' },
      {
        value: 'awaiting',
        label: 'Awaiting response',
        description: 'Waiting for a reply within the response window.'
      },
      { value: 'overdue', label: 'Overdue', description: 'Response deadline has passed.' },
      {
        value: 'escalated',
        label: 'Escalated',
        description: 'Internal review or ombudsman route started.'
      },
      { value: 'resolved', label: 'Resolved', description: 'Issue resolved to your satisfaction.' },
      { value: 'closed', label: 'Closed', description: 'No further action planned.' }
    ];

    const EVIDENCE_TYPES = [
      { value: 'document', label: 'Document' },
      { value: 'email', label: 'Email' },
      { value: 'letter', label: 'Letter' },
      { value: 'photo', label: 'Photo' },
      { value: 'screenshot', label: 'Screenshot' },
      { value: 'call-log', label: 'Phone call log' },
      { value: 'form', label: 'Form or application' },
      { value: 'invoice', label: 'Invoice or receipt' },
      { value: 'other', label: 'Other' }
    ];

    const JOURNEY_TOOLS = [
      {
        id: 'letter-generator',
        label: 'Public-Service Letter Generator',
        url: 'https://letter-generator-psi.vercel.app/',
        category: 'letters',
        description: 'Draft reasonable adjustments, FOI, SAR, and complaint follow-ups.'
      },
      {
        id: 'accessible-forms',
        label: 'Accessible Public Forms',
        url: 'https://accessible-forms-two.vercel.app/',
        category: 'forms',
        description: 'Audit and fix inaccessible public-service forms.'
      },
      {
        id: 'public-service-directory',
        label: 'Public Service Directory',
        url: 'https://public-service-directory.vercel.app/',
        category: 'directory',
        description: 'Find escalation routes and ombudsmen.'
      },
      {
        id: 'legal-templates',
        label: 'Legal Templates UK',
        url: 'https://legal-templates-seven.vercel.app/',
        category: 'templates',
        description: 'Plain-English legal templates for everyday issues.'
      },
      {
        id: 'design-system',
        label: 'Open Access Design System',
        url: 'https://design-system-two-delta.vercel.app/',
        category: 'design-system',
        description: 'Accessible design tokens and component patterns.'
      },
      {
        id: 'foi-tracker',
        label: 'FOI Response Tracker',
        url: 'https://github.com/tarunag10/open-access-uk/tree/main/foi-tracker',
        category: 'foi',
        description: 'Track FOI requests, deadlines, and escalations.'
      }
    ];

    function generateCaseId() {
      const stamp = Date.now().toString(36);
      const random = Math.random().toString(36).slice(2, 7);
      return `case-${stamp}-${random}`;
    }

    function createCase(data = {}) {
      return {
        id: data.id || generateCaseId(),
        title: String(data.title || '').trim(),
        description: String(data.description || '').trim(),
        issueCategory: data.issueCategory || 'other',
        status: data.status || 'planning',
        organisation: String(data.organisation || '').trim(),
        contactName: String(data.contactName || '').trim(),
        contactDetails: String(data.contactDetails || '').trim(),
        sentDate: data.sentDate || '',
        responseDate: data.responseDate || '',
        deadline: data.deadline || '',
        notes: String(data.notes || '').trim(),
        evidence: Array.isArray(data.evidence) ? data.evidence.map(normaliseEvidence).filter(Boolean) : [],
        letters: Array.isArray(data.letters) ? data.letters.map(normaliseLetter).filter(Boolean) : [],
        journey: Array.isArray(data.journey) ? data.journey.map(normaliseJourneyStep).filter(Boolean) : [],
        createdAt: data.createdAt || new Date().toISOString(),
        updatedAt: data.updatedAt || new Date().toISOString()
      };
    }

    function normaliseEvidence(item) {
      if (!item) return null;
      return {
        id: item.id || `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        type: item.type || 'document',
        title: String(item.title || '').trim(),
        description: String(item.description || '').trim(),
        date: item.date || '',
        reference: String(item.reference || '').trim()
      };
    }

    function normaliseLetter(item) {
      if (!item) return null;
      return {
        id: item.id || `let-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        type: item.type || 'custom',
        subject: String(item.subject || '').trim(),
        recipient: String(item.recipient || '').trim(),
        body: String(item.body || '').trim(),
        sentDate: item.sentDate || '',
        reference: String(item.reference || '').trim()
      };
    }

    function normaliseJourneyStep(item) {
      if (!item) return null;
      return {
        id: item.id || `step-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        tool: item.tool || 'letter-generator',
        note: String(item.note || '').trim(),
        status: item.status || 'pending',
        completedDate: item.completedDate || ''
      };
    }

    function cleanEvidence(list) {
      if (!Array.isArray(list)) return [];
      return list.map(normaliseEvidence).filter(Boolean);
    }

    function cleanLetters(list) {
      if (!Array.isArray(list)) return [];
      return list.map(normaliseLetter).filter(Boolean);
    }

    function cleanJourney(list) {
      if (!Array.isArray(list)) return [];
      return list.map(normaliseJourneyStep).filter(Boolean);
    }

    function parseCase(value) {
      if (!value) return null;
      try {
        const parsed = JSON.parse(value);
        return createCase(parsed);
      } catch {
        return null;
      }
    }

    function serializeCase(c) {
      return JSON.stringify(createCase(c));
    }

    function parseCaseList(value) {
      if (!value) return [];
      try {
        const parsed = JSON.parse(value);
        if (!Array.isArray(parsed)) return [];
        return parsed.map((item) => createCase(item));
      } catch {
        return [];
      }
    }

    function serializeCaseList(list) {
      return JSON.stringify(list.map((item) => createCase(item)));
    }

    function getStatusMeta(status) {
      return CASE_STATUS.find((s) => s.value === status) || CASE_STATUS[0];
    }

    function getIssueMeta(category) {
      return (
        ISSUE_CATEGORIES.find((c) => c.value === category) ||
        ISSUE_CATEGORIES.find((c) => c.value === 'other') ||
        ISSUE_CATEGORIES[0]
      );
    }

    function getEvidenceTypeMeta(type) {
      return EVIDENCE_TYPES.find((t) => t.value === type) || EVIDENCE_TYPES[0];
    }

    function getJourneyToolMeta(id) {
      return JOURNEY_TOOLS.find((t) => t.id === id) || JOURNEY_TOOLS[0];
    }

    function buildSummary(cases) {
      const total = cases.length;
      const active = cases.filter((c) => !['resolved', 'closed'].includes(c.status)).length;
      const overdue = cases.filter((c) => c.status === 'overdue').length;
      const escalated = cases.filter((c) => c.status === 'escalated').length;
      const resolved = cases.filter((c) => ['resolved', 'closed'].includes(c.status)).length;
      return { total, active, overdue, escalated, resolved };
    }

    function buildStatusBreakdown(cases) {
      const breakdown = {};
      for (const option of CASE_STATUS) {
        breakdown[option.value] = cases.filter((c) => c.status === option.value).length;
      }
      return breakdown;
    }

    function addEvidence(caseObj, evidence) {
      const c = createCase(caseObj);
      const item = normaliseEvidence(evidence);
      if (!item) return c;
      c.evidence.push(item);
      c.updatedAt = new Date().toISOString();
      return c;
    }

    function removeEvidence(caseObj, evidenceId) {
      const c = createCase(caseObj);
      c.evidence = c.evidence.filter((e) => e.id !== evidenceId);
      c.updatedAt = new Date().toISOString();
      return c;
    }

    function addLetter(caseObj, letter) {
      const c = createCase(caseObj);
      const item = normaliseLetter(letter);
      if (!item) return c;
      c.letters.push(item);
      c.updatedAt = new Date().toISOString();
      return c;
    }

    function removeLetter(caseObj, letterId) {
      const c = createCase(caseObj);
      c.letters = c.letters.filter((l) => l.id !== letterId);
      c.updatedAt = new Date().toISOString();
      return c;
    }

    function addJourneyStep(caseObj, step) {
      const c = createCase(caseObj);
      const item = normaliseJourneyStep(step);
      if (!item) return c;
      c.journey.push(item);
      c.updatedAt = new Date().toISOString();
      return c;
    }

    function removeJourneyStep(caseObj, stepId) {
      const c = createCase(caseObj);
      c.journey = c.journey.filter((s) => s.id !== stepId);
      c.updatedAt = new Date().toISOString();
      return c;
    }

    function suggestJourney(issueCategory) {
      const journeys = {
        access: ['letter-generator', 'public-service-directory', 'legal-templates'],
        complaint: ['letter-generator', 'public-service-directory', 'legal-templates'],
        foi: ['letter-generator', 'foi-tracker', 'public-service-directory'],
        sar: ['letter-generator', 'public-service-directory'],
        housing: ['letter-generator', 'public-service-directory', 'legal-templates'],
        consumer: ['legal-templates', 'public-service-directory', 'letter-generator'],
        travel: ['letter-generator', 'public-service-directory'],
        employment: ['letter-generator', 'public-service-directory', 'legal-templates'],
        education: ['letter-generator', 'public-service-directory'],
        health: ['letter-generator', 'public-service-directory'],
        other: ['letter-generator', 'public-service-directory']
      };
      const steps = journeys[issueCategory] || journeys.other;
      return steps.map((tool, i) => ({
        id: `step-${Date.now().toString(36)}-${i}`,
        tool,
        note: '',
        status: 'pending',
        completedDate: ''
      }));
    }

    function buildCaseFile(c) {
      return {
        schema: 'open-access-uk:case:v1',
        case: createCase(c)
      };
    }

    function parseCaseFile(value) {
      if (!value) return null;
      try {
        const parsed = JSON.parse(value);
        if (parsed && parsed.schema === 'open-access-uk:case:v1' && parsed.case) {
          return createCase(parsed.case);
        }
        if (parsed && parsed.id && parsed.title !== undefined) {
          return createCase(parsed);
        }
        return null;
      } catch {
        return null;
      }
    }

    function buildCaseMarkdown(c) {
      const statusMeta = getStatusMeta(c.status);
      const issueMeta = getIssueMeta(c.issueCategory);
      const sections = [
        `# Case: ${c.title || 'Untitled'}`,
        '',
        `## Summary`,
        `- Status: ${statusMeta.label}`,
        `- Issue category: ${issueMeta.label}`,
        `- Organisation: ${c.organisation || 'Not specified'}`,
        `- Contact: ${c.contactName || 'Not specified'}`,
        `- Created: ${new Date(c.createdAt).toLocaleDateString()}`,
        `- Updated: ${new Date(c.updatedAt).toLocaleDateString()}`,
        '',
        `## Description`,
        c.description || 'No description recorded.',
        '',
        `## Key dates`,
        `- Sent: ${c.sentDate || 'Not sent yet'}`,
        `- Response received: ${c.responseDate || 'Not received yet'}`,
        `- Deadline: ${c.deadline || 'Not set'}`,
        '',
        `## Evidence (${c.evidence.length})`,
        ...(c.evidence.length === 0
          ? ['- No evidence recorded yet.']
          : c.evidence.map(
              (e) =>
                `- [${getEvidenceTypeMeta(e.type).label}] ${e.title}${e.date ? ` (${e.date})` : ''}${e.description ? `: ${e.description}` : ''}`
            )),
        '',
        `## Letters (${c.letters.length})`,
        ...(c.letters.length === 0
          ? ['- No letters recorded yet.']
          : c.letters
              .flatMap((l) => [
                `### ${l.subject || l.type}`,
                `- Recipient: ${l.recipient || 'Not specified'}`,
                l.sentDate ? `- Sent: ${l.sentDate}` : '',
                l.reference ? `- Reference: ${l.reference}` : '',
                '',
                l.body || '(no body recorded)',
                ''
              ])
              .filter(Boolean)),
        `## Journey (${c.journey.length} steps)`,
        ...(c.journey.length === 0
          ? ['- No journey steps recorded yet.']
          : c.journey.map((s, i) => {
              const tool = getJourneyToolMeta(s.tool);
              const status =
                s.status === 'completed' ? '✓' : s.status === 'in-progress' ? '…' : '○';
              return `${i + 1}. ${status} [${tool.label}](${tool.url})${s.note ? ` — ${s.note}` : ''}`;
            })),
        '',
        `## Notes`,
        c.notes || 'No additional notes.',
        '',
        '> This case file is a drafting aid, not legal advice. Verify deadlines, routes, and exemptions against current GOV.UK and specialist guidance.'
      ];
      return sections.filter(Boolean).join('\n');
    }

    function buildEvidenceManifest(c) {
      const lines = [
        `# Evidence manifest: ${c.title || 'Untitled'}`,
        '',
        `Total items: ${c.evidence.length}`,
        '',
        '| # | Type | Title | Date | Reference | Description |',
        '|---|------|-------|------|-----------|-------------|'
      ];
      c.evidence.forEach((e, i) => {
        const type = getEvidenceTypeMeta(e.type).label;
        const title = (e.title || '').replace(/\|/g, '\\|');
        const date = e.date || '';
        const reference = (e.reference || '').replace(/\|/g, '\\|');
        const description = (e.description || '').replace(/\|/g, '\\|');
        lines.push(`| ${i + 1} | ${type} | ${title} | ${date} | ${reference} | ${description} |`);
      });
      return lines.join('\n');
    }

    function buildTimelineMarkdown(c) {
      const events = [];
      if (c.sentDate) {
        events.push({
          date: c.sentDate,
          label: 'Request sent',
          detail: `Sent to ${c.organisation || 'organisation'}`
        });
      }
      for (const letter of c.letters) {
        if (letter.sentDate) {
          events.push({
            date: letter.sentDate,
            label: `Letter sent: ${letter.subject || letter.type}`,
            detail: `To ${letter.recipient || 'recipient'}`
          });
        }
      }
      for (const step of c.journey) {
        if (step.completedDate) {
          const tool = getJourneyToolMeta(step.tool);
          events.push({
            date: step.completedDate,
            label: `Journey step: ${tool.label}`,
            detail: step.note || ''
          });
        }
      }
      if (c.responseDate) {
        events.push({ date: c.responseDate, label: 'Response received', detail: '' });
      }
      events.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      const lines = [
        `# Timeline: ${c.title || 'Untitled'}`,
        '',
        events.length === 0 ? 'No timeline events recorded.' : '',
        ...events.map((e) => `- **${e.date}** — ${e.label}${e.detail ? `: ${e.detail}` : ''}`)
      ].filter(Boolean);
      return lines.join('\n');
    }

    function buildCaseJsonExport(c) {
      return JSON.stringify(buildCaseFile(c), null, 2);
    }

    function buildHandoffPack(c, options = {}) {
      const pack = [
        `# Case pack: ${c.title || 'Untitled'}`,
        '',
        '## Summary',
        buildCaseMarkdown(c),
        '',
        '## Evidence manifest',
        buildEvidenceManifest(c),
        '',
        '## Timeline',
        buildTimelineMarkdown(c),
        '',
        '---',
        '',
        '> Drafting aid only. Verify deadlines, routes, and exemptions against current GOV.UK and specialist guidance.'
      ].join('\n');
      return appendCitationCheck(pack, options.sources || sourceRecords);
    }

    return {
      ISSUE_CATEGORIES,
      CASE_STATUS,
      EVIDENCE_TYPES,
      JOURNEY_TOOLS,
      generateCaseId,
      createCase,
      cleanEvidence,
      cleanLetters,
      cleanJourney,
      parseCase,
      serializeCase,
      parseCaseList,
      serializeCaseList,
      getStatusMeta,
      getIssueMeta,
      getEvidenceTypeMeta,
      getJourneyToolMeta,
      buildSummary,
      buildStatusBreakdown,
      addEvidence,
      removeEvidence,
      addLetter,
      removeLetter,
      addJourneyStep,
      removeJourneyStep,
      suggestJourney,
      buildCaseFile,
      parseCaseFile,
      buildCaseMarkdown,
      buildEvidenceManifest,
      buildTimelineMarkdown,
      buildCaseJsonExport,
      buildHandoffPack
    };
  })();

// ===== src/export-hub.js =====
const __m4_src_export_hub_js =
  (() => {
    const { appendCitationCheck: appendCitationCheck } = __citations_index;
    const { sourceRecords: sourceRecords } = __citations_sources;
    // Export hub - produces downloadable files for a case

    function buildExportList(c) {
      return [
        {
          id: 'case-markdown',
          label: 'Case summary (Markdown)',
          description:
            'Single Markdown file with the case summary, letters, evidence, and journey.',
          filename: safeFilename(c, 'case', 'text/markdown'),
          mimeType: 'text/markdown',
          content: appendCitationCheck(buildCaseMarkdown(c), sourceRecords)
        },
        {
          id: 'evidence-manifest',
          label: 'Evidence manifest (Markdown table)',
          description: 'Markdown table of all evidence items with type, date, and reference.',
          filename: safeFilename(c, 'evidence-manifest', 'text/markdown'),
          mimeType: 'text/markdown',
          content: buildEvidenceManifest(c)
        },
        {
          id: 'timeline',
          label: 'Timeline (Markdown)',
          description: 'Chronological list of events across the case.',
          filename: safeFilename(c, 'timeline', 'text/markdown'),
          mimeType: 'text/markdown',
          content: buildTimelineMarkdown(c)
        },
        {
          id: 'handoff-pack',
          label: 'Handoff pack (combined Markdown)',
          description: 'All of the above in one file, ready to share with an adviser.',
          filename: safeFilename(c, 'handoff-pack', 'text/markdown'),
          mimeType: 'text/markdown',
          content: buildHandoffPack(c)
        },
        {
          id: 'case-json',
          label: 'Case file (JSON, portable)',
          description:
            'Portable JSON case file that can be imported back into the Case Builder or another tool.',
          filename: safeFilename(c, 'case-file', 'application/json'),
          mimeType: 'application/json',
          content: buildCaseJsonExport(c)
        },
        ...buildLetterExports(c),
        ...buildJsonListExport(c)
      ];
    }

    function buildLetterExports(c) {
      return c.letters.map((letter, i) => ({
        id: `letter-${letter.id || i}`,
        label: `Letter: ${letter.subject || letter.type || 'Untitled'}`,
        description: `Letter to ${letter.recipient || 'recipient'}${letter.sentDate ? ` (sent ${letter.sentDate})` : ''}.`,
        filename: safeFilename(
          c,
          `letter-${i + 1}-${(letter.type || 'letter').toLowerCase()}`,
          'text/plain'
        ),
        mimeType: 'text/plain',
        content: letter.body || '(no body recorded)'
      }));
    }

    function buildJsonListExport(c) {
      return [
        {
          id: 'evidence-json',
          label: 'Evidence list (JSON)',
          description: 'Machine-readable list of evidence items.',
          filename: safeFilename(c, 'evidence', 'application/json'),
          mimeType: 'application/json',
          content: JSON.stringify({ caseId: c.id, evidence: c.evidence }, null, 2)
        }
      ];
    }

    // The extension follows the file's real type, so JSON never lands as .md and
    // two exports of one case cannot share a filename.
    function extensionFor(mimeType) {
      const type = String(mimeType || '');
      if (type.includes('json')) return 'json';
      if (type.includes('markdown')) return 'md';
      return 'txt';
    }

    function safeFilename(c, suffix, mimeType) {
      const title = String(c.title || 'case')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40);
      const id = String(c.id || 'untitled').slice(0, 20);
      return `${title || 'case'}-${id}-${suffix}.${extensionFor(mimeType)}`;
    }

    function groupByType(exports) {
      const groups = { markdown: [], json: [], text: [] };
      for (const exp of exports) {
        if (exp.mimeType.includes('markdown')) groups.markdown.push(exp);
        else if (exp.mimeType.includes('json')) groups.json.push(exp);
        else groups.text.push(exp);
      }
      return groups;
    }

    function buildCombinedMarkdown(exports) {
      const sections = [
        '# Combined case export',
        '',
        `Generated: ${new Date().toISOString()}`,
        '',
        'This file combines the following exports:',
        ...exports.map((e) => `- ${e.label}`),
        '',
        '---',
        ''
      ];
      const body = exports
        .map((e) => [`## ${e.label}`, '', e.content, '', '---', ''].join('\n'))
        .join('\n');
      return sections.join('\n') + body;
    }

    return { buildExportList, groupByType, buildCombinedMarkdown };
  })();

// ===== generated dependency bindings =====

const { initTheme: initTheme } =
  __m1_src_theme_js;

const {
  THEME_STORAGE_KEY: THEME_STORAGE_KEY,
  resolveInitialTheme: resolveInitialTheme,
  nextTheme: nextTheme
} = __m2_shared_theme_index_mjs;

const {
  ISSUE_CATEGORIES: ISSUE_CATEGORIES,
  CASE_STATUS: CASE_STATUS,
  EVIDENCE_TYPES: EVIDENCE_TYPES,
  JOURNEY_TOOLS: JOURNEY_TOOLS,
  generateCaseId: generateCaseId,
  createCase: createCase,
  cleanEvidence: cleanEvidence,
  cleanLetters: cleanLetters,
  cleanJourney: cleanJourney,
  parseCase: parseCase,
  serializeCase: serializeCase,
  parseCaseList: parseCaseList,
  serializeCaseList: serializeCaseList,
  getStatusMeta: getStatusMeta,
  getIssueMeta: getIssueMeta,
  getEvidenceTypeMeta: getEvidenceTypeMeta,
  getJourneyToolMeta: getJourneyToolMeta,
  buildSummary: buildSummary,
  buildStatusBreakdown: buildStatusBreakdown,
  addEvidence: addEvidence,
  removeEvidence: removeEvidence,
  addLetter: addLetter,
  removeLetter: removeLetter,
  addJourneyStep: addJourneyStep,
  removeJourneyStep: removeJourneyStep,
  suggestJourney: suggestJourney,
  buildCaseFile: buildCaseFile,
  parseCaseFile: parseCaseFile,
  buildCaseMarkdown: buildCaseMarkdown,
  buildEvidenceManifest: buildEvidenceManifest,
  buildTimelineMarkdown: buildTimelineMarkdown,
  buildCaseJsonExport: buildCaseJsonExport,
  buildHandoffPack: buildHandoffPack
} = __m3_src_builder_js;

const {
  buildExportList: buildExportList,
  groupByType: groupByType,
  buildCombinedMarkdown: buildCombinedMarkdown
} = __m4_src_export_hub_js;

const STORAGE_KEY = 'open-access-uk:case-builder:cases';
const FORM_KEY = 'open-access-uk:case-builder:form-draft';
const ACTIVE_KEY = 'open-access-uk:case-builder:active';

let activeId = null;
let listFilter = null;
let invalidField = null;
let toastTimer = null;

const SUMMARY_FILTERS = {
  active: (c) => !['resolved', 'closed'].includes(c.status),
  overdue: (c) => c.status === 'overdue',
  escalated: (c) => c.status === 'escalated',
  resolved: (c) => ['resolved', 'closed'].includes(c.status)
};

function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function showToast(message) {
  const toast = document.querySelector('#toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 4200);
}

function setStatus(message, { error = false } = {}) {
  const status = document.querySelector('#status-msg');
  if (!status) return;
  status.classList.toggle('is-error', error);
  status.textContent = message;
}

function clearInvalidField() {
  if (!invalidField) return;
  invalidField.removeAttribute('aria-invalid');
  invalidField.removeAttribute('aria-errormessage');
  invalidField = null;
}

function markInvalid(field, message) {
  if (field && field !== invalidField) clearInvalidField();
  if (field) {
    invalidField = field;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-errormessage', 'status-msg');
    field.focus();
  }
  setStatus(message, { error: true });
}

function focusDetail(options = {}) {
  const panel = document.querySelector('#detail-panel');
  const heading = document.querySelector('#detail-title');
  if (!panel || panel.hidden || !heading) return;
  if (options.scroll !== false) {
    panel.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start'
    });
  }
  heading.focus({ preventScroll: true });
}

function applyFilter(key, label) {
  listFilter = key
    ? {
        key,
        label,
        match: (c) =>
          key.startsWith('status:') ? c.status === key.slice('status:'.length) : SUMMARY_FILTERS[key](c)
      }
    : null;
  renderAll();
  const heading = document.querySelector('#cases-heading');
  heading?.scrollIntoView({
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    block: 'start'
  });
  heading?.focus({ preventScroll: true });
}

function loadAll() {
  try {
    return parseCaseList(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return [];
  }
}

function saveAll(cases) {
  try {
    window.localStorage.setItem(STORAGE_KEY, serializeCaseList(cases));
    return true;
  } catch {
    setStatus(
      'This browser blocked local storage, so the change was not saved. Export anything you need before closing the tab.',
      { error: true }
    );
    return false;
  }
}

function setActive(id) {
  activeId = id;
  try {
    localStorage.setItem(ACTIVE_KEY, id);
  } catch {
    /* ignore */
  }
}

function getActive() {
  if (activeId) return activeId;
  try {
    return localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

function populateSelect(select, entries, labelFor) {
  select.replaceChildren(
    ...entries.map(([, data]) => {
      const option = document.createElement('option');
      option.value = String(data.value ?? data.id ?? '');
      option.textContent = labelFor(data);
      return option;
    })
  );
}

function renderSummary(cases) {
  const stats = buildSummary(cases);
  const summary = document.querySelector('#summary');
  if (!summary) return;
  const of = (n) =>
    stats.total === 0 ? 'No cases saved' : `${n} of ${stats.total} case${stats.total === 1 ? '' : 's'}`;
  const cards = [
    {
      key: 'all',
      label: 'Total cases',
      value: stats.total,
      evidence: stats.total === 1 ? '1 case saved' : `${stats.total} cases saved`
    },
    { key: 'active', label: 'Active', value: stats.active, evidence: `${of(stats.active)} not resolved` },
    {
      key: 'overdue',
      label: 'Overdue',
      value: stats.overdue,
      evidence: stats.overdue ? 'Status set to overdue' : 'None marked overdue',
      tone: stats.overdue > 0 ? 'warning' : ''
    },
    {
      key: 'escalated',
      label: 'Escalated',
      value: stats.escalated,
      evidence: stats.escalated ? 'Status set to escalated' : 'None escalated'
    },
    {
      key: 'resolved',
      label: 'Resolved or closed',
      value: stats.resolved,
      evidence: `${of(stats.resolved)} finished`
    }
  ];
  summary.replaceChildren(
    ...cards.map((card) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `summary-card ${card.tone || ''}`.trim();
      const pressed = card.key === 'all' ? !listFilter : listFilter?.key === card.key;
      button.setAttribute('aria-pressed', String(pressed));
      button.setAttribute(
        'aria-label',
        `${card.label}: ${card.value}. ${card.evidence}. ${card.key === 'all' ? 'Show every case' : 'Show these cases'}`
      );
      const label = document.createElement('p');
      label.className = 'summary-label';
      label.textContent = card.label;
      const value = document.createElement('p');
      value.className = 'summary-value';
      value.textContent = String(card.value);
      const evidence = document.createElement('span');
      evidence.className = 'summary-evidence';
      evidence.textContent = card.evidence;
      button.append(label, value, evidence);
      button.addEventListener('click', () =>
        applyFilter(card.key === 'all' ? null : card.key, card.label)
      );
      return button;
    })
  );
  const breakdown = document.querySelector('#status-breakdown');
  if (breakdown) {
    const breakdownStats = buildStatusBreakdown(cases);
    breakdown.replaceChildren(
      ...CASE_STATUS.map((s) => {
        const count = breakdownStats[s.value] || 0;
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'breakdown-row';
        row.disabled = count === 0;
        row.setAttribute(
          'aria-label',
          `${s.label}: ${count} case${count === 1 ? '' : 's'}${count ? '. Show these cases' : '. No cases in this status'}`
        );
        const label = document.createElement('span');
        label.textContent = s.label;
        const value = document.createElement('span');
        value.className = 'meta';
        value.textContent = String(count);
        row.append(label, value);
        if (count) row.addEventListener('click', () => applyFilter(`status:${s.value}`, s.label));
        return row;
      })
    );
  }
}

function renderCaseList(cases) {
  const list = document.querySelector('#case-list');
  if (!list) return;
  const filtered = listFilter ? cases.filter(listFilter.match) : cases;
  const listStatus = document.querySelector('#list-status');
  if (listStatus) {
    listStatus.replaceChildren();
    if (listFilter) {
      listStatus.append(
        `${filtered.length} of ${cases.length} case${cases.length === 1 ? '' : 's'} shown: ${listFilter.label}. `
      );
      const clear = document.createElement('button');
      clear.type = 'button';
      clear.className = 'secondary small';
      clear.textContent = 'Show all cases';
      clear.addEventListener('click', () => {
        listFilter = null;
        renderAll();
        document.querySelector('#cases-heading')?.focus();
      });
      listStatus.append(clear);
    } else {
      listStatus.textContent = cases.length
        ? `${cases.length} case${cases.length === 1 ? '' : 's'} saved in this browser, most recently updated first.`
        : 'No cases saved yet.';
    }
  }
  list.replaceChildren();
  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const message = document.createElement('p');
    message.textContent = listFilter
      ? 'No saved case matches this filter.'
      : 'No cases yet. Create one to start combining letters, evidence and deadlines.';
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'secondary';
    action.textContent = listFilter ? 'Show all cases' : 'Create a case';
    action.addEventListener('click', () => {
      if (listFilter) {
        listFilter = null;
        renderAll();
        document.querySelector('#cases-heading')?.focus();
      } else {
        document.querySelector('#title')?.focus();
      }
    });
    empty.append(message, action);
    list.append(empty);
    return;
  }
  const sorted = [...filtered].sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );
  for (const c of sorted) {
    const item = document.createElement('article');
    item.className = 'case-item';
    if (c.id === activeId) item.classList.add('active');
    if (c.status === 'overdue') item.classList.add('overdue');
    const header = document.createElement('header');
    const title = document.createElement('h3');
    title.textContent = c.title || 'Untitled case';
    const status = document.createElement('span');
    status.className = 'status-pill';
    status.textContent = getStatusMeta(c.status).label;
    header.append(title, status);
    const meta = document.createElement('p');
    meta.className = 'meta';
    const issue = getIssueMeta(c.issueCategory).label;
    const org = c.organisation || 'No organisation';
    meta.textContent = `${issue} — ${org}`;
    const counts = document.createElement('p');
    counts.className = 'counts';
    counts.textContent = `${c.evidence.length} evidence · ${c.letters.length} letters · ${c.journey.length} steps`;
    const actions = document.createElement('div');
    actions.className = 'item-actions';
    const viewBtn = document.createElement('button');
    viewBtn.type = 'button';
    viewBtn.textContent = 'View';
    viewBtn.addEventListener('click', () => selectCase(c.id));
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'secondary';
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', () => deleteCase(c.id));
    actions.append(viewBtn, deleteBtn);
    item.append(header, meta, counts, actions);
    list.append(item);
  }
}

function selectCase(id) {
  setActive(id);
  const cases = loadAll();
  const c = cases.find((item) => item.id === id);
  if (!c) {
    document.querySelector('#detail-panel').hidden = true;
    return;
  }
  document.querySelector('#detail-panel').hidden = false;
  renderDetail(c);
  renderCaseList(cases);
  focusDetail();
}

function renderDetail(c) {
  const panel = document.querySelector('#detail-content');
  panel.replaceChildren();
  const statusMeta = getStatusMeta(c.status);
  const issueMeta = getIssueMeta(c.issueCategory);

  const header = document.createElement('div');
  header.className = 'detail-header';
  const headingGroup = document.createElement('div');
  const title = document.createElement('h2');
  title.id = 'detail-title';
  title.tabIndex = -1;
  title.textContent = c.title || 'Untitled case';
  const headingMeta = document.createElement('p');
  headingMeta.className = 'meta';
  headingMeta.textContent = `${issueMeta.label} · Updated ${new Date(c.updatedAt).toLocaleDateString('en-GB')}`;
  headingGroup.append(title, headingMeta);
  const status = document.createElement('span');
  status.className = 'status-pill';
  status.textContent = statusMeta.label;
  const headerActions = document.createElement('div');
  headerActions.className = 'detail-actions';
  const handoffBtn = document.createElement('button');
  handoffBtn.type = 'button';
  handoffBtn.textContent = 'Download handoff pack';
  handoffBtn.addEventListener('click', () => {
    const entry = buildExportList(c).find((item) => item.id === 'handoff-pack');
    if (entry) downloadText(entry.content, entry.filename, entry.mimeType);
  });
  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'secondary';
  copyBtn.textContent = 'Copy case summary';
  copyBtn.addEventListener('click', () => copyText(buildCaseMarkdown(c), 'Case summary copied.'));
  headerActions.append(handoffBtn, copyBtn);
  header.append(headingGroup, status, headerActions);

  const grid = document.createElement('dl');
  grid.className = 'detail-grid';
  const fields = [
    ['Issue category', issueMeta.label],
    ['Organisation', c.organisation || 'Not specified'],
    ['Contact', c.contactName || 'Not specified'],
    ['Contact details', c.contactDetails || 'Not specified'],
    ['Sent date', c.sentDate || 'Not sent yet'],
    ['Response date', c.responseDate || 'Not received'],
    ['Deadline', c.deadline || 'Not set'],
    ['Created', new Date(c.createdAt).toLocaleDateString()],
    ['Updated', new Date(c.updatedAt).toLocaleDateString()]
  ];
  for (const [label, value] of fields) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    grid.append(dt, dd);
  }

  const descriptionSection = document.createElement('section');
  const descHeading = document.createElement('h3');
  descHeading.textContent = 'Description';
  const descText = document.createElement('p');
  descText.className = 'body-text';
  descText.textContent = c.description || 'No description recorded.';
  descriptionSection.append(descHeading, descText);

  const notesSection = document.createElement('section');
  const notesHeading = document.createElement('h3');
  notesHeading.textContent = 'Notes';
  const notesText = document.createElement('p');
  notesText.className = 'body-text';
  notesText.textContent = c.notes || 'No additional notes.';
  notesSection.append(notesHeading, notesText);

  const evidenceSection = renderEvidenceSection(c);
  const lettersSection = renderLettersSection(c);
  const journeySection = renderJourneySection(c);
  const actionsSection = renderActionsSection(c);

  panel.append(
    header,
    grid,
    descriptionSection,
    notesSection,
    evidenceSection,
    lettersSection,
    journeySection,
    actionsSection
  );
}

function renderEvidenceSection(c) {
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = `Evidence (${c.evidence.length})`;
  const list = document.createElement('ul');
  list.className = 'evidence-list';
  if (c.evidence.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'No evidence recorded yet.';
    list.append(empty);
  } else {
    for (const e of c.evidence) {
      const item = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = e.title || 'Untitled evidence';
      const meta = document.createElement('p');
      meta.className = 'meta';
      const typeMeta = getEvidenceTypeMeta(e.type);
      const parts = [typeMeta.label];
      if (e.date) parts.push(e.date);
      if (e.reference) parts.push(e.reference);
      meta.textContent = parts.join(' · ');
      item.append(title, meta);
      if (e.description) {
        const desc = document.createElement('p');
        desc.className = 'body-text';
        desc.textContent = e.description;
        item.append(desc);
      }
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'secondary small';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', () => {
        const cases = loadAll();
        const idx = cases.findIndex((item) => item.id === c.id);
        if (idx === -1) return;
        cases[idx] = removeEvidence(cases[idx], e.id);
        saveAll(cases);
        renderAll();
        focusDetail({ scroll: false });
        setStatus('Evidence removed.');
      });
      item.append(removeBtn);
      list.append(item);
    }
  }
  section.append(heading, list);

  // Add evidence form
  const form = document.createElement('form');
  form.className = 'inline-form';
  const typeLabel = document.createElement('label');
  typeLabel.textContent = 'Type';
  const typeSelect = document.createElement('select');
  typeSelect.name = 'type';
  populateSelect(typeSelect, Object.entries(EVIDENCE_TYPES), (t) => t.label);
  typeLabel.append(typeSelect);
  const titleLabel = document.createElement('label');
  titleLabel.textContent = 'Title';
  const titleInput = document.createElement('input');
  titleInput.name = 'title';
  titleInput.placeholder = 'e.g. Email from HR';
  titleLabel.append(titleInput);
  const dateLabel = document.createElement('label');
  dateLabel.textContent = 'Date';
  const dateInput = document.createElement('input');
  dateInput.name = 'date';
  dateInput.type = 'date';
  dateLabel.append(dateInput);
  const refLabel = document.createElement('label');
  refLabel.textContent = 'Reference';
  const refInput = document.createElement('input');
  refInput.name = 'reference';
  refInput.placeholder = 'e.g. REF-001';
  refLabel.append(refInput);
  const descLabel = document.createElement('label');
  descLabel.textContent = 'Description';
  const descInput = document.createElement('input');
  descInput.name = 'description';
  descInput.placeholder = 'Short description';
  descLabel.append(descInput);
  const addBtn = document.createElement('button');
  addBtn.type = 'submit';
  addBtn.textContent = 'Add evidence';
  form.append(typeLabel, titleLabel, dateLabel, refLabel, descLabel, addBtn);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    if (!data.title?.trim()) {
      markInvalid(titleInput, 'Add a title for the evidence item.');
      return;
    }
    const cases = loadAll();
    const idx = cases.findIndex((item) => item.id === c.id);
    if (idx === -1) return;
    cases[idx] = addEvidence(cases[idx], data);
    saveAll(cases);
    form.reset();
    populateSelect(typeSelect, Object.entries(EVIDENCE_TYPES), (t) => t.label);
    renderAll();
    focusDetail({ scroll: false });
    setStatus(`Added evidence: ${data.title}`);
  });
  section.append(form);
  return section;
}

function renderLettersSection(c) {
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = `Letters (${c.letters.length})`;
  const list = document.createElement('ul');
  list.className = 'letter-list';
  if (c.letters.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'No letters recorded yet. Paste a letter you drafted in another tool.';
    list.append(empty);
  } else {
    for (const l of c.letters) {
      const item = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = l.subject || l.type || 'Untitled letter';
      const meta = document.createElement('p');
      meta.className = 'meta';
      const parts = [`To ${l.recipient || 'recipient'}`];
      if (l.sentDate) parts.push(`sent ${l.sentDate}`);
      if (l.reference) parts.push(l.reference);
      meta.textContent = parts.join(' · ');
      item.append(title, meta);
      if (l.body) {
        const preview = document.createElement('p');
        preview.className = 'body-text';
        preview.textContent = l.body.length > 200 ? `${l.body.slice(0, 200)}…` : l.body;
        item.append(preview);
      }
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'secondary small';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', () => {
        const cases = loadAll();
        const idx = cases.findIndex((item) => item.id === c.id);
        if (idx === -1) return;
        cases[idx] = removeLetter(cases[idx], l.id);
        saveAll(cases);
        renderAll();
        focusDetail({ scroll: false });
        setStatus('Letter removed.');
      });
      item.append(removeBtn);
      list.append(item);
    }
  }
  section.append(heading, list);

  const form = document.createElement('form');
  form.className = 'inline-form';
  const typeLabel = document.createElement('label');
  typeLabel.textContent = 'Type';
  const typeInput = document.createElement('input');
  typeInput.name = 'type';
  typeInput.placeholder = 'e.g. FOI request';
  typeLabel.append(typeInput);
  const subjectLabel = document.createElement('label');
  subjectLabel.textContent = 'Subject';
  const subjectInput = document.createElement('input');
  subjectInput.name = 'subject';
  subjectInput.placeholder = 'e.g. SEND tribunal waiting times';
  subjectLabel.append(subjectInput);
  const recipientLabel = document.createElement('label');
  recipientLabel.textContent = 'Recipient';
  const recipientInput = document.createElement('input');
  recipientInput.name = 'recipient';
  recipientInput.placeholder = 'e.g. Department for Education';
  recipientLabel.append(recipientInput);
  const sentLabel = document.createElement('label');
  sentLabel.textContent = 'Sent date';
  const sentInput = document.createElement('input');
  sentInput.name = 'sentDate';
  sentInput.type = 'date';
  sentLabel.append(sentInput);
  const refLabel = document.createElement('label');
  refLabel.textContent = 'Reference';
  const refInput = document.createElement('input');
  refInput.name = 'reference';
  refInput.placeholder = 'e.g. DFE-2026-FOI-1234';
  refLabel.append(refInput);
  const bodyLabel = document.createElement('label');
  bodyLabel.textContent = 'Letter body';
  const bodyInput = document.createElement('textarea');
  bodyInput.name = 'body';
  bodyInput.rows = 4;
  bodyInput.placeholder = 'Paste the full letter text here.';
  bodyLabel.append(bodyInput);
  const addBtn = document.createElement('button');
  addBtn.type = 'submit';
  addBtn.textContent = 'Add letter';
  form.append(typeLabel, subjectLabel, recipientLabel, sentLabel, refLabel, bodyLabel, addBtn);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    if (!data.subject?.trim() && !data.body?.trim()) {
      markInvalid(subjectInput, 'Add a subject or body for the letter.');
      return;
    }
    const cases = loadAll();
    const idx = cases.findIndex((item) => item.id === c.id);
    if (idx === -1) return;
    cases[idx] = addLetter(cases[idx], data);
    saveAll(cases);
    form.reset();
    renderAll();
    focusDetail({ scroll: false });
    setStatus(`Added letter: ${data.subject || data.type}`);
  });
  section.append(form);
  return section;
}

function renderJourneySection(c) {
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = `Journey (${c.journey.length} steps)`;
  const list = document.createElement('ol');
  list.className = 'journey-list';
  if (c.journey.length === 0) {
    const empty = document.createElement('li');
    empty.className = 'empty-state';
    empty.textContent = 'No journey steps yet. Add steps to plan which tools to use.';
    list.append(empty);
  } else {
    for (const s of c.journey) {
      const tool = getJourneyToolMeta(s.tool);
      const item = document.createElement('li');
      item.className = `journey-step status-${s.status}`;
      const title = document.createElement('strong');
      title.textContent = tool.label;
      const link = document.createElement('a');
      link.href = tool.url;
      link.rel = 'noreferrer';
      link.textContent = 'Open tool';
      title.append(' ', link);
      item.append(title);
      if (s.note) {
        const note = document.createElement('p');
        note.className = 'body-text';
        note.textContent = s.note;
        item.append(note);
      }
      const meta = document.createElement('p');
      meta.className = 'meta';
      const parts = [`Status: ${s.status}`];
      if (s.completedDate) parts.push(`Completed: ${s.completedDate}`);
      meta.textContent = parts.join(' · ');
      item.append(meta);
      const actions = document.createElement('div');
      actions.className = 'step-actions';
      const statusSelect = document.createElement('select');
      for (const status of ['pending', 'in-progress', 'completed', 'skipped']) {
        const opt = document.createElement('option');
        opt.value = status;
        opt.textContent = status;
        if (status === s.status) opt.selected = true;
        statusSelect.append(opt);
      }
      statusSelect.addEventListener('change', () => {
        const cases = loadAll();
        const idx = cases.findIndex((item) => item.id === c.id);
        if (idx === -1) return;
        const updated = [...cases[idx].journey];
        const stepIdx = updated.findIndex((st) => st.id === s.id);
        if (stepIdx === -1) return;
        updated[stepIdx] = {
          ...updated[stepIdx],
          status: statusSelect.value,
          completedDate:
            statusSelect.value === 'completed'
              ? new Date().toISOString().slice(0, 10)
              : updated[stepIdx].completedDate
        };
        cases[idx] = { ...cases[idx], journey: updated, updatedAt: new Date().toISOString() };
        saveAll(cases);
        renderAll();
      });
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'secondary small';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', () => {
        const cases = loadAll();
        const idx = cases.findIndex((item) => item.id === c.id);
        if (idx === -1) return;
        cases[idx] = removeJourneyStep(cases[idx], s.id);
        saveAll(cases);
        renderAll();
        focusDetail({ scroll: false });
        setStatus('Journey step removed.');
      });
      actions.append(statusSelect, removeBtn);
      item.append(actions);
      list.append(item);
    }
  }
  section.append(heading, list);

  const form = document.createElement('form');
  form.className = 'inline-form';
  const toolLabel = document.createElement('label');
  toolLabel.textContent = 'Tool';
  const toolSelect = document.createElement('select');
  toolSelect.name = 'tool';
  populateSelect(toolSelect, Object.entries(JOURNEY_TOOLS), (t) => t.label);
  toolLabel.append(toolSelect);
  const noteLabel = document.createElement('label');
  noteLabel.textContent = 'Note';
  const noteInput = document.createElement('input');
  noteInput.name = 'note';
  noteInput.placeholder = 'e.g. Draft the initial request';
  noteLabel.append(noteInput);
  const addBtn = document.createElement('button');
  addBtn.type = 'submit';
  addBtn.textContent = 'Add step';
  form.append(toolLabel, noteLabel, addBtn);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const cases = loadAll();
    const idx = cases.findIndex((item) => item.id === c.id);
    if (idx === -1) return;
    cases[idx] = addJourneyStep(cases[idx], data);
    saveAll(cases);
    form.reset();
    populateSelect(toolSelect, Object.entries(JOURNEY_TOOLS), (t) => t.label);
    renderAll();
    focusDetail({ scroll: false });
    setStatus('Journey step added.');
  });
  section.append(form);

  const suggestBtn = document.createElement('button');
  suggestBtn.type = 'button';
  suggestBtn.className = 'secondary';
  suggestBtn.textContent = `Suggest journey for ${getIssueMeta(c.issueCategory).label}`;
  suggestBtn.addEventListener('click', () => {
    const cases = loadAll();
    const idx = cases.findIndex((item) => item.id === c.id);
    if (idx === -1) return;
    const current = Array.isArray(cases[idx].journey) ? cases[idx].journey : [];
    const alreadyIncluded = new Set(current.map((step) => step.tool));
    const additions = suggestJourney(c.issueCategory).filter(
      (step) => !alreadyIncluded.has(step.tool)
    );
    cases[idx] = {
      ...cases[idx],
      journey: [...current, ...additions],
      updatedAt: new Date().toISOString()
    };
    saveAll(cases);
    renderAll();
    focusDetail({ scroll: false });
    setStatus(
      additions.length
        ? `Added ${additions.length} suggested step${additions.length === 1 ? '' : 's'}. ${current.length} existing step${current.length === 1 ? '' : 's'} kept.`
        : 'Every suggested tool is already in this journey. No steps were changed.'
    );
  });
  section.append(suggestBtn);

  return section;
}

function renderActionsSection(c) {
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = 'Actions';
  const statusForm = document.createElement('div');
  statusForm.className = 'status-form';
  const statusLabel = document.createElement('label');
  statusLabel.htmlFor = 'detail-status';
  statusLabel.textContent = 'Update status';
  const statusSelect = document.createElement('select');
  statusSelect.id = 'detail-status';
  populateSelect(statusSelect, Object.entries(CASE_STATUS), (s) => s.label);
  statusSelect.value = c.status;
  statusSelect.addEventListener('change', () => {
    const cases = loadAll();
    const idx = cases.findIndex((item) => item.id === c.id);
    if (idx === -1) return;
    cases[idx] = { ...cases[idx], status: statusSelect.value, updatedAt: new Date().toISOString() };
    saveAll(cases);
    renderAll();
    setStatus(`Status updated to ${getStatusMeta(statusSelect.value).label}.`);
    focusDetail({ scroll: false });
  });
  statusForm.append(statusLabel, statusSelect);

  const exportHub = document.createElement('div');
  exportHub.className = 'export-hub';
  const exportHeading = document.createElement('h4');
  exportHeading.textContent = 'Export hub';
  exportHub.append(exportHeading);
  const exports = buildExportList(c);
  const groups = groupByType(exports);
  for (const [type, items] of Object.entries(groups)) {
    const groupEl = document.createElement('div');
    groupEl.className = 'export-group';
    const groupLabel = document.createElement('p');
    groupLabel.className = 'export-group-label';
    groupLabel.textContent =
      type === 'markdown' ? 'Markdown' : type === 'json' ? 'JSON' : 'Plain text';
    groupEl.append(groupLabel);
    for (const exp of items) {
      const row = document.createElement('div');
      row.className = 'export-row';
      const info = document.createElement('div');
      const label = document.createElement('strong');
      label.textContent = exp.label;
      const desc = document.createElement('p');
      desc.className = 'meta';
      desc.textContent = exp.description;
      info.append(label, desc);
      const actions = document.createElement('div');
      actions.className = 'export-actions';
      const dlBtn = document.createElement('button');
      dlBtn.type = 'button';
      dlBtn.className = 'secondary small';
      dlBtn.textContent = 'Download';
      dlBtn.addEventListener('click', () => downloadText(exp.content, exp.filename, exp.mimeType));
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'secondary small';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', () => copyText(exp.content, `Copied ${exp.label}.`));
      actions.append(dlBtn, copyBtn);
      row.append(info, actions);
      groupEl.append(row);
    }
    exportHub.append(groupEl);
  }
  const combinedBtn = document.createElement('button');
  combinedBtn.type = 'button';
  combinedBtn.className = 'secondary';
  combinedBtn.textContent = 'Download combined export';
  combinedBtn.addEventListener('click', () => {
    const combined = buildCombinedMarkdown(exports);
    downloadText(
      combined,
      `${(c.title || 'case').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-combined.md`,
      'text/markdown'
    );
  });
  exportHub.append(combinedBtn);

  section.append(statusForm, exportHub);
  return section;
}

function deleteCase(id) {
  const cases = loadAll();
  const target = cases.find((c) => c.id === id);
  if (
    !window.confirm(
      `Delete "${target?.title || 'this case'}"? It will be removed from this browser. Export it first if you need to keep it.`
    )
  ) {
    return;
  }
  const remaining = cases.filter((c) => c.id !== id);
  saveAll(remaining);
  if (activeId === id) {
    setActive(null);
    document.querySelector('#detail-panel').hidden = true;
  }
  setStatus(`Case deleted: ${target?.title || 'untitled case'}.`);
  renderAll();
  document.querySelector('#cases-heading')?.focus();
}

function renderAll() {
  const cases = loadAll();
  renderSummary(cases);
  renderCaseList(cases);
  const a = getActive();
  if (a) {
    const c = cases.find((item) => item.id === a);
    if (c) {
      document.querySelector('#detail-panel').hidden = false;
      renderDetail(c);
    } else {
      document.querySelector('#detail-panel').hidden = true;
    }
  }
}

function values() {
  return Object.fromEntries(new FormData(document.querySelector('#case-form')).entries());
}

function saveFormDraft() {
  try {
    localStorage.setItem(FORM_KEY, JSON.stringify(values()));
  } catch {
    /* ignore */
  }
}

function restoreFieldValues(form, data) {
  if (!form || !data || typeof data !== 'object' || Array.isArray(data)) return;
  for (const [name, value] of Object.entries(data)) {
    if (typeof value !== 'string' || value.length > 4000) continue;
    const field = form.elements.namedItem(name);
    if (!field || typeof field.value !== 'string') continue;
    field.value = value;
  }
}

function restoreFormDraft() {
  try {
    const raw = localStorage.getItem(FORM_KEY);
    if (!raw) return;
    restoreFieldValues(document.querySelector('#case-form'), JSON.parse(raw));
  } catch {
    /* ignore a draft that no longer parses */
  }
}

function clearFormDraft() {
  localStorage.removeItem(FORM_KEY);
}

function handleAddCase(event) {
  event.preventDefault();
  // Housing repairs has its own submit handler. Without this guard the plain
  // handler creates a case first and resets the form, so the repair listener
  // then sees caseType back at "general" and never runs.
  if (document.querySelector('#caseType')?.value === 'repair') return;
  const data = values();
  if (!data.title?.trim()) {
    markInvalid(document.querySelector('#title'), 'Add a title for the case.');
    return;
  }
  const cases = loadAll();
  const now = new Date().toISOString();
  const c = createCase({ ...data, createdAt: now, updatedAt: now });
  cases.push(c);
  saveAll(cases);
  document.querySelector('#case-form').reset();
  populateSelect(
    document.querySelector('#issueCategory'),
    Object.entries(ISSUE_CATEGORIES),
    (c) => c.label
  );
  populateSelect(document.querySelector('#status'), Object.entries(CASE_STATUS), (s) => s.label);
  clearFormDraft();
  setActive(c.id);
  setStatus(`Case created: ${c.title}`);
  renderAll();
  focusDetail();
}

async function copyText(text, message) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(text);
    setStatus(message);
  } catch {
    setStatus('Copy failed. Open the export and copy the text manually instead.', { error: true });
  }
}

function downloadText(text, filename, mimeType) {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus(`Downloaded ${filename}. Nothing was sent to a server.`);
}

function handleExportAll(format) {
  const cases = loadAll();
  if (cases.length === 0) {
    setStatus('No cases to export yet.', { error: true });
    return;
  }
  if (format === 'json') {
    downloadText(JSON.stringify(cases, null, 2), 'cases-export.json', 'application/json');
  } else {
    const md = cases.map((c) => buildCaseMarkdown(c)).join('\n\n---\n\n');
    downloadText(md, 'cases-export.md', 'text/markdown');
  }
}

function handleImport(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const trigger = document.querySelector('#importTrigger');
  if (trigger) {
    trigger.disabled = true;
    trigger.textContent = 'Reading file…';
  }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      let casesToImport = [];
      if (Array.isArray(parsed)) {
        casesToImport = parsed;
      } else {
        const single = parseCaseFile(reader.result);
        if (!single) throw new Error('unknown format');
        casesToImport = [single];
      }
      const existing = loadAll();
      const merged = [...existing];
      let added = 0;
      let skipped = 0;
      for (const item of casesToImport) {
        const c = createCase(item);
        if (!c.title || merged.some((e) => e.id === c.id)) {
          skipped += 1;
          continue;
        }
        merged.push(c);
        added += 1;
      }
      saveAll(merged);
      setStatus(
        `Imported ${added} case${added === 1 ? '' : 's'}${skipped ? ` and skipped ${skipped} duplicate or untitled item${skipped === 1 ? '' : 's'}` : ''}.`
      );
      renderAll();
      document.querySelector('#cases-heading')?.focus();
    } catch {
      setStatus('Could not import that file. Expected a JSON case file exported from this tool.', {
        error: true
      });
    } finally {
      if (trigger) {
        trigger.disabled = false;
        trigger.textContent = 'Import case file';
      }
      event.target.value = '';
    }
  };
  reader.onerror = () => {
    setStatus('Could not read that file. Try exporting again and importing the new copy.', {
      error: true
    });
    if (trigger) {
      trigger.disabled = false;
      trigger.textContent = 'Import case file';
    }
    event.target.value = '';
  };
  reader.readAsText(file);
}

function handleClearAll() {
  const cases = loadAll();
  if (cases.length === 0) {
    setStatus('There are no cases to delete.', { error: true });
    return;
  }
  if (!confirm(`Delete all ${cases.length} case(s) from this browser? Export them first if you need a copy.`)) {
    return;
  }
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(ACTIVE_KEY);
  listFilter = null;
  activeId = null;
  document.querySelector('#detail-panel').hidden = true;
  setStatus('All saved cases deleted from this browser.');
  renderAll();
  document.querySelector('#cases-heading')?.focus();
}

// Initialise
populateSelect(
  document.querySelector('#issueCategory'),
  Object.entries(ISSUE_CATEGORIES),
  (c) => c.label
);
populateSelect(document.querySelector('#status'), Object.entries(CASE_STATUS), (s) => s.label);
restoreFormDraft();

document.querySelector('#case-form').addEventListener('submit', handleAddCase);
document.querySelector('#case-form').addEventListener('input', saveFormDraft);

document.querySelector('#exportAllJson')?.addEventListener('click', () => handleExportAll('json'));
document
  .querySelector('#exportAllMarkdown')
  ?.addEventListener('click', () => handleExportAll('markdown'));
document.querySelector('#importJson')?.addEventListener('change', handleImport);
document.querySelector('#clearAll')?.addEventListener('click', handleClearAll);
const activeStored = getActive();
if (activeStored) activeId = activeStored;

renderAll();
initTheme('#theme-toggle');

// ===== Housing Repairs Extension =====
const REPAIR_DRAFT_KEY = 'open-access-uk:case-builder:repair-draft';

function loadRepairDraft() {
  try {
    const raw = localStorage.getItem(REPAIR_DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveRepairDraft(data) {
  try {
    localStorage.setItem(REPAIR_DRAFT_KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

function restoreRepairDraft() {
  const draft = loadRepairDraft();
  if (!draft) return;
  restoreFieldValues(document.querySelector('#case-form'), draft);
}

function clearRepairDraft() {
  try {
    localStorage.removeItem(REPAIR_DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

function handleAddRepairCase(event) {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(document.querySelector('#case-form')).entries());
  if (!data.title?.trim()) {
    markInvalid(document.querySelector('#title'), 'Add a title for the repair case.');
    return;
  }
  if (!data.propertyAddress?.trim()) {
    markInvalid(document.querySelector('#propertyAddress'), 'Add the property address.');
    return;
  }
  if (!data.landlordName?.trim()) {
    markInvalid(
      document.querySelector('#landlordName'),
      'Add the landlord or housing association name.'
    );
    return;
  }
  if (!data.reportedDate) {
    markInvalid(document.querySelector('#reportedDate'), 'Add the date the repair was reported.');
    return;
  }
  const cases = loadAll();
  const now = new Date().toISOString();
  const repairRecord = (() => {
    const ref = `RPR-${Date.now().toString(36).toUpperCase()}`;
    const category = data.repairCategory || 'routine';
    return {
      referenceNumber: ref,
      propertyAddress: data.propertyAddress,
      landlordName: data.landlordName,
      category,
      description: data.description || '',
      reportedDate: data.reportedDate,
      deadline: repairCaseDeadline(data.reportedDate, category),
      status: 'reported',
      createdAt: now
    };
  })();
  const categoryLabels = {
    emergency: 'Emergency Repair',
    urgent: 'Urgent Repair',
    routine: 'Routine Repair'
  };
  const c = createCase({
    title: `${categoryLabels[repairRecord.category] || 'Repair'}: ${data.title}`,
    description: data.description,
    issueCategory: 'housing',
    status: 'sent',
    organisation: data.landlordName,
    contactName: data.contactName || '',
    contactDetails: data.contactDetails || '',
    sentDate: data.reportedDate,
    deadline: repairRecord.deadline,
    notes: `Repair ref: ${repairRecord.referenceNumber}\nProperty: ${data.propertyAddress}\nLandlord: ${data.landlordName}\nCategory: ${repairRecord.category}`,
    evidence: [],
    letters: [],
    journey: suggestJourney('housing'),
    createdAt: now,
    updatedAt: now
  });
  cases.push(c);
  saveAll(cases);
  document.querySelector('#case-form').reset();
  populateSelect(
    document.querySelector('#issueCategory'),
    Object.entries(ISSUE_CATEGORIES),
    (c) => c.label
  );
  populateSelect(document.querySelector('#status'), Object.entries(CASE_STATUS), (s) => s.label);
  // reset() puts #caseType back on "general" without firing change, so the
  // repair block has to be closed explicitly.
  repairFields.hidden = true;
  clearRepairDraft();
  refreshRepairDeadlineHint();
  setActive(c.id);
  setStatus(`Repair case created: ${c.title}`);
  renderAll();
  focusDetail();
}

const caseTypeSelect = document.querySelector('#caseType');
const repairFields = document.querySelector('#repair-fields');

caseTypeSelect?.addEventListener('change', () => {
  const isRepair = caseTypeSelect.value === 'repair';
  repairFields.hidden = !isRepair;
  if (isRepair) {
    document.querySelector('#issueCategory').value = 'housing';
  }
});

const repairDeadlineHint = document.querySelector('#repair-deadline-hint');

function formatHintDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

// Say so when the holiday data has ended, because the deadline then carries a
// safety margin instead of the exact count.
function refreshRepairDeadlineHint() {
  if (!repairDeadlineHint) return;
  const reportedDate = document.querySelector('#reportedDate')?.value || '';
  const category = document.querySelector('#repairCategory')?.value || 'routine';
  const result = reportedDate ? repairCaseDeadlineResult(reportedDate, category) : null;
  if (!result?.outsideHolidayData) {
    repairDeadlineHint.hidden = true;
    repairDeadlineHint.textContent = '';
    return;
  }
  repairDeadlineHint.textContent = `Bank holiday dates stop at ${formatHintDate(result.holidayDataEnd)}, so this deadline allows extra days to stay safe. Check the exact date with your landlord.`;
  repairDeadlineHint.hidden = false;
}

document.querySelector('#reportedDate')?.addEventListener('input', refreshRepairDeadlineHint);
document.querySelector('#repairCategory')?.addEventListener('change', refreshRepairDeadlineHint);

document.querySelector('#case-form')?.addEventListener('submit', (event) => {
  if (caseTypeSelect?.value === 'repair') {
    event.preventDefault();
    handleAddRepairCase(event);
  }
});

restoreRepairDraft();

// ===== Email Import Extension =====
const EMAIL_DRAFT_KEY = 'open-access-uk:case-builder:email-import';

function loadEmailDraft() {
  try {
    const raw = localStorage.getItem(EMAIL_DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveEmailDraft(data) {
  try {
    localStorage.setItem(EMAIL_DRAFT_KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

function clearEmailDraft() {
  try {
    localStorage.removeItem(EMAIL_DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

function handleEmailImport(event) {
  event.preventDefault();
  const form = document.querySelector('#email-import-form');
  const emailText = form.elements.namedItem('emailText')?.value?.trim();
  if (!emailText) {
    const field = form.elements.namedItem('emailText');
    if (field) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-errormessage', 'email-status-msg');
      field.focus();
    }
    const emailStatus = document.querySelector('#email-status-msg');
    if (emailStatus) {
      emailStatus.classList.add('is-error');
      emailStatus.textContent = 'Paste an email before creating a case.';
    }
    return;
  }

  const keyInfo = extractKeyInformationLocal(emailText);
  const authorityInfo = parseAuthorityInfoLocal(emailText);
  const title =
    keyInfo.references.length > 0
      ? `Email correspondence — ${keyInfo.references[0]}`
      : keyInfo.authority
        ? `Email correspondence with ${keyInfo.authority}`
        : 'Imported email correspondence';

  const deadline = resolveDeadlineLocal(keyInfo.deadlines);
  const description = formatParsedEmailLocal(keyInfo);

  const cases = loadAll();
  const now = new Date().toISOString();
  const c = createCase({
    title,
    description,
    issueCategory: 'other',
    status: 'planning',
    organisation: keyInfo.authority || authorityInfo.name || '',
    contactName: '',
    contactDetails: authorityInfo.emails.length > 0 ? authorityInfo.emails[0] : '',
    sentDate: '',
    responseDate: '',
    deadline,
    notes: `Imported from email.\nReferences: ${keyInfo.references.join(', ') || 'None found'}\nNext steps: ${keyInfo.nextSteps.join('; ') || 'None found'}`,
    evidence:
      keyInfo.references.length > 0
        ? [
            {
              type: 'email',
              title: 'Email correspondence',
              description: `References found: ${keyInfo.references.join(', ')}`,
              date: ''
            }
          ]
        : [],
    letters: [],
    journey: [],
    createdAt: now,
    updatedAt: now
  });

  cases.push(c);
  saveAll(cases);
  form.reset();
  clearEmailDraft();
  setActive(c.id);
  setStatus(`Email imported as case: ${c.title}`);
  renderAll();
  renderEmailPreview('');
  focusDetail();
}

// Local parsers bridging from shared email-parser
function extractKeyInformationLocal(emailText) {
  if (!emailText) return { references: [], deadlines: [], authority: '', nextSteps: [], dates: [] };
  const refs = new Set();
  const refPatterns = [
    /\bREF\/[\d\/]{4,}\b/gi,
    /\bcase\s*(?:no|number|#)\s*[:=]?\s*[A-Z0-9][\w\-\/]{4,30}\b/gi,
    /\b(?:your\s+)?reference\s*[:=]\s*[A-Z0-9][\w\-\/]{4,30}\b/gi
  ];
  for (const pattern of refPatterns) {
    let match;
    while ((match = pattern.exec(emailText)) !== null) {
      refs.add(match[0].trim());
    }
  }
  const deadlines = [];
  const dlPatterns = [
    /(?:within|by|before|deadline[:\s]*)\s*(\d{1,2})\s*(working\s*days?)/gi,
    /(?:by|before|deadline[:\s]*)\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/gi,
    /(?:by|before|deadline[:\s]*)\s*(\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})/gi
  ];
  for (const pattern of dlPatterns) {
    let match;
    while ((match = pattern.exec(emailText)) !== null) {
      if (match[2] && /working\s*days?/i.test(match[2])) {
        deadlines.push({ type: 'working_days', days: parseInt(match[1], 10), raw: match[0] });
      } else {
        const dateStr =
          match[1] || match[2] || match[0].replace(/^(?:by|before|deadline[:\s]*)/i, '').trim();
        deadlines.push({ type: 'date', date: dateStr, raw: match[0] });
      }
    }
  }
  const sigSeps = [
    '--',
    '---',
    'Kind regards',
    'Best regards',
    'Regards',
    'Yours sincerely',
    'Yours faithfully'
  ];
  let sigStart = emailText.length;
  for (const sep of sigSeps) {
    const idx = emailText.indexOf(sep);
    if (idx !== -1 && idx < sigStart) sigStart = idx;
  }
  const signature = sigStart < emailText.length ? emailText.slice(sigStart) : emailText;
  const emailRegex = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
  const emails = [];
  let eMatch;
  while ((eMatch = emailRegex.exec(signature)) !== null) emails.push(eMatch[0]);
  const phoneRegex = /(?:tel(?:ephone)?|phone|mobile|fax)[:\s]*(\+?[\d\s\-()]{7,20})/gi;
  const phones = [];
  let pMatch;
  while ((pMatch = phoneRegex.exec(signature)) !== null) phones.push(pMatch[1].trim());
  const sigLines = signature
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  let authority = '';
  for (const line of sigLines) {
    if (/[\w.+-]+@[\w-]+\.[\w.-]+/.test(line)) continue;
    if (/phone|tel|fax|mobile|email/i.test(line)) continue;
    if (/kind|best|regards|sincerely|faithfully/i.test(line)) continue;
    if (/^[A-Z][\w\s&']{2,60}$/.test(line) && line.length > 3) {
      authority = line;
      break;
    }
  }
  const nextSteps = [];
  const stepPatterns = [
    /(?:please|kindly)\s+(.{10,80})/gi,
    /(?:you (?:should|must|need to|are required to))\s+(.{10,80})/gi,
    /(?:next steps?[:\s]+)(.{10,80})/gi
  ];
  for (const pattern of stepPatterns) {
    let match;
    while ((match = pattern.exec(emailText)) !== null) nextSteps.push(match[0].trim());
  }
  const dates = [];
  const dateEventPattern = /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\s*[-–:]\s*(.+)/g;
  let dMatch;
  while ((dMatch = dateEventPattern.exec(emailText)) !== null) {
    dates.push({ date: dMatch[1], event: dMatch[2].trim() });
  }
  return { references: [...refs], deadlines, authority, nextSteps, dates };
}

function parseAuthorityInfoLocal(text) {
  if (!text) return { name: '', emails: [], phones: [] };
  const sigSeps = [
    '--',
    '---',
    'Kind regards',
    'Best regards',
    'Regards',
    'Yours sincerely',
    'Yours faithfully'
  ];
  let sigStart = text.length;
  for (const sep of sigSeps) {
    const idx = text.indexOf(sep);
    if (idx !== -1 && idx < sigStart) sigStart = idx;
  }
  const signature = sigStart < text.length ? text.slice(sigStart) : text;
  const emails = [];
  let eMatch;
  const eRegex = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
  while ((eMatch = eRegex.exec(signature)) !== null) emails.push(eMatch[0]);
  const phones = [];
  let pMatch;
  const pRegex = /(?:tel(?:ephone)?|phone|mobile|fax)[:\s]*(\+?[\d\s\-()]{7,20})/gi;
  while ((pMatch = pRegex.exec(signature)) !== null) phones.push(pMatch[1].trim());
  const lines = signature
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  let name = '';
  for (const line of lines) {
    if (/[\w.+-]+@[\w-]+\.[\w.-]+/.test(line)) continue;
    if (/phone|tel|fax|mobile|email/i.test(line)) continue;
    if (/kind|best|regards|sincerely|faithfully/i.test(line)) continue;
    if (/^[A-Z][\w\s&']{2,60}$/.test(line) && line.length > 3) {
      name = line;
      break;
    }
  }
  return { name, emails, phones };
}

function resolveDeadlineLocal(deadlines) {
  if (!deadlines || deadlines.length === 0) return '';
  const dateDeadline = deadlines.find((d) => d.type === 'date' && d.date);
  if (dateDeadline) return dateDeadline.date;
  const workingDays = deadlines.find((d) => d.type === 'working_days' && d.days);
  if (workingDays) {
    const d = new Date();
    d.setDate(d.getDate() + Math.ceil(workingDays.days * 1.4));
    return d.toISOString().slice(0, 10);
  }
  return '';
}

function formatParsedEmailLocal(keyInfo) {
  const lines = [];
  if (keyInfo.references.length) lines.push(`References: ${keyInfo.references.join(', ')}`);
  if (keyInfo.deadlines.length) {
    const dl = keyInfo.deadlines.map((d) =>
      d.type === 'working_days' ? `${d.days} working days` : d.date
    );
    lines.push(`Deadlines: ${dl.join(', ')}`);
  }
  if (keyInfo.authority) lines.push(`Authority: ${keyInfo.authority}`);
  if (keyInfo.nextSteps.length) {
    lines.push('Next Steps:');
    for (const step of keyInfo.nextSteps) lines.push(`  - ${step}`);
  }
  if (keyInfo.dates.length) {
    lines.push('Timeline:');
    for (const entry of keyInfo.dates) lines.push(`  ${entry.date}: ${entry.event}`);
  }
  return lines.join('\n');
}

function emptyState(message) {
  const paragraph = document.createElement('p');
  paragraph.className = 'empty-state';
  paragraph.textContent = message;
  return paragraph;
}

function collectEmailMatches(keyInfo) {
  const matches = [];
  for (const value of keyInfo.references) {
    matches.push({ kind: 'Reference', value, raw: value });
  }
  for (const deadline of keyInfo.deadlines) {
    const value = deadline.type === 'working_days' ? `${deadline.days} working days` : deadline.date;
    matches.push({ kind: 'Deadline', value, raw: deadline.raw || value });
  }
  if (keyInfo.authority) {
    matches.push({ kind: 'Authority', value: keyInfo.authority, raw: keyInfo.authority });
  }
  for (const step of keyInfo.nextSteps) {
    matches.push({ kind: 'Next step', value: step, raw: step });
  }
  for (const entry of keyInfo.dates) {
    matches.push({ kind: 'Date', value: `${entry.date}: ${entry.event}`, raw: entry.date });
  }
  return matches;
}

function selectInEmail(raw) {
  const field = document.querySelector('#emailText');
  if (!field || !raw) return;
  const index = field.value.toLowerCase().indexOf(String(raw).toLowerCase());
  field.focus();
  if (index >= 0) field.setSelectionRange(index, index + String(raw).length);
  field.scrollIntoView({
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    block: 'center'
  });
}

function renderEmailPreview(emailText) {
  const preview = document.querySelector('#email-preview');
  if (!preview) return;
  const summary = document.querySelector('#email-extract-summary');
  if (!emailText || !emailText.trim()) {
    preview.replaceChildren(emptyState('Paste an email to see what the pattern matcher finds.'));
    if (summary) summary.textContent = '';
    return;
  }
  const keyInfo = extractKeyInformationLocal(emailText);
  const matches = collectEmailMatches(keyInfo);
  if (summary) {
    summary.textContent = matches.length
      ? `${matches.length} match${matches.length === 1 ? '' : 'es'}: ${keyInfo.references.length} reference${keyInfo.references.length === 1 ? '' : 's'}, ${keyInfo.deadlines.length} deadline${keyInfo.deadlines.length === 1 ? '' : 's'}, ${keyInfo.nextSteps.length} next step${keyInfo.nextSteps.length === 1 ? '' : 's'}, ${keyInfo.dates.length} date${keyInfo.dates.length === 1 ? '' : 's'}.`
      : 'No references, deadlines, next steps or dates matched.';
  }
  if (matches.length === 0) {
    preview.replaceChildren(
      emptyState('No key information matched. Try pasting the full email, including headers and signature.')
    );
    return;
  }
  const counts = document.createElement('div');
  counts.className = 'extract-counts';
  for (const [label, count] of [
    ['References', keyInfo.references.length],
    ['Deadlines', keyInfo.deadlines.length],
    ['Next steps', keyInfo.nextSteps.length],
    ['Dates', keyInfo.dates.length]
  ]) {
    const chip = document.createElement('span');
    chip.className = 'extract-count';
    chip.textContent = `${label}: ${count}`;
    counts.append(chip);
  }
  const list = document.createElement('ul');
  list.className = 'match-list';
  for (const match of matches) {
    const item = document.createElement('li');
    const kind = document.createElement('span');
    kind.className = 'match-kind';
    kind.textContent = match.kind;
    const value = document.createElement('span');
    value.className = 'match-value';
    value.textContent = match.value;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary small';
    button.textContent = 'Show in email';
    button.addEventListener('click', () => selectInEmail(match.raw));
    item.append(kind, value, button);
    list.append(item);
  }
  const note = document.createElement('p');
  note.className = 'meta';
  note.textContent =
    'Pattern matching only. Open each match in the email and check it before you rely on it.';
  preview.replaceChildren(counts, list, note);
}

function restoreEmailDraft() {
  const draft = loadEmailDraft();
  if (!draft || typeof draft.emailText !== 'string') return;
  const field = document.querySelector('#email-import-form')?.elements?.namedItem('emailText');
  if (field) field.value = draft.emailText;
  renderEmailPreview(draft.emailText);
}

function saveEmailDraftOnChange() {
  const field = document.querySelector('#email-import-form')?.elements?.namedItem('emailText');
  if (field) {
    saveEmailDraft({ emailText: field.value });
    renderEmailPreview(field.value);
  }
}

document.querySelector('#email-import-form')?.addEventListener('submit', handleEmailImport);
document
  .querySelector('#email-import-form')
  ?.elements?.namedItem('emailText')
  ?.addEventListener('input', saveEmailDraftOnChange);
restoreEmailDraft();

const navToggle = document.querySelector('.nav-toggle');
const primaryNav = document.querySelector('#primary-nav');
navToggle?.addEventListener('click', () => {
  const open = navToggle.getAttribute('aria-expanded') !== 'true';
  navToggle.setAttribute('aria-expanded', String(open));
  primaryNav?.classList.toggle('is-open', open);
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (navToggle?.getAttribute('aria-expanded') !== 'true') return;
  navToggle.setAttribute('aria-expanded', 'false');
  primaryNav?.classList.remove('is-open');
  navToggle.focus();
});

/* The status paragraph is the single source of confirmations. Mirror it to a
   visible toast so an action taken at the bottom of a long case is not silent. */
function initStatusMirror() {
  const status = document.querySelector('#status-msg');
  if (!status || typeof MutationObserver === 'undefined') return;
  new MutationObserver(() => {
    const message = status.textContent?.trim();
    if (message) showToast(message);
  }).observe(status, { childList: true, characterData: true, subtree: true });
}

function initImportTrigger() {
  const trigger = document.querySelector('#importTrigger');
  const input = document.querySelector('#importJson');
  if (!trigger || !input) return;
  trigger.addEventListener('click', () => input.click());
}

function clearStatusError(selector) {
  const status = document.querySelector(selector);
  if (!status || !status.classList.contains('is-error')) return;
  status.classList.remove('is-error');
  status.textContent = '';
}

function initInvalidClearing() {
  const clear = (event, statusSelector) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.hasAttribute('aria-invalid')) return;
    target.removeAttribute('aria-invalid');
    target.removeAttribute('aria-errormessage');
    if (target === invalidField) invalidField = null;
    clearStatusError(statusSelector);
  };
  document
    .querySelector('#case-form')
    ?.addEventListener('input', (event) => clear(event, '#status-msg'));
  document
    .querySelector('#emailText')
    ?.addEventListener('input', (event) => clear(event, '#email-status-msg'));
}

/* The hero form is a live miniature: same createCase/getStatusMeta/buildSummary
   code that renders a saved case, driven by real input rather than a mock-up. */
function initHeroDemo() {
  const demo = document.querySelector('#demo');
  if (!demo) return;
  const titleInput = demo.querySelector('#demo-title-input');
  const statusSelect = demo.querySelector('#demo-status');
  const output = demo.querySelector('#demo-output');
  const useButton = demo.querySelector('#demo-use');
  if (!titleInput || !statusSelect || !output || !useButton) return;
  populateSelect(statusSelect, Object.entries(CASE_STATUS), (s) => s.label);

  const render = () => {
    const title = titleInput.value.trim();
    output.replaceChildren();
    if (!title) {
      const hint = document.createElement('p');
      hint.className = 'demo-empty';
      hint.textContent = 'Type a title to see the case card this file will produce.';
      output.append(hint);
      return;
    }
    const previewCase = createCase({
      title,
      status: statusSelect.value,
      issueCategory: 'other'
    });
    const stats = buildSummary([previewCase]);
    const card = document.createElement('div');
    card.className = 'demo-card-output';
    const name = document.createElement('strong');
    name.textContent = previewCase.title;
    const row = document.createElement('div');
    row.className = 'demo-row';
    const pill = document.createElement('span');
    pill.className = 'status-pill';
    pill.textContent = getStatusMeta(previewCase.status).label;
    const issue = document.createElement('span');
    issue.className = 'meta';
    issue.textContent = getIssueMeta(previewCase.issueCategory).label;
    row.append(pill, issue);
    const counts = document.createElement('p');
    counts.className = 'meta';
    counts.textContent = `${previewCase.evidence.length} evidence · ${previewCase.letters.length} letters · ${previewCase.journey.length} journey steps · ${stats.active} active`;
    card.append(name, row, counts);
    output.append(card);
  };

  titleInput.addEventListener('input', render);
  statusSelect.addEventListener('change', render);
  useButton.addEventListener('click', () => {
    const form = document.querySelector('#case-form');
    const titleField = form?.elements.namedItem('title');
    if (!titleField) return;
    if (titleField.value.trim()) {
      setStatus(
        'The form already has a case title. Clear it first if you want to use the preview.',
        { error: true }
      );
      titleField.focus();
      return;
    }
    const demoTitle = titleInput.value.trim();
    if (!demoTitle) {
      setStatus('Type a case title in the preview first.', { error: true });
      titleInput.focus();
      return;
    }
    titleField.value = demoTitle;
    const statusField = form.elements.namedItem('status');
    if (statusField) statusField.value = statusSelect.value;
    const issueField = form.elements.namedItem('issueCategory');
    if (issueField) issueField.value = 'other';
    setStatus('Preview copied into the form. Add the details, then create the case.');
    titleField.focus();
    titleField.select?.();
  });

  render();
}

/* Sticky mobile action: only while the form is on screen and its own submit
   button has scrolled away. The button submits the form through form="case-form". */
function initActionBar() {
  const bar = document.querySelector('#action-bar');
  const form = document.querySelector('#case-form');
  const submit = form?.querySelector('button[type="submit"]');
  const tool = document.querySelector('#tool');
  if (!bar || !form || !submit || !tool || !('IntersectionObserver' in window)) return;

  let submitVisible = true;
  let toolVisible = false;
  const update = () => {
    const show = toolVisible && !submitVisible;
    bar.hidden = !show;
    document.body.classList.toggle('has-action-bar', show);
  };

  new IntersectionObserver((entries) => {
    submitVisible = entries[0]?.isIntersecting ?? true;
    update();
  }).observe(submit);

  new IntersectionObserver(
    (entries) => {
      toolVisible = entries[0]?.isIntersecting ?? false;
      update();
    },
    { threshold: 0.05 }
  ).observe(tool);
}

initStatusMirror();
initImportTrigger();
initInvalidClearing();
initHeroDemo();
initActionBar();










