import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('root tool pages have unique DOM ids and label targets exist', () => {
  const tools = readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name);
  for (const tool of tools) {
    const htmlPath = join(root, tool, 'index.html');
    let html;
    try {
      html = readFileSync(htmlPath, 'utf8');
    } catch {
      continue;
    }
    if (html.includes('<script type="module"')) {
      const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
      const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
      assert.deepEqual(duplicates, [], `${tool}/index.html duplicate ids: ${duplicates}`);
      const labelTargets = [...html.matchAll(/\bfor="([^"]+)"/g)].map((m) => m[1]);
      for (const target of labelTargets) {
        assert.ok(ids.includes(target), `${tool}/index.html label for="${target}" has no element`);
      }
    }
  }
});

test('serve-static survives malformed percent-encoding and blocks traversal', async () => {
  const child = spawn(process.execPath, ['scripts/serve-static.mjs', 'foi-tracker', '0'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'inherit']
  });
  try {
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('server did not start')), 5000);
      let buffer = '';
      child.stdout.on('data', (chunk) => {
        buffer += chunk.toString();
        const match = buffer.match(/127\.0\.0\.1:(\d+)/);
        if (match) {
          clearTimeout(timer);
          resolve(Number(match[1]));
        }
      });
      child.onexit = reject;
    });
    const bad = await fetch(`http://127.0.0.1:${port}/%E0%A4%A`);
    assert.equal(bad.status, 404);
    const traversal = await fetch(`http://127.0.0.1:${port}/%2e%2e/%2e%2e/%2e%2e/etc/passwd`);
    assert.equal(traversal.status, 404);
    const ok = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(ok.status, 200);
  } finally {
    child.kill();
  }
});

test('bundle-tool --all --check reports no divergence', () => {
  const result = spawnSync(process.execPath, ['scripts/bundle-tool.mjs', '--all', '--check'], {
    cwd: root,
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
