/**
 * Lint: mistakes a test might not run into, such as a name that does not exist or a variable nobody uses.
 *
 *   npm run lint
 *
 * Three kinds of files: Node modules (the main process, the logic, the tests),
 * the preload script (CommonJS), and the screens (a classic script in the browser).
 */
import js from '@eslint/js';
import globals from 'globals';

const rules = {
  ...js.configs.recommended.rules,
  'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_', ignoreRestSiblings: true }],
  eqeqeq: 'error',
  'no-var': 'error',
  'prefer-const': 'error',
};

export default [
  { ignores: ['node_modules/', 'dist/', 'reports/', 'test-results/', 'playwright-report/'] },
  {
    files: ['**/*.js'],
    languageOptions: { sourceType: 'module', globals: { ...globals.node } },
    rules,
  },
  {
    files: ['src/preload.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } },
    rules,
  },
  {
    // The screens started as a copy of the mockup, which is written with `var`.
    // New code in src/core follows the stricter rules above.
    files: ['src/renderer/**/*.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser } },
    rules: { ...rules, 'no-var': 'off', 'prefer-const': 'off' },
  },
  {
    // Code inside page.evaluate() runs in the app's window.
    files: ['tests/e2e/**/*.js', 'tests/built/**/*.js', 'tests/mockup/**/*.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
];
