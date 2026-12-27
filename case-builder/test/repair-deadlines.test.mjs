import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BANK_HOLIDAY_DATA_END,
  repairCaseDeadline,
  repairCaseDeadlineResult
} from '../src/repair-deadlines.js';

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

test('the inlined holiday data ends on 26 December 2029', () => {
  assert.equal(BANK_HOLIDAY_DATA_END, '2029-12-26');
});

test('the inlined holiday data matches the generated GOV.UK file', () => {
  const data = JSON.parse(
    readFileSync(new URL('../../data/generated/bank-holidays.json', import.meta.url), 'utf8')
  );
  const england = data.records.find((record) => record.jurisdiction === 'england-and-wales');
  const dates = [...new Set(england.dates)].sort();
  const module = readFileSync(
    new URL('../src/bank-holidays.generated.js', import.meta.url),
    'utf8'
  );
  const match = module.match(/new Set\((\[.*\])\)/s);
  assert.ok(match, 'the generated module must hold a Set of dates');
  assert.deepEqual(JSON.parse(match[1].replace(/'/g, '"')), dates);
  // The committed bundle inlines its own copy, so it must agree too.
  const bundle = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  assert.ok(
    bundle.includes(`const BANK_HOLIDAYS_ENGLAND_WALES = new Set(${JSON.stringify(dates)});`),
    'run the case-builder build after refreshing the holiday data'
  );
});

test('a report after the holiday data ends keeps a safety margin', () => {
  // Counting weekdays alone would say 9 Jan 2030 and miss any New Year shift.
  const result = repairCaseDeadlineResult('2030-01-02', 'urgent');
  assert.equal(result.outsideHolidayData, true);
  assert.equal(result.holidayDataEnd, '2029-12-26');
  assert.equal(result.deadline, '2030-01-14');
  assert.ok(result.deadline > '2030-01-09');
});

test('the safety margin stays off while the data covers the window', () => {
  assert.equal(repairCaseDeadlineResult('2028-12-20', 'urgent').deadline, '2028-12-29');
  const result = repairCaseDeadlineResult('2029-01-02', 'urgent');
  assert.equal(result.outsideHolidayData, false);
  assert.equal(result.deadline, '2029-01-09');
  assert.equal(repairCaseDeadline('2026-12-23', 'urgent'), '2027-01-04');
});

test('the safety margin covers a Christmas window with no holiday data', () => {
  // 25 and 26 December and 1 January fall inside this window. The true count is
  // 3 January 2031; the margin keeps the date on or after it.
  assert.equal(repairCaseDeadline('2030-12-21', 'urgent'), '2031-01-01');
  assert.equal(repairCaseDeadline('2030-12-24', 'urgent'), '2031-01-03');
});

test('emergency and routine clocks do not depend on holiday coverage', () => {
  assert.equal(repairCaseDeadline('2029-01-02', 'emergency'), '2029-01-03');
  assert.equal(repairCaseDeadline('2029-01-02', 'routine'), '2029-01-30');
});

test('unknown categories and invalid dates have no deadline', () => {
  assert.equal(repairCaseDeadline('2026-12-30', 'mystery'), '');
  assert.equal(repairCaseDeadline('', 'urgent'), '');
  assert.equal(repairCaseDeadline('not-a-date', 'urgent'), '');
});
