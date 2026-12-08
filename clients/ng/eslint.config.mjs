import js from '@eslint/js';
import angular from 'angular-eslint';
import oxlint from 'eslint-plugin-oxlint';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended, angular.configs.tsRecommended],
    languageOptions: {
      parserOptions: {
        project: [
          'projects/mine-sweeper/tsconfig.app.json',
          'projects/mine-sweeper/tsconfig.spec.json',
          'projects/mine-sweeper/e2e/tsconfig.json',
        ],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    processor: angular.processInlineTemplates,
    rules: {
      // Existing declarations and their tests use NgModules and constructor injection.
      '@angular-eslint/prefer-standalone': 'off',
      '@angular-eslint/prefer-inject': 'off',
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'mswp', style: 'kebab-case' },
      ],
      '@typescript-eslint/no-floating-promises': 'error',
    },
  },
  { files: ['**/*.html'], extends: [angular.configs.templateRecommended] },
  {
    files: ['**/*.{js,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: { globals: { console: 'readonly', process: 'readonly' } },
  },
  {
    files: ['**/*.js'],
    languageOptions: { sourceType: 'commonjs', globals: { __dirname: 'readonly' } },
  },
  ...oxlint.buildFromOxlintConfigFile(
    fileURLToPath(new URL('../../.oxlintrc.json', import.meta.url)),
  ),
]);
