import { describe, expect, it } from 'vitest';
import { InvalidArgumentError, Newsman, paging } from '../../src/index.ts';
import { collect, mockClient, thrownBy, TOKEN } from './helpers.ts';

/**
 * Stands in for a NewsMAN history operation that pages with "before_timestamp": it holds
 * entries, newest first, and answers a request with the first "count" entries before the cursor.
 */
class HistoryServer {
    readonly queries: Record<string, string>[] = [];
    #entries: { stored: number; entry: { email: string; timestamp: number | string } }[] = [];
    readonly #inclusive: boolean;
    readonly #ignoresTheCursor: boolean;

    /**
     * @param inclusive        "before" also returns the entries at the cursor itself
     * @param ignoresTheCursor A broken server: always the newest entries
     */
    constructor(inclusive = false, ignoresTheCursor = false) {
        this.#inclusive = inclusive;
        this.#ignoresTheCursor = ignoresTheCursor;
    }

    /**
     * @param shown  The timestamp the entry carries in the answer
     * @param stored The moment the server compares with, when it has more digits
     */
    add(name: string, shown: number | string, stored?: number): void {
        this.#entries.push({
            stored: stored ?? Number(shown),
            entry: { email: name, timestamp: shown },
        });
        this.#entries.sort((a, b) => b.stored - a.stored);
    }

    client(): Newsman {
        return new Newsman(TOKEN, {
            fetch: (url) => {
                const query = Object.fromEntries(new URL(url).searchParams.entries());
                this.queries.push(query);
                const count = Number(query.count ?? 100);
                const before =
                    query.before_timestamp === undefined ? 0 : Number(query.before_timestamp);

                const page: unknown[] = [];
                for (const row of this.#entries) {
                    if (!this.#ignoresTheCursor && before > 0) {
                        if (this.#inclusive ? row.stored > before : row.stored >= before) {
                            continue;
                        }
                    }
                    page.push(row.entry);
                    if (page.length >= count) {
                        break;
                    }
                }

                return Promise.resolve(new Response(JSON.stringify(page)));
            },
        });
    }
}

/**
 * Stands in for list.subscribersHistory as the real API answers:
 * - a page holds one entry less than the count asked for;
 * - a whole number other than 0 as cursor is answered with nothing;
 * - the decimals of the cursor are read as a number of 1/10000 s ("5.777" is taken as 5.0777);
 * - the cut is 1/10000 s earlier than the cursor, on a time with more digits than the entry shows.
 */
class ListHistoryServer {
    readonly queries: Record<string, string>[] = [];
    #entries: { stored: number; entry: { email: string; timestamp: number } }[] = [];

    /** @param stored The moment the server keeps, in microseconds; the entry shows four decimals */
    add(name: string, stored: number): void {
        this.#entries.push({
            stored,
            entry: { email: name, timestamp: Math.round(stored * 1e4) / 1e4 },
        });
        this.#entries.sort((a, b) => b.stored - a.stored);
    }

    get emails(): string[] {
        return this.#entries.map((row) => row.entry.email);
    }

    client(): Newsman {
        return new Newsman(TOKEN, {
            fetch: (url) => {
                const query = Object.fromEntries(new URL(url).searchParams.entries());
                this.queries.push(query);
                const count = Number(query.count);
                const text = String(Number(query.before_timestamp ?? 0));
                const [seconds = '0', decimals] = text.split('.');
                let rows = this.#entries;
                if (text !== '0') {
                    const cut =
                        decimals === undefined
                            ? Number.NEGATIVE_INFINITY
                            : Number(seconds) + Number(decimals) / 1e4 - 0.0001;
                    rows = rows.filter((row) => row.stored < cut);
                }

                return Promise.resolve(
                    new Response(JSON.stringify(rows.slice(0, count - 1).map((row) => row.entry))),
                );
            },
        });
    }
}

const emailsOf = (items: unknown[]): string[] =>
    items.map((item) => (item as { email: string }).email);
const serverKinds = [
    ['before means older than', false],
    ['before includes the moment itself', true],
] as const;

