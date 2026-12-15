import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CITATION_STATUS,
  CITATION_LABELS,
  normaliseText,
  normaliseUrl,
  sourceTextFor,
  checkQuote,
  checkLink,
  checkCitation,
  checkCitations,
  summariseCitations,
  extractLinks,
  extractQuotes,
  checkText,
  checkSourceNote,
  checkSourceNotes,
  citationSummaryText,
  sourceNotesMarkdown,
  citationCheckMarkdown,
  appendCitationCheck,
  citationCheckHtml,
  parseSourcesYaml
} from './index.mjs';
import { loadSources } from './node.mjs';
import { sourceRecords } from './source-records.mjs';

const SOURCES = [
  {
    id: 'govuk-foi-request',
    name: 'GOV.UK freedom of information request guidance',
    publisher: 'GOV.UK',
    url: 'https://www.gov.uk/make-a-freedom-of-information-request/how-to-make-an-foi-request',
    notes: 'Used for FOI timing and accessible-help context. Not legal advice.'
  },
  {
    id: 'ico-foi-complaint',
    name: 'ICO complaint to a public authority guidance',
    publisher: "Information Commissioner's Office",
    url: 'https://ico.org.uk/make-a-complaint/your-information-rights-complaint/',
    notes: 'Used for FOI complaint route and ICO escalation timing.'
  }
];

test('normaliseText folds case, smart quotes, dashes, and whitespace', () => {
  assert.equal(
    normaliseText('  \u201cPublic  authority\u2019s\u201d 20\u2013working\u2013day limit. '),
    'public authority\'s" 20-working-day limit'
  );
});

test('normaliseUrl folds scheme, host case, www, fragment, query, and trailing slash', () => {
  assert.equal(
    normaliseUrl('http://WWW.GOV.uk/path/to/page/?x=1#top'),
    'https://gov.uk/path/to/page'
  );
  assert.equal(normaliseUrl('mailto:someone@example.com'), '');
  assert.equal(normaliseUrl('not a url'), '');
});

test('checkQuote returns verified for an exact quote', () => {
  const result = checkQuote('freedom of information request guidance', sourceTextFor(SOURCES[0]));
  assert.equal(result.status, CITATION_STATUS.VERIFIED);
  assert.equal(result.reason, 'exact_match');
  assert.equal(result.label, CITATION_LABELS.verified);
});

test('checkQuote returns verified across smart quotes and extra spaces', () => {
  const source = { name: 'The authority\u2019s \u201c20 working day\u201d limit', notes: '' };
  const result = checkQuote('the authority\'s "20   working day" limit', sourceTextFor(source));
  assert.equal(result.status, 'verified');
});

test('checkQuote returns partial when most words match but wording differs', () => {
  const result = checkQuote(
    'GOV.UK freedom of information request guidance and special extra words',
    sourceTextFor(SOURCES[0])
  );
  assert.equal(result.status, CITATION_STATUS.PARTIAL);
  assert.equal(result.reason, 'close_match');
  assert.ok(result.score >= 0.7 && result.score < 1);
});

test('checkQuote returns needs_review for an unrelated quote', () => {
  const result = checkQuote('Section 21 was abolished on 1 May 2026', sourceTextFor(SOURCES[0]));
  assert.equal(result.status, CITATION_STATUS.NEEDS_REVIEW);
  assert.equal(result.reason, 'quote_not_found');
});

test('checkQuote returns needs_review when quote or source text is missing', () => {
  assert.equal(checkQuote('', 'some text').reason, 'no_quote');
  assert.equal(checkQuote('some quote', '').reason, 'no_source_text');
  assert.equal(checkQuote('Some quote', '').label, 'needs review');
});

test('checkLink returns verified for a known source URL', () => {
  const result = checkLink(
    'http://www.gov.uk/make-a-freedom-of-information-request/how-to-make-an-foi-request/',
    SOURCES
  );
  assert.equal(result.status, CITATION_STATUS.VERIFIED);
  assert.equal(result.sourceId, 'govuk-foi-request');
});

