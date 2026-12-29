import test from 'node:test';
import assert from 'node:assert/strict';
import { createBatchRequest, aggregateBatchResponses, exportBatchCSV } from './index.mjs';

function batch(authorities, sentDate = '2026-06-01') {
  return createBatchRequest({
    subject: 'Test',
    description: 'Desc',
    authorities,
    sentDate
  });
}

test('aggregateBatchResponses only marks overdue after the working-day deadline', () => {
  const b = batch([{ name: 'A', type: 'council' }], '2026-06-01');
  const deadline = aggregateBatchResponses(b, '2026-06-02')[0].deadline;
  assert.equal(deadline, '2026-06-29');
  assert.equal(aggregateBatchResponses(b, '2026-06-29')[0].status, 'pending');
  assert.equal(aggregateBatchResponses(b, '2026-06-30')[0].status, 'overdue');
});

test('exportBatchCSV quotes commas, quotes and newlines and guards formulas', () => {
  const b = batch([
    { name: 'A, Inc "North"', type: 'council' },
    { name: '=cmd|calc', type: 'council' },
    { name: 'Line\nBreak', type: 'nhs-trust' }
  ]);
  const csv = exportBatchCSV(b, '2026-06-02');
  const rows = csv.split('\n');
  assert.equal(rows[0], 'authority,type,sentDate,deadline,status,responseDate');
  assert.ok(csv.includes('"A, Inc ""North"""'));
  assert.ok(csv.includes("'=cmd|calc"));
  assert.ok(csv.includes('"Line\nBreak"'));
  // A quoted newline must not create a bogus fourth row when parsed naively.
  assert.equal(rows.length, 5);
});

test('exportBatchCSV uses the same overdue status as the response aggregator', () => {
  const b = batch([{ name: 'A', type: 'council' }], '2026-06-01');
  assert.match(exportBatchCSV(b, '2026-06-30'), /,overdue,/);
});
