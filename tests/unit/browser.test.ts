import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initTracker } from '../../src/browser.ts';

const ID = '12345-1234-000000000000000000000000-0123456789abcdef0123456789abcdef';

/** A stand-in for the parts of a browser the helper touches. */
function browser(options: { cookie?: string; existingScript?: boolean } = {}) {
    const inserted: Record<string, unknown>[] = [];
    const storage = new Map<string, string>();
    const scope = globalThis as Record<string, unknown>;
    scope.document = {
        cookie: options.cookie ?? '',
        createElement: () => {
            const attributes: Record<string, string> = {};

            return {
                attributes,
                setAttribute: (name: string, value: string) => (attributes[name] = value),
            };
        },
        getElementsByTagName: () => [
            {
                parentNode: {
                    insertBefore: (node: Record<string, unknown>) => inserted.push(node),
                },
            },
        ],
        querySelector: () => (options.existingScript === true || inserted.length > 0 ? {} : null),
    };
    scope.localStorage = {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => void storage.set(key, value),
    };

    return {
        inserted,
        storage,
        queue: () => [...(scope._nzm as unknown[])],
        /** What NewsMAN's script does when it loads: replaces the queue with its own object and replays it. */
        loadRealTracker() {
            const calls: unknown[][] = [];
            const queued = [...(scope._nzm as unknown[][])];
            const real = {
                calls,
                stats: { requests: [] as string[] },
                onPurchase: undefined as undefined | (() => void),
                identify: (...values: unknown[]) => void calls.push(['identify', ...values]),
                track: (...values: unknown[]) => void calls.push(['track', ...values]),
                run: (...values: unknown[]) => void calls.push(['run', ...values]),
            };
            scope._nzm = real;
            for (const [method, ...values] of queued) {
                (real as unknown as Record<string, (...given: unknown[]) => void>)[
                    method as string
                ]?.(...values);
            }

            return real;
        },
    };
}

beforeEach(() => {
    vi.useFakeTimers();
});
afterEach(() => {
    vi.useRealTimers();
    for (const name of ['document', 'localStorage', '_nzm', '_nzm_config']) {
        delete (globalThis as Record<string, unknown>)[name];
    }
});

