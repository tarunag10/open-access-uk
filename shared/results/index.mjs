/**
 * shared/results/index.mjs
 *
 * Shared result shape with per-field labels.
 * Every result keeps two parts separate:
 * - verified: the rule engine calculated the value from the facts entered.
 * - human review: a person must check the value, the missing facts, or the discretion.
 */

export const RESULT_LABELS = {
  VERIFIED: 'verified',
  HUMAN_REVIEW: 'human review'
};

export const RESULT_LABEL_GUIDE =
  'verified = calculated by the rule engine from the facts entered. human review = check this yourself; it needs human or legal judgement.';

const VALID_LABELS = new Set(Object.values(RESULT_LABELS));

function makeField(label, value, options = {}) {
  if (!VALID_LABELS.has(label)) {
    throw new Error(`Unknown result label: ${label}`);
  }
  const field = { value: value === undefined ? null : value, label };
  if (options.reason) field.reason = options.reason;
  if (options.note) field.note = options.note;
  return field;
}

/**
 * Makes one field that the rule engine calculated from the entered facts.
 */
export function verifiedField(value, options = {}) {
  return makeField(RESULT_LABELS.VERIFIED, value, options);
}

/**
 * Makes one field that needs human or legal review.
 */
export function humanReviewField(value, options = {}) {
  const details = { ...options };
  if (!details.reason) details.reason = 'needs_human_check';
  return makeField(RESULT_LABELS.HUMAN_REVIEW, value, details);
}

function isResultField(value) {
  return (
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    VALID_LABELS.has(value.label) &&
    Object.prototype.hasOwnProperty.call(value, 'value')
  );
}

function normaliseField(value) {
  if (isResultField(value)) {
    return makeField(value.label, value.value, value);
  }
  return verifiedField(value);
}

/**
 * Builds the shared result shape:
 * { fields, verified, humanReview, summary }.
 * Raw values are treated as verified. Use verifiedField or humanReviewField to
 * label a field. options.humanReview adds checks for missing facts or
 * discretion that have no calculated value.
 */
export function createResult(fields = {}, options = {}) {
  const resultFields = {};
  const verified = [];
  const humanReview = [];

  const addField = (name, raw) => {
    const field = normaliseField(raw);
    resultFields[name] = field;
    if (field.label === RESULT_LABELS.HUMAN_REVIEW) humanReview.push(name);
    else verified.push(name);
  };

  for (const [name, raw] of Object.entries(fields && typeof fields === 'object' ? fields : {})) {
    addField(name, raw);
  }

  for (const extra of Array.isArray(options.humanReview) ? options.humanReview : []) {
    const entry = typeof extra === 'string' ? { field: extra } : extra || {};
    if (!entry.field || Object.prototype.hasOwnProperty.call(resultFields, entry.field)) continue;
    addField(
      entry.field,
      humanReviewField(entry.value === undefined ? null : entry.value, {
        reason: entry.reason,
        note: entry.note
      })
    );
  }

  return {
    fields: resultFields,
    verified,
    humanReview,
    summary: `${verified.length} verified, ${humanReview.length} human review`
  };
}
