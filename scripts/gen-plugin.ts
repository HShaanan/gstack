#!/usr/bin/env bun
/**
 * gen-plugin.ts — assemble the distributable Claude Code plugin under `gstack-plugin/`.
 *
 * The plugin is a self-contained bundle of every gstack skill plus the
 * hand-authored "perfect loop" workflow, its review subagents, and a
 * SessionStart banner hook. The skills themselves are GENERATED here (copied
 * from each top-level skill dir) so the plugin never drifts from the source
 * SKILL.md files. Run via `bun run gen:plugin` (or `bun run build`).
 *
 * Source of truth that this script reads:
 *   - <repo>/<skill>/SKILL.md         (every top-level skill dir)
 *   - gstack-plugin/_skill-src/**     (hand-authored skills, e.g. perfect-loop)
 *
 * Output (regenerated, safe to wipe):
 *   - gstack-plugin/skills/**
 *
 * Hand-authored, NOT touched by this script:
 *   - gstack-plugin/.claude-plugin/plugin.json
 *   - gstack-plugin/agents/**, gstack-plugin/hooks/**
 *   - gstack-plugin/_skill-src/**, gstack-plugin/README.md
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dir, '..');
const PLUGIN = path.join(ROOT, 'gstack-plugin');
const SKILLS_OUT = path.join(PLUGIN, 'skills');
const SKILL_SRC = path.join(PLUGIN, '_skill-src');

// Directory/file names that are build artifacts, tests, or compiled binaries.
// They bloat the bundle and never carry skill methodology, so drop them.
const EXCLUDE_NAMES = new Set([
  'src', 'test', 'tests', 'dist', 'bin', 'vendor', 'scripts',
  'daemon', 'node_modules', '.git',
]);

function isExcluded(name: string): boolean {
  return EXCLUDE_NAMES.has(name) || name.endsWith('.tmpl');
}

/** Recursively copy `src` → `dst`, skipping excluded names, *.tmpl, and symlinks. */
function copyFiltered(src: string, dst: string): number {
  let copied = 0;
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (isExcluded(entry.name)) continue;
    if (entry.isSymbolicLink()) continue; // never follow symlinks into the bundle
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copied += copyFiltered(s, d);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
      copied++;
    }
  }
  return copied;
}

/** Top-level dirs that hold a real (non-symlinked) SKILL.md. */
function findSkillDirs(): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue; // skips the `connect-chrome` symlink
    if (entry.name === 'gstack-plugin' || entry.name.startsWith('.')) continue;
    if (fs.existsSync(path.join(ROOT, entry.name, 'SKILL.md'))) out.push(entry.name);
  }
  return out.sort();
}

function main(): void {
  if (!fs.existsSync(path.join(PLUGIN, '.claude-plugin', 'plugin.json'))) {
    throw new Error(`Missing plugin manifest at gstack-plugin/.claude-plugin/plugin.json — run from the gstack repo root.`);
  }

  // Wipe only the generated skills dir; hand-authored dirs are left alone.
  fs.rmSync(SKILLS_OUT, { recursive: true, force: true });
  fs.mkdirSync(SKILLS_OUT, { recursive: true });

  const bundled: string[] = [];

  // 1. Every gstack skill.
  for (const name of findSkillDirs()) {
    const n = copyFiltered(path.join(ROOT, name), path.join(SKILLS_OUT, name));
    bundled.push(`${name} (${n} file${n === 1 ? '' : 's'})`);
  }

  // 2. Hand-authored skills staged in _skill-src/ (the perfect-loop workflow).
  if (fs.existsSync(SKILL_SRC)) {
    for (const entry of fs.readdirSync(SKILL_SRC, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const n = copyFiltered(path.join(SKILL_SRC, entry.name), path.join(SKILLS_OUT, entry.name));
      bundled.push(`${entry.name} (hand-authored, ${n} file${n === 1 ? '' : 's'})`);
    }
  }

  console.log(`gen-plugin: bundled ${bundled.length} skills into gstack-plugin/skills/`);
  for (const b of bundled) console.log(`  - ${b}`);
}

main();