describe('the browser tracker', () => {
    it('does nothing on the server', () => {
        const tracker = initTracker({ remarketingId: ID });

        tracker.pageview();
        tracker.identify({ email: 'a@example.org' });
        expect(tracker.purchase({ id: 1 }, [{ id: 1 }])).toBe(false);
        expect((globalThis as Record<string, unknown>)._nzm).toBeUndefined();
    });

    it('loads the script of NewsMAN once, with the remarketing id', () => {
        const page = browser();
        initTracker({
            remarketingId: ID,
            currency: 'RON',
            config: { no_tracking: 1 },
            nonce: 'n0nce',
        });
        initTracker({ remarketingId: ID });

        expect(page.inserted).toHaveLength(1);
        expect(page.inserted[0]).toMatchObject({
            async: true,
            src: 'https://t.newsmanapp.com/jt/t.js',
            attributes: { 'data-site-id': ID, nonce: 'n0nce' },
        });
        expect(
            ((globalThis as Record<string, unknown>)._nzm_config as Record<string, unknown>)
                .no_tracking,
        ).toBe(1);
        expect(page.queue()).toEqual([['run', 'set', 'currencyCode', 'RON']]);
    });

    it('does not load the script again when the server already printed it', () => {
        const page = browser({ existingScript: true });
        initTracker({ remarketingId: ID }).pageview();

        expect(page.inserted).toHaveLength(0);
        expect(page.queue()).toEqual([['run', 'send', 'pageview']]);
    });

    it('loads the script from another host', () => {
        const page = browser();
        initTracker({ remarketingId: ID, scriptHost: 'https://t.shop.example/nzm/' });

        expect(page.inserted[0]?.src).toBe('https://t.shop.example/nzm/jt/t.js');
        expect(() =>
            initTracker({ remarketingId: ID, scriptHost: 'http://t.shop.example' }),
        ).toThrow(TypeError);
        expect(() => initTracker({ remarketingId: 'nope' })).toThrow(TypeError);
    });

    it('queues the commands in order, asking for the ecommerce part once', () => {
        const page = browser();
        const tracker = initTracker({ remarketingId: ID });
        tracker.identify({ email: 'a@example.org', first_name: 'Ana' });
        tracker.viewProduct({ id: 'S-003', name: 'Jacket' });
        tracker.addToCart({ id: 'S-003', quantity: 1 });
        tracker.removeFromCart({ id: 'S-003', quantity: 1 });
        tracker.viewList([{ id: 1 }, { id: 2 }]);
        tracker.track('wishlist_add', { product: 'S-003' });
        tracker.setCurrency('EUR');

        expect(page.queue()).toEqual([
            ['identify', { email: 'a@example.org', first_name: 'Ana' }],
            ['run', 'require', 'ec'],
            ['run', 'ec:addProduct', { id: 'S-003', name: 'Jacket' }],
            ['run', 'ec:setAction', 'detail'],
            ['run', 'send', 'pageview'],
            ['run', 'ec:addProduct', { id: 'S-003', quantity: 1 }],
            ['run', 'ec:setAction', 'add'],
            ['run', 'send', 'event', 'UX', 'click', 'add to cart'],
            ['run', 'ec:addProduct', { id: 'S-003', quantity: 1 }],
            ['run', 'ec:setAction', 'remove'],
            ['run', 'send', 'event', 'UX', 'click', 'remove from cart'],
            ['run', 'ec:addImpression', { id: 1 }],
            ['run', 'ec:addImpression', { id: 2 }],
            ['run', 'send', 'pageview'],
            ['track', 'wishlist_add', { product: 'S-003' }],
            ['run', 'set', 'currencyCode', 'EUR'],
        ]);
        expect(() => tracker.viewProduct({ name: 'x' } as never)).toThrow('A product needs an id.');
    });

    /** The command of a queued call: "set" of ['run', 'set', 'currencyCode', 'RON']. */
    const kind = (command: unknown): unknown => (command as unknown[])[1];

    it('sets the currency again before every send, because the script forgets it after one', () => {
        const page = browser();
        const tracker = initTracker({ remarketingId: ID, currency: 'RON' });
        tracker.pageview();
        tracker.viewProduct({ id: 1 });
        tracker.addToCart({ id: 1 });
        tracker.track('wishlist_add');
        tracker.run('send', 'event', 'UX', 'click', 'own');
        tracker.setCurrency('EUR');
        tracker.setCurrency('EUR');
        tracker.removeFromCart({ id: 1 });
        tracker.run('ec:setAction', 'checkout');

        expect(page.queue()).toEqual([
            ['run', 'set', 'currencyCode', 'RON'],
            ['run', 'send', 'pageview'],
            ['run', 'require', 'ec'],
            ['run', 'ec:addProduct', { id: 1 }],
            ['run', 'ec:setAction', 'detail'],
            ['run', 'set', 'currencyCode', 'RON'],
            ['run', 'send', 'pageview'],
            ['run', 'ec:addProduct', { id: 1 }],
            ['run', 'ec:setAction', 'add'],
            ['run', 'set', 'currencyCode', 'RON'],
            ['run', 'send', 'event', 'UX', 'click', 'add to cart'],
            ['track', 'wishlist_add', {}],
            ['run', 'set', 'currencyCode', 'RON'],
            ['run', 'send', 'event', 'UX', 'click', 'own'],
            ['run', 'set', 'currencyCode', 'EUR'],
            ['run', 'ec:addProduct', { id: 1 }],
            ['run', 'ec:setAction', 'remove'],
            ['run', 'send', 'event', 'UX', 'click', 'remove from cart'],
            ['run', 'ec:setAction', 'checkout'],
        ]);
    });

    it('sends a purchase in the currency of the order, then goes back to its own', () => {
        const page = browser();
        const tracker = initTracker({ remarketingId: ID, currency: 'RON' });
        tracker.pageview();
        const order = { id: 'A-1', revenue: '10', currency: 'EUR' };
        tracker.purchase(order, [{ id: 1 }]);
        tracker.pageview();
        tracker.purchase({ id: 'A-2', revenue: '10', currency: 'RON' }, [{ id: 1 }]);
        tracker.purchase({ id: 'A-3', revenue: '10' }, [{ id: 1 }]);

        expect(
            page.queue().filter((command) => kind(command) === 'set' || kind(command) === 'send'),
        ).toEqual([
            ['run', 'set', 'currencyCode', 'RON'],
            ['run', 'send', 'pageview'],
            ['run', 'set', 'currencyCode', 'EUR'],
            ['run', 'send', 'pageview'],
            ['run', 'set', 'currencyCode', 'RON'],
            ['run', 'send', 'pageview'],
            ['run', 'set', 'currencyCode', 'RON'],
            ['run', 'send', 'pageview'],
            ['run', 'set', 'currencyCode', 'RON'],
            ['run', 'send', 'pageview'],
        ]);
    });

    it('sets no currency when none was given', () => {
        const page = browser();
        const tracker = initTracker({ remarketingId: ID });
        tracker.pageview();
        tracker.setCurrency('');
        tracker.addToCart({ id: 1 });

        expect(page.queue().some((command) => kind(command) === 'set')).toBe(false);
    });

    it('talks to the real tracker once it replaced the queue, also through a function kept from before', () => {
        const page = browser();
        const tracker = initTracker({ remarketingId: ID });
        const keptRun = (
            (globalThis as Record<string, unknown>)._nzm as { run: (...values: unknown[]) => void }
        ).run;
        tracker.pageview();
        const real = page.loadRealTracker();

        tracker.track('later');
        keptRun('send', 'event');

        expect(real.calls).toEqual([
            ['run', 'send', 'pageview'],
            ['track', 'later', {}],
            ['run', 'send', 'event'],
        ]);
    });
});

