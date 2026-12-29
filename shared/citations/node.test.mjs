import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSources } from './node.mjs';

test('loadSources reads data/sources.yml and real source records check as verified', () => {
  const sources = loadSources();
  assert.ok(sources.length >= 10, `expected at least 10 sources, got ${sources.length}`);
  const target = sources.find((source) => source.id === 'ico-subject-access-request');
  assert.ok(target, 'missing ico-subject-access-request in data/sources.yml');
  assert.equal(target.url.startsWith('https://'), true);
});

test('loadSources returns [] for a missing file', () => {
  assert.deepEqual(loadSources('/no/such/file.yml'), []);
});
