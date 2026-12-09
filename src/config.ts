import { InvalidArgumentError } from './errors.ts';
import type { RateLimiter } from './rate-limit.ts';
import { VERSION } from './version.ts';

/** The level of a log entry. */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Receives what the client has to say about a call. The context never holds the token, the
 * parameters or the answer.
 *
 *     const newsman = new Newsman(token, { logger: (level, message, context) => console[level](message, context) });
 */
export type Logger = (level: LogLevel, message: string, context: Record<string, unknown>) => void;

/** A function with the signature of the standard `fetch`. */
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

/** Settings of a client. Only the token (or the user id and the API key) is needed. */
export interface NewsmanOptions {
    /** The authorization token from Account > API: "<user_id>-<api_key>". */
    token?: string;
    /** The numeric user id of the account; used with `apiKey` in place of `token`. */
    userId?: string | number;
    /** The API key of the account; used with `userId` in place of `token`. */
    apiKey?: string;
    /**
     * The API base URL, for example the "api_endpoint" value an OAuth exchange returned. It must
     * use https; plain http is accepted for a loopback host only.
     */
    endpoint?: string;
    /** How long one HTTP call may take, in milliseconds. Default 30000. */
    timeout?: number;
    /** Name and version of the calling application, added to the User-Agent: "MyShop/2.1". */
    userAgentSuffix?: string;
    /**
     * Protects text values NewsMAN would turn into a number, a boolean or null. On by default.
     *
     * NewsMAN passes every scalar parameter through a JSON decode step: sent as they are, the
     * last name "1e3" is stored as 1000 and the name "null" as nothing. With the protection on,
     * such a value is sent in a form that survives the step, for the parameters the API types
     * as text only.
     */
    textProtection?: boolean;
    /**
     * How many times a failed call is tried again. Default 2; 0 switches retries off.
     *
     * Only failures that are safe to repeat are retried: for an operation that reads, a network
     * failure, NewsMAN's internal error (code 500) or a 5xx answer; for an operation that writes,
     * only a failure to connect, when nothing was sent.
     */
    maxRetries?: number;
    /** The wait before the first retry, in milliseconds. It doubles with each retry. Default 500. */
    retryDelay?: number;
    /**
     * When the account-wide rate limit is hit (code 15), wait until NewsMAN accepts calls again
     * (about a minute) and try once more, instead of failing. Off by default: meant for scripts
     * and jobs, not for web requests. A limit of one operation is never waited for.
     */
    waitOnRateLimit?: boolean;
    /** A client-side rate limiter that paces the calls so NewsMAN's limits are not hit. */
    rateLimiter?: RateLimiter;
    /** The function that makes the HTTP calls. Default: the `fetch` of the runtime. */
    fetch?: FetchLike;
    /** Receives a line about every call, retry and failure. */
    logger?: Logger;
    /**
     * The API client must not run in a browser: the API key would be readable by every visitor.
     * The constructor refuses to start there unless this is true.
     */
    dangerouslyAllowBrowser?: boolean;
    /** @internal Replaces the function that waits between retries. For tests. */
    sleep?: (milliseconds: number) => Promise<void>;
}

export const DEFAULT_ENDPOINT = 'https://api.newsman.app/v2/';
export const DEFAULT_TIMEOUT = 30_000;
export const DEFAULT_MAX_RETRIES = 2;
export const DEFAULT_RETRY_DELAY = 500;

const INSPECT = Symbol.for('nodejs.util.inspect.custom');

/**
 * The checked, read-only settings of a client. The token is kept out of `console.log()`, of
 * `JSON.stringify()` and of debugging tools.
 */
export class Config {
    readonly #token: string;
    readonly endpoint: string;
    readonly timeout: number;
    readonly userAgentSuffix: string;
    readonly textProtection: boolean;
    readonly maxRetries: number;
    readonly retryDelay: number;
    readonly waitOnRateLimit: boolean;
    readonly rateLimiter: RateLimiter | null;

    constructor(options: NewsmanOptions) {
        this.#token = readToken(options);
        this.endpoint = readEndpoint(options.endpoint);
        this.timeout = readPositive(options.timeout, DEFAULT_TIMEOUT, 'The timeout');
        this.userAgentSuffix = readUserAgentSuffix(options.userAgentSuffix);
        this.textProtection = options.textProtection ?? true;
        this.maxRetries = readMaxRetries(options.maxRetries);
        this.retryDelay = readRetryDelay(options.retryDelay);
        this.waitOnRateLimit = options.waitOnRateLimit ?? false;
        this.rateLimiter = options.rateLimiter ?? null;
        Object.freeze(this);
    }

    /** The authorization token: "<user_id>-<api_key>". */
    get token(): string {
        return this.#token;
    }

