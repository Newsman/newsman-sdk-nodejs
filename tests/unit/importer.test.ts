import { describe, expect, it } from 'vitest';
import {
    ApiError,
    ImportInterruptedError,
    InvalidArgumentError,
    SubscriberImporter,
    isNewsmanError,
} from '../../src/index.ts';
import { mockClient, thrownBy } from './helpers.ts';

const rows = (count: number, from = 0) =>
    Array.from({ length: count }, (_unused, n) => ({ email: `s${from + n}@newsman.dev` }));

describe('importing subscribers', () => {
    it('sends the rows in chunks and collects the import ids', async () => {
        const { api, client } = mockClient();
        api.reply(['i1']).reply(['i2', 'i3']).reply('i4');

        const ids = await new SubscriberImporter(client, { linesPerCall: 2 }).import(1000, rows(5));

        expect(ids).toEqual(['i1', 'i2', 'i3', 'i4']);
        expect(api.requests.map((request) => request.operation)).toEqual([
            'import.jsonl',
            'import.jsonl',
            'import.jsonl',
        ]);
        expect(
            api.requests.map((request) => String(request.params.json_lines).split('\n').length),
        ).toEqual([2, 2, 1]);
    });

    it('sends a chunk as JSON lines, with the segments', async () => {
        const { api, client } = mockClient();
        api.reply(['i1']);

        await new SubscriberImporter(client).import(
            1000,
            [
                { email: 'a@newsman.dev', firstname: 'Ana', city: 'Cluj "Napoca"' },
                { email: 'b@newsman.dev', lastname: 'Șerban/Țiriac' },
            ],
            { segments: [7, 'tag_vip'] },
        );

        expect(api.lastRequest?.params).toEqual({
            list_id: 1000,
            segments: [7, 'tag_vip'],
            json_lines:
                '{"email":"a@newsman.dev","firstname":"Ana","city":"Cluj \\"Napoca\\""}\n' +
                '{"email":"b@newsman.dev","lastname":"Șerban/Țiriac"}',
        });
    });

    it('sends null segments when there are none, and no line break after a single row', async () => {
        const { api, client } = mockClient();
        api.reply(['i1']);
        await new SubscriberImporter(client).import(1000, rows(1));

        expect(api.lastRequest?.params.segments).toBeNull();
        // One line alone is a JSON text: NewsMAN would decode it into an object. Text protection
        // sends it encoded once more, so it arrives as the line it is.
        expect(api.lastRequest?.params.json_lines).toBe('"{\\"email\\":\\"s0@newsman.dev\\"}"');
        expect(JSON.parse(api.lastRequest?.params.json_lines as string)).toBe(
            '{"email":"s0@newsman.dev"}',
        );
    });

    it('schedules the import when a delay is given', async () => {
        const { api, client } = mockClient();
        api.reply(['i1']);
        await new SubscriberImporter(client).import(1000, rows(1), { delaySeconds: 3600 });

        expect(api.lastRequest?.operation).toBe('import.schedulejsonl');
        expect(api.lastRequest?.params).toMatchObject({ delay: 3600, segments: null });
    });

    it('reads rows from an async source', async () => {
        const { api, client } = mockClient();
        api.reply(['i1']).reply(['i2']);
        async function* source() {
            yield* rows(3);
        }

        expect(
            await new SubscriberImporter(client, { linesPerCall: 2 }).import(1000, source()),
        ).toEqual(['i1', 'i2']);
    });

    it.each([
        ['no email', { firstname: 'Ana' }, 'Subscriber 2 has no email.'],
        ['an empty email', { email: '  ' }, 'Subscriber 2 has no email.'],
        ['a row that is not an object', ['a@newsman.dev'], 'Subscriber 2 must be an object.'],
        [
            'a value JSON cannot hold',
            { email: 'a@newsman.dev', n: 10n },
            /^Subscriber 2 cannot be encoded as JSON/,
        ],
    ])('refuses %s and sends nothing', async (_name, bad, message) => {
        const { api, client } = mockClient();

        const error = await thrownBy(() =>
            new SubscriberImporter(client).import(1000, [
                { email: 'ok@newsman.dev' },
                bad as never,
            ]),
        );

        expect(error).toBeInstanceOf(InvalidArgumentError);
        expect(error.message).toMatch(message);
        expect(api.requests).toHaveLength(0);
    });

    it('keeps the imports already queued when a later row is bad', async () => {
        const { api, client } = mockClient();
        api.reply(['i1']);

        const error = await thrownBy(() =>
            new SubscriberImporter(client, { linesPerCall: 2 }).import(1000, [
                ...rows(3),
                { email: '' },
            ]),
        );

        expect(error).toBeInstanceOf(ImportInterruptedError);
        expect(isNewsmanError(error, 'ImportInterruptedError')).toBe(true);
        expect(error.importIds).toEqual(['i1']);
        expect(error.subscribersSent).toBe(2);
        expect(error.cause).toBeInstanceOf(InvalidArgumentError);
        expect(error.message).toBe(
            'The import stopped after 2 subscriber(s) were sent in 1 import(s): Subscriber 4 has no email.',
        );
    });

    it('keeps the imports already queued when a later call fails', async () => {
        const { api, client } = mockClient();
        api.reply(['i1']).replyError(
            15,
            'Api usage limit exceeded. For method import.jsonl max 30 calls / hour are allowed.',
        );

        const error = await thrownBy(() =>
            new SubscriberImporter(client, { linesPerCall: 2 }).import(1000, rows(4)),
        );

        expect(error).toBeInstanceOf(ImportInterruptedError);
        expect(error.importIds).toEqual(['i1']);
        expect(error.subscribersSent).toBe(2);
        expect(error.cause).toBeInstanceOf(ApiError);
    });

    it('keeps the imports already queued when the source of the rows fails', async () => {
        const { api, client } = mockClient();
        api.reply(['i1']);
        function* source() {
            yield* rows(3);
            throw new Error('the database went away');
        }

        const error = await thrownBy(() =>
            new SubscriberImporter(client, { linesPerCall: 2 }).import(1000, source()),
        );

        expect(error).toBeInstanceOf(ImportInterruptedError);
        expect(error.cause.message).toBe('the database went away');
    });

    it('reports the first call that fails as it is', async () => {
        const { api, client } = mockClient();
        api.replyError(403, 'No headers provided');

        const error = await thrownBy(() => new SubscriberImporter(client).import(1000, rows(2)));

        expect(error).toBeInstanceOf(ApiError);
        expect(error).not.toBeInstanceOf(ImportInterruptedError);
    });

    it('counts the bytes of the request body, not of the raw lines', async () => {
        const { api, client } = mockClient();
        api.always(() => ['i']);
        // Each line is about 230 bytes raw and about 330 in the body, where its quotes are escaped.
        const quotes = '"'.repeat(100);
        const many = Array.from({ length: 30 }, (_unused, n) => ({
            email: `s${n}@newsman.dev`,
            note: quotes,
        }));

        await new SubscriberImporter(client, { bytesPerCall: 4096 }).import(1000, many);

        expect(api.requests.length).toBeGreaterThan(1);
        for (const request of api.requests) {
            expect(new TextEncoder().encode(request.body ?? '').length).toBeLessThanOrEqual(4096);
        }
        const sent = api.requests.flatMap((request) =>
            String(request.params.json_lines).split('\n'),
        );
        expect(sent).toHaveLength(30);
    });

    it('sends nothing for an import of nothing', async () => {
        const { api, client } = mockClient();

        expect(await new SubscriberImporter(client).import(1000, [])).toEqual([]);
        expect(api.requests).toHaveLength(0);
    });

    it.each([
        [{ linesPerCall: 0 }],
        [{ linesPerCall: 100_001 }],
        [{ bytesPerCall: 100 }],
        [{ bytesPerCall: 20_000_001 }],
    ])('refuses the settings %j', (options) => {
        expect(() => new SubscriberImporter(mockClient().client, options)).toThrow(
            InvalidArgumentError,
        );
    });

    it('refuses a negative delay', async () => {
        const { client } = mockClient();

        expect(
            await thrownBy(() =>
                new SubscriberImporter(client).import(1, rows(1), { delaySeconds: -1 }),
            ),
        ).toBeInstanceOf(InvalidArgumentError);
    });
});

