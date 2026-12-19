import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateAdviserPack,
  generateCaseSummary,
  safeFilename,
  createTextExport
} from './index.mjs';

test('generateAdviserPack produces HTML with case data', () => {
  const caseObj = {
    title: 'My Housing Case',
    jurisdiction: 'england',
    parties: [{ role: 'tenant', name: 'Alice' }],
    events: [{ date: '2026-06-01', type: 'notice-served', summary: 'Section 21 notice' }],
    deadlines: [
      { ruleId: 'et-claim', startDate: '2026-06-01', targetDate: '2026-09-01', status: 'pending' }
    ],
    documents: [{ name: 'Photo', kind: 'evidence', addedAt: '2026-06-02' }],
    letters: [{ toolId: 'eviction', templateId: 'challenge', renderedAt: '2026-06-03', fields: {} }]
  };
  const pack = generateAdviserPack(caseObj);
  assert.ok(pack);
  assert.ok(pack.html.includes('My Housing Case'));
  assert.ok(pack.html.includes('notice'));
});

test('generateAdviserPack labels quotes and links in a citation check', () => {
  const caseObj = {
    title: 'Citation case',
    events: [
      {
        date: '2026-06-01',
        type: 'note',
        summary:
          'The guidance covers "FOI timing and accessible-help context". See https://www.gov.uk/make-a-freedom-of-information-request/other and https://example.org/unknown.'
      }
    ]
  };
  const pack = generateAdviserPack(caseObj);
  assert.ok(pack.html.includes('class="citation-check"'));
  assert.ok(pack.html.includes('<strong>verified</strong>'));
  assert.ok(pack.html.includes('<strong>partial</strong>'));
  assert.ok(pack.html.includes('<strong>needs review</strong>'));
  assert.ok(pack.citations.some((result) => result.status === 'verified'));
});

test('generateAdviserPack labels calculated dates and human review notes', () => {
  const pack = generateAdviserPack({
    title: 'Label case',
    deadlines: [
      {
        ruleId: 'foi-response',
        startDate: '2026-06-01',
        targetDate: '2026-06-29',
        status: 'pending',
        note: 'Confirm bank holidays and date of receipt.'
      }
    ]
  });
  assert.ok(pack.html.includes('verified = calculated by the rule engine'));
  assert.ok(pack.html.includes('human review = check this yourself'));
  assert.ok(pack.html.includes('2026-06-29 [verified]'));
  assert.ok(pack.html.includes('Confirm bank holidays and date of receipt. [human review]'));
  assert.ok(!pack.html.includes('Verify all content against current official sources.'));
  assert.match(pack.labelGuide, /human review/);
});

test('generateAdviserPack returns null for no case', () => {
  assert.equal(generateAdviserPack(null), null);
});

test('generateCaseSummary includes case title', () => {
  const s = generateCaseSummary({
    title: 'Test',
    events: [],
    deadlines: [],
    documents: [],
    letters: []
  });
  assert.ok(s.includes('Test'));
  assert.ok(s.includes('Not legal advice'));
});

test('safeFilename creates safe filenames', () => {
  assert.equal(safeFilename('FOI / Council', 'md'), 'foi-council.md');
  assert.equal(safeFilename('test', 'txt'), 'test.txt');
});

test('createTextExport creates export object', () => {
  const e = createTextExport('Letter', 'Hello', { extension: 'txt' });
  assert.equal(e.filename, 'letter.txt');
  assert.equal(e.content, 'Hello\n');
});
