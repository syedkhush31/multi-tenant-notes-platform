// ESLint (flat config) for the Node/Express server and its Jest tests.
const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  { ignores: ['node_modules/**', 'coverage/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { ...globals.node, ...globals.jest },
    },
    rules: {
      // Express error handlers must declare 4 args, so allow unused "next"/"_" names.
      'no-unused-vars': ['error', { argsIgnorePattern: '^(_|next$)', caughtErrors: 'none' }],
    },
  },
];
