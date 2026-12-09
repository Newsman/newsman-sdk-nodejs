/**
 * NewsMAN Remarketing in the browser, for pages that change without a reload (React, Vue,
 * Svelte, Next.js, Nuxt). It loads NewsMAN's tracking script and reports what the visitor does.
 *
 *     import { initTracker } from '@newsman/newsman-sdk/browser';
 *
 *     const tracker = initTracker({ remarketingId: '12345-1000-000000000000000000000000-abc...', currency: 'RON' });
 *     tracker.pageview();                                  // on every route change
 *     tracker.identify({ email: 'john@example.org' });     // after a login
 *     tracker.viewProduct({ id: 'S-003', name: 'Elkton Jacket', category: 'Jackets', price: '249' });
 *
 * This file holds no API key and makes no API call: the remarketing id is public. The API
 * client itself must never run in a browser.
 *
 * On the server (during server-side rendering) every function here does nothing.
 */

export const DEFAULT_SCRIPT_HOST = 'https://t.newsmanapp.com';

export interface TrackerOptions {
    /** The remarketing id of the list, "site-list-form-hash", from the NewsMAN account (Settings > Remarketing). */
    remarketingId: string;
    /** Loads the tracking script from another host (a first-party proxy of t.newsmanapp.com). */
    scriptHost?: string;
    /** The currency of the prices, for example "EUR". */
    currency?: string;
    /** Options of the tracker (_nzm_config), for example { no_tracking: 1 }. */
    config?: Record<string, unknown>;
    /** The nonce of the page's Content Security Policy, set on the script element. */
    nonce?: string;
}

export interface TrackerPerson {
    email: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
    [field: string]: unknown;
}

export type TrackerProduct = Record<string, unknown> & { id: number | string };
export type TrackerOrder = Record<string, unknown> & { id: number | string };

export interface PurchaseOptions {
    /**
     * The buyer. NewsMAN's script drops a purchase from a visitor it does not know yet, so give
     * the buyer whenever the page has it: the purchase is then sent once the visitor is known.
     */
    buyer?: TrackerPerson;
}

export interface Tracker {
    /** A page was viewed. Call it on every route change. */
    pageview(): void;
    /** Tells the tracker who the visitor is, after a login or once the email is known. */
    identify(person: TrackerPerson): void;
    /** Sets the currency of the prices that follow; it is sent with every hit from then on. */
    setCurrency(code: string): void;
    /** A product page was viewed. Sends the page view with it; do not call pageview() as well. */
    viewProduct(product: TrackerProduct): void;
    /** Products were shown in a list. Sends the page view with them; do not call pageview() as well. */
    viewList(products: readonly TrackerProduct[]): void;
    /** A product was added to the cart. */
    addToCart(product: TrackerProduct): void;
    /** A product was removed from the cart. */
    removeFromCart(product: TrackerProduct): void;
    /**
     * An order was placed. Call it on the page shown right after the purchase; it sends the page
     * view too. A reload of that page does not send the purchase again.
     *
     * @returns False when this browser already sent the purchase of this order
     */
    purchase(
        order: TrackerOrder,
        products: readonly TrackerProduct[],
        options?: PurchaseOptions,
    ): boolean;
    /** Reports a custom event with its properties. */
    track(event: string, properties?: Record<string, unknown>): void;
    /** Any other tracker command: _nzm.run(...). */
    run(...commandArguments: unknown[]): void;
}

interface Nzm {
    identify?: (...values: unknown[]) => void;
    track?: (...values: unknown[]) => void;
    run?: (...values: unknown[]) => void;
    push?: (...values: unknown[]) => number;
    onPurchase?: (...values: unknown[]) => unknown;
    stats?: { requests?: unknown[] };
}

