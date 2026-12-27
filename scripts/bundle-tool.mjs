/**
 * bundle-tool.mjs
 *
 * Regenerates each tool's src/app.js by:
 *   1. Resolving shared/ imports from src/tracker.js (including transitive imports)
 *   2. Wrapping each shared module in its own scope so same-named helpers cannot collide
 *   3. Preserving the tool-specific app logic (DOM handlers, form code)
 *
 * Usage:
 *   node scripts/bundle-tool.mjs <tool-dir>
 *   node scripts/bundle-tool.mjs <tool-dir> --check
 *   node scripts/bundle-tool.mjs --all
 *   node scripts/bundle-tool.mjs --all --check
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const root = join(__dirname, '..');

const TOOL_DIRS = [
  'accessible-formats-request',
  'batch-foi',
  'benefits-appeals',
  'deadline-cascade',
  'employment-tribunal',
  'eviction-notice-validator',
  'evidence-checker',
  'fee-calculator',
  'immigration-complaints',
  'nhs-complaints-tracker',
  'ombudsman-outcomes',
  'professional-complaints',
  'send-helper',
  'uc-sanctions'
];

const NODE_SHIMS = {
  'node:fs': {
    existsSync: '() => false',
    readFileSync: '() => { throw new Error("fs unavailable in browser"); }'
  },
  'node:path': {
    join: "(...parts) => parts.filter(Boolean).join('/').replace(/\\/+/g, '/')",
    dirname: "(value) => String(value).replace(/\\/[^/]*$/, '')"
  },
  'node:url': {
    fileURLToPath: "(value) => String(value).replace(/^file:\\/\\//, '')"
  }
};

function parseImportClause(clause) {
  const result = { defaultName: null, namespace: null, names: [] };
  let rest = clause.trim();

  if (!rest.startsWith('{') && !rest.startsWith('*')) {
    const comma = rest.indexOf(',');
    if (comma === -1) {
      result.defaultName = rest.trim();
      return result;
    }
    result.defaultName = rest.slice(0, comma).trim();
    rest = rest.slice(comma + 1).trim();
  }

  if (rest.startsWith('*')) {
    const match = rest.match(/\*\s+as\s+([A-Za-z_$][\w$]*)/);
    result.namespace = match ? match[1] : null;
    return result;
  }

  if (rest.startsWith('{')) {
    const inner = rest.slice(1, rest.lastIndexOf('}'));
    for (const part of inner.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const parts = trimmed.split(/\s+as\s+/);
      const imported = parts[0].trim();
      const local = (parts[1] || parts[0]).trim();
      result.names.push({ imported, local });
    }
  }

  return result;
}

function destructureClause(parsed) {
  const pieces = [];
  if (parsed.names.length) {
    pieces.push(
      `{ ${parsed.names.map((n) => (n.imported === n.local ? n.imported : `${n.imported}: ${n.local}`)).join(', ')} }`
    );
  }
  if (parsed.defaultName) pieces.push(parsed.defaultName);
  return pieces.length ? `const ${pieces.join(', ')} = ` : '';
}

/**
 * Builds a fresh app.js for a tool.
 */