test('checkLink returns partial for another page on a known source site', () => {
  const result = checkLink(
    'https://www.gov.uk/make-a-freedom-of-information-request/other',
    SOURCES
  );
  assert.equal(result.status, CITATION_STATUS.PARTIAL);
  assert.equal(result.reason, 'same_site_unknown_page');
  assert.equal(result.sourceId, 'govuk-foi-request');
});

test('checkLink returns needs_review for an unknown site or invalid URL', () => {
  assert.equal(checkLink('https://example.org/unknown', SOURCES).status, 'needs_review');
  assert.equal(checkLink('', SOURCES).reason, 'invalid_or_missing_url');
  assert.equal(checkLink('not a link', SOURCES).status, 'needs_review');
});

test('checkCitation combines verified link and quote as verified', () => {
  const result = checkCitation(
    {
      quote: 'FOI timing and accessible-help context',
      url: 'https://www.gov.uk/make-a-freedom-of-information-request/how-to-make-an-foi-request',
      sourceId: 'govuk-foi-request'
    },
    SOURCES
  );
  assert.equal(result.status, CITATION_STATUS.VERIFIED);
  assert.equal(result.sourceId, 'govuk-foi-request');
  assert.equal(result.quoteResult.status, 'verified');
  assert.equal(result.linkResult.status, 'verified');
});

test('checkCitation is as bad as its worst part', () => {
  const partial = checkCitation(
    {
      quote: 'GOV.UK freedom of information request advice and timing',
      url: 'https://www.gov.uk/make-a-freedom-of-information-request/how-to-make-an-foi-request'
    },
    SOURCES
  );
  assert.equal(partial.status, CITATION_STATUS.PARTIAL);

  const needsReview = checkCitation(
    {
      quote: 'Unrelated statement about parking fines',
      url: 'https://www.gov.uk/make-a-freedom-of-information-request/how-to-make-an-foi-request'
    },
    SOURCES
  );
  assert.equal(needsReview.status, CITATION_STATUS.NEEDS_REVIEW);
});

test('checkCitation finds the source for a quote when no sourceId is given', () => {
  const result = checkCitation({ quote: 'FOI complaint route and ICO escalation timing' }, SOURCES);
  assert.equal(result.status, CITATION_STATUS.VERIFIED);
  assert.equal(result.sourceId, 'ico-foi-complaint');
});

test('checkCitation returns needs_review for unknown sourceId or empty citation', () => {
  assert.equal(
    checkCitation({ quote: 'FOI timing', sourceId: 'missing-source' }, SOURCES).reason,
    'unknown_source_id'
  );
  assert.equal(checkCitation({}, SOURCES).reason, 'empty_citation');
  assert.equal(checkCitation({ quote: 'FOI timing' }, []).status, 'needs_review');
});

test('checkCitations labels each citation and summariseCitations counts them', () => {
  const results = checkCitations(
    [
      { url: 'https://ico.org.uk/make-a-complaint/your-information-rights-complaint/' },
      { url: 'https://www.gov.uk/make-a-freedom-of-information-request/other' },
      { url: 'https://example.org/unknown' },
      {}
    ],
    SOURCES
  );
  assert.deepEqual(
    results.map((r) => r.status),
    ['verified', 'partial', 'needs_review', 'needs_review']
  );
  assert.deepEqual(summariseCitations(results), {
    verified: 1,
    partial: 1,
    needs_review: 2,
    total: 4
  });
});

test('extractQuotes and extractLinks pull quotes and links from text', () => {
  const text =
    'The guidance covers "FOI timing and accessible-help context" and \u201cGOV.UK freedom of information request guidance\u201d. See https://www.gov.uk/make-a-freedom-of-information-request/how-to-make-an-foi-request.';
  assert.deepEqual(extractQuotes(text), [
    'FOI timing and accessible-help context',
    'GOV.UK freedom of information request guidance'
  ]);
  assert.deepEqual(extractLinks(text), [
    'https://www.gov.uk/make-a-freedom-of-information-request/how-to-make-an-foi-request'
  ]);
});