describe('paging by page number and by offset', () => {
    it('reads every page and sends the start and the size', async () => {
        const { api, client } = mockClient();
        api.reply([{ r: 1 }, { r: 2 }])
            .reply([{ r: 3 }, { r: 4 }])
            .reply([{ r: 5 }]);

        const got = await collect(
            client.paginate(
                'subscriber.search',
                { list_id: 1, keywords: '', status: 'subscribed' },
                { pageSize: 2 },
            ),
        );

        expect(got).toEqual([{ r: 1 }, { r: 2 }, { r: 3 }, { r: 4 }, { r: 5 }]);
        expect(api.requests.map((request) => [request.params.start, request.params.limit])).toEqual(
            [
                ['0', '2'],
                ['1', '2'],
                ['2', '2'],
            ],
        );
    });

    it('stops on an empty page', async () => {
        const { api, client } = mockClient();
        api.reply([{ r: 1 }, { r: 2 }]).reply([]);

        expect(
            await collect(client.paginate('subscriber.search', { list_id: 1 }, { pageSize: 2 })),
        ).toHaveLength(2);
        expect(api.requests).toHaveLength(2);
    });

    it('starts at page 1 where the API counts from 1, and where the caller says', async () => {
        const { api, client } = mockClient();
        api.reply([]).reply([]);
        await collect(client.paginate('coupons.getCouponCodes', { list_id: 1, coupon_id: 'c' }));
        const first = api.lastRequest?.params.start;
        await collect(client.paginate('subscriber.search', { list_id: 1, start: 7 }));

        expect(first).toBe('1');
        expect(api.lastRequest?.params.start).toBe('7');
    });

    it('advances an offset by the page size', async () => {
        const { api, client } = mockClient();
        api.reply([{ r: 1 }, { r: 2 }]).reply([{ r: 3 }]);
        await collect(
            client.paginate('feeds.getFeedProducts', { list_id: 1, feed_id: 2 }, { pageSize: 2 }),
        );

        expect(api.requests.map((request) => request.params.start)).toEqual(['0', '2']);
    });

    it('reads the items from a key of the answer', async () => {
        const { api, client } = mockClient();
        api.reply({ records: [{ r: 1 }, { r: 2 }], total: 3 }).reply({ records: [{ r: 3 }] });

        const got = await collect(
            client.paginate('whatsapp.listCatalogProducts', { list_id: 1 }, { pageSize: 2 }),
        );

        expect(got).toEqual([{ r: 1 }, { r: 2 }, { r: 3 }]);
        expect(api.requests[1]?.params.offset).toBe('2');
    });

    it('refuses an operation that is not paged, and a page size out of range, before any call', async () => {
        const { api, client } = mockClient();

        expect(() => client.paginate('list.all')).toThrow(InvalidArgumentError);
        expect(() => client.paginate('subscriber.search', {}, { pageSize: 5000 })).toThrow(
            InvalidArgumentError,
        );
        expect(() =>
            client.paginate('transactional.accountHistory', { list_id: 1 }, { pageSize: 49 }),
        ).toThrow(/between 50 and 10000/);
        expect(api.requests).toHaveLength(0);
        expect(paging.describe('transactional.emailHistory')?.min_size).toBe(50);
        expect(paging.describe('subscriber.search')?.min_size).toBe(1);
    });

    it('sends nothing until it is iterated', () => {
        const { api, client } = mockClient();
        client.paginate('subscriber.search', { list_id: 1 });

        expect(api.requests).toHaveLength(0);
    });

    it('stops when the caller stops the call', async () => {
        const { api, client } = mockClient();
        api.reply([{ r: 1 }, { r: 2 }]);
        const controller = new AbortController();
        const pages = client.paginate(
            'subscriber.search',
            { list_id: 1 },
            { pageSize: 2, signal: controller.signal },
        );

        const error = await thrownBy(async () => {
            for await (const item of pages) {
                expect(item).toBeDefined();
                controller.abort(new Error('stop'));
            }
        });

        expect(error.message).toBe('stop');
        expect(api.requests).toHaveLength(1);
    });
});

