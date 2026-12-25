import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getDefinition, getAllTerms, definitionPopup } from './index.mjs';

test('getDefinition finds a known term', () => {
  const entry = getDefinition('Early conciliation');
  assert.equal(entry.term, 'Early conciliation');
  assert.equal(entry.source, 'ACAS');
});

test('getDefinition is case-insensitive', () => {
  assert.equal(getDefinition('SECTION 21').term, 'Section 21');
  assert.equal(getDefinition('working day').term, 'Working day');
});

test('unknown and empty terms return null without throwing', () => {
  assert.equal(getDefinition('not a real term'), null);
  assert.equal(getDefinition(''), null);
  assert.equal(getDefinition(), null);
  assert.equal(getDefinition(null), null);
});

test('getAllTerms returns the builtin glossary entries', () => {
  const terms = getAllTerms();
  assert.ok(terms.length >= 5);
  const names = new Set(terms.map((t) => t.term));
  assert.ok(names.has('Mandatory reconsideration'));
  assert.ok(names.has('Prescribed information'));
  for (const t of terms) {
    assert.ok(t.definition && t.source && t.jurisdiction);
  }
});

test('definitionPopup returns escaped HTML for known terms and null otherwise', () => {
  const popup = definitionPopup('Section 21');
  assert.equal(popup.term, 'Section 21');
  assert.match(popup.html, /^<dfn title=".*">Section 21<\/dfn>$/);

  const escaped = definitionPopup('<script>');
  assert.equal(escaped, null);

  const normal = definitionPopup('Working day');
  assert.ok(normal.html.includes('Working day'));
});

test('definitionPopup includes the definition in the title attribute', () => {
  const popup = definitionPopup('Section 21');
  assert.equal(
    popup.html,
    '<dfn title="No-fault eviction notice. Abolished in England on 1 May 2026.">Section 21</dfn>'
  );
});
