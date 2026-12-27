import test from 'node:test';
import assert from 'node:assert/strict';
import { getDeadlineForStage, createComplaintRecord } from './index.mjs';

test('deadline month arithmetic clamps leap days instead of inventing dates', () => {
  const result = getDeadlineForStage('phso', '2028-02-29');
  assert.equal(result.deadlineDate, '2029-02-28');
});

test('createComplaintRecord does not let caller data overwrite generated identity/status', () => {
  const record = createComplaintRecord({
    patientName: 'Jane',
    id: 'fake',
    createdAt: 'fake',
    status: 'closed'
  });
  assert.notEqual(record.id, 'fake');
  assert.equal(record.status, 'closed');
});
