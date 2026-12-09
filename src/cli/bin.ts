#!/usr/bin/env node
/*
 * The NewsMAN command line tool. Run "newsman help".
 */
import { Application } from './app.ts';

// "newsman list-methods | head": the reader left, which is not an error.
for (const stream of [process.stdout, process.stderr]) {
    stream.on('error', (error: NodeJS.ErrnoException) => {
        if (error.code === 'EPIPE') {
            process.exit(0);
        }
        throw error;
    });
}

void new Application().run(process.argv.slice(2)).then((code) => {
    // Set, not process.exit(): what was written to a pipe is still on its way out.
    process.exitCode = code;
});
