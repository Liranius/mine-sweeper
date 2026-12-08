import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const { BASE_SHA: base, HEAD_SHA: head } = process.env;
const oid = /^(?:[a-f\d]{40}|[a-f\d]{64})$/i;
if (!oid.test(base) || !oid.test(head)) throw new Error('Expected full BASE_SHA and HEAD_SHA.');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const range = git('rev-list', '--no-merges', '--reverse', base + '..' + head).trim();
if (!range) throw new Error('No non-merge commits in PR range.');
const cli = fileURLToPath(import.meta.resolve('@commitlint/cli/cli.js'));
for (const sha of range.split('\n')) {
  const input = git('show', '-s', '--format=%B', sha);
  // Avoid echoing private messages from a rejected commit in public CI logs.
  const result = spawnSync(process.execPath, [cli], { input, encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    console.error(
      'Commitlint failed for %s. Check the message locally with pnpm exec commitlint.',
      sha,
    );
    process.exitCode = 1;
  }
}
