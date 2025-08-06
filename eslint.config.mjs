// eslint.config.mjs
// @ts-check
import eslint from '@eslint/js'
import unusedImports from 'eslint-plugin-unused-imports'
import tseslintPlugin from '@typescript-eslint/eslint-plugin'
import tseslintParser from '@typescript-eslint/parser'

export default [
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tseslintParser,
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { '@typescript-eslint': tseslintPlugin },
    rules: {
      // suas regras aqui
    },
  },
]

