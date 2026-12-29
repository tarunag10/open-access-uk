import assert from 'node:assert/strict';
import test from 'node:test';
import { checkPrsDatabaseDuty, PRS_DATABASE_REGIONS } from './prs-database.mjs';

const dates = {
  'West Midlands': ['2026-12-15', '2027-03-15'],
  'East of England': ['2027-01-15', '2027-04-15'],
  'East Midlands': ['2027-02-15', '2027-05-15'],
  'South East': ['2027-03-15', '2027-06-15'],
  'Yorkshire and Humber': ['2027-04-15', '2027-07-15'],
  'North West': ['2027-05-15', '2027-08-15'],
  'North East': ['2027-06-15', '2027-09-15'],
  London: ['2027-07-15', '2027-10-15'],
  'South West': ['2027-08-15', '2027-11-15']
};

test('schedule covers all nine English regions', () => {
  assert.deepEqual(
    PRS_DATABASE_REGIONS.map(([name]) => name),
    Object.keys(dates)
  );
});

for (const [region, [opens, dutyStarts]] of Object.entries(dates)) {
  test(`${region}: registration opens before the statutory duty begins`, () => {
    const check = (date) => checkPrsDatabaseDuty({ region, date, entries: 'missing' }).status;
    assert.equal(check(opens.replace(/15$/, '14')), 'before-rollout');
    assert.equal(check(opens), 'registration-open');
    assert.equal(check(dutyStarts.replace(/15$/, '14')), 'registration-open');
    assert.equal(check(dutyStarts), 'check-compliance');
  });
}

test('reports unverified entry status and rejects invalid dates and regions', () => {
  const details = { region: 'London', date: '2027-10-15' };
  assert.equal(checkPrsDatabaseDuty(details).status, 'entries-unknown');
  assert.equal(checkPrsDatabaseDuty({ ...details, entries: 'active' }).status, 'reported-active');
  assert.equal(checkPrsDatabaseDuty({ ...details, date: '2027-02-29' }).status, 'unknown');
  assert.equal(checkPrsDatabaseDuty({ ...details, region: 'Wales' }).status, 'unknown');
});
