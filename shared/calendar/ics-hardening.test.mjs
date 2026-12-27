import test from 'node:test';
import assert from 'node:assert/strict';
import { createIcsEvent, foldIcsLine } from './ics.mjs';

test('all-day DTEND advances on the DST transition date regardless of timezone', () => {
  const ics = createIcsEvent({ title: 'Clocks change', date: '2026-03-29', uid: 'dst-1' });
  assert.match(ics, /DTSTART;VALUE=DATE:20260329/);
  assert.match(ics, /DTEND;VALUE=DATE:20260330/);
});

test('foldIcsLine respects 75-octet limit for multibyte text', () => {
  const line = 'SUMMARY:' + 'é'.repeat(60);
  const folded = foldIcsLine(line);
  const segments = folded.split('\r\n');
  assert.ok(segments.length > 1);
  for (const segment of segments) {
    assert.ok(new TextEncoder().encode(segment).length <= 75, `segment too long: ${segment}`);
  }
  const restored = segments.map((s, i) => (i === 0 ? s : s.slice(1))).join('');
  assert.equal(restored, line);
});
