import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml } from './escape-html.mjs';

test('escapeHtml escapes &, <, >, quotes and apostrophes', () => {
  assert.equal(
    escapeHtml('a & b < c > d "e" \'f\''),
    'a &amp; b &lt; c &gt; d &quot;e&quot; &#39;f&#39;'
  );
});

test('escapeHtml leaves safe text unchanged', () => {
  assert.equal(escapeHtml('plain text 123'), 'plain text 123');
});

test('escapeHtml returns an empty string for null and undefined', () => {
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
  assert.equal(escapeHtml(''), '');
});

test('escapeHtml coerces non-string input', () => {
  assert.equal(escapeHtml(42), '42');
  assert.equal(escapeHtml(false), 'false');
});

test('escapeHtml escapes ampersands first (no double-escaping)', () => {
  assert.equal(escapeHtml('&lt;'), '&amp;lt;');
});
