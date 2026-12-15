/**
 * shared/citations/index.mjs
 *
 * Checks quoted text and links in letters, packs, and source notes against
 * data/sources.yml. Each result gets one label: verified, partial, or
 * needs_review. No network calls and no LLM judge: unmatched text goes to
 * manual review.
 */

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..', '..');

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

/**
 * Loads source records from data/sources.yml. Returns [] if the file is absent
 * so callers can still check links with an empty list.
 */
export function loadSources(filePath = join(root, 'data', 'sources.yml')) {
  if (!existsSync(filePath)) return [];
  return parseSourcesYaml(readFileSync(filePath, 'utf8'));
}