interface BrowserScope {
    _nzm?: Nzm;
    _nzm_config?: Record<string, unknown>;
    document?: {
        cookie: string;
        createElement(
            name: string,
        ): Record<string, unknown> & { setAttribute(name: string, value: string): void };
        getElementsByTagName(
            name: string,
        ): ArrayLike<{ parentNode: { insertBefore(node: unknown, before: unknown): void } | null }>;
        querySelector(selector: string): unknown;
        head?: { appendChild(node: unknown): void };
    };
    localStorage?: {
        getItem(key: string): string | null;
        setItem(key: string, value: string): void;
    };
    setTimeout(handler: () => void, milliseconds: number): unknown;
}

const SENT_KEY = 'newsman_purchases_sent';
const NOTHING: Tracker = {
    pageview() {},
    identify() {},
    setCurrency() {},
    viewProduct() {},
    viewList() {},
    addToCart() {},
    removeFromCart() {},
    purchase: () => false,
    track() {},
    run() {},
};

/**
 * Loads NewsMAN's tracking script (once) and gives the functions that report to it. Calling it
 * again, with the same id, gives a tracker for the script already on the page.
 */
export function initTracker(options: TrackerOptions): Tracker {
    const scope = globalThis as unknown as BrowserScope;
    if (typeof scope.document !== 'object' || scope.document === null) {
        return NOTHING;
    }
    const remarketingId =
        typeof options?.remarketingId === 'string' ? options.remarketingId.trim() : '';
    if (!/^[A-Za-z0-9]+(-[A-Za-z0-9]+){3}$/.test(remarketingId)) {
        throw new TypeError(
            'The remarketing id must have four parts joined by dashes: site-list-form-hash.',
        );
    }
    const scriptHost = (options.scriptHost ?? DEFAULT_SCRIPT_HOST).replace(/\/+$/, '');
    if (!/^https:\/\/[A-Za-z0-9.-]+(:\d+)?(\/[A-Za-z0-9._~/-]*)?$/.test(scriptHost)) {
        throw new TypeError('The script host must be an https URL without a query string.');
    }

    load(scope, remarketingId, scriptHost, options);

    // NewsMAN's script replaces window._nzm when it loads: it is read again on every call.
    const call = (method: 'identify' | 'track' | 'run', values: unknown[]): void => {
        const nzm = scope._nzm;
        if (nzm !== undefined && typeof nzm[method] === 'function') {
            nzm[method](...values);
        }
    };
    const run = (...values: unknown[]): void => call('run', values);

    let ecommerce = false;
    const ec = (): void => {
        if (!ecommerce) {
            ecommerce = true;
            run('require', 'ec');
        }
    };
    const product = (item: TrackerProduct): TrackerProduct => {
        const id: unknown = typeof item === 'object' && item !== null ? item.id : undefined;
        if ((typeof id !== 'string' && typeof id !== 'number') || String(id) === '') {
            throw new TypeError('A product needs an id.');
        }

        return item;
    };

    // NewsMAN's script forgets the currency after every hit it sends: on a site that changes
    // pages without loading them (a single-page application) only the first hit would carry it.
    // So the currency is kept here and set again before each send.
    let currency = options.currency;
    // What the script holds now: nothing after a send.
    let currencyInScript: string | undefined;
    const applyCurrency = (code: string | undefined = currency): void => {
        if (code !== undefined && code !== '' && code !== currencyInScript) {
            run('set', 'currencyCode', code);
            currencyInScript = code;
        }
    };
    const send = (...values: unknown[]): void => {
        applyCurrency();
        run('send', ...values);
        currencyInScript = undefined;
    };
    const pageview = (): void => send('pageview');

    applyCurrency();

    return {
        pageview,
        identify(person) {
            call('identify', [person]);
        },
        setCurrency(code) {
            currency = code;
            applyCurrency();
        },
        viewProduct(item) {
            ec();
            run('ec:addProduct', product(item));
            run('ec:setAction', 'detail');
            pageview();
        },
        viewList(items) {
            ec();
            for (const item of items) {
                run('ec:addImpression', product(item));
            }
            pageview();
        },
        addToCart(item) {
            ec();
            run('ec:addProduct', product(item));
            run('ec:setAction', 'add');
            send('event', 'UX', 'click', 'add to cart');
        },
        removeFromCart(item) {
            ec();
            run('ec:addProduct', product(item));
            run('ec:setAction', 'remove');
            send('event', 'UX', 'click', 'remove from cart');
        },
        purchase(order, items, purchaseOptions = {}) {
            const orderId: unknown = order?.id;
            if (
                (typeof orderId !== 'string' && typeof orderId !== 'number') ||
                String(orderId) === ''
            ) {
                throw new TypeError('The purchase needs the order id.');
            }
            if (!Array.isArray(items) || items.length === 0) {
                throw new TypeError('The purchase needs at least one product.');
            }
            const checked = items.map((item) => product(item as TrackerProduct));
            const buyer = purchaseOptions.buyer;
            const id = String(orderId);

            if (sentOrders(scope)[id] !== undefined) {
                if (buyer !== undefined) {
                    call('identify', [buyer]);
                }
                pageview();

                return false;
            }

            // The currency of the order, when it has one, is the currency of this hit.
            const orderCurrency: unknown = order.currency;
            let queued = false;
            const sendPurchase = (): void => {
                if (queued) {
                    return;
                }
                queued = true;
                try {
                    watchDelivery(scope, id, 0);
                } catch {
                    // The purchase is sent whatever happens to the guard.
                }
                ec();
                for (const item of checked) {
                    run('ec:addProduct', item);
                }
                run('ec:setAction', 'purchase', order);
                if (typeof orderCurrency === 'string' && orderCurrency !== '') {
                    applyCurrency(orderCurrency);
                    run('send', 'pageview');
                    currencyInScript = undefined;
                } else {
                    pageview();
                }
            };

            // The tracker drops a purchase from a visitor without a tracking id, so a visitor not
            // identified yet sends it once identify has stored the id.
            if (buyer === undefined) {
                sendPurchase();
            } else if (/(?:^|;\s*)_nzm_id_[^=]*=[^;]/.test(scope.document?.cookie ?? '')) {
                call('identify', [buyer]);
                sendPurchase();
            } else {
                call('identify', [buyer, undefined, sendPurchase]);
                scope.setTimeout(sendPurchase, 5000);
            }

            return true;
        },
        track(event, properties = {}) {
            call('track', [event, properties]);
        },
        run(...values) {
            if (values[0] === 'send') {
                send(...values.slice(1));
            } else {
                run(...values);
            }
        },
    };
}

