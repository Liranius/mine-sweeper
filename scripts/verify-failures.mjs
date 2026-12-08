import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { stripVTControlCharacters } from 'node:util';

const repo = realpathSync(new URL('../', import.meta.url));
const sandbox = mkdtempSync(join(realpathSync(tmpdir()), 'mine-sweeper-check-'));
const env = { ...process.env, FORCE_COLOR: '0' };
const client = 'clients/ng/';
const project = client + 'projects/mine-sweeper/';
const template = project + 'src/app/app.component.html';
const unit = project + 'src/app/app.component.spec.ts';
const shared = client + 'shared/pipes/repeat-times.pipe.ts';
const read = (file) => readFileSync(join(sandbox, file), 'utf8');
const write = (file, contents) => writeFileSync(join(sandbox, file), contents);
const git = (...args) => execFileSync('git', args, { cwd: sandbox, env, encoding: 'utf8' });

// All commands are fixed by this script. Match the diagnostic as well as the exit status.
function run(command, expected = []) {
  const result = spawnSync(command, { shell: true, cwd: sandbox, env, encoding: 'utf8' });
  if (result.error) throw result.error;
  const log = stripVTControlCharacters(result.stdout + result.stderr);
  const failure = command + '\n' + log;
  assert.ok(
    result.status !== null && (expected.length ? result.status !== 0 : result.status === 0),
    failure,
  );
  for (const diagnostic of expected) assert.ok(log.includes(diagnostic), failure);
  console.log(`[exit ${result.status}] ${command} ${expected.join(', ')}`.trimEnd());
}

function withConfig(file, change, check) {
  const original = read(file);
  const config = JSON.parse(original);
  change(config);
  write(file, JSON.stringify(config));
  try {
    check();
  } finally {
    write(file, original);
  }
}

function withChanges(changes, check) {
  const originals = new Map(Object.keys(changes).map((file) => [file, read(file)]));
  try {
    for (const [file, extra] of Object.entries(changes)) write(file, originals.get(file) + extra);
    check();
  } finally {
    for (const [file, original] of originals) write(file, original);
  }
}

function checkTypes(file) {
  withChanges({ [file]: '\nexport const regressionProbe: number = "wrong";\n' }, () => {
    run('pnpm --filter ng run typecheck', [file.split('/').at(-1), 'TS2322']);
  });
}

function checkPrivacy() {
  const before = git('rev-parse', 'HEAD').trim();
  const probe = 'DEPLOY_' + 'HOST=private-fixture.invalid';
  write('privacy.txt', probe + '\n');
  git('add', '--', 'privacy.txt');
  git('commit', '-q', '-m', 'Temporary fixture');
  git('rm', '-q', 'privacy.txt');
  git('commit', '-q', '-m', 'test: remove fixture');
  env.HEAD_SHA = git('rev-parse', 'HEAD').trim();
  env.BASE_SHA = before;
  run('node scripts/check-commits.mjs', [
    'Commitlint failed for ' + git('rev-parse', 'HEAD~1').trim(),
  ]);
  env.BASE_SHA = git('rev-parse', 'HEAD~1').trim();
  run('node scripts/check-commits.mjs');
  env.PRIVACY_BASE = before;
  try {
    run('node scripts/check-privacy.mjs --ci', ['Privacy check failed', 'deployment setting']);
  } finally {
    delete env.PRIVACY_BASE;
  }
  run('node scripts/check-privacy.mjs --ci');
}

