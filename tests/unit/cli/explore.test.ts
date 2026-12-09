import { describe, expect, it } from 'vitest';
import { operations } from '../../../src/index.ts';
import { VERSION } from '../../../src/version.ts';
import { cli, json } from './helpers.ts';

describe('help and version', () => {
    it('shows the help without arguments, and needs no token for it', async () => {
        const run = await cli([], { env: {} });

        expect(run.code).toBe(0);
        expect(run.out).toContain(`NewsMAN command line tool (newsman-sdk-nodejs ${VERSION})`);
        expect(run.out).toContain(`List the ${operations.ids().length} operations of the API`);
        expect(run.out).toContain('7 refused: read-only, or not confirmed');
    });

    it.each([[['help', 'import']], [['import', '--help']], [['import', '-h']]])(
        'shows the help of a command: %j',
        async (argv) => {
            const run = await cli(argv, { env: {} });

            expect(run.code).toBe(0);
            expect(run.out).toContain('Usage: newsman import <list_id> <file> [options]');
            expect(run.out).toContain('--wait-timeout=SEC');
            expect(run.out).toContain('Run "newsman help" for the options every command takes.');
        },
    );

    it('has a help text for every command the main help lists', async () => {
        const main = (await cli(['help'])).out;
        for (const command of [
            'api',
            'describe',
            'list-methods',
            'lists',
            'subscriber',
            'subscribe',
            'unsubscribe',
            'import',
            'send-status',
            'login',
            'logout',
            'profiles',
            'doctor',
            'mcp',
        ]) {
            expect(main).toContain(`  ${command}`);
            const run = await cli(['help', command]);
            expect(run.code).toBe(0);
            expect(run.out).toContain(`Usage: newsman ${command}`);
        }
    });

    it('the help of an unknown command is a usage error', async () => {
        const run = await cli(['help', 'nope']);

        expect(run.code).toBe(2);
        expect(run.err).toBe('Error: There is no command "nope". Run "newsman help".\n');
    });

    it.each([[['version']], [['--version']], [['-V']]])('prints the version: %j', async (argv) => {
        const run = await cli(argv, { env: {} });

        expect(run.code).toBe(0);
        expect(run.out).toBe(`newsman-sdk-nodejs ${VERSION}\n`);
    });

    it('suggests the command for a mistyped one', async () => {
        const run = await cli(['subscribr']);

        expect(run.code).toBe(2);
        expect(run.err).toContain('Unknown command "subscribr". Did you mean "subscriber"?');
    });

    it('points an operation name given as a command to "newsman api"', async () => {
        const run = await cli(['list.all']);

        expect(run.code).toBe(2);
        expect(run.err).toContain('"list.all" is an API operation: run "newsman api list.all".');
    });
});

describe('newsman list-methods', () => {
    it('lists every operation as a table, with a note on the error stream', async () => {
        const run = await cli(['list-methods'], { env: {} });
        const lines = run.out.trimEnd().split('\n');

        expect(run.code).toBe(0);
        expect(lines[0]).toMatch(/^OPERATION +HTTP +EFFECT +SUMMARY$/);
        expect(lines).toHaveLength(operations.ids().length + 1);
        expect(run.err).toContain(`${operations.ids().length} operations.`);
    });

    it('lists only the read operations', async () => {
        const run = await cli(['list-methods', '--read', '--json']);
        const rows = json(run.out);

        expect(rows.length).toBeGreaterThan(50);
        expect(rows.every((row: any) => row.effect === 'read')).toBe(true);
    });

    it('lists only the operations that change something', async () => {
        const rows = json((await cli(['list-methods', '--write', '--json'])).out);

        expect(rows.length).toBeGreaterThan(50);
        expect(rows.some((row: any) => row.effect === 'read')).toBe(false);
        expect(new Set(rows.map((row: any) => row.effect))).toEqual(
            new Set(['write', 'send', 'delete']),
        );
    });

    it('lists a namespace as JSON', async () => {
        const rows = json((await cli(['list-methods', 'segment', '--json'])).out);

        expect(rows.every((row: any) => row.operation.startsWith('segment.'))).toBe(true);
        expect(rows).toContainEqual({
            operation: 'segment.delete',
            http_method: 'POST',
            effect: 'delete',
            summary: 'Removes a segment from the database',
        });
    });

    it('filters by search text and prints only the names', async () => {
        const run = await cli(['methods', 'subscriber', '--search=UNSUBSCRIBE', '--names']);

        expect(run.out.trim().split('\n')).toContain('subscriber.saveUnsubscribe');
        expect(run.out).not.toContain('subscriber.getByEmail');
        expect(run.out).not.toContain(' ');
    });

    it('an unknown namespace is a usage error', async () => {
        const run = await cli(['list-methods', 'nope']);

        expect(run.code).toBe(2);
        expect(run.err).toContain('Unknown namespace "nope". The namespaces: ');
    });

    it('an unknown option is a usage error', async () => {
        const run = await cli(['list-methods', '--nope=1']);

        expect(run.code).toBe(2);
        expect(run.err).toBe('Error: Unknown option --nope. Run "newsman help list-methods".\n');
    });
});

