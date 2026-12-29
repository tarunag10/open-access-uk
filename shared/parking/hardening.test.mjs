import test from 'node:test';
import assert from 'node:assert/strict';
import { checkNoticeValidity } from './index.mjs';

test('checkNoticeValidity rejects missing or invalid dates', () => {
  assert.equal(checkNoticeValidity({ pcnNumber: 'PCN123456' }).valid, false);
  const invalid = checkNoticeValidity({ pcnNumber: 'PCN123456', noticeDate: 'not-a-date' });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.reason, 'Invalid notice date');
  assert.equal(
    checkNoticeValidity({ pcnNumber: 'PCN123456', noticeDate: '2026-02-31' }).valid,
    false
  );
});
