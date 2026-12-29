import test from 'node:test';
import assert from 'node:assert/strict';
import { buildICS, addWorkingDays } from './index.mjs';

test('buildICS escapes commas, semicolons and newlines in SUMMARY', () => {
  const ics = buildICS('a, b; c\nd', '2026-07-01', 'x');
  assert.match(ics, /SUMMARY:a\\, b\\; c\\nd\r\n/);
  assert.match(ics, /DESCRIPTION:x \(Generated locally/);
  assert.ok(!ics.includes('summary\nd'), 'raw newline must not appear');
});

test('FOI working-day arithmetic skips weekends and bank holidays', () => {
  assert.equal(addWorkingDays('2026-12-24', 1), '2026-12-29');
  assert.equal(addWorkingDays('2026-12-31', 1), '2027-01-04');
});
