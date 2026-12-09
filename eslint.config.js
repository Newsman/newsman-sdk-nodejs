import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
    { ignores: ['dist/', 'coverage/', 'node_modules/', 'src/generated/', 'docs/'] },
    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,
    {
        languageOptions: {
            parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
        },
        rules: {
            '@typescript-eslint/consistent-type-imports': 'error',
            '@typescript-eslint/no-unused-vars': [
                'error',
                { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
            ],
        },
    },
    {
        // The core must run where there is no Node.js (Bun, Deno, Cloudflare Workers).
        files: ['src/**/*.ts'],
        ignores: ['src/node.ts', 'src/cli/**', 'src/mcp/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        {
                            group: ['node:*'],
                            message:
                                'Only src/node.ts, src/cli/ and src/mcp/ may use Node.js modules.',
                        },
                    ],
                },
            ],
        },
    },
    {
        // The tests and the tools read JSON whose shape is checked by the assertions themselves.
        files: ['tests/**/*.ts', 'tools/**/*.ts'],
        rules: {
            '@typescript-eslint/no-unsafe-assignment': 'off',
            '@typescript-eslint/no-unsafe-member-access': 'off',
            '@typescript-eslint/no-unsafe-argument': 'off',
            '@typescript-eslint/no-unsafe-call': 'off',
            '@typescript-eslint/no-unsafe-return': 'off',
            '@typescript-eslint/no-explicit-any': 'off',
            '@typescript-eslint/require-await': 'off',
        },
    },
    { files: ['**/*.js', '**/*.mjs', '**/*.cjs'], ...tseslint.configs.disableTypeChecked },
    {
        // Plain scripts run by the runtime itself (Node, Bun, Deno), outside the TypeScript project.
        files: ['tests/smoke/**', 'tools/**/*.mjs'],
        languageOptions: {
            parserOptions: { projectService: false },
            globals: {
                console: 'readonly',
                process: 'readonly',
                globalThis: 'readonly',
                URL: 'readonly',
            },
        },
    },
);
