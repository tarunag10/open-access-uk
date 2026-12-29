import test from 'node:test';
import assert from 'node:assert/strict';
import { createCase, addParty, addEvent, mergeCases } from './index.mjs';

test('separate cases do not share mutable default arrays', () => {
  const a = createCase('A');
  const b = createCase('B');
  addParty(a, { role: 'tenant', name: 'Alice' });
  addEvent(a, { date: '2026-06-01', type: 'note', summary: 'hello' });
  assert.equal(a.parties.length, 1);
  assert.equal(b.parties.length, 0);
  assert.equal(b.events.length, 0);
  assert.notEqual(a.parties, b.parties);
  assert.notEqual(a.events, b.events);
});

test('mergeCases tolerates incoming cases with missing arrays', () => {
  const existing = createCase('A');
  addParty(existing, { role: 'tenant', name: 'Alice' });
  const merged = mergeCases(existing, { title: 'A2' });
  assert.equal(merged.title, 'A2');
  assert.equal(merged.parties.length, 1);
  assert.deepEqual(merged.events, []);
});