function checkQualityGate() {
  const required = [
    'checkout',
    'pnpm',
    'node',
    'privacy',
    'environment',
    'install',
    'commits',
    'browser',
    'checks',
    'release',
    'failures',
  ];
  const steps = Object.fromEntries(required.map((id) => [id, { outcome: 'success' }]));
  const command = 'node scripts/verify-quality.mjs';
  const head = git('rev-parse', 'HEAD').trim();
  const original = { ...env };
  try {
    env.GITHUB_EVENT_NAME = 'pull_request';
    env.GITHUB_OUTPUT = join(sandbox, 'gate-output.txt');
    env.GITHUB_SHA = head;
    for (const outcome of ['cancelled', 'failure', 'skipped', undefined]) {
      env.STEP_RESULTS = JSON.stringify({ ...steps, commits: outcome && { outcome } });
      run(command, ['Required steps did not succeed: commits']);
    }
    env.STEP_RESULTS = JSON.stringify(steps);
    env.GITHUB_SHA = '0'.repeat(head.length);
    run(command, ['Unexpected checked-out revision']);
    env.GITHUB_SHA = head;
    run(command);
    assert.equal(read('gate-output.txt'), 'sha=' + head + '\n');
    rmSync(env.GITHUB_OUTPUT);
  } finally {
    for (const key of Object.keys(env)) if (!(key in original)) delete env[key];
    Object.assign(env, original);
  }
}

function checkHooks() {
  const oldPath = client + 'shared/probe.ts';
  const newPath = client + 'shared/renamed-probe.ts';
  write(oldPath, 'export const count = 1;\n');
  git('add', '--', oldPath);
  git('commit', '--quiet', '-m', 'Add a probe in the fixture');
  run('pnpm run hooks:install');
  const initialHead = git('rev-parse', 'HEAD');
  run('git commit --allow-empty -m invalid', ['type-empty']);
  assert.equal(git('rev-parse', 'HEAD'), initialHead);
  git('commit', '--quiet', '--allow-empty', '-m', 'test: verify commit hook');
  const fake = '-----BEGIN ' + 'PRIVATE KEY-----';
  write('private.txt', fake);
  git('add', 'private.txt');
  write('private.txt', 'clean working copy');
  run('git hook run pre-commit', ['Privacy check failed', 'private key']);
  git('rm', '-f', 'private.txt');
  write('message.txt', fake);
  run('git hook run commit-msg -- message.txt', ['Privacy check failed', 'commit message']);
  rmSync(join(sandbox, 'message.txt'));
  git('mv', oldPath, newPath);
  write(newPath, 'export const count=2;\n');
  git('add', '--', newPath);
  write(newPath, read(newPath) + '\n// unstaged note\n');
  run('git hook run pre-commit');
  assert.equal(git('show', ':' + newPath), 'export const count = 2;\n');
  assert.ok(read(newPath).includes('// unstaged note'));
  assert.ok(!git('ls-files', '--', oldPath).trim());

  write(newPath, 'debugger;\n');
  git('add', '--', newPath);
  const previousHead = git('rev-parse', 'HEAD');
  run('git commit --quiet -m probe', ['no-debugger']);
  assert.equal(git('rev-parse', 'HEAD'), previousHead);
  git('rm', '-f', '--', newPath);
  run('git hook run pre-commit');
  assert.ok(!git('ls-files', '--', newPath).trim());
  assert.ok(!existsSync(join(sandbox, newPath)));
  git('commit', '--quiet', '-m', 'test: delete the probe in the fixture');
  write('probe.txt', 'only a text file\n');
  git('add', '--', 'probe.txt');
  run('git hook run pre-commit');
  assert.equal(git('diff', '--cached', '--name-only').trim(), 'probe.txt');
  const rootManifest = JSON.parse(read('package.json'));
  write('package.json', JSON.stringify(rootManifest));
  git('add', '--', 'package.json');
  run('git hook run pre-commit');
  assert.ok(git('show', ':package.json').startsWith('{\n  "'));
}

