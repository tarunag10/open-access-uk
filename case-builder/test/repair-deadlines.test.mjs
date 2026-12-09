import test from 'node:test';
import assert from 'node:assert/strict';
import { repairCaseDeadline } from '../src/repair-deadlines.js';

test('urgent repair deadlines count working days', () => {
  assert.equal(repairCaseDeadline('2026-11-20', 'urgent'), '2026-11-27');
  assert.equal(repairCaseDeadline('2026-11-21', 'urgent'), '2026-11-27');
});

test('urgent repair deadlines skip England & Wales bank holidays', () => {
  // 25 Dec, the 28 Dec substitute day and 1 Jan are all holidays.
  assert.equal(repairCaseDeadline('2026-12-23', 'urgent'), '2027-01-04');
  assert.equal(repairCaseDeadline('2026-12-21', 'urgent'), '2026-12-30');
  assert.equal(repairCaseDeadline('2026-12-24', 'urgent'), '2027-01-05');
  // Good Friday 3 Apr and Easter Monday 6 Apr.
  assert.equal(repairCaseDeadline('2026-04-01', 'urgent'), '2026-04-10');
  // Early May bank holiday 4 May.
  assert.equal(repairCaseDeadline('2026-04-30', 'urgent'), '2026-05-08');
});

test('emergency and routine deadlines keep their own clocks', () => {
  assert.equal(repairCaseDeadline('2026-12-24', 'emergency'), '2026-12-25');
  assert.equal(repairCaseDeadline('2026-12-30', 'routine'), '2027-01-27');
});

test('unknown categories and invalid dates have no deadline', () => {
  assert.equal(repairCaseDeadline('2026-12-30', 'mystery'), '');
  assert.equal(repairCaseDeadline('', 'urgent'), '');
  assert.equal(repairCaseDeadline('not-a-date', 'urgent'), '');
});
