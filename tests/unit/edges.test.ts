/**
 * Behaviours at the edges that the other files do not reach: found with the coverage report
 * (`npm run test:coverage`).
 */

import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Config } from '../../src/config.ts';
import { openDownload } from '../../src/download.ts';
import {
    InMemoryRateLimiter,
    InvalidArgumentError,
    Newsman,
    OAuthClient,
    SubscriberImporter,
    buildEmail,
    createOrder,
    isNewsmanError,
    webhookEventsFromRequest,
} from '../../src/index.ts';
import { saveCsvFile } from '../../src/node.ts';
import { MockApi } from '../../src/testing.ts';
import { elapsedClock, sleep } from '../../src/util.ts';
import { TOKEN, collect, thrownBy } from './helpers.ts';

const LINK = 'https://newsman.app/download/abc.csv';

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('sleep', () => {
    it('waits the given time', async () => {
        vi.useFakeTimers();
        let done = false;
        const waiting = sleep(500).then(() => (done = true));

        await vi.advanceTimersByTimeAsync(499);
        expect(done).toBe(false);
        await vi.advanceTimersByTimeAsync(1);
        await waiting;
        expect(done).toBe(true);
    });

    it('ends at once, with the reason of the caller, when the signal has already fired', async () => {
        const controller = new AbortController();
        controller.abort(new Error('stopped by the caller'));

        const error = await thrownBy(() => sleep(60_000, controller.signal));

        expect(error.message).toBe('stopped by the caller');
    });

    it('ends when the signal fires during the wait, and leaves no timer behind', async () => {
        vi.useFakeTimers();
        const controller = new AbortController();
        const waiting = thrownBy(() => sleep(60_000, controller.signal));

        controller.abort(new Error('stopped half way'));

        expect((await waiting).message).toBe('stopped half way');
        expect(vi.getTimerCount()).toBe(0);
    });
});

describe('elapsedClock', () => {
    it('falls back to the time of day on a runtime without a forward-only clock', () => {
        vi.stubGlobal('performance', undefined);
        const before = Date.now();

        const value = elapsedClock();

        expect(value).toBeGreaterThanOrEqual(before);
        expect(value).toBeLessThanOrEqual(Date.now());
    });
});

describe('the runtime named in the User-Agent', () => {
    const userAgent = (): string => new Config({ token: TOKEN }).userAgent;

    it('names Node here', () => {
        expect(userAgent()).toMatch(/ node\/\d+\.\d+$/);
    });

    it('names Bun, Deno and Cloudflare Workers', () => {
        vi.stubGlobal('Bun', { version: '1.2.19' });
        expect(userAgent()).toMatch(/ bun\/1\.2$/);
        vi.unstubAllGlobals();

        vi.stubGlobal('Deno', { version: { deno: '2.1.4' } });
        expect(userAgent()).toMatch(/ deno\/2\.1$/);
        vi.unstubAllGlobals();

        vi.stubGlobal('process', { versions: {} });
        vi.stubGlobal('navigator', { userAgent: 'Cloudflare-Workers' });
        const onWorkers = userAgent();
        vi.unstubAllGlobals();
        expect(onWorkers).toMatch(/ cloudflare-workers$/);
    });

    it('says "js" when the runtime does not say what it is', () => {
        vi.stubGlobal('process', undefined);
        vi.stubGlobal('navigator', undefined);
        const unknown = userAgent();
        vi.unstubAllGlobals();

        expect(unknown).toMatch(/ js$/);
    });
});