test('checkText labels quotes and links found in free text', () => {
  const text =
    '"FOI timing and accessible-help context" — https://www.gov.uk/make-a-freedom-of-information-request/how-to-make-an-foi-request and "Unfounded claim about eviction" — https://example.org/x';
  const results = checkText(text, SOURCES);
  assert.equal(results.length, 4);
  assert.equal(results[0].kind, 'quote');
  assert.equal(results[0].status, 'verified');
  assert.equal(results[1].kind, 'quote');
  assert.equal(results[1].status, 'needs_review');
  assert.equal(results[2].kind, 'link');
  assert.equal(results[2].status, 'verified');
  assert.equal(results[3].kind, 'link');
  assert.equal(results[3].status, 'needs_review');
});

test('parseSourcesYaml reads the simple records format', () => {
  const records = parseSourcesYaml(
    "- id: sample-source\n  name: 'Sample guidance'\n  url: https://example.org/guide\n  used_by:\n    - letter-generator\n    - legal-templates\n"
  );
  assert.equal(records.length, 1);
  assert.equal(records[0].id, 'sample-source');
  assert.equal(records[0].name, 'Sample guidance');
  assert.deepEqual(records[0].used_by, ['letter-generator', 'legal-templates']);
});

test('checkSourceNotes labels notes by quote and link', () => {
  const notes = [
    {
      title: 'Verified note',
      quote: 'FOI timing and accessible-help context',
      url: SOURCES[0].url
    },
    {
      title: 'Partial note',
      url: 'https://www.gov.uk/make-a-freedom-of-information-request/other'
    },
    {
      title: 'Review note',
      quote: 'Unrelated claim',
      url: 'https://example.org/unknown'
    }
  ];
  const checked = checkSourceNotes(notes, SOURCES);
  assert.deepEqual(
    checked.map((note) => note.label),
    ['verified', 'partial', 'needs review']
  );
  assert.equal(checkSourceNote(notes[0], SOURCES).status, 'verified');
  assert.equal(citationSummaryText(checked), '1 verified, 1 partial, 1 needs review');
});

test('sourceNotesMarkdown shows a label on each source note', () => {
  const markdown = sourceNotesMarkdown(
    [
      {
        title: 'GOV.UK guidance',
        detail: 'Checks timing and help context',
        source: 'GOV.UK',
        url: SOURCES[0].url
      },
      {
        title: 'Unknown source',
        detail: 'Needs a human check',
        url: 'https://example.org/unknown'
      }
    ],
    SOURCES
  );
  assert.match(markdown, /## Current source notes/);
  assert.match(markdown, /- \[verified\] \*\*GOV\.UK guidance\*\*/);
  assert.match(markdown, /- \[needs review\] \*\*Unknown source\*\*/);
  assert.match(markdown, /1 verified, 0 partial, 1 needs review/);
});

test('citationCheckMarkdown and appendCitationCheck label quotes and links', () => {
  const text =
    'The pack quotes "FOI timing and accessible-help context" and links https://www.gov.uk/make-a-freedom-of-information-request/other and https://example.org/unknown.';
  const section = citationCheckMarkdown(text, SOURCES);
  assert.match(section, /\*\*verified\*\* — Quote: "FOI timing and accessible-help context"/);
  assert.match(
    section,
    /\*\*partial\*\* — Link: https:\/\/www\.gov\.uk\/make-a-freedom-of-information-request\/other/
  );
  assert.match(section, /\*\*needs review\*\* — Link: https:\/\/example\.org\/unknown/);

  const marked = appendCitationCheck('# Pack\n\nBody', SOURCES);
  assert.match(marked, /^# Pack/);
  assert.match(marked, /## Citation check/);
});

test('citationCheckHtml returns escaped labels and summary', () => {
  const html = citationCheckHtml('"Unfounded <claim>" https://example.org/x', SOURCES);
  assert.match(html, /class="citation-check"/);
  assert.match(html, /<strong>needs review<\/strong>/);
  assert.match(html, /&lt;claim&gt;/);
  assert.match(html, /2 needs review/);
});

test('sourceRecords stays in sync with data/sources.yml', () => {
  assert.deepEqual(sourceRecords, loadSources());
});
