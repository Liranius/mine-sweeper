module.exports = {
  '{projects,shared}/**/*.ts': ['prettier --write', 'tslint --fix -p tsconfig.json'],
  'projects/**/*.scss': ['prettier --write', 'stylelint --fix'],
  'projects/**/*.html': 'prettier --write'
};
