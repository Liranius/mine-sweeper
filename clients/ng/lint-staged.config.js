module.exports = {
  '{projects,shared}/**/*.ts': ['prettier --write', 'eslint --fix'],
  'projects/**/*.scss': ['prettier --write', 'stylelint --fix'],
  'projects/**/src/app/**/*.html': ['prettier --write', 'eslint --fix'],
  'projects/*/src/index.html': 'prettier --write'
};
