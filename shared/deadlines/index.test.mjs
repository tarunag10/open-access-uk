import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  addWorkingDays,
  calculateDeadline,
  calculateETDeadline,
  parseLocalDate,
  formatDateForDisplay,
  coversHolidayYears,
  holidayCoverage,
  buildICS
} from './index.mjs';

test('parses local dates and adds working days', () => {
  assert.equal(parseLocalDate('2026-06-02').getFullYear(), 2026);
  assert.equal(addWorkingDays('2026-06-05', 1), '2026-06-08');
  assert.equal(addWorkingDays('bad-date', 1), null);
});

test('employment tribunal time limit transition follows the relevant claim date', () => {
  assert.equal(calculateETDeadline('2026-01-15').targetDate, '2026-04-14');
  assert.equal(calculateETDeadline('2026-09-30').targetDate, '2026-12-29');
  assert.equal(calculateETDeadline('2026-10-01').targetDate, '2027-03-31');
});

test('calculates working-day, week, and month deadlines', () => {
  const foi = calculateDeadline('2026-06-02', {
    id: 'foi-response',
    days: '20',
    day_type: 'working',
    explanation: '20 working days'
  });
  assert.equal(foi.ruleId, 'foi-response');
  assert.equal(foi.targetDate, '2026-06-30');
  assert.equal(foi.explanation, '20 working days');
  assert.equal(foi.result.fields.targetDate.label, 'verified');
  assert.equal(foi.result.fields.explanation.label, 'verified');
  assert.equal(foi.result.fields.conservative_note.label, 'human review');
  assert.deepEqual(foi.result.verified, ['ruleId', 'targetDate', 'explanation']);
  assert.deepEqual(foi.result.humanReview, ['conservative_note']);

  const sar = calculateDeadline('2026-06-02', {
    id: 'sar-response',
    months: '1',
    day_type: 'calendar',
    explanation: 'one month'
  });
  assert.equal(sar.targetDate, '2026-07-02');
  assert.equal(sar.result.fields.targetDate.label, 'verified');

  const finance = calculateDeadline('2026-06-02', {
    id: 'finance',
    weeks: '8',
    day_type: 'calendar',
    explanation: '8 weeks'
  });
  assert.equal(finance.targetDate, '2026-07-28');
  assert.equal(finance.result.fields.targetDate.label, 'verified');
});

test('expired and future rules label the missing date for human review', () => {
  const expired = calculateDeadline('2026-06-02', {
    id: 'old-rule',
    months: 1,
    explanation: 'Old rule',
    valid_until: '2020-01-01'
  });
  assert.equal(expired.expired, true);
  assert.equal(expired.result.fields.targetDate.label, 'human review');
  assert.equal(expired.result.fields.targetDate.reason, 'rule_expired');
  assert.equal(expired.result.fields.conservative_note.label, 'human review');

  const future = calculateDeadline('2026-06-02', {
    id: 'future-rule',
    months: 1,
    explanation: 'Future rule',
    valid_from: '2099-01-01'
  });
  assert.equal(future.not_yet_effective, true);
  assert.equal(future.result.fields.targetDate.label, 'human review');
  assert.equal(future.result.fields.targetDate.reason, 'rule_not_yet_effective');
  assert.equal(future.result.fields.not_yet_effective.label, 'verified');
});

test('ET deadline result labels the calculated date and the review note', () => {
  const et = calculateETDeadline('2026-10-01');
  assert.equal(et.targetDate, '2027-03-31');
  assert.equal(et.result.fields.targetDate.label, 'verified');
  assert.equal(et.result.fields.months.label, 'verified');
  assert.equal(et.result.fields.note.label, 'human review');
  assert.match(et.result.summary, /2 verified, 1 human review/);
});

test('parseLocalDate is UTC-safe and roundtrips (Phase 1 reconcile)', () => {
  const d = parseLocalDate('2026-06-05');
  assert.ok(d);
  assert.equal(d.getUTCFullYear(), 2026);
  assert.equal(d.getUTCMonth(), 5);
  assert.equal(d.getUTCDate(), 5);
});

