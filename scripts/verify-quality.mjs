import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const { GITHUB_EVENT_NAME, GITHUB_REF, GITHUB_SHA, GITHUB_OUTPUT, STEP_RESULTS } = process.env;
const steps = JSON.parse(STEP_RESULTS);
const required = [
  'checkout',
  'pnpm',
  'node',
  'privacy',
  'environment',
  'install',
  'browser',
  'checks',
  'release',
  'failures',
];
if (GITHUB_EVENT_NAME === 'pull_request') required.push('commits');
else if (GITHUB_REF === 'refs/heads/master') required.push('site');
const failed = required.filter((id) => steps[id]?.outcome !== 'success');
if (failed.length) throw new Error('Required steps did not succeed: ' + failed.join(', '));
const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (head !== GITHUB_SHA) throw new Error('Unexpected checked-out revision.');
appendFileSync(GITHUB_OUTPUT, 'sha=' + head + '\n');
