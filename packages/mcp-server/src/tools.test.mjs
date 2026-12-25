import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callTool, getRuleById, listTools } from './tools.mjs';

test('listTools exposes the documented tool schema shape', () => {
  const { tools } = listTools();
  assert.ok(Array.isArray(tools));
  const byName = new Map(tools.map((t) => [t.name, t]));
  for (const name of [
    'calculate_deadline',
    'list_deadline_rules',
    'get_escalation_route',
    'get_possession_grounds',
    'get_glossary_term',
    'get_jurisdiction_info'
  ]) {
    const tool = byName.get(name);
    assert.ok(tool, `missing tool ${name}`);
    assert.equal(tool.inputSchema.type, 'object');
    assert.equal(typeof tool.description, 'string');
    assert.ok(tool.description.length > 10);
  }
  assert.deepEqual(byName.get('calculate_deadline').inputSchema.required, [
    'rule_id',
    'start_date'
  ]);
});

test('getRuleById resolves known rules and returns null for unknown', async () => {
  const rule = await getRuleById('foi-response');
  assert.equal(rule.id, 'foi-response');
  assert.equal(rule.days, 20);
  assert.equal(await getRuleById('not-a-rule'), null);
});

test('calculate_deadline returns a target date for a known rule and valid start date', async () => {
  const res = await callTool('calculate_deadline', {
    rule_id: 'foi-response',
    start_date: '2026-01-05',
    jurisdiction: 'england'
  });
  const text = res.content[0].text;
  assert.match(text, /\*\*FOI response\*\*/);
  assert.match(text, /Target date: \d{4}-\d{2}-\d{2}/);
  assert.match(text, /Information tool/);
});

test('calculate_deadline reports unknown rule and invalid start date', async () => {
  const unknown = await callTool('calculate_deadline', {
    rule_id: 'nope',
    start_date: '2026-01-05'
  });
  assert.match(unknown.content[0].text, /Unknown rule: nope/);

  const badDate = await callTool('calculate_deadline', {
    rule_id: 'foi-response',
    start_date: 'not-a-date'
  });
  assert.match(badDate.content[0].text, /Invalid start date/);
});

test('list_deadline_rules returns all rules and filters by topic', async () => {
  const all = await callTool('list_deadline_rules', {});
  assert.match(all.content[0].text, /foi-response/);
  assert.match(all.content[0].text, /sar-response/);

  const filtered = await callTool('list_deadline_rules', { topic: 'foi' });
  assert.match(filtered.content[0].text, /foi-response/);
  assert.doesNotMatch(filtered.content[0].text, /sar-response/);
});

test('get_escalation_route resolves an ombudsman and reports misses', async () => {
  const found = await callTool('get_escalation_route', { issue: 'nhs complaint' });
  assert.match(found.content[0].text, /Website:/);

  const missing = await callTool('get_escalation_route', { issue: 'zzz unknown issue' });
  assert.match(missing.content[0].text, /No matching ombudsman found/);
});

test('get_possession_grounds handles rra default and pre-rra regimes', async () => {
  const dflt = await callTool('get_possession_grounds', {});
  assert.match(dflt.content[0].text, /RRA 2025 Possession Grounds/);

  const pre = await callTool('get_possession_grounds', { regime: 'pre-rra' });
  assert.match(pre.content[0].text, /Pre-RRA grounds/);
});

test('get_glossary_term returns a definition or a not-found message', async () => {
  const def = await callTool('get_glossary_term', { term: 'section 21' });
  assert.match(def.content[0].text, /\*\*Section 21\*\*/);
  assert.match(def.content[0].text, /Source:/);

  const missing = await callTool('get_glossary_term', { term: 'not a term' });
  assert.match(missing.content[0].text, /No definition found/);
});

test('get_jurisdiction_info returns known metadata and a UK-wide fallback', async () => {
  const known = await callTool('get_jurisdiction_info', {
    tool_id: 'eviction-notice-validator'
  });
  assert.match(known.content[0].text, /England only/);

  const fallback = await callTool('get_jurisdiction_info', { tool_id: 'unknown-tool' });
  assert.match(fallback.content[0].text, /UK-wide/);
});

test('unknown tool names return a helpful error without throwing', async () => {
  const res = await callTool('made_up_tool', {});
  assert.equal(res.content[0].text, 'Unknown tool: made_up_tool');
});