describe('waiting for imports', () => {
    function waiting() {
        const { api, client } = mockClient();
        const state = { now: 0, slept: [] as number[] };
        const importer = new SubscriberImporter(client, {
            now: () => state.now,
            sleep: (milliseconds) => {
                state.slept.push(milliseconds);
                state.now += milliseconds;

                return Promise.resolve();
            },
        });

        return { api, importer, state };
    }

    it('reports the status of every import', async () => {
        const { api, importer, state } = waiting();
        api.reply({ status: 'finished', data: { added: 2 } }).reply({ status: 'error', data: {} });

        const statuses = await importer.waitUntilDone(['i1', 'i2', 'i1']);

        expect(statuses).toEqual({
            i1: { status: 'finished', data: { added: 2 } },
            i2: { status: 'error', data: {} },
        });
        expect(SubscriberImporter.allFinished(statuses)).toBe(false);
        expect(SubscriberImporter.allFinished({ i1: { status: 'finished' } })).toBe(true);
        expect(api.requests.map((request) => request.params.import_id)).toEqual(['i1', 'i2']);
        expect(state.slept).toEqual([]);
    });

    it('waits between rounds and asks again only for the imports not done', async () => {
        const { api, importer, state } = waiting();
        api.reply({ status: 'running' })
            .reply({ status: 'finished' })
            .reply({ status: 'new' })
            .reply({ status: 'finished' });

        const statuses = await importer.waitUntilDone(['i1', 'i2'], { interval: 2000 });

        expect(SubscriberImporter.allFinished(statuses)).toBe(true);
        expect(state.slept).toEqual([2000, 2000]);
        expect(api.requests.map((request) => request.params.import_id)).toEqual([
            'i1',
            'i2',
            'i1',
            'i1',
        ]);
    });

    it('gives up at the timeout and reports the last status', async () => {
        const { api, importer, state } = waiting();
        api.always(() => ({ status: 'running' }));

        const statuses = await importer.waitUntilDone(['i1'], { timeout: 10_000, interval: 4000 });

        expect(statuses).toEqual({ i1: { status: 'running' } });
        expect(state.slept).toEqual([4000, 4000]);
        expect(SubscriberImporter.allFinished(statuses)).toBe(false);
    });
});
