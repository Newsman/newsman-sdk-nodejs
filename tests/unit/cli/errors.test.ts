import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ExitCode } from '../../../src/cli/index.ts';
import { MockApi } from '../../../src/testing.ts';
import { cli, json, temporaryDirectory, TOKEN } from './helpers.ts';

describe('exit codes', () => {
    it('keep their documented values', () => {
        expect(ExitCode).toEqual({
            OK: 0,
            FAILURE: 1,
            USAGE: 2,
            AUTH: 3,
            API: 4,
            RATE_LIMIT: 5,
            NETWORK: 6,
            REFUSED: 7,
        });
    });
});

describe('errors of a command', () => {
    it.each([
        [15, 'Too many requests', 400, 5, 'rate_limit'],
        [403, 'Invalid API Key', 400, 3, 'auth'],
        [21, 'Invalid Authorization header', 400, 3, 'auth'],
        [403, 'API method list.all not allowed for this key', 400, 3, 'auth'],
        [404, 'List not found', 400, 4, 'api'],
        [500, 'Internal error', 400, 4, 'api'],
        [500, 'Internal error', 503, 6, 'server'],
    ])(
        'API error %i "%s" (HTTP %i) gives exit code %i and a JSON error of type %s',
        async (code, message, status, exitCode, type) => {
            const api = new MockApi().replyError(code, message, status);
            const run = await cli(['api', 'list.all', '--json', '--no-retry'], { api });

            expect(run.code).toBe(exitCode);
            expect(run.out).toBe('');
            expect(json(run.err)).toEqual({
                error: { type, message, exit_code: exitCode, code, operation: 'list.all' },
            });
        },
    );

    it('prints an API error for people with the operation and the code', async () => {
        const api = new MockApi().replyError(404, 'List not found');
        const run = await cli(['api', 'list.all'], { api });

        expect(run.err).toBe('Error: List not found (list.all, code 404)\n');
    });

    it('gives the network exit code for a failure to reach NewsMAN', async () => {
        const api = new MockApi().fail('ECONNREFUSED', 'connect ECONNREFUSED');
        const run = await cli(['api', 'list.all', '--no-retry', '--json'], { api });

        expect(run.code).toBe(6);
        expect(json(run.err).error.type).toBe('network');
    });

    it('gives the network exit code for an answer that is not from the API', async () => {
        const api = new MockApi().replyRaw(502, '<html>Bad gateway</html>', {
            'content-type': 'text/html',
        });
        const run = await cli(['api', 'list.all', '--no-retry'], { api });

        expect(run.code).toBe(6);
        expect(run.err).toMatch(/^Error: /);
    });

    it('fails without a token, names the variable and sends nothing', async () => {
        const run = await cli(['api', 'list.all'], { env: {} });

        expect(run.code).toBe(3);
        expect(run.err).toContain('No NewsMAN token is configured. Set NEWSMAN_API_TOKEN');
        expect(run.api.requests).toHaveLength(0);
    });

    it('builds no token from half of the pair: a user id without an API key, or the key alone', async () => {
        const halves: Record<string, string>[] = [
            { NEWSMAN_USER_ID: '77' },
            { NEWSMAN_API_KEY: 'abc123' },
        ];
        for (const env of halves) {
            const run = await cli(['api', 'list.all'], { env });

            expect(run.code).toBe(3);
            expect(run.err).toContain('No NewsMAN token is configured.');
            expect(run.err).not.toContain('undefined');
            expect(run.api.requests).toHaveLength(0);
        }
    });

    it('prints an error as one line of JSON with --json', async () => {
        const run = await cli(['api', 'list.all', '--json'], { env: {} });

        expect(run.code).toBe(3);
        expect(run.err.trimEnd().split('\n')).toHaveLength(1);
        expect(JSON.parse(run.err).error).toMatchObject({ exit_code: 3 });
    });

    it('fails the same way with a place for profiles where none is saved yet', async () => {
        const run = await cli(['api', 'list.all'], {
            env: { NEWSMAN_CONFIG: join(temporaryDirectory(), 'home', 'config.json') },
        });

        expect(run.code).toBe(3);
        expect(run.err).toContain('No NewsMAN token is configured.');
        expect(run.api.requests).toHaveLength(0);
    });

    it('fails on a malformed token without sending and without showing it', async () => {
        const run = await cli(['api', 'list.all', '--json'], {
            env: { NEWSMAN_API_TOKEN: 'not a token!' },
        });

        expect(run.code).toBe(3);
        expect(json(run.err).error.type).toBe('configuration');
        expect(run.err).toContain(
            'The settings from the environment (NEWSMAN_API_TOKEN) cannot be used',
        );
        expect(run.err).not.toContain('not a token!');
        expect(run.api.requests).toHaveLength(0);
    });

    it('fails on an endpoint that is not https, naming where it comes from', async () => {
        const run = await cli([
            'api',
            'list.all',
            `--token=${TOKEN}`,
            '--endpoint=http://api.example.org/',
        ]);

        expect(run.code).toBe(3);
        expect(run.err).toContain('The settings from --token cannot be used');
    });

    it('reports an error nobody expected as a failure', async () => {
        const api = new MockApi().replyWith(() => {
            throw new RangeError('boom');
        });
        const run = await cli(['api', 'list.all', '--no-retry'], { api });

        expect([1, 6]).toContain(run.code);
        expect(run.err).toContain('boom');
    });
});

describe('where the settings come from', () => {
    it('an option beats the environment', async () => {
        const api = new MockApi().reply([]);
        await cli(
            ['api', 'list.all', '--token=7-fromoption', '--endpoint=https://eu.example.org/v2'],
            {
                api,
                env: {
                    NEWSMAN_API_TOKEN: TOKEN,
                    NEWSMAN_API_ENDPOINT: 'https://env.example.org/v2/',
                },
            },
        );

        expect(api.lastRequest!.headers.authorization).toBe('Bearer 7-fromoption');
        expect(api.lastRequest!.url).toBe('https://eu.example.org/v2/list/all');
    });

    it('the token can be built from a user id and an API key in the environment', async () => {
        const api = new MockApi().reply([]);
        await cli(['api', 'list.all'], {
            api,
            env: {
                NEWSMAN_USER_ID: '77',
                NEWSMAN_API_KEY: 'abc123',
                NEWSMAN_API_ENDPOINT: 'https://env.example.org/v2/',
            },
        });

        expect(api.lastRequest!.headers.authorization).toBe('Bearer 77-abc123');
        expect(api.lastRequest!.url).toBe('https://env.example.org/v2/list/all');
    });

    it('a timeout that is not a whole number above zero is a usage error', async () => {
        const run = await cli(['api', 'list.all', '--timeout=0']);

        expect(run.code).toBe(2);
        expect(run.err).toContain('--timeout takes a whole number above 0.');
    });
});
