import test from 'node:test';
import assert from 'node:assert/strict';
import { getSENDTribunalDeadline } from './index.mjs';

test('getSENDTribunalDeadline clamps month-end before a short month (UTC safe)', () => {
  const { deadline } = getSENDTribunalDeadline(new Date('2025-12-31'));
  assert.equal(deadline.toISOString(), '2026-02-28T00:00:00.000Z');
});

test('getSENDTribunalDeadline returns UTC midnight matching calendar arithmetic', () => {
  const { deadline } = getSENDTribunalDeadline(new Date('2026-03-01'));
  assert.equal(deadline.toISOString(), '2026-05-01T00:00:00.000Z');
});
