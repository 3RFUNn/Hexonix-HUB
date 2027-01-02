// Runs after Claude edits a file: formats it with Biome and reports what Biome cannot fix itself.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
const file = input.tool_response?.filePath ?? input.tool_input?.file_path ?? '';
const inside = relative(root, file);
const biome = join(root, 'node_modules', '@biomejs', 'biome', 'bin', 'biome');

if (/\.(ts|mjs|css|json)$/.test(file) && !inside.startsWith('..') && existsSync(file) && existsSync(biome)) {
  const args = [biome, 'check', '--write', '--files-ignore-unknown=true', '--no-errors-on-unmatched', inside];
  const run = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' });
  if (run.status) {
    console.error(run.stderr || run.stdout);
    process.exit(2);
  }
}
