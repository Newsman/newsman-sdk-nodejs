import { describe, expect, it } from 'vitest';
import { MockApi } from '../../../src/testing.ts';
import { cli, ENV, json } from './helpers.ts';

const SAVE = [
    'api',
    'subscriber.saveSubscribe',
    '--list_id=5',
    '--email=a@newsman.dev',
    '--ip=0.0.0.0',
];
const DELETE = ['api', 'segment.delete', '--segment_id=9'];
const SEND = ['api', 'newsletter.confirm', '--newsletter_id=9'];

describe('read-only mode', () => {
    it('refuses a write operation without sending it (--read-only)', async () => {
        const run = await cli([...SAVE, '--read-only']);

        expect(run.code).toBe(7);
        expect(run.err).toBe(
            'Error: Read-only mode: subscriber.saveSubscribe changes data, so it was not run.\n',
        );
        expect(run.api.requests).toHaveLength(0);
    });

    it.each(['1', 'true', 'YES', 'on'])(
        'refuses a write operation with NEWSMAN_READ_ONLY=%s',
        async (value) => {
            const run = await cli(SAVE, { env: { ...ENV, NEWSMAN_READ_ONLY: value } });

            expect(run.code).toBe(7);
            expect(run.api.requests).toHaveLength(0);
        },
    );

    it('still allows read operations', async () => {
        const api = new MockApi().reply([]);
        const run = await cli(['api', 'list.all', '--read-only'], { api });

        expect(run.code).toBe(0);
        expect(api.requests).toHaveLength(1);
    });

    it('refuses a confirmed delete too', async () => {
        const run = await cli([...DELETE, '--read-only', '--yes']);

        expect(run.code).toBe(7);
        expect(run.api.requests).toHaveLength(0);
    });

    it('lets a dry run through, and it sends nothing', async () => {
        const run = await cli([...DELETE, '--read-only', '--dry-run']);

        expect(run.code).toBe(0);
        expect(json(run.out)).toMatchObject({ dry_run: true, effect: 'delete' });
        expect(run.api.requests).toHaveLength(0);
    });
});

describe('confirmation', () => {
    it('refuses a delete without --yes when nobody is at the keyboard', async () => {
        const run = await cli(DELETE);

        expect(run.code).toBe(7);
        expect(run.err).toContain(
            'segment.delete removes data, unsubscribes or cancels, and may not be undoable. Nothing was done. Add --yes to run it, or --dry-run to see the request.',
        );
        expect(run.api.requests).toHaveLength(0);
    });

    it('refuses a send without --yes, and the refusal can be JSON', async () => {
        const run = await cli([...SEND, '--json']);

        expect(run.code).toBe(7);
        expect(json(run.err).error).toMatchObject({ type: 'refused', exit_code: 7 });
        expect(json(run.err).error.message).toContain('makes NewsMAN send messages to people');
        expect(run.api.requests).toHaveLength(0);
    });

    it.each(['--yes', '-y'])('%s confirms a delete', async (flag) => {
        const api = new MockApi().reply(true);
        const run = await cli([...DELETE, flag], { api });

        expect(run.code).toBe(0);
        expect(api.requests).toHaveLength(1);
    });

    it.each(['yes\n', 'Y\n', ' Yes \r\n'])(
        'a person at the keyboard confirms by typing %j',
        async (typed) => {
            const api = new MockApi().reply(true);
            const run = await cli(DELETE, { api, interactive: true, stdin: typed });

            expect(run.code).toBe(0);
            expect(run.err).toContain('segment.delete removes data');
            expect(run.err).toContain('Run it? Type "yes" to go on:');
            expect(api.requests).toHaveLength(1);
        },
    );

    it.each(['no\n', '\n', ''])('a person answering %j refuses the operation', async (typed) => {
        const run = await cli(DELETE, { interactive: true, stdin: typed });

        expect(run.code).toBe(7);
        expect(run.err).toContain('Not confirmed. Nothing was done.');
        expect(run.api.requests).toHaveLength(0);
    });

    it('a plain write needs no confirmation', async () => {
        const api = new MockApi().reply(77);
        const run = await cli(SAVE, { api });

        expect(run.code).toBe(0);
    });
});

describe('an operation this version does not know', () => {
    it('is a usage error without --force', async () => {
        const run = await cli(['api', 'future.thing']);

        expect(run.code).toBe(2);
        expect(run.err).toContain('Unknown operation "future.thing".');
        expect(run.err).toContain('add --force to call it anyway');
    });

    it('is refused with --force but without --yes', async () => {
        const run = await cli(['api', 'future.thing', '--force']);

        expect(run.code).toBe(7);
        expect(run.err).toContain(
            'is not an operation this version knows, so what it does is not known',
        );
        expect(run.api.requests).toHaveLength(0);
    });

    it('is sent as a POST with --force and --yes, with the values as they were typed', async () => {
        const api = new MockApi().reply({ ok: true });
        const run = await cli(
            ['api', 'future.thing', '--force', '--yes', '--size=3', '--tags:json=["a"]'],
            { api },
        );

        expect(run.code).toBe(0);
        expect(api.lastRequest!.method).toBe('POST');
        expect(api.lastRequest!.url).toBe('https://api.newsman.app/v2/future/thing');
        expect(api.lastRequest!.params).toEqual({ size: '3', tags: ['a'] });
    });
});

describe('an option without its value', () => {
    it.each(['--dry-run', '--read-only', '-y', '--yes'])(
        'does not swallow the %s that follows',
        async (next) => {
            const run = await cli([
                'api',
                'subscriber.saveSubscribe',
                '--list_id=5',
                '--email=a@newsman.dev',
                '--ip=0.0.0.0',
                '--firstname',
                next,
            ]);

            expect(run.code).toBe(2);
            expect(run.err).toContain(
                `The option --firstname needs a value, and "${next}" follows it.`,
            );
            expect(run.api.requests).toHaveLength(0);
        },
    );

    it('takes a value that starts with a dash in both forms', async () => {
        const api = new MockApi().reply(1).reply(1);
        await cli([...SAVE, '--firstname=-Ana'], { api });
        await cli([...SAVE, '--firstname', '-Ana'], { api });

        expect(api.requests[0]!.params).toMatchObject({ firstname: '-Ana' });
        expect(api.requests[1]!.params).toMatchObject({ firstname: '-Ana' });
    });

    it('a flag takes no value, but may be switched off', async () => {
        const refused = await cli([...SAVE, '--dry-run=maybe']);
        expect(refused.code).toBe(2);
        expect(refused.err).toContain('The option --dry-run takes no value.');

        const api = new MockApi().reply(1);
        const run = await cli([...SAVE, '--dry-run=false'], { api });
        expect(run.code).toBe(0);
        expect(api.requests).toHaveLength(1);
    });
});
