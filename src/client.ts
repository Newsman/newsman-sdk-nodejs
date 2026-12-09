import {
    Config,
    type FetchLike,
    type Logger,
    type LogLevel,
    type NewsmanOptions,
} from './config.ts';
import { protectText, toJsonBody, toQueryString } from './encoding.ts';
import {
    ApiError,
    InvalidArgumentError,
    InvalidResponseError,
    NewsmanError,
    RateLimitError,
    ServerError,
    TransportError,
    apiErrorFromEnvelope,
} from './errors.ts';
import {
    createApis,
    type ApiCaller,
    type Apis,
    type OperationId,
    type OperationMap,
    type RequestOptions,
} from './generated/api.ts';
import { operations } from './operations.ts';
import { paginate, type PaginateOptions } from './pagination.ts';
import { elapsedClock } from './util.ts';

/**
 * A GET operation whose query string would be longer than this many characters is sent as POST
 * with a JSON body, which NewsMAN accepts for every GET operation.
 */
export const MAX_QUERY_STRING_LENGTH = 4096;

/** Milliseconds NewsMAN refuses an account after its rate limit was hit, plus a margin. */
const RATE_LIMIT_WAIT = 61_000;

/** Reasons a connection could not be made at all, as the runtimes name them: nothing was sent. */
const CONNECTION_FAILED = new Set([
    'ENOTFOUND',
    'EAI_AGAIN',
    'ECONNREFUSED',
    'EHOSTUNREACH',
    'ENETUNREACH',
    'EHOSTDOWN',
    'UND_ERR_CONNECT_TIMEOUT',
    'ConnectionRefused',
    'FailedToOpenSocket',
]);

type Format = 'json' | 'csv';

interface PreparedRequest {
    method: 'GET' | 'POST';
    url: string;
    headers: Record<string, string>;
    body?: string;
}

interface ReceivedResponse {
    status: number;
    contentType: string;
    body: string;
}

/** The arguments after the operation id: the parameters are needed only when one is required. */
/** One item of an answer that is a list; unknown for any other answer. */
type ItemOf<Result> = Result extends readonly (infer Item)[] ? Item : unknown;

type CallArguments<Params> =
    Record<string, never> extends Params
        ? [params?: Params, options?: RequestOptions]
        : [params: Params, options?: RequestOptions];

// The generated namespaces (newsman.list, newsman.subscriber, ...) are added in the constructor.
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging, @typescript-eslint/no-empty-object-type
export interface Newsman extends Apis {}

/**
 * The NewsMAN API V2 client.
 *
 *     const newsman = new Newsman('<user_id>-<api_key>');
 *     const lists = await newsman.list.all();
 *     const count = await newsman.call('list.count', { list_id: 1000 });
 */
// eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging
export class Newsman implements ApiCaller {
    /** The checked settings of this client. */
    readonly config: Config;
    readonly #fetch: FetchLike;
    readonly #logger: Logger | null;
    readonly #sleep: ((milliseconds: number) => Promise<void>) | null;

    /**
     * @param token The authorization token from Account > API: "<user_id>-<api_key>"
     */
    constructor(token: string, options?: Omit<NewsmanOptions, 'token' | 'userId' | 'apiKey'>);
    constructor(options: NewsmanOptions);
    constructor(tokenOrOptions: string | NewsmanOptions, more: NewsmanOptions = {}) {
        const options: NewsmanOptions =
            typeof tokenOrOptions === 'string'
                ? { ...more, token: tokenOrOptions }
                : (tokenOrOptions ?? {});

        if (options.dangerouslyAllowBrowser !== true && isBrowser()) {
            throw new InvalidArgumentError(
                'The NewsMAN API client must not run in a browser: the API key would be readable by ' +
                    'every visitor. Call the API from your server.',
            );
        }

        this.config = new Config(options);

        const fetchFunction =
            options.fetch ?? (globalThis as { fetch?: FetchLike }).fetch?.bind(globalThis);
        if (typeof fetchFunction !== 'function') {
            throw new InvalidArgumentError(
                'This JavaScript runtime has no fetch(). Pass one in the "fetch" option.',
            );
        }
        if (options.logger !== undefined && typeof options.logger !== 'function') {
            throw new InvalidArgumentError(
                'The logger must be a function (level, message, context) => void.',
            );
        }

        this.#fetch = fetchFunction;
        this.#logger = options.logger ?? null;
        this.#sleep = options.sleep ?? null;

        Object.assign(this, createApis(this));
    }

