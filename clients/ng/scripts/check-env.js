const { engines } = require('../package.json');
const agent = (process.env.npm_config_user_agent || '').split(' ')[0];

if (process.versions.node !== engines.node || agent !== 'npm/' + engines.npm) {
  console.error(`Expected Node ${engines.node} and npm ${engines.npm}. Found Node ${process.versions.node} and ${agent || 'unknown npm'}.`);
  process.exitCode = 1;
}
