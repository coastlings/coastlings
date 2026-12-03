// @ts-check
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import regexp from 'eslint-plugin-regexp';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import sonarjs from 'eslint-plugin-sonarjs';
import unicorn from 'eslint-plugin-unicorn';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Die Schichten der Seite von unten nach oben: jede kennt nur die links von ihr (und das
 * Protokoll). Was darüber liegt, ist verboten; `net` steht außerhalb und kennt nur das Protokoll.
 */
const WEB_LAYERS = ['gfx', 'model', 'art', 'scene', 'sim', 'render', 'app'];
const WEB_BASE = ['**/server/**', '**/cli/**', '**/shared/**', '**/adapters/**', 'node:*'];
const PURE = ['node:*', '**/server/**', '**/cli/**', '**/shared/**', '**/web/**'];

export default defineConfig(
  { ignores: ['dist/', 'node_modules/', 'coverage/'] },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  unicorn.configs.recommended,
  regexp.configs['flat/recommended'],
  {
    plugins: { 'simple-import-sort': simpleImportSort, sonarjs },
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['eslint.config.js'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      eqeqeq: ['error', 'always'],
      curly: ['error', 'all'],
      'no-console': ['error', { allow: ['error', 'info'] }],
      'no-param-reassign': 'error',
      'no-warning-comments': 'error',
      'no-inline-comments': 'error',
      'prefer-const': 'error',
      complexity: ['error', 15],
      'max-depth': ['error', 4],
      'max-params': ['error', 7],
      'max-lines': ['error', { max: 600, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 120, skipBlankLines: true, skipComments: true }],
      'sonarjs/cognitive-complexity': ['error', 20],
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/explicit-function-return-type': ['error', { allowExpressions: true }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      // Das Ereignisformat und der Zustand kennen `null` als Wert in JSON.
      'unicorn/no-null': 'off',
      // Koordinaten heißen in der Grafik seit jeher dx, dy, px; die Abkürzung ist der Fachbegriff.
      'unicorn/prevent-abbreviations': 'off',
      // Farben stehen als sechsstellige Hexwerte klein geschrieben, wie in CSS.
      'unicorn/number-literal-case': 'off',
      // Dokumentationskommentare bleiben in der üblichen TSDoc-Form mit Sternchen; Editoren und Werkzeuge erwarten sie so.
      'unicorn/no-asterisk-prefix-in-documentation-comments': 'off',
      'unicorn/single-line-block-comment-style': 'off',
    },
  },
  {
    files: ['src/protocol/**/*.ts', 'src/adapters/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': ['error', { patterns: PURE }],
      'no-restricted-globals': ['error', 'window', 'document', 'process'],
    },
  },
  {
    files: ['src/protocol/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [...PURE, '**/adapters/**'] }],
    },
  },
  {
    files: ['src/shared/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: ['**/adapters/**', '**/server/**', '**/cli/**', '**/web/**'] },
      ],
    },
  },
  {
    files: ['src/server/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: { 'no-restricted-imports': ['error', { patterns: ['**/cli/**', '**/web/**'] }] },
  },
  {
    files: ['src/cli/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: { 'no-restricted-imports': ['error', { patterns: ['**/server/**', '**/web/**'] }] },
  },
  {
    // Der Befehl `coastlings` startet den Server; nur hier darf das Kommandozeilenprogramm ihn kennen.
    files: ['src/cli/coastlings.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: ['**/web/**'] }] },
  },
  {
    files: ['src/web/**/*.ts'],
    languageOptions: { globals: globals.browser },
    rules: { 'no-restricted-imports': ['error', { patterns: WEB_BASE }] },
  },
  ...WEB_LAYERS.map((layer, index) => ({
    files: [`src/web/${layer}/**/*.ts`],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...WEB_BASE,
            ...WEB_LAYERS.slice(index + 1).map((name) => `**/${name}/**`),
            ...(layer === 'app' ? [] : ['**/net/**']),
          ],
        },
      ],
    },
  })),
  {
    files: ['src/web/net/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [...WEB_BASE, ...WEB_LAYERS.map((name) => `**/${name}/**`)] },
      ],
    },
  },
  {
    files: [
      'src/web/art/**/*.ts',
      'src/web/gfx/**/*.ts',
      'src/web/model/**/*.ts',
      'src/web/sim/**/*.ts',
      'src/web/render/**/*.ts',
      'src/web/scene/**/*.ts',
    ],
    rules: {
      'no-restricted-globals': ['error', 'window', 'document', 'navigator', 'localStorage'],
    },
  },
  {
    files: ['tests/**/*.ts'],
    rules: { 'max-lines-per-function': 'off', 'max-lines': 'off' },
  },
  prettier,
);