    /**
     * Calls one API operation and returns its decoded result.
     *
     * The HTTP verb is the one NewsMAN documents for the operation: GET with the parameters in
     * the query string, or POST with a JSON body. An operation the SDK does not know yet is sent
     * as POST. A parameter whose value is null is sent; one whose value is undefined is not. A
     * parameter NewsMAN requires but accepts as null is sent as null when it is left out.
     *
     * @param operation The operation id, "namespace.method", for example "list.all"
     * @param params    Parameter name => value, with the names of the API
     *
     * @throws {ApiError}             When NewsMAN refuses the call (see its subclasses)
     * @throws {TransportError}       When no HTTP response was received
     * @throws {InvalidResponseError} When the response is not one the API documents
     * @throws {InvalidArgumentError} When the operation id or the parameters cannot be sent
     */
    call<Id extends OperationId>(
        operation: Id,
        ...rest: CallArguments<OperationMap[Id]['params']>
    ): Promise<OperationMap[Id]['result']>;
    call(operation: string, params?: object, options?: RequestOptions): Promise<unknown>;
    call(operation: string, params: object = {}, options: RequestOptions = {}): Promise<unknown> {
        return this.#execute(operation, params, 'json', options);
    }

    /**
     * Calls one API operation with the CSV output format and returns the CSV text.
     *
     * Only a few operations support it (automation.stats, list.subscribersEvolution,
     * newsletter.all); the others answer with error code 405.
     */
    async callCsv(
        operation: string,
        params: object = {},
        options: RequestOptions = {},
    ): Promise<string> {
        const result = await this.#execute(operation, params, 'csv', options);

        return typeof result === 'string' ? result : '';
    }

    /**
     * Walks through all the results of a paged operation, one item at a time, fetching the pages
     * as they are needed.
     *
     *     for await (const subscriber of newsman.paginate('subscriber.search', {
     *         list_id: 1000, keywords: '', status: 'subscribed',
     *     })) { ... }
     *
     * The paging parameters (start, limit, count, before_timestamp and the like) are set by the
     * SDK; pass the other parameters of the operation.
     *
     * The items have the type of the operation's answer where the SDK knows it (a
     * `SubscriberSearchResult` for 'subscriber.search'); for the others give it yourself:
     * `newsman.paginate<MyItem>(...)`.
     *
     * @param operation One of the paged operations (see `paging.operations()`)
     * @param params    The parameters of the operation, without the paging ones
     *
     * @throws {InvalidArgumentError} When the operation is not a paged one
     * @throws {NewsmanError}         When a call fails, while iterating
     */
    paginate<Id extends OperationId>(
        operation: Id,
        params?: object,
        options?: PaginateOptions,
    ): AsyncGenerator<ItemOf<OperationMap[Id]['result']>, void, undefined>;
    paginate<Item = unknown>(
        operation: string,
        params?: object,
        options?: PaginateOptions,
    ): AsyncGenerator<Item, void, undefined>;
    paginate(
        operation: string,
        params: object = {},
        options: PaginateOptions = {},
    ): AsyncGenerator<unknown, void, undefined> {
        return paginate<unknown>(this, operation, params, options);
    }

