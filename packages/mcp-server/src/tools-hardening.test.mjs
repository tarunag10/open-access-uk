import test from 'node:test';
import assert from 'node:assert/strict';
import { callTool } from './tools.mjs';

test('list_deadline_rules derives all rules including employment and filters by topic', async () => {
  const all = await callTool('list_deadline_rules', {});
  assert.match(all.content[0].text, /et-claim-limit/);
  assert.match(all.content[0].text, /foi-response/);

  const employment = await callTool('list_deadline_rules', { topic: 'employment' });
  assert.match(employment.content[0].text, /et-claim-limit/);
  assert.doesNotMatch(employment.content[0].text, /foi-response/);
});

test('get_possession_grounds uses RRA notice periods from shared eviction engine', async () => {
  const rra = await callTool('get_possession_grounds', {});
  assert.match(rra.content[0].text, /rra-ground-landlord-sale/);
  assert.match(rra.content[0].text, /120 days/);
  assert.match(rra.content[0].text, /rra-ground-serious-arrears/);
  assert.match(rra.content[0].text, /28 days/);
});