describe('paging by "before this time"', () => {
    it('reads every page, asking from a little after the last timestamp', async () => {
        const { api, client } = mockClient();
        api.reply([{ timestamp: 30.5 }, { timestamp: 20.25 }])
            .reply([{ timestamp: 10.0 }])
            .reply([]);

        expect(
            await collect(
                client.paginate('list.subscribersHistory', { list_id: 1 }, { pageSize: 2 }),
            ),
        ).toHaveLength(3);
        expect(api.requests[0]?.params.before_timestamp).toBe('0');
        // Two steps of 1/10000 s after the last entry: one step gives that entry only some of
        // the time on the real API.
        expect(api.requests[1]?.params.before_timestamp).toBe('20.2502');
        // A page one short of the size is a full page on the real API: the walk asks once more.
        expect(api.requests).toHaveLength(3);
    });

    it.each([4, 7, 10, 50])(
        'reads the history of a list whole as the real API answers it, by pages of %i',
        async (pageSize) => {
            const server = new ListHistoryServer();
            // A steady run of moments, the same every time: some a few microseconds apart, some
            // a second apart, many whose fourth decimal is 0.
            let seed = 7;
            const next = (): number =>
                (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
            let moment = 1796734200;
            for (let n = 0; n < 160; n++) {
                const kind = next();
                moment -=
                    kind < 0.3 ? 0.00003 : kind < 0.6 ? 0.0001 : kind < 0.8 ? 0.001 : next() * 2;
                server.add(`e${n}`, n % 9 === 0 ? Math.round(moment * 1e3) / 1e3 : moment);
            }

            const emails = emailsOf(
                await collect(
                    server
                        .client()
                        .paginate('list.subscribersHistory', { list_id: 1 }, { pageSize }),
                ),
            );

            expect(emails).toEqual(server.emails);
            for (const query of server.queries.slice(1)) {
                // Never a whole number, never a fourth decimal of 0.
                expect(query.before_timestamp).toMatch(/^\d+\.\d{3}[1-9]$/);
            }
        },
    );

    it('stops when a history of a list is answered with the same page again and again', async () => {
        const { api, client } = mockClient();
        const page = [{ timestamp: 30.5001 }, { timestamp: 30.5001 }, { timestamp: 30.5001 }];
        for (let n = 0; n < 8; n++) {
            api.reply(page);
        }

        expect(
            await collect(
                client.paginate('list.subscribersHistory', { list_id: 1 }, { pageSize: 4 }),
            ),
        ).toHaveLength(3);
        // Nothing new in the second page: the third asks for twice as many, and comes short.
        expect(
            api.requests.map((request) => [request.params.before_timestamp, request.params.count]),
        ).toEqual([
            ['0', '4'],
            ['30.5003', '4'],
            ['30.5003', '8'],
        ]);
    });

    it('leaves the cursor out of the first call where it is optional', async () => {
        const { api, client } = mockClient();
        api.reply([]);
        await collect(
            client.paginate(
                'transactional.emailHistory',
                { list_id: 1, email: 'a@x.ro' },
                { pageSize: 50 },
            ),
        );

        expect(api.requests[0]?.params).not.toHaveProperty('before_timestamp');
        expect(api.requests[0]?.params.count).toBe('50');
    });

    it('starts where the caller says', async () => {
        const { api, client } = mockClient();
        api.reply([]);
        await collect(
            client.paginate(
                'transactional.emailHistory',
                { list_id: 1, email: 'a@x.ro', before_timestamp: 1700000000 },
                { pageSize: 50 },
            ),
        );

        expect(api.requests[0]?.params.before_timestamp).toBe('1700000000');
    });

    it.each(serverKinds)(
        'neither loses nor repeats entries that share a timestamp (%s)',
        async (_name, inclusive) => {
            // 120 entries, 40 in each of three seconds, read 50 at a time: every page ends inside a second.
            const server = new HistoryServer(inclusive);
            for (const second of [1700000003, 1700000002, 1700000001]) {
                for (let n = 0; n < 40; n++) {
                    server.add(`${second}-${n}`, second);
                }
            }

            const emails = emailsOf(
                await collect(
                    server
                        .client()
                        .paginate('list.subscribersHistory', { list_id: 1 }, { pageSize: 50 }),
                ),
            );

            expect(emails).toHaveLength(120);
            expect(new Set(emails).size).toBe(120);
            expect(server.queries.length).toBeLessThanOrEqual(6);
        },
    );

    it.each(serverKinds)('reads all microtime entries (%s)', async (_name, inclusive) => {
        const server = new HistoryServer(inclusive);
        for (let n = 0; n < 95; n++) {
            // Two entries share every other timestamp.
            server.add(
                `e${n}`,
                Math.round((1563894796.9118 - Math.floor(n / 2) * 0.0003) * 1e4) / 1e4,
            );
        }

        const emails = emailsOf(
            await collect(
                server
                    .client()
                    .paginate('list.subscribersHistory', { list_id: 1 }, { pageSize: 10 }),
            ),
        );

        expect(emails).toHaveLength(95);
        expect(new Set(emails).size).toBe(95);
    });

    it('loses nothing when the server compares with more digits than it shows', async () => {
        const server = new HistoryServer();
        server.add('newest', 1563894797.5, 1563894797.5);
        server.add('a', 1563894796.9118, 1563894796.911849);
        server.add('b', 1563894796.9118, 1563894796.911841);
        server.add('oldest', 1563894790.25, 1563894790.25);

        const emails = emailsOf(
            await collect(
                server
                    .client()
                    .paginate('list.subscribersHistory', { list_id: 1 }, { pageSize: 2 }),
            ),
        );

        expect(emails).toEqual(['newest', 'a', 'b', 'oldest']);
    });

    it.each(serverKinds)(
        'hands over both of two entries alike in every field (%s)',
        async (_name, inclusive) => {
            const server = new HistoryServer(inclusive);
            server.add('newest', 1700000003);
            server.add('twin', 1700000002);
            server.add('twin', 1700000002);
            server.add('oldest', 1700000001);

            const emails = emailsOf(
                await collect(
                    server
                        .client()
                        .paginate('list.subscribersHistory', { list_id: 1 }, { pageSize: 2 }),
                ),
            );

            expect(emails).toEqual(['newest', 'twin', 'twin', 'oldest']);
        },
    );

    it('cannot loop for ever on a server that ignores the cursor', async () => {
        const server = new HistoryServer(false, true);
        for (const second of [30, 20, 10]) {
            server.add(`e${second}`, second);
        }

        const got = await collect(
            server.client().paginate('list.subscribersHistory', { list_id: 1 }, { pageSize: 2 }),
        );

        expect(got).toHaveLength(2);
        expect(server.queries.length).toBeLessThanOrEqual(3);
    });

    it.each(serverKinds)(
        'goes on to older entries past more entries with one timestamp than a page holds (%s)',
        async (_name, inclusive) => {
            const server = new HistoryServer(inclusive);
            for (let n = 0; n < 5; n++) {
                server.add(`same${n}`, 1700000002);
            }
            server.add('older', 1700000001);

            const emails = emailsOf(
                await collect(
                    server
                        .client()
                        .paginate('list.subscribersHistory', { list_id: 1 }, { pageSize: 2 }),
                ),
            );

            expect(emails).toContain('older');
            expect(new Set(emails).size).toBe(emails.length);
            expect(server.queries.length).toBeLessThanOrEqual(6);
        },
    );

    it('steps past a moment that holds more entries than the largest page, and then stops', async () => {
        const { api, client } = mockClient();
        // 5000 is the largest page of this operation; the real API then answers 4999 entries.
        const page = Array.from({ length: 4999 }, () => ({ timestamp: 30.5002 }));
        for (let n = 0; n < 8; n++) {
            api.reply(page);
        }

        expect(
            await collect(
                client.paginate('list.subscribersHistory', { list_id: 1 }, { pageSize: 5000 }),
            ),
        ).toHaveLength(4999);
        // The same page every time: two steps after the moment, one step, the moment, one before.
        expect(api.requests.map((request) => request.params.before_timestamp)).toEqual([
            '0',
            '30.5004',
            '30.5003',
            '30.5002',
            '30.5001',
        ]);
    });

    it('asks with a cursor of four decimals, whatever the arithmetic leaves behind', async () => {
        // 1563894796.9118 + 0.0001 is 1563894796.9118998 in floating point. Two steps after it
        // is ...9120, whose last decimal is 0 and would be read as ...0912: one more step.
        const { api, client } = mockClient();
        api.reply([{ timestamp: 1563894797.5 }, { timestamp: 1563894796.9118 }]).reply([]);
        await collect(client.paginate('list.subscribersHistory', { list_id: 1 }, { pageSize: 2 }));

        expect(api.requests[1]?.params.before_timestamp).toBe('1563894796.9121');

        // A moment that fills pages: five entries of one timestamp, by pages of two.
        const server = new HistoryServer(true);
        for (let n = 0; n < 5; n++) {
            server.add(`same${n}`, 5.3333);
        }
        server.add('older', 5.1);
        const emails = emailsOf(
            await collect(
                server
                    .client()
                    .paginate('list.subscribersHistory', { list_id: 1 }, { pageSize: 2 }),
            ),
        );

        expect(emails).toContain('older');
        // The five entries of one moment do not fit a page of two: the walk asks for four, then
        // for eight, from the same cursor.
        expect(server.queries.map((query) => [query.before_timestamp, query.count])).toEqual([
            ['0', '2'],
            ['5.3335', '2'],
            ['5.3335', '4'],
            ['5.3335', '8'],
        ]);
    });

    it('reads the transactional history whole when a page ends between two entries of one second', async () => {
        // As the real API answers: whole seconds, "before" leaves out
        // the second itself, no cursor in the first call.
        const server = new HistoryServer();
        for (let n = 0; n < 130; n++) {
            // Entries 49 and 50, the last of the first page and the first of the second, share a second.
            server.add(`e${n}`, 1787000000 - (n === 50 ? 49 : n));
        }

        const emails = emailsOf(
            await collect(
                server
                    .client()
                    .paginate('transactional.accountHistory', { list_id: 1 }, { pageSize: 50 }),
            ),
        );

        expect(emails).toHaveLength(130);
        expect(new Set(emails).size).toBe(130);
        expect(server.queries[0]).not.toHaveProperty('before_timestamp');
        expect(server.queries[1]?.before_timestamp).toBe('1786999952');
    });
});
