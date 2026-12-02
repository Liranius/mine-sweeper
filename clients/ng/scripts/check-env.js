const { engines } = require('../package.json');
const agent = (process.env.npm_config_user_agent || '').split(' ')[0];

if (process.versions.node !== engines.node || agent !== 'pnpm/' + engines.pnpm) {
  console.error(
    `Expected Node ${engines.node} and pnpm ${engines.pnpm}. Found Node ${process.versions.node} and ${agent || 'unknown package manager'}.`,
  );
  process.exitCode = 1;
}