try {
  const tracked = execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
    { cwd: repo, encoding: 'utf8' },
  );
  for (const name of tracked.split('\0').filter(Boolean)) {
    const from = join(repo, name);
    if (!existsSync(from)) continue;
    mkdirSync(dirname(join(sandbox, name)), { recursive: true });
    copyFileSync(from, join(sandbox, name));
  }
  chmodSync(join(sandbox, '.githooks/pre-commit'), 0o755);
  chmodSync(join(sandbox, '.githooks/commit-msg'), 0o755);
  git('init', '-q');
  git('config', '--local', 'core.hooksPath', '.git/empty-hooks');
  git('config', '--local', 'user.name', 'Baseline fixture');
  git('config', '--local', 'user.email', 'fixture@localhost');
  git('config', '--local', 'commit.gpgSign', 'false');
  git('add', '--all');
  git('commit', '--quiet', '-m', 'Isolated baseline');
  run('pnpm install --offline --frozen-lockfile');
  checkQualityGate();

  const pinnedPnpm = JSON.parse(read('package.json')).engines.pnpm;
  withConfig(
    'package.json',
    (pkg) => {
      pkg.devEngines.runtime.version = '0.0.0';
    },
    () => {
      for (const entry of [
        'install --offline --frozen-lockfile',
        'run format:check',
        'exec node --version',
      ]) {
        run('pnpm ' + entry, ['BAD_RUNTIME_VERSION']);
      }
    },
  );
  withConfig(
    'package.json',
    (pkg) => {
      pkg.packageManager = 'pnpm@0.0.0';
      pkg.engines.pnpm = '0.0.0';
    },
    () => {
      run('pnpm install --offline --frozen-lockfile', ['0.0.0', pinnedPnpm]);
    },
  );
  withChanges(
    { [template]: '<input ([value])="title" />\n', [shared]: '\nPromise.resolve();\n' },
    () => {
      run('pnpm --filter ng run lint', [
        '@angular-eslint/template/banana-in-box',
        '@typescript-eslint/no-floating-promises',
      ]);
    },
  );
  withChanges({ [template]: '{{ missingBaselineProperty }}\n' }, () => {
    run('pnpm --filter ng run typecheck', ['app.component.html', 'missingBaselineProperty']);
  });
  for (const file of [
    project + 'src/app/app.component.ts',
    shared,
    unit,
    project + 'e2e/src/game.spec.ts',
  ]) {
    checkTypes(file);
  }
  run('pnpm --filter ng run typecheck');
  withConfig(
    client + 'package.json',
    (pkg) => {
      pkg.dependencies.tslib = '0.0.0';
    },
    () => {
      run('pnpm install --frozen-lockfile --offline', ['OUTDATED_LOCKFILE']);
    },
  );
  withChanges(
    {
      [project + 'src/app/game/home/home.component.scss']:
        '\n.probe { display: block !important; }\n',
    },
    () => {
      run('pnpm --filter ng run lint', ['declaration-no-important']);
    },
  );
  withChanges({ [unit]: "\nit('failure probe', () => expect(1).toBe(2));\n" }, () => {
    run('pnpm --filter ng run test:ci', ['failure probe', 'AssertionError']);
  });
  withConfig(
    client + 'angular.json',
    (config) => {
      config.projects['mine-sweeper'].architect.test.options.include = ['**/missing-probe.spec.ts'];
    },
    () => run('pnpm --filter ng run test:ci', ['No tests found matching']),
  );
  withConfig(
    client + 'angular.json',
    (config) => {
      const build = config.projects['mine-sweeper'].architect.build;
      build.configurations.production.budgets[0].maximumError = '1kb';
    },
    () => run('pnpm --filter ng run build:prod', ['exceeded maximum budget']),
  );
  withChanges({ 'README.md': '\n\n\n\n## Probe\n' }, () => {
    const changed = read('README.md');
    run('pnpm run format:check', ['README.md']);
    assert.equal(read('README.md'), changed);
    run('pnpm run format');
    run('pnpm run format:check');
  });
  run('pnpm --filter ng run lint');
  run('pnpm --filter ng run test:ci');
  run('pnpm --filter ng run build:prod');
  const e2e = project + 'e2e/src/game.spec.ts';
  withChanges(
    { [e2e]: "\ntest('browser failure probe', async () => { expect(1).toBe(2); });\n" },
    () => {
      run('pnpm --filter ng run e2e:dist --project=desktop --grep=probe', [
        'browser failure probe',
        'Expected: 2',
      ]);
    },
  );
  run('pnpm --filter ng run e2e:dist --project=desktop --grep=cycles');
  assert.equal(git('diff', '--name-only').trim(), '');
  checkPrivacy();
  checkHooks();
  console.log('All failure and recovery checks passed.');
} finally {
  assert.equal(
    dirname(realpathSync(sandbox)),
    resolve(realpathSync(tmpdir())),
    'Unexpected fixture directory',
  );
  rmSync(sandbox, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
}
