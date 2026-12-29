/**
 * shared/citations/index.mjs
 *
 * Checks quoted text and links in letters, packs, and source notes against
 * data/sources.yml. Each result gets one label: verified, partial, or
 * needs_review. No network calls and no LLM judge: unmatched text goes to
 * manual review.
 */

export const CITATION_STATUS = {
  VERIFIED: 'verified',
  PARTIAL: 'partial',
  NEEDS_REVIEW: 'needs_review'
};

export const CITATION_LABELS = {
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
export function normaliseText(value) {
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
export function sourceTextFor(source) {
  if (!source) return '';
  return [source.name, source.publisher, source.notes].filter(Boolean).join(' ');
}

/**
 * Checks one quote against a source text.
 * Exact match after normalising -> verified.
 * Most words present -> partial.
 * Otherwise -> needs_review.
 */
export function checkQuote(quote, sourceText, options = {}) {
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
export function normaliseUrl(value) {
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
export function checkLink(url, sources = []) {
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
export function findSourceForQuote(quote, sources = []) {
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
export function checkCitation(citation = {}, sources = []) {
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
export function checkCitations(citations = [], sources = []) {
  return (Array.isArray(citations) ? citations : []).map((citation) =>
    checkCitation(citation, sources)
  );
}

/**
 * Counts results by status.
 */
export function summariseCitations(results = []) {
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
export function extractLinks(text) {
  const matches = String(text || '').match(/https?:\/\/[^\s<>"')]+/g) || [];
  return matches.map((link) => link.replace(/[.,;:!?]+$/, ''));
}

/**
 * Extracts straight or curly double-quoted text from free text.
 */
export function extractQuotes(text) {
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
export function checkText(text, sources = []) {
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
export function checkSourceNote(note = {}, sources = []) {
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
export function checkSourceNotes(notes = [], sources = []) {
  return (Array.isArray(notes) ? notes : []).map((note) => {
    const citation = checkSourceNote(note, sources);
    return { ...note, citation, status: citation.status, label: citation.label };
  });
}

/**
 * One-line count of citation labels.
 */
export function citationSummaryText(results = []) {
  const summary = summariseCitations(results);
  return `${summary.verified} verified, ${summary.partial} partial, ${summary.needs_review} needs review`;
}

/**
 * Builds a Markdown source notes section with a label on each note.
 */
export function sourceNotesMarkdown(notes = [], sources = [], options = {}) {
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
export function citationCheckMarkdown(text, sources = [], options = {}) {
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
      const detail = result.kind === 'quote' ? `Quote: "${result.quote}"` : `Link: ${result.url}`;
      lines.push(`- **${result.label}** — ${detail}`);
    }
  }
  lines.push('', `Summary: ${citationSummaryText(results)}.`);
  return lines.join('\n');
}

/**
 * Adds a citation check section to a Markdown export pack.
 */
export function appendCitationCheck(text, sources = [], options = {}) {
  const body = String(text || '').trimEnd();
  const section = citationCheckMarkdown(body, sources, options);
  return body ? `${body}\n\n${section}` : section;
}

/**
 * Builds an HTML citation check section for print and export packs.
 */
export function citationCheckHtml(text, sources = [], options = {}) {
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
export function parseSourcesYaml(text) {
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
