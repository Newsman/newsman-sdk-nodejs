import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach } from 'vitest';
import { Application } from '../../../src/cli/index.ts';
import { textSource } from '../../../src/cli/stdin.ts';
import { Newsman } from '../../../src/index.ts';
import { MockApi } from '../../../src/testing.ts';

export const TOKEN = '12345-abcdef0123456789abcdef0123456789';
/** The environment of most tests: a token and nothing else. */
export const ENV = { NEWSMAN_API_TOKEN: TOKEN };

export interface CliRun {
    code: number;
    out: string;
    err: string;
    api: MockApi;
}

export interface CliOptions {
    env?: Record<string, string>;
    api?: MockApi;
    /** What is typed or piped to the tool. */
    stdin?: string;
    /** A person is at the keyboard. */
    interactive?: boolean;
    /** What the person types where the terminal hides the typing. */
    secret?: string;
}

/** Runs the tool on a mock of the API, with everything it prints collected. */
export async function cli(argv: string[], options: CliOptions = {}): Promise<CliRun> {
    const api = options.api ?? new MockApi();
    let out = '';
    let err = '';
    const app = new Application({
        env: options.env ?? ENV,
        stdout: { write: (text) => (out += text) },
        stderr: { write: (text) => (err += text) },
        stdin: {
            ...textSource(options.stdin ?? '', options.interactive ?? false),
            ...(options.secret === undefined
                ? {}
                : { readSecret: () => Promise.resolve(options.secret as string) }),
        },
        createClient: (settings) =>
            new Newsman({ ...settings, fetch: api.fetch, sleep: () => Promise.resolve() }),
    });
    const code = await app.run(argv);

    return { code, out, err, api };
}

/** The JSON a run printed. */
export function json(text: string): any {
    return JSON.parse(text);
}

const directories: string[] = [];

/** A directory of its own for a test; removed after it. */
export function temporaryDirectory(): string {
    const directory = mkdtempSync(join(tmpdir(), 'newsman-cli-test-'));
    directories.push(directory);

    return directory;
}

afterEach(() => {
    for (const directory of directories.splice(0)) {
        rmSync(directory, { recursive: true, force: true });
    }
});
