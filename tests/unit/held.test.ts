/**
 * Behaviours that no test held until `tools/break-check.mjs` broke the code one small change
 * at a time and the suite did not notice.
 */

import { Readable } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { protectText } from '../../src/encoding.ts';
import {
    InvalidArgumentError,
    Newsman,
    OAuthClient,
    OrderSync,
    SubscriberImporter,
    TransactionalMailer,
    TrackingScript,
    TransportError,
    createOrder,
    isNewsmanError,
    webhookEventsFromForm,
} from '../../src/index.ts';
import { webhookEventsFromNodeRequest } from '../../src/node.ts';
import { MockApi } from '../../src/testing.ts';
import { TOKEN, mockClient, thrownBy } from './helpers.ts';

afterEach(() => vi.useRealTimers());

describe('an answer is an error only when it is the error envelope', () => {
    it('hands over an object that merely has a code and a message', async () => {
        const { api, client } = mockClient();
        const coupon = { code: 'SUMMER', message: 'Ten percent off' };
        api.reply(coupon).reply({ err: false, code: 5, message: 'fine' });

        expect(await client.call('coupons.all')).toEqual(coupon);
        expect(await client.call('coupons.all')).toEqual({ err: false, code: 5, message: 'fine' });
    });

    it('does not take "err": true alone for the envelope', async () => {
        const { api, client } = mockClient();
        api.reply({ err: true, note: 'a field that happens to be called err' });
        api.reply({ err: true, code: { nested: 1 }, message: 'not a code' });
        api.reply({ err: true, code: 12, message: ['not', 'a', 'text'] });

        expect(await client.call('coupons.all')).toEqual({
            err: true,
            note: 'a field that happens to be called err',
        });
        expect(await client.call('coupons.all')).toEqual({
            err: true,
            code: { nested: 1 },
            message: 'not a code',
        });
        expect(await client.call('coupons.all')).toEqual({
            err: true,
            code: 12,
            message: ['not', 'a', 'text'],
        });
    });
});

describe('an answer that is not from NewsMAN (a gateway page)', () => {
    const page = '<html><body>502 Bad Gateway</body></html>';

    it('is asked for again when the call only reads', async () => {
        const { api, client } = mockClient();
        api.replyRaw(502, page, { 'content-type': 'text/html' }).reply(['ok']);

        expect(await client.call('list.all')).toEqual(['ok']);
        expect(api.requests).toHaveLength(2);
    });

    it('is never asked for again when the call changes something: it may have been done', async () => {
        const { api, client } = mockClient();
        api.replyRaw(502, page, { 'content-type': 'text/html' }).reply('never asked');

        const error = await thrownBy(() =>
            client.call('subscriber.saveSubscribe', { list_id: 1000, email: 'a@example.org' }),
        );

        expect(isNewsmanError(error, 'InvalidResponseError')).toBe(true);
        expect(error.status).toBe(502);
        expect(api.requests).toHaveLength(1);
    });

    it('is not asked for again for a client mistake (4xx), even for a read', async () => {
        const { api, client } = mockClient();
        api.replyRaw(404, page, { 'content-type': 'text/html' }).reply(['never asked']);

        const error = await thrownBy(() => client.call('list.all'));

        expect(isNewsmanError(error, 'InvalidResponseError')).toBe(true);
        expect(api.requests).toHaveLength(1);
    });
});

describe('TransportError', () => {
    it('says nothing was sent only when it is told so', () => {
        const error = new TransportError('The connection broke.');

        expect(error.connectionFailed).toBe(false);
        expect(error.timedOut).toBe(false);
        expect(error.code).toBe('');
        expect(new TransportError('x', { connectionFailed: true }).connectionFailed).toBe(true);
    });
});

describe('text protection', () => {
    const types = { prop_name: 'string', prop_value: 'string', note: 'string' };

    it('leaves the value of a phone property alone, and only that', () => {
        expect(protectText({ prop_name: 'phone', prop_value: '0712', note: '123' }, types)).toEqual(
            {
                prop_name: 'phone',
                prop_value: '0712',
                note: '"123"',
            },
        );
    });

    it('protects the value of any other property', () => {
        expect(protectText({ prop_name: 'age', prop_value: '18' }, types)).toEqual({
            prop_name: 'age',
            prop_value: '"18"',
        });
    });
});