describe('InMemoryRateLimiter', () => {
    it('refuses a negative longest wait', () => {
        expect(() => new InMemoryRateLimiter({ maxWait: -1 })).toThrow(
            'The longest wait cannot be negative.',
        );
        expect(() => new InMemoryRateLimiter({ maxWait: Number.NaN })).toThrow(
            InvalidArgumentError,
        );
    });

    it('really waits, with its own timer, when no sleep function is given', async () => {
        vi.useFakeTimers();
        let now = 0;
        // segment.all: 20 calls a minute; with the whole limit, the 21st waits for the first to leave.
        const limiter = new InMemoryRateLimiter({ share: 1, now: () => now });
        for (let call = 0; call < 20; call++) {
            await limiter.acquire('segment.all');
        }
        let through = false;
        const next = limiter.acquire('segment.all').then(() => (through = true));

        await vi.advanceTimersByTimeAsync(59_000);
        expect(through).toBe(false);
        now = 60_001;
        await vi.advanceTimersByTimeAsync(1_001);
        await next;
        expect(through).toBe(true);
    });
});

describe('openDownload', () => {
    it('refuses a timeout that is not a positive number', async () => {
        for (const timeout of [0, -5, Number.POSITIVE_INFINITY, Number.NaN]) {
            const error = await thrownBy(() => collect(openDownload(LINK, { timeout })));
            expect(isNewsmanError(error, 'InvalidArgumentError')).toBe(true);
            expect(error.message).toBe('The timeout must be greater than zero.');
        }
    });

    it('says so when the runtime has no fetch and none is given', async () => {
        vi.stubGlobal('fetch', undefined);

        const error = await thrownBy(() => collect(openDownload(LINK)));

        expect(error.message).toBe('This runtime has no fetch: give one in the options.');
    });

    it('gives nothing for an answer without a body', async () => {
        const fetch = (): Promise<Response> => Promise.resolve(new Response(null, { status: 200 }));

        expect(await collect(openDownload(LINK, { fetch }))).toEqual([]);
    });
});

describe('saveCsvFile', () => {
    it('leaves no partial file behind when the finished download cannot be moved in place', async () => {
        const folder = mkdtempSync(join(tmpdir(), 'newsman-edges-'));
        try {
            // The target is a folder that is not empty: the download works, the move cannot.
            const target = join(folder, 'export.csv');
            mkdirSync(join(target, 'inside'), { recursive: true });
            const fetch = (): Promise<Response> => Promise.resolve(new Response('a,b\n1,2\n'));

            const error = await thrownBy(() => saveCsvFile(LINK, target, { fetch }));

            expect(isNewsmanError(error, 'InvalidArgumentError')).toBe(true);
            expect(error.message).toBe(`The file ${target} cannot be written.`);
            expect(error.cause).toBeInstanceOf(Error);
            expect(readdirSync(folder)).toEqual(['export.csv']);
            expect(existsSync(join(target, 'inside'))).toBe(true);
        } finally {
            rmSync(folder, { recursive: true, force: true });
        }
    });
});

describe('MockApi', () => {
    it('fails a request nobody prepared an answer for, naming the address', async () => {
        const api = new MockApi();

        const error = await thrownBy(() => api.client({ maxRetries: 0 }).call('list.all'));

        const said = String(error.cause?.message ?? error.message);
        expect(said).toContain('MockApi has no queued response left for the request to https://');
        expect(said).toContain('/list/all');
    });

    it('answers with the standing handler once the queue is used up', async () => {
        const api = new MockApi().reply(['first']).always((request) => [request.operation]);
        const client = api.client();

        expect(await client.call('list.all')).toEqual(['first']);
        expect(await client.call('list.all')).toEqual(['list.all']);
        expect(await client.call('segment.all', { list_id: 1 })).toEqual(['segment.all']);
        expect(api.queued).toBe(0);
    });
});