    async #execute(
        operation: string,
        params: object,
        format: Format,
        options: RequestOptions,
    ): Promise<unknown> {
        const request = this.#buildRequest(operation, params, format);
        const limiter = this.config.rateLimiter;
        let retries = 0;
        let waitedOnRateLimit = false;

        for (;;) {
            options.signal?.throwIfAborted();
            if (limiter !== null) {
                await limiter.acquire(operation);
            }

            try {
                return await this.#attempt(operation, request, format, options);
            } catch (error) {
                if (!(error instanceof NewsmanError)) {
                    throw error;
                }

                let delay: number | null = null;
                if (error instanceof RateLimitError) {
                    if (!waitedOnRateLimit && this.config.waitOnRateLimit && !error.isMethodLimit) {
                        waitedOnRateLimit = true;
                        delay = RATE_LIMIT_WAIT;
                    }
                } else if (retries < this.config.maxRetries && isRetryable(operation, error)) {
                    delay = this.config.retryDelay * 2 ** retries;
                    delay += delay * Math.random() * 0.25;
                    retries++;
                }

                if (delay === null) {
                    throw error;
                }

                this.#log(
                    'info',
                    `NewsMAN API call ${operation} is tried again in ${Math.round(delay)} ms`,
                    { operation, delay_ms: Math.round(delay), retry: retries },
                );
                await this.#wait(delay, options.signal);
            }
        }
    }

    async #attempt(
        operation: string,
        request: PreparedRequest,
        format: Format,
        options: RequestOptions,
    ): Promise<unknown> {
        const startedAt = elapsedClock();
        const context: Record<string, unknown> = { operation, http_method: request.method };
        const elapsed = () => ({ duration_ms: Math.round(elapsedClock() - startedAt) });

        let response: ReceivedResponse;
        try {
            response = await this.#send(request, options);
        } catch (error) {
            if (error instanceof TransportError) {
                this.#log(
                    'error',
                    `NewsMAN API call ${operation} got no response: ${error.message}`,
                    {
                        ...context,
                        error: error.message,
                        ...elapsed(),
                    },
                );
            }

            throw error;
        }

        context.http_status = response.status;

        let result: unknown;
        try {
            result =
                format === 'csv'
                    ? readCsvResponse(operation, response)
                    : decodeResponse(operation, response);
        } catch (error) {
            if (error instanceof ApiError) {
                this.#log(
                    'warn',
                    `NewsMAN API call ${operation} failed with code ${error.code}: ${error.message}`,
                    { ...context, error_code: error.code, error: error.message, ...elapsed() },
                );
            } else if (error instanceof NewsmanError) {
                this.#log(
                    'error',
                    `NewsMAN API call ${operation} returned an unexpected response: ${error.message}`,
                    { ...context, error: error.message, ...elapsed() },
                );
            }

            throw error;
        }

        this.#log('debug', `NewsMAN API call ${operation} succeeded`, { ...context, ...elapsed() });

        return result;
    }

    #buildRequest(operation: string, input: object, format: Format): PreparedRequest {
        const match = /^([a-z][a-z0-9]*)\.([A-Za-z][A-Za-z0-9_]*)$/.exec(operation);
        if (match === null) {
            throw new InvalidArgumentError(
                'The operation must be "namespace.method", for example "subscriber.saveSubscribe".',
            );
        }
        if (input === null || typeof input !== 'object' || Array.isArray(input)) {
            throw new InvalidArgumentError(
                `The parameters of ${operation} must be an object of parameter name => value.`,
            );
        }

        let params: Record<string, unknown> = {};
        for (const [name, value] of Object.entries(input)) {
            if (name === '') {
                throw new InvalidArgumentError(
                    `The parameters of ${operation} must be an object of parameter name => value.`,
                );
            }
            if (value !== undefined) {
                params[name] = value;
            }
        }

        // NewsMAN requires some parameters even when they are null.
        const types = operations.paramTypes(operation);
        for (const name of operations.requiredParams(operation)) {
            if (!(name in params) && (types[name] ?? '').split('|').includes('null')) {
                params[name] = null;
            }
        }

        if (this.config.textProtection) {
            params = protectText(params, types);
        }

        const url = `${this.config.endpoint}${match[1]}/${match[2]}${format === 'csv' ? '.csv' : ''}`;
        const headers: Record<string, string> = {
            Authorization: `Bearer ${this.config.token}`,
            Accept: format === 'csv' ? 'text/csv, application/json' : 'application/json',
            'User-Agent': this.config.userAgent,
        };

        if (operations.httpMethod(operation) === 'GET') {
            const query = toQueryString(params);
            if (query.length <= MAX_QUERY_STRING_LENGTH) {
                return { method: 'GET', url: query === '' ? url : `${url}?${query}`, headers };
            }
        }

        return {
            method: 'POST',
            url,
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: toJsonBody(params),
        };
    }

    async #send(request: PreparedRequest, options: RequestOptions): Promise<ReceivedResponse> {
        const timeout = options.timeout ?? this.config.timeout;
        const signal = options.signal;
        const controller = new AbortController();
        let timedOut = false;
        const timer = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, timeout);
        const onAbort = (): void => controller.abort(signal?.reason);
        signal?.addEventListener('abort', onAbort, { once: true });

        try {
            signal?.throwIfAborted();
            // A redirect is never followed: it must not carry the token to another host.
            const response = await this.#fetch(request.url, {
                method: request.method,
                headers: request.headers,
                body: request.body,
                redirect: 'manual',
                signal: controller.signal,
            });

            return {
                status: response.status,
                contentType: response.headers.get('content-type') ?? '',
                body: await response.text(),
            };
        } catch (error) {
            if (signal?.aborted === true) {
                // The caller stopped the call: hand back the reason they gave.
                throw signal.reason ?? error;
            }

            const host = hostOf(request.url);
            if (timedOut) {
                throw new TransportError(
                    `The request to ${host} failed: no answer within ${timeout} ms.`,
                    { code: 'TIMEOUT', timedOut: true, cause: error },
                );
            }

            throw toTransportError(error, host);
        } finally {
            clearTimeout(timer);
            signal?.removeEventListener('abort', onAbort);
        }
    }

    /** Waits between two tries; ends at once, with the reason, when the caller stops the call. */
    async #wait(milliseconds: number, signal: AbortSignal | undefined): Promise<void> {
        if (this.#sleep !== null) {
            await this.#sleep(milliseconds);
            signal?.throwIfAborted();

            return;
        }

        await new Promise<void>((resolve, reject) => {
            const onAbort = (): void => {
                clearTimeout(timer);
                reject(signal?.reason as Error);
            };
            const timer = setTimeout(() => {
                signal?.removeEventListener('abort', onAbort);
                resolve();
            }, milliseconds);
            signal?.addEventListener('abort', onAbort, { once: true });
        });
    }

    /** The log context never holds the token, the parameters or the response body. */
    #log(level: LogLevel, message: string, context: Record<string, unknown>): void {
        if (this.#logger === null) {
            return;
        }

        try {
            this.#logger(level, message, context);
        } catch {
            // A failing logger must never break an API call.
        }
    }
}

