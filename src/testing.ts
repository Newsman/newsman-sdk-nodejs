/**
 * Helpers for the tests of an application that uses the SDK. Nothing leaves the machine.
 *
 *     import { MockApi } from '@newsman/newsman-sdk/testing';
 *
 *     const api = new MockApi();
 *     api.reply([{ list_id: '1', list_name: 'Main', list_type: 'newsletter' }]);
 *     const newsman = api.client();
 *
 *     await newsman.list.all();
 *     expect(api.lastRequest?.operation).toBe('list.all');
 */

import { Newsman } from './client.ts';
import type { FetchLike, NewsmanOptions } from './config.ts';

/** One request the client made. */
export interface RecordedRequest {
    method: string;
    url: string;
    /** The operation id worked out from the URL, for example "list.all". */
    operation: string;
    /** Header name (lower case) => value. */
    headers: Record<string, string>;
    /** The JSON body of a POST; undefined for a GET. */
    body: string | undefined;
    /**
     * The parameters as the server would read them: the decoded JSON body of a POST, or the
     * query string of a GET with every value still text.
     */
    params: Record<string, unknown>;
}

type Queued =
    | { kind: 'response'; status: number; body: string; headers: Record<string, string> }
    | { kind: 'failure'; error: Error }
    | { kind: 'handler'; handler: (request: RecordedRequest) => unknown };

/** Stands in for the NewsMAN API: answers with queued responses and records what was sent. */
export class MockApi {
    /** Every request sent, oldest first. */
    readonly requests: RecordedRequest[] = [];
    readonly #queue: Queued[] = [];
    #fallback: ((request: RecordedRequest) => unknown) | null = null;

    /** Queues a successful answer: HTTP 200 with the JSON-encoded result. */
    reply(result: unknown): this {
        return this.replyRaw(200, JSON.stringify(result === undefined ? null : result));
    }

    /** Queues an API error, the way NewsMAN returns it: HTTP 400 with the error envelope. */
    replyError(code: number, message: string, status = 400): this {
        return this.replyRaw(status, JSON.stringify({ err: true, message, code }));
    }

    /** Queues a CSV answer. */
    replyCsv(text: string): this {
        return this.replyRaw(200, text, { 'content-type': 'text/csv;charset=UTF-8' });
    }

    /** Queues a raw HTTP response. */
    replyRaw(
        status: number,
        body: string,
        headers: Record<string, string> = { 'content-type': 'application/json' },
    ): this {
        this.#queue.push({ kind: 'response', status, body, headers });

        return this;
    }

    /**
     * Queues a network failure: the call throws a TransportError.
     *
     * @param code The reason as Node names it. "ECONNREFUSED" and "ENOTFOUND" mean nothing was
     *             sent; "UND_ERR_SOCKET" means the connection broke after the request left.
     */
    fail(code = 'UND_ERR_SOCKET', message = 'other side closed'): this {
        const cause = Object.assign(new Error(message), { code });
        this.#queue.push({ kind: 'failure', error: new TypeError('fetch failed', { cause }) });

        return this;
    }

    /** Queues a function that works out the result of the next request. */
    replyWith(handler: (request: RecordedRequest) => unknown): this {
        this.#queue.push({ kind: 'handler', handler });

        return this;
    }

    /** Answers every request for which nothing is queued. Without it such a request throws. */
    always(handler: (request: RecordedRequest) => unknown): this {
        this.#fallback = handler;

        return this;
    }

    /** The last request sent, or undefined when nothing was sent. */
    get lastRequest(): RecordedRequest | undefined {
        return this.requests[this.requests.length - 1];
    }

    /** How many queued responses were not used yet. */
    get queued(): number {
        return this.#queue.length;
    }

    /** Pass it as the `fetch` option of a client. */
    readonly fetch: FetchLike = (url, init) => {
        const request = record(url, init);
        this.requests.push(request);
        init.signal?.throwIfAborted();

        const next = this.#queue.shift();
        if (next === undefined) {
            if (this.#fallback !== null) {
                return Promise.resolve(json(this.#fallback(request)));
            }

            return Promise.reject(
                new Error(`MockApi has no queued response left for the request to ${url}.`),
            );
        }
        if (next.kind === 'failure') {
            return Promise.reject(next.error);
        }
        if (next.kind === 'handler') {
            return Promise.resolve(json(next.handler(request)));
        }

        return Promise.resolve(
            new Response(next.body, { status: next.status, headers: next.headers }),
        );
    };

    /** A client that talks to this mock, with no retries delay. */
    client(options: Omit<NewsmanOptions, 'fetch'> = {}): Newsman {
        return new Newsman({
            token: '1-testkey',
            sleep: () => Promise.resolve(),
            ...options,
            fetch: this.fetch,
        });
    }
}

function json(result: unknown): Response {
    return new Response(JSON.stringify(result === undefined ? null : result), {
        status: 200,
        headers: { 'content-type': 'application/json' },
    });
}

function record(url: string, init: RequestInit): RecordedRequest {
    const parsed = new URL(url);
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries((init.headers ?? {}) as Record<string, string>)) {
        headers[name.toLowerCase()] = value;
    }

    const body = typeof init.body === 'string' ? init.body : undefined;
    let params: Record<string, unknown> = {};
    if (body !== undefined) {
        try {
            const decoded: unknown = JSON.parse(body);
            if (typeof decoded === 'object' && decoded !== null && !Array.isArray(decoded)) {
                params = decoded as Record<string, unknown>;
            }
        } catch {
            // Not JSON: no parameters.
        }
    } else {
        params = Object.fromEntries(parsed.searchParams.entries());
    }

    const segments = parsed.pathname.split('/').filter((segment) => segment !== '');
    const method = (segments.pop() ?? '').replace(/\.csv$/, '');
    const namespace = segments.pop() ?? '';

    return {
        method: (init.method ?? 'GET').toUpperCase(),
        url,
        operation: `${namespace}.${method}`,
        headers,
        body,
        params,
    };
}
