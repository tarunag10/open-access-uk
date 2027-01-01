#!/usr/bin/env node
/**
 * Deterministic golden-case evals for shared calculator logic.
 * Run: node evals/run-evals.mjs  (or npm run evals)
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { calculateDeadline } from '../shared/deadlines/index.mjs';
import { calculateSelection } from '../shared/fees-calculator/index.mjs';
import { getRepairDeadline } from '../shared/repairs/index.mjs';
import { getACASDeadline, getET1Deadline } from '../shared/employment/index.mjs';
import { validateSection21 } from '../shared/eviction/index.mjs';
import { getDeadlineForStage } from '../shared/complaints/index.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const cases = JSON.parse(readFileSync(join(here, 'cases.json'), 'utf8'));

let passed = 0;
let failed = 0;

function check(name, actual, expected) {
  if (expected !== null && typeof expected === 'object') {
    for (const [key, value] of Object.entries(expected)) {
      const actualValue = key === 'transitionStatus' ? actual?.transition?.status : actual?.[key];
      if (actualValue !== value) {
        failed++;
        console.error(
          `FAIL ${name}: ${key} expected ${JSON.stringify(value)} got ${JSON.stringify(actualValue)}`
        );
        return;
      }
    }
    passed++;
    return;
  }
  if (actual !== expected) {
    failed++;
    console.error(
      `FAIL ${name}: expected ${JSON.stringify(expected)} got ${JSON.stringify(actual)}`
    );
    return;
  }
  passed++;
}

for (const c of cases.deadlines) {
  const result = calculateDeadline(c.start, c.rule, c.jurisdiction);
  check(c.name, result, c.expect);
}
for (const c of cases.fees) {
  const result = calculateSelection(c.category, c.type, c.amount, c.hearing);
  check(c.name, result, c.expect);
}
for (const c of cases.repairs) {
  check(c.name, getRepairDeadline(c.category, c.reportedDate), c.expect);
}
for (const c of cases.employment) {
  if (c.acasCertDate !== undefined) {
    check(c.name, getET1Deadline(c.acasCertDate), c.expect);
  } else {
    check(c.name, getACASDeadline(c.dismissalDate), c.expect);
  }
}
for (const c of cases.eviction) {
  const result = validateSection21({
    tenancyType: c.tenancyType,
    noticeServedDate: c.noticeServedDate,
    possessionDate: c.possessionDate,
    prescribedForm: c.prescribedForm
  });
  check(c.name, result, c.expect);
}

const nhsCases = JSON.parse(
  readFileSync(join(here, '../tests/fixtures/nhs-complaint-cases.json'), 'utf8')
);
for (const c of nhsCases) {
  const result = getDeadlineForStage('formal', c.receipt);
  check(`${c.name}: acknowledgement`, result?.acknowledgementDate, c.acknowledgement);
  check(`${c.name}: delay trigger`, result?.sixMonthReviewDate, c.review);
  check(`${c.name}: no invented response deadline`, result?.responseDate ?? null, null);
}

console.log(`evals: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
