// Root ESLint base (flat config). Workspace packages extend this file:
//   import base from '../../eslint.config.mjs'; export default [...base, ...];
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
    { ignores: ['**/node_modules/**', '**/dist/**', '**/.next/**', '**/.turbo/**', '**/coverage/**', 'apps/backend/**'] },
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
        rules: {
            // Underscore-prefixed = intentionally unused (interface params etc.).
            '@typescript-eslint/no-unused-vars': [
                'error',
                { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
            ],
        },
    },
);