test('addWorkingDays skips weekends and matches letter behavior (Phase 1)', () => {
  const target = addWorkingDays('2026-06-05', 5); // Fri +5wd
  assert.ok(target);
  // Should land on a weekday
  const dt = parseLocalDate(target);
  const day = dt.getUTCDay();
  assert.notEqual(day, 0);
  assert.notEqual(day, 6);
});

test('calculateDeadline supports rules from data + custom (Phase 1)', () => {
  const rule = { id: 'test-foi', days: 20, day_type: 'working' };
  const res = calculateDeadline('2026-06-01', rule);
  assert.equal(res.ruleId, 'test-foi');
  assert.ok(res.targetDate);
});

test('formatDateForDisplay and buildICS exist and produce output (Phase 1)', async () => {
  // Will import more after impl; basic existence via re-export or add
  const { formatDateForDisplay, buildICS } = await import('./index.mjs');
  assert.ok(typeof formatDateForDisplay === 'function');
  const ics = buildICS('Follow up letter', '2026-06-20', 'FOI follow-up');
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /DTSTART;VALUE=DATE:20260620/);
});

test('addWorkingDays honours an explicit bank-holiday set', () => {
  const holidays = new Set(['2026-12-25', '2026-12-28', '2027-01-01']);
  assert.equal(addWorkingDays('2026-12-23', 5, holidays), '2027-01-04');
  assert.equal(addWorkingDays('2026-12-23', -1, holidays), '2026-12-22');
  assert.equal(addWorkingDays('2026-11-20', 5, new Set()), '2026-11-27');
  assert.equal(addWorkingDays('2026-11-21', 5, new Set()), '2026-11-27');
});

test('holiday coverage reports the years the data holds', () => {
  const holidays = new Set(['2026-12-25', '2027-01-01']);
  assert.deepEqual(holidayCoverage(holidays), { first: '2026-12-25', last: '2027-01-01' });
  assert.equal(coversHolidayYears(holidays, '2026-01-02', '2026-12-31'), true);
  assert.equal(coversHolidayYears(holidays, '2026-12-30', '2027-01-05'), true);
  assert.equal(coversHolidayYears(holidays, '2027-12-30', '2028-01-04'), false);
  assert.equal(coversHolidayYears(new Set(), '2026-01-02', '2026-12-31'), false);
  assert.equal(holidayCoverage(new Set()), null);
});

test('addWorkingDays defaults to the repo generated holiday data', () => {
  // Christmas 2026 and New Year 2027 are in data/generated/bank-holidays.json.
  assert.equal(addWorkingDays('2026-12-23', 5), '2027-01-04');
  assert.equal(addWorkingDays('2026-04-01', 5), '2026-04-10');
});

test('the generated bank-holiday data covers every jurisdiction up to next year', () => {
  const data = JSON.parse(
    readFileSync(new URL('../../data/generated/bank-holidays.json', import.meta.url), 'utf8')
  );
  assert.match(data.meta.retrieved_at, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(data.records.map((record) => record.jurisdiction).sort(), [
    'england-and-wales',
    'northern-ireland',
    'scotland'
  ]);

  const currentYear = new Date().getUTCFullYear();
  const requiredYears = [currentYear, currentYear + 1];
  for (const record of data.records) {
    assert.deepEqual(
      record.dates,
      [...new Set(record.dates)].sort(),
      `${record.jurisdiction}: dates must be sorted and unique`
    );
    for (const date of record.dates) {
      assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    }
    for (const year of requiredYears) {
      assert.ok(
        record.dates.some((date) => date.startsWith(`${year}-`)),
        `${record.jurisdiction}: no ${year} dates; run node scripts/ingest/bank-holidays.mjs`
      );
      assert.ok(
        record.dates.some((date) => date.startsWith(`${year}-12-`)),
        `${record.jurisdiction}: ${year} looks incomplete; run node scripts/ingest/bank-holidays.mjs`
      );
    }
  }
});