/** The loader NewsMAN documents: a queue under window._nzm, then the script itself. */
function load(
    scope: BrowserScope,
    remarketingId: string,
    scriptHost: string,
    options: TrackerOptions,
): void {
    const document = scope.document;
    if (document === undefined) {
        return;
    }
    scope._nzm_config = scope._nzm_config ?? ([] as unknown as Record<string, unknown>);
    for (const [name, value] of Object.entries(options.config ?? {})) {
        scope._nzm_config[name] = value;
    }

    const current: Nzm = scope._nzm ?? (scope._nzm = [] as unknown as Nzm);
    if (Array.isArray(current)) {
        const queue = current as Nzm;
        for (const method of ['identify', 'track', 'run'] as const) {
            if (typeof queue[method] !== 'function') {
                queue[method] = (...values: unknown[]): void => {
                    // Whatever window._nzm is by then: the queue, or NewsMAN's own object.
                    const now = scope._nzm;
                    if (now !== undefined && now !== queue && typeof now[method] === 'function') {
                        now[method](...values);
                    } else {
                        (queue as unknown as unknown[]).push([method, ...values]);
                    }
                };
            }
        }
    }

    // Already on the page: printed by the server, or by an earlier call.
    if (document.querySelector('script[data-site-id]') !== null) {
        return;
    }
    const script = document.createElement('script');
    script.async = true;
    const prefix = scope._nzm_config.js_prefix;
    script.src = (typeof prefix === 'string' && prefix !== '' ? prefix : scriptHost) + '/jt/t.js';
    script.setAttribute('data-site-id', remarketingId);
    if (options.nonce !== undefined && options.nonce !== '') {
        script.setAttribute('nonce', options.nonce);
    }
    const first = document.getElementsByTagName('script')[0];
    if (first?.parentNode) {
        first.parentNode.insertBefore(script, first);
    } else {
        document.head?.appendChild(script);
    }
}