function bundleApp(toolDir) {
  const appPath = join(root, toolDir, 'src', 'app.js');
  const trackerPath = join(root, toolDir, 'src', 'tracker.js');

  if (!existsSync(appPath)) {
    console.error(`  SKIP  ${toolDir}  (no app.js)`);
    return null;
  }
  if (!existsSync(trackerPath)) {
    console.error(`  SKIP  ${toolDir}  (no tracker.js)`);
    return null;
  }

  const currentApp = readFileSync(appPath, 'utf8');
  const trackerSrc = readFileSync(trackerPath, 'utf8');

  /** @type {Map<string, {varName: string, exports: Array<{exported: string, local: string}>}>} */
  const modules = new Map();
  const blocks = [];

  const loadModule = (absPath) => {
    const resolved = resolve(absPath);
    if (modules.has(resolved)) return modules.get(resolved);
    const source = readFileSync(resolved, 'utf8');
    const varName = `__oa_mod_${modules.size}`;
    const entry = { varName, exports: [] };
    modules.set(resolved, entry);

    const imports = [];
    const body = source.replace(
      /^import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]\s*;?[ \t]*$/gm,
      (full, clause, spec) => {
        imports.push({ clause: clause.trim(), spec });
        return '';
      }
    );

    const exportLists = [];
    let bodyOnly = body.replace(/^export\s*\{([\s\S]*?)\}\s*;?[ \t]*$/gm, (full, list) => {
      exportLists.push(list);
      return '';
    });

    const exportedDeclarations = [];
    for (const match of bodyOnly.matchAll(
      /^export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm
    )) {
      exportedDeclarations.push(match[1]);
    }
    bodyOnly = bodyOnly
      .replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '')
      .replace(/^export\s+default\s+/gm, '');

    const exportsMap = new Map();
    for (const name of exportedDeclarations) exportsMap.set(name, name);
    for (const list of exportLists) {
      for (const part of list.split(',')) {
        const trimmed = part.trim();
        if (!trimmed) continue;
        const [local, exported] = trimmed.split(/\s+as\s+/).map((value) => value.trim());
        exportsMap.set(exported || local, local);
      }
    }
    entry.exports = [...exportsMap].map(([exported, local]) => ({ exported, local }));
    entry.declarations = [
      ...new Set([
        ...exportedDeclarations,
        ...bodyOnly
          .split('\n')
          .map((line) =>
            line.match(/^(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/)
          )
          .filter(Boolean)
          .map((match) => match[1])
      ])
    ];
    entry.returnFields = [
      ...new Set([
        ...entry.exports.map((e) =>
          e.exported === e.local ? e.exported : `${e.exported}: ${e.local}`
        ),
        ...entry.declarations.filter((name) => !exportsMap.has(name))
      ])
    ];

    const header = [];
    for (const imp of imports) {
      const parsed = parseImportClause(imp.clause);
      if (imp.spec.startsWith('.')) {
        const depPath = resolve(dirname(resolved), imp.spec);
        const dep = loadModule(depPath);
        if (parsed.namespace) {
          header.push(`const ${parsed.namespace} = ${dep.varName};`);
        } else {
          const clause = destructureClause(parsed);
          if (clause) header.push(`${clause}${dep.varName};`);
        }
      } else if (NODE_SHIMS[imp.spec]) {
        const shim = NODE_SHIMS[imp.spec];
        const clause = destructureClause(parsed);
        if (clause) {
          header.push(
            `${clause}{ ${parsed.names
              .map((n) => `${n.imported}: ${shim[n.imported] || 'undefined'}`)
              .join(', ')} };`
          );
        }
      }
    }

    const returnFields = entry.returnFields.join(', ');
    const block = [
      `// ===== ${relative(root, resolved)} =====`,
      `const ${varName} = (() => {`,
      ...header,
      bodyOnly.replace(/\s+$/, ''),
      `return { ${returnFields} };`,
      '})();'
    ].join('\n');
    blocks.push(block);
    return entry;
  };

  const topBindings = [];
  const boundNames = new Set();
  const addBinding = (destructure, varName) => {
    if (!destructure) return;
    const statement = `${destructure}${varName};`;
    topBindings.push(statement);
    const match = statement.match(/\{([\s\S]*?)\}/);
    if (match) {
      for (const part of match[1].split(',')) {
        const pieces = part.trim().split(/\s+as\s+|:\s*/);
        const local = pieces[pieces.length - 1] || '';
        if (/^[A-Za-z_$][\w$]*$/.test(local)) boundNames.add(local);
      }
    }
  };

  // 1. Resolve shared imports from tracker.js (and their transitive imports)
  const trackerBody = trackerSrc.replace(
    /^import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]\s*;?[ \t]*$/gm,
    (full, clause, spec) => {
      if (!spec.startsWith('../../shared/')) return '';
      const modulePath = resolve(dirname(trackerPath), spec);
      if (!existsSync(modulePath)) {
        console.warn(`  WARN  ${toolDir}  (shared module not found: ${spec})`);
        return '';
      }
      const mod = loadModule(modulePath);
      const parsed = parseImportClause(clause.trim());
      if (parsed.namespace) {
        topBindings.push(`const ${parsed.namespace} = ${mod.varName};`);
        boundNames.add(parsed.namespace);
      } else {
        addBinding(destructureClause(parsed), mod.varName);
      }
      return '';
    }
  );

  // Theme module is always available: app logic calls initTheme/theme helpers.
  const themePath = join(root, 'shared', 'theme', 'index.mjs');
  if (existsSync(themePath)) {
    const theme = loadModule(themePath);
    const names = theme.exports
      .map((e) => (e.exported === e.local ? e.exported : `${e.exported}: ${e.local}`))
      .join(', ');
    addBinding(`const { ${names} } = `, theme.varName);
  }

  // 2. Extract app logic from the existing bundle
  const markerMatch = currentApp.match(
    /^\/\/ ===== (?:Theme init|App logic|src\/app\.js) =====\s*$/m
  );
  let appLogic = markerMatch ? currentApp.slice(markerMatch.index) : currentApp;

  // Some app logic reads definitions that shared modules keep module-private
  // (for example table rows built from CLAIM_TYPES). Expose those names too,
  // exactly like the old flat inliner did.
  const scanText = `${trackerBody}\n${appLogic}`;
  for (const entry of modules.values()) {
    for (const name of entry.declarations || []) {
      if (boundNames.has(name)) continue;
      if (!new RegExp(`\\b${name}\\b`).test(scanText)) continue;
      const exported = entry.exports.find((e) => e.local === name);
      const prop = exported ? exported.exported : name;
      addBinding(`const { ${prop === name ? name : `${prop}: ${name}`} } = `, entry.varName);
    }
  }

  // Trackers sometimes define a local helper with the same name as an imported
  // binding; prefer the shared implementation and drop the local duplicate.
  const removeDuplicateDeclarations = (source, names) => {
    for (const name of names) {
      const functionPattern = new RegExp(
        `^function\\s+${name}\\b[^\\n]*\\{[\\s\\S]*?^\\}\\s*`,
        'm'
      );
      source = source.replace(functionPattern, '');
      const variablePattern = new RegExp(
        `^(?:export\\s+)?(?:const|let|var)\\s+${name}\\b[^\\n]*\\n?`,
        'm'
      );
      source = source.replace(variablePattern, '');
    }
    return source;
  };
  const trackerHelpers = removeDuplicateDeclarations(trackerBody, boundNames);
  appLogic = removeDuplicateDeclarations(appLogic, boundNames);

  // 3. Build the banner and assemble
  const banner =
    `// ${toolDir}/src/app.js — generated bundle (all shared modules inlined)\n` +
    `// Do not edit directly. Edit shared/ modules and re-run: node scripts/bundle-tool.mjs ${toolDir}\n\n`;

  const bundled =
    banner +
    blocks.join('\n\n') +
    '\n\n' +
    (topBindings.length ? `// ===== shared imports =====\n${topBindings.join('\n')}\n\n` : '') +
    `// ===== src/tracker.js (imports resolved) =====\n${trackerHelpers}\n\n` +
    appLogic;

  const normalizedBundle = `${bundled.trimEnd()}\n`;

  return { bundled: normalizedBundle, existingPath: appPath };
}