describe('a purchase in the browser', () => {
    const order = { id: '1042', revenue: '89.97' };
    const products = [{ id: 23, quantity: 3, price: '24.99' }];
    const buyer = { email: 'john@example.org', first_name: 'John' };
    const purchaseCommands = [
        ['run', 'require', 'ec'],
        ['run', 'ec:addProduct', products[0]],
        ['run', 'ec:setAction', 'purchase', order],
        ['run', 'send', 'pageview'],
    ];

    it('is sent at once when no buyer is given', () => {
        const page = browser();

        expect(initTracker({ remarketingId: ID }).purchase(order, products)).toBe(true);
        expect(page.queue()).toEqual(purchaseCommands);
    });

    it('is sent at once, after the identify, for a visitor the tracker already knows', () => {
        const page = browser({ cookie: 'a=1; _nzm_id_12345-1234=abc:1' });
        initTracker({ remarketingId: ID }).purchase(order, products, { buyer });

        expect(page.queue()).toEqual([['identify', buyer], ...purchaseCommands]);
    });

    it('waits for the identify of a visitor the tracker does not know yet, and is sent once', () => {
        const page = browser();
        initTracker({ remarketingId: ID }).purchase(order, products, { buyer });

        expect(page.queue()).toHaveLength(1);
        const [method, person, skip, callback] = page.queue()[0] as [
            string,
            unknown,
            unknown,
            () => void,
        ];
        expect([method, person, skip]).toEqual(['identify', buyer, undefined]);

        callback();
        expect(page.queue().slice(1)).toEqual(purchaseCommands);

        vi.advanceTimersByTime(6000);
        callback();
        expect(page.queue()).toHaveLength(5);
    });

    it('is sent after five seconds when the identify never answers', () => {
        const page = browser();
        initTracker({ remarketingId: ID }).purchase(order, products, { buyer });

        vi.advanceTimersByTime(4999);
        expect(page.queue()).toHaveLength(1);
        vi.advanceTimersByTime(1);
        expect(page.queue().slice(1)).toEqual(purchaseCommands);
    });

    it('is remembered only once the tracker confirmed it, and then not sent again on a reload', () => {
        const page = browser();
        const tracker = initTracker({ remarketingId: ID });
        tracker.purchase(order, products);
        const real = page.loadRealTracker();
        const before = vi.fn();
        real.onPurchase = before;
        vi.advanceTimersByTime(100);

        // Confirmed for another order, and this one still waiting in the retry queue: not marked.
        real.stats.requests.push('https://t.newsmanapp.com/c?p%5Bpa%5D=purchase&p%5Bti%5D=9999');
        real.onPurchase?.();
        expect(page.storage.has('newsman_purchases_sent')).toBe(false);

        real.stats.requests.push(
            'https://t.newsmanapp.com/c?p%5Bpa%5D=purchase&p%5Bti%5D=1042&x=1',
        );
        page.storage.set(
            'nzm_retry',
            JSON.stringify([{ url: 'https://t.newsmanapp.com/c?p[pa]=purchase&p[ti]=1042' }]),
        );
        real.onPurchase?.();
        expect(page.storage.has('newsman_purchases_sent')).toBe(false);

        page.storage.set('nzm_retry', '[]');
        real.onPurchase?.();
        expect(Object.keys(JSON.parse(page.storage.get('newsman_purchases_sent') ?? '{}'))).toEqual(
            ['1042'],
        );
        expect(before).toHaveBeenCalledTimes(3);

        // The reload: only the identify and the page view.
        real.calls.length = 0;
        expect(tracker.purchase(order, products, { buyer })).toBe(false);
        expect(real.calls).toEqual([
            ['identify', buyer],
            ['run', 'send', 'pageview'],
        ]);
    });

    it('is sent although the storage of the browser cannot be used', () => {
        const page = browser();
        (globalThis as Record<string, unknown>).localStorage = {
            getItem: () => {
                throw new Error('denied');
            },
            setItem: () => {
                throw new Error('denied');
            },
        };

        expect(initTracker({ remarketingId: ID }).purchase(order, products)).toBe(true);
        expect(page.queue()).toEqual(purchaseCommands);
    });

    it('needs an order id and a product', () => {
        browser();
        const tracker = initTracker({ remarketingId: ID });

        expect(() => tracker.purchase({} as never, products)).toThrow(
            'The purchase needs the order id.',
        );
        expect(() => tracker.purchase(order, [])).toThrow(
            'The purchase needs at least one product.',
        );
    });

    it('keeps the last fifty orders it sent, and forgets the older ones', () => {
        const page = browser();
        const old: Record<string, number> = {};
        for (let number = 1; number <= 55; number++) {
            old[`old-${number}`] = number;
        }
        page.storage.set('newsman_purchases_sent', JSON.stringify(old));
        initTracker({ remarketingId: ID }).purchase(order, products);
        const real = page.loadRealTracker();
        vi.advanceTimersByTime(100);

        real.stats.requests.push('https://t.newsmanapp.com/c?p[pa]=purchase&p[ti]=1042');
        real.onPurchase?.();

        const kept = Object.keys(JSON.parse(page.storage.get('newsman_purchases_sent') ?? '{}'));
        expect(kept).toHaveLength(50);
        expect(kept).toContain('1042');
        expect(kept).toContain('old-55');
        expect(kept).toContain('old-7');
        expect(kept).not.toContain('old-6');
    });

    it('does not remember the order when the retry queue of the tracker cannot be read', () => {
        const page = browser();
        initTracker({ remarketingId: ID }).purchase(order, products);
        const real = page.loadRealTracker();
        vi.advanceTimersByTime(100);
        real.stats.requests.push('https://t.newsmanapp.com/c?p[pa]=purchase&p[ti]=1042');

        page.storage.set('nzm_retry', '{"not":"a list"}');
        real.onPurchase?.();
        expect(page.storage.has('newsman_purchases_sent')).toBe(false);

        page.storage.set('nzm_retry', 'not JSON at all');
        real.onPurchase?.();
        expect(page.storage.has('newsman_purchases_sent')).toBe(false);
    });
});