/** A failure is tried again only when repeating the call cannot do a thing twice. */
function isRetryable(operation: string, error: NewsmanError): boolean {
    const isRead = operations.isRead(operation);

    if (error instanceof TransportError) {
        return isRead || error.connectionFailed;
    }
    if (error instanceof ServerError) {
        return isRead;
    }
    if (error instanceof InvalidResponseError) {
        return isRead && error.status >= 500;
    }

    return false;
}

function decodeResponse(operation: string, response: ReceivedResponse): unknown {
    let data: unknown;
    try {
        data = JSON.parse(response.body);
    } catch {
        throw new InvalidResponseError(
            `NewsMAN answered ${operation} with HTTP ${response.status} and a body that is not JSON.`,
            operation,
            response.status,
            response.body,
        );
    }

    throwIfErrorEnvelope(operation, response.status, data);

    if (response.status !== 200) {
        throw new InvalidResponseError(
            `NewsMAN answered ${operation} with HTTP ${response.status} and no error envelope.`,
            operation,
            response.status,
            response.body,
        );
    }

    return data;
}

/** A CSV call answers HTTP 200 with the file; errors still come as the JSON envelope. */
function readCsvResponse(operation: string, response: ReceivedResponse): string {
    if (response.status === 200 && !response.contentType.toLowerCase().includes('json')) {
        return response.body;
    }

    let data: unknown = null;
    try {
        data = JSON.parse(response.body);
    } catch {
        // Not JSON either: reported below.
    }
    throwIfErrorEnvelope(operation, response.status, data);

    throw new InvalidResponseError(
        `NewsMAN answered ${operation} with HTTP ${response.status} and no CSV.`,
        operation,
        response.status,
        response.body,
    );
}

function throwIfErrorEnvelope(operation: string, status: number, data: unknown): void {
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
        return;
    }
    const { err, code, message } = data as { err?: unknown; code?: unknown; message?: unknown };
    const isScalar = (value: unknown): value is string | number | boolean =>
        ['string', 'number', 'boolean'].includes(typeof value);

    if (err === true && isScalar(code) && isScalar(message)) {
        const number = Number.parseInt(String(code), 10);

        throw apiErrorFromEnvelope(
            String(message),
            Number.isNaN(number) ? 0 : number,
            operation,
            status,
        );
    }
}

function toTransportError(error: unknown, host: string): TransportError {
    type Details = { message?: unknown; code?: unknown } | null | undefined;
    const outer = error as (Details & { cause?: Details }) | null;
    const cause = outer?.cause;
    const code =
        [cause?.code, outer?.code].find((value): value is string => typeof value === 'string') ??
        '';
    const reason =
        [cause?.message, outer?.message].find(
            (value): value is string => typeof value === 'string' && value !== '',
        ) ?? 'no response';

    return new TransportError(
        `The request to ${host} failed: ${reason}${code === '' ? '' : ` (${code})`}.`,
        { code, connectionFailed: CONNECTION_FAILED.has(code), cause: error },
    );
}

function hostOf(url: string): string {
    try {
        return new URL(url).host;
    } catch {
        return 'the API';
    }
}

function isBrowser(): boolean {
    const scope = globalThis as { window?: { document?: unknown }; document?: unknown };

    return (
        typeof scope.window === 'object' &&
        scope.window !== null &&
        typeof scope.window.document === 'object' &&
        scope.window.document !== null
    );
}
