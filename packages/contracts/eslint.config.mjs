import base from '../../eslint.config.mjs';

export default [
    ...base,
    {
        // Generated output is owned by the codegen pipeline (openapi-typescript),
        // never hand-edited: the pipeline writes the header marker and `pnpm gen`
        // is the only way it changes. Do not lint it.
        ignores: ['src/generated/**'],
    },
];
