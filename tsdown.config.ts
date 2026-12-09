import { defineConfig } from 'tsdown';

// The core runs on any JavaScript runtime with fetch (Node, Bun, Deno, Cloudflare Workers).
// Only the "node" entry and the command line tool ("cli", "bin") may import Node's own modules: the
// coding standard refuses a "node:" import anywhere else in src/ (see eslint.config.js). All
// entries are built together so they share one copy of the error classes.
export default defineConfig([
    {
        entry: {
            index: 'src/index.ts',
            testing: 'src/testing.ts',
            node: 'src/node.ts',
            browser: 'src/browser.ts',
            reference: 'src/reference.ts',
            mcp: 'src/mcp/server.ts',
            cli: 'src/cli/index.ts',
            bin: 'src/cli/bin.ts',
        },
        format: ['esm', 'cjs'],
        platform: 'neutral',
        external: [/^node:/],
        target: 'es2022',
        dts: true,
        clean: true,
        outDir: 'dist',
        // The explanations stay in the type files, where editors read them; the code files carry
        // none (with them the main file was five times larger).
        outputOptions: { comments: { jsdoc: false } },
    },
]);
