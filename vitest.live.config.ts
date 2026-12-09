import { defineConfig } from 'vitest/config';

// The live suite talks to the real NewsMAN API with the account of .env.local. It reads on the
// account and writes only to the test list. Run by hand: npm run test:live
export default defineConfig({
    test: {
        include: ['tests/live/**/*.test.ts'],
        testTimeout: 30_000,
        fileParallelism: false,
    },
});