/*
 * The delivery guard: remembers in localStorage the orders whose purchase NewsMAN received, so
 * a reload of the page shown after the purchase does not send it again.
 *
 * An order counts as received only after the tracker confirmed a purchase (_nzm.onPurchase,
 * called on an OK response) while the request for this order, issued on this page, is no longer
 * waiting in the tracker's own retry queue. Anything less (tracker blocked, request failed,
 * consent denied, storage unavailable) leaves the order unmarked and the purchase is sent again
 * on the next view: a failure may send a purchase twice, never lose it.
 */

function sentOrders(scope: BrowserScope): Record<string, number> {
    try {
        const sent: unknown = JSON.parse(scope.localStorage?.getItem(SENT_KEY) ?? '{}');

        return typeof sent === 'object' && sent !== null ? (sent as Record<string, number>) : {};
    } catch {
        return {};
    }
}

function isPurchaseOf(orderId: string, url: unknown): boolean {
    let text = String(url);
    for (let round = 0; round < 3; round++) {
        try {
            const decoded = decodeURIComponent(text);
            if (decoded === text) {
                break;
            }
            text = decoded;
        } catch {
            break;
        }
    }
    const id = orderId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    return text.includes('p[pa]=purchase') && new RegExp(`[?&]p\\[ti\\]=${id}(&|$)`).test(text);
}

function purchaseDelivered(scope: BrowserScope, orderId: string): boolean {
    const requests = scope._nzm?.stats?.requests;
    if (!Array.isArray(requests) || !requests.some((url) => isPurchaseOf(orderId, url))) {
        return false;
    }
    const pending: unknown = JSON.parse(scope.localStorage?.getItem('nzm_retry') ?? '[]');
    if (!Array.isArray(pending)) {
        return false;
    }

    return pending.every((entry: unknown) => {
        const url = (entry as { url?: unknown } | null)?.url;

        return typeof url === 'string' && !isPurchaseOf(orderId, url);
    });
}

function markSent(scope: BrowserScope, orderId: string): void {
    try {
        if (scope.localStorage === undefined || !purchaseDelivered(scope, orderId)) {
            return;
        }
        const sent = sentOrders(scope);
        sent[orderId] = Date.now();
        // The last fifty orders are enough.
        const ids = Object.keys(sent).sort((a, b) => (sent[b] ?? 0) - (sent[a] ?? 0));
        for (const id of ids.slice(50)) {
            delete sent[id];
        }
        scope.localStorage.setItem(SENT_KEY, JSON.stringify(sent));
    } catch {
        // Unmarked: the purchase is sent again on the next view.
    }
}

function watchDelivery(scope: BrowserScope, orderId: string, attempt: number): void {
    const nzm = scope._nzm;
    // Until NewsMAN's script loads, _nzm is the queue, which the script then replaces.
    if (nzm === undefined || Array.isArray(nzm)) {
        if (attempt < 600) {
            scope.setTimeout(() => watchDelivery(scope, orderId, attempt + 1), 100);
        }

        return;
    }
    const previous = nzm.onPurchase;
    nzm.onPurchase = function (this: unknown, ...values: unknown[]): unknown {
        markSent(scope, orderId);

        return typeof previous === 'function' ? previous.apply(this, values) : undefined;
    };
}
