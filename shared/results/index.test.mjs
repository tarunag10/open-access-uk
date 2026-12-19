import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RESULT_LABELS,
  RESULT_LABEL_GUIDE,
  verifiedField,
  humanReviewField,
  createResult
} from './index.mjs';

test('result labels separate verified calculations from human review', () => {
  assert.deepEqual(RESULT_LABELS, {
    VERIFIED: 'verified',
    HUMAN_REVIEW: 'human review'
  });
  assert.match(RESULT_LABEL_GUIDE, /verified = calculated by the rule engine/);
  assert.match(RESULT_LABEL_GUIDE, /human review = check this yourself/);
});

test('verifiedField and humanReviewField keep their label and details', () => {
  assert.deepEqual(verifiedField('2026-06-30'), {
    value: '2026-06-30',
    label: 'verified'
  });
  assert.deepEqual(humanReviewField('Check service', { reason: 'service_validity' }), {
    value: 'Check service',
    label: 'human review',
    reason: 'service_validity'
  });
  assert.equal(humanReviewField(null).reason, 'needs_human_check');
  assert.equal(humanReviewField(undefined).value, null);
});

test('createResult puts each field in the verified or human review part', () => {
  const result = createResult({
    targetDate: verifiedField('2026-06-30'),
    serviceValidity: humanReviewField('Check that the notice was served correctly.', {
      reason: 'service_validity'
    })
  });

  assert.equal(result.fields.targetDate.label, 'verified');
  assert.equal(result.fields.targetDate.value, '2026-06-30');
  assert.equal(result.fields.serviceValidity.label, 'human review');
  assert.equal(result.fields.serviceValidity.reason, 'service_validity');
  assert.deepEqual(result.verified, ['targetDate']);
  assert.deepEqual(result.humanReview, ['serviceValidity']);
  assert.equal(result.summary, '1 verified, 1 human review');
});

test('raw values default to verified and options.humanReview adds missing checks', () => {
  const result = createResult(
    { targetDate: '2026-06-30', days: 20 },
    {
      humanReview: [
        { field: 'service', reason: 'service_validity' },
        { field: 'discretion', reason: 'discretion', note: 'A person decides this.' },
        { field: 'targetDate', reason: 'do_not_overwrite' }
      ]
    }
  );

  assert.deepEqual(result.verified, ['targetDate', 'days']);
  assert.deepEqual(result.humanReview, ['service', 'discretion']);
  assert.equal(result.fields.service.label, 'human review');
  assert.equal(result.fields.service.reason, 'service_validity');
  assert.equal(result.fields.discretion.note, 'A person decides this.');
  assert.equal(result.fields.targetDate.label, 'verified');
  assert.equal(result.summary, '2 verified, 2 human review');
});

test('createResult handles an empty result without labels', () => {
  assert.deepEqual(createResult(), {
    fields: {},
    verified: [],
    humanReview: [],
    summary: '0 verified, 0 human review'
  });
});
