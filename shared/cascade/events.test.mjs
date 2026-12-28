import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCascade,
  getStepStatus,
  calculateCascadeProgress,
  exportCascadeICS
} from './index.mjs';
const step = (type, events, name) =>
  buildCascade(type, '2026-01-01', events).find((s) => s.name === name);
// ICO: https://ico.org.uk/for-organisations/foi/guide-to-managing-an-foi-request/timescales/
test('FOI starts on receipt, excludes Christmas bank holidays, and completes only on actual response', () => {
  let s = step('foi-complaint', { received: '2026-12-24' }, 'FOI response: usual statutory period');
  assert.equal(s.deadline, '2027-01-26');
  assert.equal(getStepStatus(s, '2027-01-26'), 'due');
  s = step(
    'foi-complaint',
    { received: '2026-12-24', response: '2027-01-10' },
    'FOI response: usual statutory period'
  );
  assert.equal(getStepStatus(s, '2027-01-26'), 'completed');
  assert.doesNotMatch(exportCascadeICS([s]), /BEGIN:VEVENT/);
});
// NHS 2009 Regulations 13-14, https://www.legislation.gov.uk/uksi/2009/309/regulation/13
test('NHS PALS start is not formal receipt; response target and review are separate', () => {
  const c = buildCascade('nhs-complaint', '2026-01-01', {
    formalReceived: '2026-12-24',
    responseTarget: '2027-03-01'
  });
  assert.equal(c.find((s) => s.name === 'Formal complaint acknowledgement').deadline, '2026-12-31');
  assert.equal(
    c.find((s) => s.name === 'Six-month or agreed longer period review').deadline,
    '2027-06-24'
  );
  assert.equal(c.find((s) => s.kind === 'target').deadline, '2027-03-01');
});
// https://www.housing-ombudsman.org.uk/landlords-info/complaint-handling-code/the-code-2024/
test('housing response runs from actual acknowledgement', () => {
  const c = buildCascade('housing-repair', '2026-01-01', {
    stage1Received: '2026-06-01',
    stage1Acknowledged: '2026-06-03'
  });
  assert.equal(c.find((s) => s.name === 'Stage 1 acknowledgement').deadline, '2026-06-08');
  assert.equal(c.find((s) => s.name === 'Stage 1 response').deadline, '2026-06-17');
  assert.equal(getStepStatus(c[1], '2026-06-04'), 'completed');
});
// https://www.gov.uk/mandatory-reconsideration/if-you-disagree-with-the-outcome
test('benefits appeal is anchored to notice date, calendar months clamp, and events control progress', () => {
  const c = buildCascade('benefits-appeal', '2026-01-01', {
    decisionDate: '2028-01-31',
    reconsiderationRequested: '2028-02-05',
    noticeDate: '2028-02-29'
  });
  assert.equal(c[1].deadline, '2028-02-29');
  assert.equal(c[2].deadline, '2028-03-29');
  assert.equal(calculateCascadeProgress(c, '2030-01-01'), 50);
});
test('invalid chronology, uncovered holidays and incomplete NHS extension fail closed', () => {
  assert.throws(
    () =>
      buildCascade('foi-complaint', '2026-01-01', {
        received: '2026-02-01',
        response: '2026-01-01'
      }),
    /cannot precede/
  );
  assert.throws(
    () => buildCascade('housing-repair', '2040-01-01', { stage1Received: '2040-01-01' }),
    /coverage/
  );
  assert.throws(
    () =>
      buildCascade('nhs-complaint', '2026-01-01', {
        formalReceived: '2026-01-01',
        extensionDate: '2026-09-01'
      }),
    /longer NHS period/
  );
});

test('next pending date is the earliest, irrespective of template insertion order', async () => {
  const { getNextPendingDate } = await import('./index.mjs');
  const c = buildCascade('nhs-complaint', '2026-01-01', {
    formalReceived: '2026-01-01',
    acknowledged: '2026-01-02',
    responseTarget: '2026-05-01',
    reminder: '2026-02-01'
  });
  assert.equal(getNextPendingDate(c), '2026-02-01');
  assert.equal(getNextPendingDate([{ deadline: '2026-01-01', done: true }]), null);
});