// ---- CLI ----
const args = process.argv.slice(2);
const checkMode = args.includes('--check');
const allMode = args.includes('--all');

const targets = allMode ? TOOL_DIRS : args.filter((a) => !a.startsWith('--'));

if (targets.length === 0) {
  console.error('Usage: node scripts/bundle-tool.mjs <tool-dir> [--check] [--all]');
  process.exit(1);
}

let failures = 0;

for (const target of targets) {
  const result = bundleApp(target);
  if (!result) continue;

  if (checkMode) {
    if (!existsSync(result.existingPath)) {
      console.error(`  FAIL  ${target}  (app.js not found)`);
      failures++;
      continue;
    }
    const existing = readFileSync(result.existingPath, 'utf8');
    if (existing.trim() !== result.bundled.trim()) {
      console.error(`  FAIL  ${target}  (app.js differs from generated bundle)`);
      failures++;
    } else {
      console.log(`  OK    ${target}  (app.js is up to date)`);
    }
  } else {
    writeFileSync(result.existingPath, result.bundled, 'utf8');
    console.log(`  OK    ${target}  (app.js regenerated)`);
  }
}

if (checkMode && failures > 0) {
  console.error(
    `\n${failures} divergence(s) found. Run node scripts/bundle-tool.mjs --all to regenerate.`
  );
  process.exit(1);
}