describe('settings given as the wrong kind of value', () => {
    it('are refused, not converted', () => {
        expect(() => new Newsman({ token: TOKEN, timeout: '5000' as never })).toThrow(
            InvalidArgumentError,
        );
        expect(() => new Newsman({ token: TOKEN, retryDelay: '100' as never })).toThrow(
            InvalidArgumentError,
        );
    });
});

describe('OrderSync.saveOrders', () => {
    const order = createOrder({
        order_no: 'A1',
        email: 'a@example.org',
        total: 10,
        currency: 'EUR',
        products: [{ id: 1, quantity: 1, price: 10 }],
    });

    it('reports nothing for an answer that is not a list of results, and goes on', async () => {
        for (const answer of [null, 'queued', true, 12]) {
            const { api, client } = mockClient();
            api.reply(answer).reply({ A1: { saved: true, errors: [] } });

            const results = await new OrderSync(client, { ordersPerCall: 1 }).saveOrders(1000, [
                order,
                order,
            ]);

            expect(results).toEqual({ A1: { saved: true, errors: [] } });
            expect(api.requests).toHaveLength(2);
        }
    });
});

describe('a webhook on a Node.js request', () => {
    const request = (headers: Record<string, string | string[]>) =>
        Object.assign(Readable.from([Buffer.from('newsman_events=%5B%5D')]), { headers });

    it('refuses a request that declares more than the accepted size, also when the header came twice', async () => {
        for (const length of ['6000000', ['6000000', '10']]) {
            const error = await thrownBy(() =>
                webhookEventsFromNodeRequest(request({ 'content-length': length })),
            );
            expect(error.message).toBe('The webhook request is larger than the accepted size.');
        }
    });

    it('reads a request that declares a size within the limit', async () => {
        expect(await webhookEventsFromNodeRequest(request({ 'content-length': '21' }))).toEqual([]);
    });
});

describe('the OAuth callback', () => {
    const client = new OAuthClient({
        clientId: 'myapp',
        clientSecret: 's3cret',
        redirectUri: 'https://myapp.example/newsman/callback',
        fetch: () => Promise.reject(new Error('not called')),
    });

    it('is read from a full address, a bare query string, or an object of values', () => {
        expect(
            client.codeFromCallback(
                'https://myapp.example/newsman/callback?code=abc&state=xyz#top',
                'xyz',
            ),
        ).toBe('abc');
        expect(client.codeFromCallback('/newsman/callback?code=abc&state=xyz', 'xyz')).toBe('abc');
        expect(client.codeFromCallback('code=abc&state=xyz', 'xyz')).toBe('abc');
        expect(client.codeFromCallback({ code: 'abc', state: 'xyz' }, 'xyz')).toBe('abc');
    });

    it('is refused, as a callback without state, when it is no callback at all', () => {
        for (const callback of ['/newsman/callback', '', null, 42]) {
            const error = thrownSync(() => client.codeFromCallback(callback as never, 'xyz'));
            expect(isNewsmanError(error, 'OAuthError')).toBe(true);
        }
    });
});

function thrownSync(run: () => unknown): unknown {
    try {
        run();
    } catch (error) {
        return error;
    }

    throw new Error('Nothing was thrown.');
}

describe('waiting for imports', () => {
    it('takes the status from an answer that is only a word', async () => {
        const { api, client } = mockClient();
        api.reply('finished');

        expect(await new SubscriberImporter(client).waitUntilDone(['i1'])).toEqual({
            i1: { status: 'finished' },
        });
    });

    it('hands the stop signal of the caller to each look at the import', async () => {
        const signals: (AbortSignal | null | undefined)[] = [];
        const api = new MockApi().reply({ status: 'finished' }).reply({ status: 'finished' });
        const client = new Newsman({
            token: TOKEN,
            fetch: (url, init) => {
                signals.push(init.signal);

                return api.fetch(url, init);
            },
        });
        const importer = new SubscriberImporter(client);
        const controller = new AbortController();

        await importer.waitUntilDone(['i1'], { signal: controller.signal });
        controller.abort(new Error('stopped'));
        const error = await thrownBy(() =>
            importer.waitUntilDone(['i2'], { signal: controller.signal }),
        );

        expect(error.message).toBe('stopped');
        expect(signals).toHaveLength(1);
    });
});