describe('a page without any script element', () => {
    it('gets the script of NewsMAN in its head', () => {
        browser();
        const appended: Record<string, unknown>[] = [];
        const page = (globalThis as Record<string, unknown>).document as Record<string, unknown>;
        page.getElementsByTagName = () => [];
        page.querySelector = () => null;
        page.head = { appendChild: (node: Record<string, unknown>) => appended.push(node) };

        initTracker({ remarketingId: ID });

        expect(appended).toHaveLength(1);
        expect(appended[0]).toMatchObject({ src: 'https://t.newsmanapp.com/jt/t.js' });
        expect((appended[0]?.attributes as Record<string, string>).nonce).toBeUndefined();
    });
});

describe('odd pages and odd values', () => {
    const order = { id: '1042', revenue: '94.97' };
    const products = [{ id: '23', name: 'Elkton Jacket', price: '24.99', quantity: 3 }];
    const scope = globalThis as Record<string, unknown>;

    it('stays silent when the tracker object of the page lacks a method', () => {
        browser();
        const tracker = initTracker({ remarketingId: ID });
        scope._nzm = { run: 'not a function' };

        expect(() => {
            tracker.pageview();
            tracker.identify({ email: 'john@example.org' });
            tracker.track('wishlist', {});
        }).not.toThrow();
    });

    it('names the missing id for a product that is not an object', () => {
        browser();
        const tracker = initTracker({ remarketingId: ID });

        expect(() => tracker.viewProduct(null as never)).toThrow('A product needs an id.');
        expect(() => tracker.addToCart('S-003' as never)).toThrow('A product needs an id.');
        expect(() => tracker.addToCart({ id: '' })).toThrow('A product needs an id.');
    });

    it('loads the script from the host the tracker options name (js_prefix)', () => {
        const page = browser();
        initTracker({ remarketingId: ID, config: { js_prefix: 'https://cdn.shop.example' } });

        expect(page.inserted[0]?.src).toBe('https://cdn.shop.example/jt/t.js');
    });

    it('falls back to the usual host for an empty js_prefix, and sets no empty nonce', () => {
        const page = browser();
        initTracker({ remarketingId: ID, config: { js_prefix: '' }, nonce: '' });

        expect(page.inserted[0]?.src).toBe('https://t.newsmanapp.com/jt/t.js');
        expect(page.inserted[0]?.attributes).toEqual({ 'data-site-id': ID });
    });

    it('sets no nonce when none is given', () => {
        const page = browser();
        initTracker({ remarketingId: ID });

        expect(page.inserted[0]?.attributes).toEqual({ 'data-site-id': ID });
    });

    it('sends the purchase when the remembered orders are not an object', () => {
        for (const stored of ['null', '5', '"text"']) {
            const page = browser();
            page.storage.set('newsman_purchases_sent', stored);

            expect(initTracker({ remarketingId: ID }).purchase(order, products)).toBe(true);
            delete scope._nzm;
        }
    });

    it('remembers the order while other requests wait in the retry queue, not while its own does', () => {
        const page = browser();
        initTracker({ remarketingId: ID }).purchase(order, products);
        const real = page.loadRealTracker();
        vi.advanceTimersByTime(100);
        real.stats.requests.push('https://t.newsmanapp.com/c?p[pa]=purchase&p[ti]=1042');

        // The purchase itself still waits to be sent again: not delivered.
        page.storage.set(
            'nzm_retry',
            JSON.stringify([{ url: 'https://t.newsmanapp.com/c?p[pa]=purchase&p[ti]=1042' }]),
        );
        real.onPurchase?.();
        expect(page.storage.has('newsman_purchases_sent')).toBe(false);

        // An entry that cannot be read: not taken for delivered.
        page.storage.set('nzm_retry', JSON.stringify([{ no: 'url' }]));
        real.onPurchase?.();
        expect(page.storage.has('newsman_purchases_sent')).toBe(false);

        // Another request waits, the purchase went through.
        page.storage.set(
            'nzm_retry',
            JSON.stringify([{ url: 'https://t.newsmanapp.com/c?t=pageview' }]),
        );
        real.onPurchase?.();
        expect(Object.keys(JSON.parse(page.storage.get('newsman_purchases_sent') ?? '{}'))).toEqual(
            ['1042'],
        );
    });

    it('stops waiting for the script of NewsMAN after a minute', () => {
        browser();
        initTracker({ remarketingId: ID }).purchase(order, products);

        // The script never loads: the look every 100 ms ends after 600 tries.
        vi.advanceTimersByTime(59_000);
        expect(vi.getTimerCount()).toBeGreaterThan(0);
        vi.advanceTimersByTime(5_000);
        expect(vi.getTimerCount()).toBe(0);
    });
});
