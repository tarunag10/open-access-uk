/**
 * shared/citations/node.mjs
 *
 * Node-only loader for data/sources.yml. Browser code imports the pure helpers
 * from index.mjs and the generated sourceRecords list instead.
 */

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSourcesYaml } from './index.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..', '..');

/**
 * Loads source records from data/sources.yml. Returns [] if the file is absent
 * so callers can still check links with an empty list.
 */
export function loadSources(filePath = join(root, 'data', 'sources.yml')) {
  if (!existsSync(filePath)) return [];
  return parseSourcesYaml(readFileSync(filePath, 'utf8'));
}

export * from './index.mjs';
