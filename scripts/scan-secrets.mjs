import { existsSync, lstatSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const windowsBinary = resolve('.tools/gitleaks/gitleaks.exe');
const binary = process.env.GITLEAKS_BIN ||
  (process.platform === 'win32' && existsSync(windowsBinary) ? windowsBinary : 'gitleaks');

const safeFlags = ['--no-banner', '--redact=100'];
if (!process.argv.includes('--worktree')) {
  // Git history scan; the CI workflow scans pushed commits separately.
  const result = spawnSync(binary, ['git', ...safeFlags], { stdio: 'inherit' });
  if (result.error) {
    console.error('Gitleaks was not found. Set GITLEAKS_BIN or install it on PATH.');
    process.exit(1);
  }
  process.exit(result.status ?? 1);
}

// Scan staged and unstaged diffs plus untracked, non-ignored files. Never print
// matching text or secrets; a finding is described by rule, file, and line only.
const list = spawnSync('git', ['ls-files', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' });
if (list.status !== 0) throw new Error('Could not enumerate untracked files.');
const untracked = list.stdout.split('\0').filter(Boolean);
const untrackedFiles = untracked.filter(file => {
  try { return lstatSync(file).isFile(); } catch { return false; }
});
const scans = [
  ['git', '--pre-commit'], ['git', '--staged'],
  ...untrackedFiles.map(file => ['dir', file]),
];
let findings = 0;
let errors = 0;
for (const args of scans) {
  const result = spawnSync(binary, [
    ...args, ...safeFlags, '--log-level=error', '--report-format=json', '--report-path=-',
  ], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024, timeout: 30_000 });
  let report;
  try { report = JSON.parse(result.stdout || '[]'); } catch { report = null; }
  if (!Array.isArray(report) || result.error || ![0, 1].includes(result.status) || (result.status === 1 && report.length === 0)) {
    console.error(`Scan failed: ${args.join(' ')}`);
    errors++;
    continue;
  }
  for (const item of report) {
    console.error(`${item.RuleID}: ${item.File}:${item.StartLine}`);
    findings++;
  }
}
const skipped = untracked.length - untrackedFiles.length;
console.log(`Working tree: ${untrackedFiles.length} untracked files checked, ${skipped} non-regular files skipped, ${findings} findings, ${errors} scan errors.`);
process.exit(findings || errors || skipped ? 1 : 0);
