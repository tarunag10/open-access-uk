import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getDeadlineForStage, parseComplaints, serializeComplaints } from './index.mjs';
import {
  buildCascade,
  migrateCascadeRecord,
  exportCascadeICS,
  getStepStatus
} from '../cascade/index.mjs';

const cases = JSON.parse(
  readFileSync(new URL('../../tests/fixtures/nhs-complaint-cases.json', import.meta.url))
);
for (const c of cases)
  test(c.name, () => {
    const r = getDeadlineForStage('formal', c.receipt);
    assert.equal(r.acknowledgementDate, c.acknowledgement);
    assert.equal(r.sixMonthReviewDate, c.review);
    assert.equal(r.responseDate, undefined);
  });

test('an extended relevant period requires a longer date agreed before expiry', () => {
  const r = (options) => getDeadlineForStage('formal', '2026-01-01', options).relevantPeriodEnd;
  assert.equal(r({ extensionDate: '2026-09-01', extensionAgreedOn: '2026-06-30' }), '2026-09-01');
  assert.equal(r({ extensionDate: '2026-09-01', extensionAgreedOn: '2026-07-01' }), undefined);
  assert.equal(r({ extensionDate: '2026-09-01' }), undefined);
  assert.equal(r({ extensionDate: '2026-06-01', extensionAgreedOn: '2026-05-01' }), undefined);
});
test('outside known bank-holiday coverage, acknowledgement is withheld', () => {
  const result = getDeadlineForStage('formal', '2040-01-01');
  assert.equal(result.acknowledgementDate, undefined);
  assert.ok(result.acknowledgementUnavailable);
});
test('legacy cascade keeps source steps without exporting them as live events', () => {
  const old = {
    id: 'x',
    templateId: 'nhs-complaint',
    startDate: '2026-01-01',
    cascade: [{ name: 'Trust Response', deadline: '2026-03-01', description: '25 working days' }],
    notes: 'retain'
  };
  const migrated = migrateCascadeRecord(old);
  assert.deepEqual(migrated.legacyCascade, old.cascade);
  assert.equal(migrated.notes, 'retain');
  assert.equal(getStepStatus(migrated.cascade[0], '2027-01-01'), 'recorded');
  assert.doesNotMatch(exportCascadeICS(migrated.cascade), /VEVENT/);
  assert.deepEqual(migrateCascadeRecord(migrated), migrated);
});
test('legacy tracker data round-trips without converting sent into receipt', () => {
  const old = [
    { id: 'a', patientName: 'A', stage: 'formal', sentDate: '2026-01-01', notes: 'retained' }
  ];
  assert.deepEqual(parseComplaints(serializeComplaints(old)), old);
  assert.equal(parseComplaints(serializeComplaints(old))[0].receiptDate, undefined);
});
test('related templates never project unrecorded complaint stages', () => {
  for (const t of [
    'foi-complaint',
    'nhs-complaint',
    'housing-repair',
    'benefits-appeal',
    'parking-appeal'
  ]) {
    assert.equal(buildCascade(t, '2026-01-01').length, 1);
  }
});
