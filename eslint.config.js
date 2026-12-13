import recommended from '@jchiam/eslint-config';

export default [
  ...recommended,
  {
    ignores: ['lib/', 'coverage/']
  },
  {
    // eslint-plugin-import-x (registered under the `import` namespace by
    // @jchiam/eslint-config) doesn't understand TypeScript's NodeNext .js→.ts
    // mapping; TypeScript itself validates module resolution via tsc.
    rules: {
      'import/no-unresolved': 'off'
    }
  }
];