describe('the waits of the client itself (no sleep function given)', () => {
    it('waits half a second, then a second, between the tries of a read', async () => {
        vi.useFakeTimers();
        // The wait gets up to a quarter more, by chance; none here.
        vi.spyOn(Math, 'random').mockReturnValue(0);
        const api = new MockApi().fail().fail().reply(['ok']);
        const client = new Newsman({ token: TOKEN, fetch: api.fetch });
        let answer: unknown;
        const call = client.call('list.all').then((result) => (answer = result));

        await vi.advanceTimersByTimeAsync(0);
        expect(api.requests).toHaveLength(1);
        await vi.advanceTimersByTimeAsync(499);
        expect(api.requests).toHaveLength(1);
        await vi.advanceTimersByTimeAsync(1);
        expect(api.requests).toHaveLength(2);
        await vi.advanceTimersByTimeAsync(999);
        expect(api.requests).toHaveLength(2);
        await vi.advanceTimersByTimeAsync(1);
        await call;
        expect(answer).toEqual(['ok']);
    });

    it('stops waiting when the caller stops the call', async () => {
        vi.useFakeTimers();
        const api = new MockApi().fail().reply(['never asked']);
        const client = new Newsman({ token: TOKEN, fetch: api.fetch });
        const controller = new AbortController();
        const call = thrownBy(() => client.call('list.all', {}, { signal: controller.signal }));
        await vi.advanceTimersByTimeAsync(100);

        controller.abort(new Error('the page was closed'));

        expect((await call).message).toBe('the page was closed');
        expect(api.requests).toHaveLength(1);
        expect(vi.getTimerCount()).toBe(0);
    });

    it('waits between two looks at an import', async () => {
        vi.useFakeTimers();
        const api = new MockApi().reply({ status: 'pending' }).reply({ status: 'finished' });
        const importer = new SubscriberImporter(api.client());
        let statuses: unknown;
        const waiting = importer
            .waitUntilDone(['i1'], { interval: 2000 })
            .then((result) => (statuses = result));

        await vi.advanceTimersByTimeAsync(1999);
        expect(api.requests).toHaveLength(1);
        await vi.advanceTimersByTimeAsync(1);
        await waiting;
        expect(statuses).toEqual({ i1: { status: 'finished' } });
    });
});

describe('OAuthClient', () => {
    it('gives up after its timeout and says how long it waited', async () => {
        vi.useFakeTimers();
        const client = new OAuthClient({
            clientId: 'myapp',
            clientSecret: 's3cret',
            redirectUri: 'https://myapp.example/newsman/callback',
            timeout: 3000,
            fetch: (_url, init) =>
                new Promise((_resolve, reject) => {
                    init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
                }),
        });
        const exchange = thrownBy(() => client.exchangeCode('abc'));

        await vi.advanceTimersByTimeAsync(3000);

        const error = await exchange;
        expect(isNewsmanError(error, 'TransportError')).toBe(true);
        expect(error.timedOut).toBe(true);
        expect(error.message).toMatch(/no answer within 3000 ms\.$/);
    });
});

describe('what is refused before anything is sent', () => {
    it('an email or an order that is not an object', () => {
        expect(() => buildEmail(null as never)).toThrow('The email must be an object.');
        expect(() => buildEmail('hello' as never)).toThrow(InvalidArgumentError);
        expect(() => createOrder('12' as never)).toThrow('The order must be an object.');
        expect(() => createOrder([] as never)).toThrow(InvalidArgumentError);
    });

    it('a webhook request that declares more than the accepted size, without reading it', async () => {
        let read = false;
        const request = {
            headers: { get: (name: string) => (name === 'content-length' ? '6000000' : null) },
            text: () => {
                read = true;

                return Promise.resolve('');
            },
        };

        const error = await thrownBy(() => webhookEventsFromRequest(request));

        expect(error.message).toBe('The webhook request is larger than the accepted size.');
        expect(read).toBe(false);
    });

    it('parameters that have no JSON form', async () => {
        const client = new MockApi().client();

        const circular: Record<string, unknown> = {};
        circular.self = circular;
        const first = await thrownBy(() =>
            client.call('subscriber.saveSubscribe', {
                list_id: 1,
                email: 'a@example.org',
                props: circular,
            }),
        );
        expect(isNewsmanError(first, 'InvalidArgumentError')).toBe(true);
        expect(first.message).toContain('The parameters cannot be encoded as JSON');
    });
});