describe('the reason of a send that failed', () => {
    it('is the one of the bounce, not of an earlier event of the same message', async () => {
        const sendId = 'd28a6e4a-f0e7-11f1-b74a-f779be742060';
        const at = 1796501388;
        const { api, client } = mockClient();
        api.reply([
            {
                action: 'bounce',
                timestamp: at + 5,
                data: { send_id: sendId, meta: { bounce_error_message: 'mailbox full' } },
            },
            {
                action: 'send',
                timestamp: at + 1,
                data: { send_id: sendId, meta: { reason: 'not a failure' } },
            },
        ]);

        const status = await new TransactionalMailer(client, {
            listId: 9,
            accountId: 'acc1',
        }).status(sendId, 'john@example.org');

        expect(status.isBounced).toBe(true);
        expect(status.reason).toBe('mailbox full');
    });
});

describe('an OAuth client that is printed or logged', () => {
    it('never shows the client secret', () => {
        const client = new OAuthClient({
            clientId: 'myapp',
            clientSecret: 's3cret-value',
            redirectUri: 'https://myapp.example/newsman/callback',
        });

        const printed = JSON.stringify(client);

        expect(printed).not.toContain('s3cret-value');
        expect(JSON.parse(printed)).toMatchObject({ clientId: 'myapp', clientSecret: '***' });
    });

    it('shows that a public client has no secret', () => {
        const client = new OAuthClient({
            clientId: 'myapp',
            redirectUri: 'https://myapp.example/newsman/callback',
        });

        expect(JSON.parse(JSON.stringify(client)).clientSecret).toBeNull();
    });
});

describe('paging', () => {
    it('reads the items of an answer keyed by id, and of nothing else', async () => {
        const { api, client } = mockClient();
        api.reply({ 11: { id: 11 }, 12: { id: 12 } }).reply('not a list');

        const items: unknown[] = [];
        for await (const item of client.paginate<unknown>(
            'subscriber.search',
            { list_id: 1000, keywords: '', status: 'subscribed' },
            { pageSize: 2 },
        )) {
            items.push(item);
        }

        expect(items).toEqual([{ id: 11 }, { id: 12 }]);
        expect(api.requests).toHaveLength(2);
    });

    it('starts from the first page when the given start is not a number', async () => {
        for (const start of [true, {}, 'abc']) {
            const { api, client } = mockClient();
            api.reply([]);

            for await (const item of client.paginate<unknown>('subscriber.search', {
                list_id: 1000,
                keywords: '',
                status: 'subscribed',
                start,
            })) {
                throw new Error(`unexpected item ${String(item)}`);
            }

            expect(api.lastRequest?.params.start).toBe('0');
        }
    });
});

describe('order sync input', () => {
    it('refuses what is not an order, with its own message', async () => {
        const { client } = mockClient();
        const sync = new OrderSync(client);

        for (const order of [null, 'A1', 12, [1]]) {
            const error = await thrownBy(() => sync.saveOrder(1000, order as never));
            expect(isNewsmanError(error, 'InvalidArgumentError')).toBe(true);
            expect(error.message).toBe('The order must be an Order or an object.');
        }
    });
});

describe('webhook events', () => {
    it('skips what is not an event and keeps the others', () => {
        const events = webhookEventsFromForm({
            newsman_events: JSON.stringify([
                null,
                'open',
                ['open'],
                { type: '' },
                { type: 'open', data: ['not', 'an', 'object'] },
                { type: 'click', data: { send_id: 77, url: 'https://example.org' } },
                { type: 'bounce', data: { send_id: { nested: true } } },
            ]),
        });

        expect(events.map((event) => event.type)).toEqual(['open', 'click', 'bounce']);
        expect(events[0]?.data).toEqual({});
        expect(events[1]?.sendId).toBe('77');
        expect(events[2]?.sendId).toBe('');
    });
});