    /** The numeric user id, the part of the token before the dash. */
    get userId(): string {
        return this.#token.slice(0, this.#token.indexOf('-'));
    }

    /** The User-Agent header the client sends. */
    get userAgent(): string {
        const userAgent = `newsman-sdk-nodejs/${VERSION} ${runtimeName()}`;

        return this.userAgentSuffix === '' ? userAgent : `${userAgent} ${this.userAgentSuffix}`;
    }

    toJSON(): Record<string, unknown> {
        return {
            token: `${this.userId}-***`,
            endpoint: this.endpoint,
            timeout: this.timeout,
            userAgentSuffix: this.userAgentSuffix,
            textProtection: this.textProtection,
            maxRetries: this.maxRetries,
            retryDelay: this.retryDelay,
            waitOnRateLimit: this.waitOnRateLimit,
            rateLimiter: this.rateLimiter === null ? null : this.rateLimiter.constructor.name,
        };
    }

    [INSPECT](): Record<string, unknown> {
        return this.toJSON();
    }
}

function readToken(options: NewsmanOptions): string {
    let token: string;
    if (typeof options.token === 'string') {
        token = options.token.trim();
    } else if (options.userId !== undefined && typeof options.apiKey === 'string') {
        token = `${String(options.userId).trim()}-${options.apiKey.trim()}`;
    } else {
        throw new InvalidArgumentError(
            'Give the NewsMAN authorization token ("<user_id>-<api_key>"), or the user id and the API key.',
        );
    }

    if (!/^\d+-[A-Za-z0-9]+$/.test(token)) {
        throw new InvalidArgumentError(
            'The NewsMAN authorization token must be the numeric user id and the API key joined by a dash: "<user_id>-<api_key>".',
        );
    }

    return token;
}

function readEndpoint(value: string | undefined): string {
    if (value === undefined) {
        return DEFAULT_ENDPOINT;
    }

    const endpoint = value.trim();
    let url: URL;
    try {
        url = new URL(endpoint);
    } catch {
        throw new InvalidArgumentError('The NewsMAN API endpoint must be an absolute https URL.');
    }

    if (url.hostname === '' || (url.protocol !== 'https:' && url.protocol !== 'http:')) {
        throw new InvalidArgumentError('The NewsMAN API endpoint must be an absolute https URL.');
    }
    if (url.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
        throw new InvalidArgumentError(
            'The NewsMAN API endpoint must use https: the authorization token would travel unencrypted over http.',
        );
    }
    if (
        url.username !== '' ||
        url.password !== '' ||
        endpoint.includes('?') ||
        endpoint.includes('#')
    ) {
        throw new InvalidArgumentError(
            'The NewsMAN API endpoint must not carry credentials, a query string or a fragment.',
        );
    }

    return endpoint.replace(/\/+$/, '') + '/';
}

function readPositive(value: number | undefined, fallback: number, what: string): number {
    if (value === undefined) {
        return fallback;
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        throw new InvalidArgumentError(`${what} must be greater than zero.`);
    }

    return value;
}

function readUserAgentSuffix(value: string | undefined): string {
    const suffix = (value ?? '').trim();
    // eslint-disable-next-line no-control-regex
    if (/[\x00-\x1F\x7F]/.test(suffix)) {
        throw new InvalidArgumentError(
            'The User-Agent suffix must not contain control characters.',
        );
    }

    return suffix;
}

function readMaxRetries(value: number | undefined): number {
    if (value === undefined) {
        return DEFAULT_MAX_RETRIES;
    }
    if (!Number.isInteger(value) || value < 0) {
        throw new InvalidArgumentError(
            'The number of retries must be a whole number, zero or more.',
        );
    }

    return value;
}

function readRetryDelay(value: number | undefined): number {
    if (value === undefined) {
        return DEFAULT_RETRY_DELAY;
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw new InvalidArgumentError('The retry delay cannot be negative.');
    }

    return value;
}

/** "node/24.1", "bun/1.2", "deno/2.1", or "js" when the runtime does not say. */
function runtimeName(): string {
    const scope = globalThis as {
        Bun?: { version?: string };
        Deno?: { version?: { deno?: string } };
        process?: { versions?: { node?: string } };
        navigator?: { userAgent?: string };
    };
    const short = (version: string | undefined): string =>
        (version ?? '').split('.').slice(0, 2).join('.');

    if (scope.Bun?.version !== undefined) {
        return `bun/${short(scope.Bun.version)}`;
    }
    if (scope.Deno?.version?.deno !== undefined) {
        return `deno/${short(scope.Deno.version.deno)}`;
    }
    if (scope.process?.versions?.node !== undefined) {
        return `node/${short(scope.process.versions.node)}`;
    }
    if (scope.navigator?.userAgent === 'Cloudflare-Workers') {
        return 'cloudflare-workers';
    }

    return 'js';
}