describe('newsman describe', () => {
    it('shows the parameters and an example', async () => {
        const run = await cli(['describe', 'subscriber.getByEmail'], { env: {} });

        expect(run.code).toBe(0);
        expect(run.out).toMatch(/^subscriber\.getByEmail {3}GET {3}read\n/);
        expect(run.out).toContain('Parameters\n  --list_id   integer | string   required');
        expect(run.out).toContain('\nAnswer\n');
        expect(run.out).toContain('\nErrors\n');
        expect(run.out).toMatch(
            /\nExample\n {2}newsman api subscriber\.getByEmail --list_id=\S+ --email=\S+\n$/,
        );
    });

    it('prints the descriptions the reference has: of the operation, of a parameter, of the answer', async () => {
        const squeezed = (text: string): string => text.replace(/\s+/g, ' ');
        let checked = 0;
        for (const operation of ['subscriber.saveSubscribe', 'import.jsonl', 'newsletter.all']) {
            const info = json((await cli(['describe', operation, '--json'], { env: {} })).out);
            const out = squeezed((await cli(['describe', operation], { env: {} })).out);
            const texts: string[] = [
                info.summary,
                info.description === info.summary ? '' : info.description,
                ...Object.values(info.params as Record<string, { description: string }>).map(
                    (param) => param.description,
                ),
                info.returns.description,
            ];
            for (const text of texts.filter((entry) => entry !== '')) {
                // The end too: a description often begins with the words of the summary.
                expect(out).toContain(squeezed(text).slice(0, 60));
                expect(out).toContain(squeezed(text).slice(-60));
                checked++;
            }
        }

        expect(checked).toBeGreaterThan(5);
    });

    it('builds the example from the required parameters only', async () => {
        const run = await cli(['describe', 'automation.stats'], { env: {} });
        const example = run.out.slice(run.out.lastIndexOf('\nExample\n'));

        expect(example).toContain('newsman api automation.stats --list_id=');
        expect(example).not.toContain('--days');
    });

    it('shows the effect, the paging and the parameters as JSON', async () => {
        const info = json((await cli(['describe', 'subscriber.search', '--json'])).out);

        expect(info.id).toBe('subscriber.search');
        expect(info.http).toBe('GET');
        expect(info.effect).toBe('read');
        expect(info.paging).toMatchObject({
            style: 'page',
            position_param: 'start',
            size_param: 'limit',
        });
        expect(info.params.list_id).toMatchObject({ types: 'integer|string', required: true });
        expect(info.rate_limit).toMatchObject({
            calls: expect.any(Number),
            seconds: expect.any(Number),
        });
    });

    it('says how to get every item of a paged operation, and that CSV is offered', async () => {
        const run = await cli(['describe', 'newsletter.all']);

        expect(run.out).toContain('Paged: add --all to get every item (up to 1000 per call).');
        expect(run.out).toContain('Also answers as CSV: add --csv.');
        expect((await cli(['describe', 'transactional.emailHistory'])).out).toContain(
            '(50 to 10000 per call)',
        );
    });

    it('shows the own rate limit of an operation, and not the limit of the whole account', async () => {
        expect((await cli(['describe', 'segment.all'])).out).toContain(
            'Rate limit: 20 calls per 60 seconds (segment.all)',
        );
        expect((await cli(['describe', 'list.all'])).out).not.toContain('Rate limit');
    });

    it('shows the notes from practice', async () => {
        const run = await cli(['describe', 'subscriber.saveSubscribe']);

        expect(run.out).toContain("Notes (seen in practice, not in NewsMAN's reference)");
        expect(run.out).toContain('Addresses at example.com are refused (code 123).');
    });

    it('wraps long texts at about 100 characters', async () => {
        const run = await cli(['describe', 'transactional.messageSend']);

        expect(
            Math.max(
                ...run.out
                    .split('\n')
                    .filter((line) => !line.includes('Example') && !line.includes('newsman api'))
                    .map((line) => line.length),
            ),
        ).toBeLessThanOrEqual(100);
    });

    it('suggests the operation for a mistyped one', async () => {
        const run = await cli(['describe', 'subscriber.getByEmial']);

        expect(run.code).toBe(2);
        expect(run.err).toContain(
            'Unknown operation "subscriber.getByEmial". Did you mean "subscriber.getByEmail"?',
        );
    });

    it('needs an operation', async () => {
        const run = await cli(['describe']);

        expect(run.code).toBe(2);
    });
});
