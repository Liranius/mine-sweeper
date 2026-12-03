import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Never print a matching line, commit message or identity to the public build log.
const rules = [
  ['private key', /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/],
  [
    'access token',
    /\b(?:gh[pousr]_[\w]{30,}|github_pat_[\w]{50,}|AKIA[A-Z0-9]{16}|npm_[\w]{30,})\b/,
  ],
  ['embedded credentials', /\b(?:https?|ssh):\/\/[^/\s:@]+:[^/\s@]+@/i],
  [
    'literal credential',
    /(?:^|[\s"'])\b(?:password|passwd|api[_-]?key|access[_-]?token|client[_-]?secret|_authToken|DEPLOY_SSH_KEY|DEPLOY_KNOWN_HOSTS)["']?\s*[:=]\s*["']?[\w+/.=-]{8,}/i,
  ],
  [
    'deployment setting',
    /\bDEPLOY_(?:HOST|USER|PORT)["']?\s*[:=]\s*["']?(?!127\.0\.0\.1\b|22222\b|localhost\b)[\w.-]+/i,
  ],
  ['unmasked deployment variable', /\bvars\.DEPLOY_(?:HOST|USER|PORT|SSH_KEY|KNOWN_HOSTS)\b/i],
  [
    'personal directory',
    /(?:[A-Za-z]:[\\/]+Users[\\/]+|(?:^|[\s"'])\/(?:Users|home)\/)[\w.-]+[\\/]/i,
  ],
];

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function reject(location, reason) {
  console.error('Privacy check failed: %s (%s)', JSON.stringify(location), reason);
  process.exitCode = 1;
}

function check(text, location) {
  for (const [reason, pattern] of rules) {
    const match = pattern.exec(text);
    if (match) reject(location + ':' + text.slice(0, match.index).split('\n').length, reason);
  }
}

function identity(email, location) {
  if (
    !/^(?:noreply@github\.com|[^@\s]+@(?:users\.noreply\.github\.com|example\.invalid|localhost))$/i.test(
      email,
    )
  ) {
    reject(location, 'use a GitHub noreply or placeholder email');
  }
}

// Read Git objects directly. Unstaged edits must neither hide nor create a violation.
const pending = new Map();
function collect(snapshot, revision) {
  for (const entry of snapshot.split('\0').filter(Boolean)) {
    const sep = entry.indexOf('\t');
    const [mode, oid] = entry.slice(0, sep).split(' ');
    if (mode === '160000') continue;
    const file = entry.slice(sep + 1);
    const location = revision + ':' + file;
    if (
      /(?:^|\/)(?:\.env(?!\.example$)(?:\..*)?|id_(?:rsa|ed25519)|[^/]+\.(?:pem|p12|pfx|key)|deploy\/[^/]+\.local\.json)$/i.test(
        file,
      )
    ) {
      reject(location, 'private configuration file');
    }
    if (!pending.has(oid)) pending.set(oid, location);
  }
}

function checkObjects() {
  if (!pending.size) return;
  const data = execFileSync('git', ['cat-file', '--batch'], {
    input: [...pending.keys()].join('\n') + '\n',
    maxBuffer: 64 * 1024 * 1024,
  });
  let cursor = 0;
  for (const [oid, location] of pending) {
    const end = data.indexOf(10, cursor);
    const [id, type, size] = data.toString('ascii', cursor, end).split(' ');
    if (id !== oid || type !== 'blob') throw new Error('Cannot inspect Git object');
    const bytes = data.subarray(end + 1, end + 1 + Number(size));
    cursor = end + 2 + bytes.length;
    if (!bytes.subarray(0, 8192).includes(0)) check(bytes.toString('utf8'), location);
  }
}

switch (process.argv[2]) {
  case '--message':
    check(readFileSync(process.argv[3], 'utf8'), 'commit message');
    break;
  case '--staged':
    for (const role of ['GIT_AUTHOR_IDENT', 'GIT_COMMITTER_IDENT']) {
      identity(git('var', role).match(/<([^>]+)>/)?.[1] ?? '', role);
    }
    collect(git('ls-files', '--stage', '-z'), 'index');
    checkObjects();
    break;
  case '--ci': {
    const base = process.env.PRIVACY_BASE;
    // An all-zero base marks the first push, including imported history.
    const range = !base ? ['-1', 'HEAD'] : /^0+$/.test(base) ? ['HEAD'] : [base + '..HEAD'];
    const revisions = git('rev-list', ...range)
      .trim()
      .split('\n')
      .filter(Boolean);
    for (const sha of revisions.length ? revisions : ['HEAD']) {
      const label = sha.slice(0, 9);
      const [author, committer, message] = git(
        'show',
        '-s',
        '--format=%ae%x00%ce%x00%B',
        sha,
      ).split('\0');
      identity(author, label + ':author');
      identity(committer, label + ':committer');
      check(message, label + ':message');
      collect(git('ls-tree', '-rz', '--format=%(objectmode) %(objectname)%x09%(path)', sha), label);
    }
    checkObjects();
    break;
  }
  default:
    throw new Error('Expected --staged, --message or --ci');
}
