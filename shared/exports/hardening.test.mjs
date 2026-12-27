import test from 'node:test';
import assert from 'node:assert/strict';
import { generateAdviserPack } from './index.mjs';

test('generateAdviserPack escapes HTML from case fields', () => {
  const pack = generateAdviserPack({
    title: '<img src=x onerror=alert(1)>',
    events: [
      {
        date: '2026-06-01',
        type: 'note',
        summary: '<script>alert(1)</script> **bold**'
      }
    ],
    documents: [{ name: '<b>doc</b>', kind: 'evidence' }]
  });
  assert.ok(!pack.html.includes('<img src=x onerror=alert(1)>'));
  assert.ok(pack.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!pack.html.includes('<script>alert(1)</script>'));
  assert.ok(pack.html.includes('<strong>bold</strong>'));
  assert.ok(!pack.html.includes('<b>doc</b>'));
});

test('generateAdviserPack builds one real table with thead and tbody rows', () => {
  const pack = generateAdviserPack({
    title: 'Table case',
    events: [
      { date: '2026-06-01', type: 'notice', summary: 'First' },
      { date: '2026-06-02', type: 'letter', summary: 'Second' }
    ]
  });
  assert.equal((pack.html.match(/<table>/g) || []).length, 1);
  assert.ok(
    pack.html.includes('<thead><tr><th>Date</th><th>Type</th><th>Summary</th></tr></thead>')
  );
  assert.ok(pack.html.includes('<tbody>'));
  assert.ok(pack.html.includes('<td>notice</td>'));
  assert.ok(pack.html.includes('<td>First</td>'));
  assert.ok(pack.html.includes('<td>Second</td>'));
  assert.ok(!pack.html.includes('|------'));
});