describe('a product of the tracking script', () => {
    it('must be an object with an id', () => {
        const script = new TrackingScript('1-2-3-4');

        for (const product of [null, 'p1', ['p1'], {}, { id: '' }]) {
            expect(() => script.viewProduct(product as never)).toThrow('A product needs an id.');
        }
        expect(() => script.viewProduct({ id: 23, name: 'Shirt' })).not.toThrow();
    });
});

describe('small things that must stay as they are', () => {
    it('isPlainObject is false for null, text and class instances', async () => {
        const { isPlainObject } = await import('../../src/util.ts');

        expect(isPlainObject(null)).toBe(false);
        expect(isPlainObject('text')).toBe(false);
        expect(isPlainObject(new Date())).toBe(false);
        expect(isPlainObject([])).toBe(false);
        expect(isPlainObject({ a: 1 })).toBe(true);
    });

    it('the tracking script asks for the ecommerce part for a cart event alone', async () => {
        const { TrackingScript } = await import('../../src/index.ts');
        const id = '12345-1234-000000000000000000000000-0123456789abcdef0123456789abcdef';

        for (const script of [
            new TrackingScript(id).addToCart({ id: 'S-003' }),
            new TrackingScript(id).removeFromCart({ id: 'S-003' }),
        ]) {
            expect(script.renderJs()).toContain('_nzm.run("require", "ec");');
        }
        expect(new TrackingScript(id).renderJs()).not.toContain('_nzm.run("require", "ec");');
    });

    it('the rate limiter still counts, after a wait, the calls that stay inside the window', async () => {
        const { InMemoryRateLimiter } = await import('../../src/index.ts');
        let now = 0;
        const waits: number[] = [];
        // segment.all: 20 calls a minute; a tenth of it is 2.
        const limiter = new InMemoryRateLimiter({
            share: 0.1,
            now: () => now,
            sleep: (milliseconds) => {
                waits.push(milliseconds);
                now += milliseconds;

                return Promise.resolve();
            },
        });

        await limiter.acquire('segment.all'); // at 0
        now = 30_000;
        await limiter.acquire('segment.all'); // at 30 s
        now = 31_000;
        await limiter.acquire('segment.all'); // waits for the first to leave: 29 s
        await limiter.acquire('segment.all'); // waits for the second to leave: 30 s

        expect(waits).toEqual([29_000, 30_000]);
    });
});

describe('more things that must stay as they are', () => {
    it('a subscribe event is a subscription, an unsubscribe is not', () => {
        const events = webhookEventsFromForm({
            newsman_events: JSON.stringify([
                { type: 'subscribe', data: { email: 'a@example.org' } },
                { type: 'subscribe_confirm', data: { email: 'b@example.org' } },
                { type: 'unsub', data: { email: 'c@example.org' } },
            ]),
        });

        expect(events.map((event) => event.isSubscribe)).toEqual([true, true, false]);
    });

    it('a timeout or a retry delay that is not a real number is refused', () => {
        for (const timeout of [Number.NaN, Number.POSITIVE_INFINITY]) {
            expect(() => new Newsman(TOKEN, { timeout })).toThrow('must be greater than zero');
        }
        for (const retryDelay of [Number.NaN, Number.POSITIVE_INFINITY]) {
            expect(() => new Newsman(TOKEN, { retryDelay })).toThrow(
                'The retry delay cannot be negative.',
            );
        }
    });

    it('an order of a class of your own is read through its toJSON()', async () => {
        const { api, client } = mockClient();
        api.reply('purchase-1');
        class ShopOrder {
            toJSON(): Record<string, unknown> {
                return {
                    order_no: 'A-7',
                    email: 'john@example.org',
                    products: [{ id: 23, quantity: 1, price: 10 }],
                    total: 10,
                    currency: 'EUR',
                };
            }
        }
        const order = new ShopOrder();

        await new OrderSync(client).saveOrder(1000, order);

        expect(JSON.stringify(api.lastRequest?.params)).toContain('A-7');
    });

    it('a start given as a text of digits is where paging starts', async () => {
        const { api, client } = mockClient();
        api.reply([]);

        for await (const item of client.paginate<unknown>('subscriber.search', {
            list_id: 1000,
            keywords: '',
            status: 'subscribed',
            start: '40',
        })) {
            throw new Error(`unexpected item ${String(item)}`);
        }

        expect(api.lastRequest?.params.start).toBe('40');
    });
});
