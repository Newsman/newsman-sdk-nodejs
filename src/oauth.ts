/**
 * Connects an application to a customer's NewsMAN account without asking for an API key: the
 * customer approves the application at NewsMAN and the application receives a key.
 *
 *     const oauth = new OAuthClient({
 *         clientId: 'myapp',
 *         clientSecret: process.env.NEWSMAN_OAUTH_SECRET,
 *         redirectUri: 'https://myapp.example/newsman/callback',
 *     });
 *
 *     // 1. Send the customer to NewsMAN.
 *     const state = OAuthClient.generateState();           // keep it in the session
 *     response.redirect(oauth.authorizationUrl(state));
 *
 *     // 2. In the callback: check the answer and exchange the code for a key.
 *     const code = oauth.codeFromCallback(request.url, stateFromSession);
 *     const token = await oauth.exchangeCode(code);
 *     const newsman = new Newsman(token.toOptions());
 *
 *     // 3. When the customer disconnects the application.
 *     await oauth.revoke(token.accessToken);
 *
 * The client id and the client secret are issued by NewsMAN, by hand, for each application.
 */

import type { FetchLike, NewsmanOptions } from './config.ts';
import { InvalidArgumentError, OAuthError, OAuthErrorCode, TransportError } from './errors.ts';
import { constantTimeEqual } from './util.ts';
import { VERSION } from './version.ts';

export const DEFAULT_OAUTH_BASE_URL = 'https://newsman.app/admin/oauth/';

const INSPECT = Symbol.for('nodejs.util.inspect.custom');

export interface OAuthClientOptions {
    clientId: string;
    /** The secret issued with the client id; left out for a client registered without one. */
    clientSecret?: string | null;
    /**
     * The callback URL registered for the application. The same value is used to start the flow
     * and to exchange the code.
     */
    redirectUri: string;
    /** Default "https://newsman.app/admin/oauth/". */
    baseUrl?: string;
    /** How long one HTTP call may take, in milliseconds. Default 30000. */
    timeout?: number;
    /** The function that makes the HTTP calls. Default: the `fetch` of the runtime. */
    fetch?: FetchLike;
}

/** One list the key may work with. */
export interface OAuthList {
    list_id: string;
    name: string;
    /** "newsletter" or "sms". */
    type: string;
}

/**
 * What NewsMAN returns when an authorization code is exchanged: an API key for the customer's
 * account, the lists it may work with, and the API endpoint of the account.
 *
 * The key does not expire; it stops working when the customer or the application revokes it.
 * Store `accessToken`, `userId` and `apiEndpoint`. The key is kept out of `console.log()` and
 * of `JSON.stringify()` of this object: read `accessToken` to store it.
 */
export class OAuthToken {
    readonly #accessToken: string;
    readonly #raw: Record<string, unknown>;
    readonly userId: string;
    /** The API base URL of the account. Store it: it may differ from the default. */
    readonly apiEndpoint: string;
    /** The ids of the lists the key may work with. */
    readonly lists: readonly string[];
    /** List id => id, name and type; may be empty, rely on `lists`. */
    readonly listsData: Readonly<Record<string, OAuthList>>;
    readonly username: string;
    readonly firstname: string;
    readonly lastname: string;

    /** @param data The decoded token answer */
    constructor(data: Record<string, unknown>) {
        const text = (value: unknown): string =>
            typeof value === 'string' || typeof value === 'number' ? String(value) : '';
        this.#raw = { ...data };
        this.#accessToken = text(data.access_token);
        this.userId = text(data.user_id);
        this.apiEndpoint = typeof data.api_endpoint === 'string' ? data.api_endpoint : '';
        this.lists = (Array.isArray(data.lists) ? data.lists : [])
            .map(text)
            .filter((id) => id !== '');

        const listsData: Record<string, OAuthList> = {};
        const given: unknown = data.lists_data;
        if (typeof given === 'object' && given !== null) {
            for (const [key, list] of Object.entries(given)) {
                if (typeof list !== 'object' || list === null) {
                    continue;
                }
                const fields = list as Record<string, unknown>;
                const listId = text(fields.list_id) || key;
                listsData[listId] = {
                    list_id: listId,
                    name: text(fields.name),
                    type: text(fields.type),
                };
            }
        }
        this.listsData = listsData;
        this.username = text(data.username);
        this.firstname = text(data.firstname);
        this.lastname = text(data.lastname);
    }

    /** The API key of the customer's account. Store it together with the user id. */
    get accessToken(): string {
        return this.#accessToken;
    }

    /** The whole answer of NewsMAN, the key included. */
    get raw(): Record<string, unknown> {
        return { ...this.#raw };
    }

    /** The settings of a client for the customer's account: `new Newsman(token.toOptions())`. */
    toOptions(): NewsmanOptions {
        const options: NewsmanOptions = { userId: this.userId, apiKey: this.#accessToken };
        if (this.apiEndpoint !== '') {
            options.endpoint = this.apiEndpoint;
        }

        return options;
    }

    toJSON(): Record<string, unknown> {
        return {
            accessToken: '***',
            userId: this.userId,
            apiEndpoint: this.apiEndpoint,
            lists: this.lists,
        };
    }

    [INSPECT](): Record<string, unknown> {
        return this.toJSON();
    }
}

export class OAuthClient {
    readonly clientId: string;
    readonly redirectUri: string;
    readonly baseUrl: string;
    readonly #clientSecret: string | null;
    readonly #timeout: number;
    readonly #fetch: FetchLike | undefined;

    constructor(options: OAuthClientOptions) {
        if (typeof options?.clientId !== 'string' || options.clientId.trim() === '') {
            throw new InvalidArgumentError('The OAuth client id is empty.');
        }
        let callback: URL | null = null;
        try {
            callback = new URL(options.redirectUri);
        } catch {
            // Refused below.
        }
        if (
            callback === null ||
            !['http:', 'https:'].includes(callback.protocol) ||
            callback.hostname === ''
        ) {
            throw new InvalidArgumentError(
                'The OAuth callback URL must be an absolute http or https URL.',
            );
        }
        const baseUrl = options.baseUrl ?? DEFAULT_OAUTH_BASE_URL;
        if (!/^https:\/\/[^\s/?#]+(\/[^\s?#]*)?$/.test(baseUrl)) {
            throw new InvalidArgumentError(
                'The OAuth base URL must be an https URL without a query string.',
            );
        }
        const timeout = options.timeout ?? 30_000;
        if (!Number.isFinite(timeout) || timeout <= 0) {
            throw new InvalidArgumentError('The timeout must be greater than zero.');
        }

        this.clientId = options.clientId;
        this.#clientSecret =
            options.clientSecret === undefined ||
            options.clientSecret === null ||
            options.clientSecret === ''
                ? null
                : options.clientSecret;
        this.redirectUri = options.redirectUri;
        this.baseUrl = baseUrl.replace(/\/+$/, '') + '/';
        this.#timeout = timeout;
        this.#fetch = options.fetch;
    }

    /** A random value to send as "state" and to keep in the customer's session until the callback. */
    static generateState(): string {
        const bytes = new Uint8Array(16);
        globalThis.crypto.getRandomValues(bytes);

        return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    }

    /**
     * The URL to send the customer's browser to.
     *
     * @param state       The value of generateState(), kept in the session
     * @param extraParams More query parameters, when NewsMAN asked for some
     *
     * @throws InvalidArgumentError When the state is empty: without it the callback cannot be
     *                              told from one an attacker made up
     */
    authorizationUrl(state: string, extraParams: Record<string, string> = {}): string {
        if (typeof state !== 'string' || state === '') {
            throw new InvalidArgumentError(
                'The OAuth state is empty. Use OAuthClient.generateState() and keep the value in the session.',
            );
        }
        const params: Record<string, string> = {
            response_type: 'code',
            client_id: this.clientId,
            scope: 'api',
            redirect_uri: this.redirectUri,
        };
        for (const [name, value] of Object.entries(extraParams)) {
            if (!(name in params)) {
                params[name] = value;
            }
        }
        params.state = state;
        const encode = (text: string): string =>
            encodeURIComponent(text).replace(
                /[!'()*]/g,
                (char) => '%' + char.charCodeAt(0).toString(16).toUpperCase(),
            );

        return (
            this.baseUrl +
            'authorize?' +
            Object.entries(params)
                .map(([name, value]) => `${encode(name)}=${encode(String(value))}`)
                .join('&')
        );
    }

    /**
     * Reads the callback NewsMAN sent the customer's browser to and returns the authorization code.
     *
     * @param callback      The callback request: its full URL, its query string, its
     *                      URLSearchParams, or its query parameters as an object (Express `req.query`)
     * @param expectedState The state the flow was started with. An empty one (the session
     *                      expired, the flow was never started here) is refused like a wrong one
     *
     * @throws OAuthError When the state is not the expected one (possible forgery), when the
     *                    customer did not approve (see isDeclinedByUser), or when no code came back
     */
    codeFromCallback(
        callback: string | URL | URLSearchParams | Record<string, unknown>,
        expectedState: string,
    ): string {
        const query = queryOf(callback);
        const state = typeof query.state === 'string' ? query.state : '';
        if (
            typeof expectedState !== 'string' ||
            expectedState === '' ||
            !constantTimeEqual(expectedState, state)
        ) {
            throw new OAuthError(
                OAuthErrorCode.STATE_MISMATCH,
                'the callback does not belong to this authorization request',
            );
        }
        if (query.error !== undefined && query.error !== null) {
            throw new OAuthError(
                typeof query.error === 'string'
                    ? query.error.slice(0, 100)
                    : OAuthErrorCode.INVALID_REQUEST,
                typeof query.error_description === 'string'
                    ? query.error_description.slice(0, 300)
                    : '',
            );
        }
        if (typeof query.code !== 'string' || query.code === '') {
            throw new OAuthError(
                OAuthErrorCode.INVALID_REQUEST,
                'the callback carries no authorization code',
            );
        }

        return query.code;
    }

    /**
     * Exchanges the authorization code for an API key. Do it as soon as the code arrives: a code
     * lives five hours.
     *
     * @throws OAuthError     When NewsMAN refuses the exchange (see `error`)
     * @throws TransportError When no HTTP response was received
     */
    async exchangeCode(code: string): Promise<OAuthToken> {
        const params: Record<string, string> = {
            grant_type: 'authorization_code',
            code,
            client_id: this.clientId,
            redirect_uri: this.redirectUri,
        };
        if (this.#clientSecret !== null) {
            params.client_secret = this.#clientSecret;
        }

        const [status, data] = await this.#post('token', params);
        if (status !== 200 || data.access_token === undefined || data.user_id === undefined) {
            throw errorFrom(status, data);
        }

        return new OAuthToken(data);
    }

    /**
     * Gives a key back, for example when the customer uninstalls the application.
     *
     * @returns True when the key was revoked now, false when it was already revoked or unknown
     *
     * @throws OAuthError     When the key cannot be revoked here (see `error`)
     * @throws TransportError When no HTTP response was received
     */
    async revoke(accessToken: string): Promise<boolean> {
        const [status, data] = await this.#post('revoke', { token: accessToken });
        if (status === 200) {
            return true;
        }
        if (data.error === OAuthErrorCode.INVALID_TOKEN) {
            return false;
        }

        throw errorFrom(status, data);
    }

    toJSON(): Record<string, unknown> {
        return {
            clientId: this.clientId,
            clientSecret: this.#clientSecret === null ? null : '***',
            redirectUri: this.redirectUri,
            baseUrl: this.baseUrl,
        };
    }

    [INSPECT](): Record<string, unknown> {
        return this.toJSON();
    }

    async #post(
        path: string,
        params: Record<string, string>,
    ): Promise<[number, Record<string, unknown>]> {
        const fetcher =
            this.#fetch ?? (globalThis as { fetch?: FetchLike }).fetch?.bind(globalThis);
        if (typeof fetcher !== 'function') {
            throw new InvalidArgumentError('This runtime has no fetch: give one in the options.');
        }
        const url = this.baseUrl + path;
        const controller = new AbortController();
        let timedOut = false;
        const timer = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, this.#timeout);

        let status: number;
        let body: string;
        try {
            const response = await fetcher(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    Accept: 'application/json',
                    'User-Agent': `newsman-sdk-nodejs/${VERSION}`,
                },
                body: new URLSearchParams(params).toString(),
                redirect: 'manual',
                signal: controller.signal,
            });
            status = response.status;
            body = await response.text();
        } catch (error) {
            const host = new URL(url).host;
            if (timedOut) {
                throw new TransportError(
                    `The request to ${host} failed: no answer within ${this.#timeout} ms.`,
                    { code: 'TIMEOUT', timedOut: true },
                );
            }
            const details = error as {
                message?: unknown;
                cause?: { message?: unknown; code?: unknown };
            } | null;
            const reason = [details?.cause?.message, details?.message].find(
                (value): value is string => typeof value === 'string' && value !== '',
            );
            const code = typeof details?.cause?.code === 'string' ? details.cause.code : '';
            throw new TransportError(
                `The request to ${host} failed: ${reason ?? 'no response'}${code === '' ? '' : ` (${code})`}.`,
                { code, cause: error },
            );
        } finally {
            clearTimeout(timer);
        }

        let decoded: unknown = null;
        try {
            decoded = JSON.parse(body);
        } catch {
            // Not an OAuth answer: reported by the caller.
        }

        return [
            status,
            typeof decoded === 'object' && decoded !== null && !Array.isArray(decoded)
                ? (decoded as Record<string, unknown>)
                : {},
        ];
    }
}

function queryOf(callback: unknown): Record<string, unknown> {
    if (callback instanceof URL) {
        return Object.fromEntries(callback.searchParams.entries());
    }
    if (callback instanceof URLSearchParams) {
        return Object.fromEntries(callback.entries());
    }
    if (typeof callback === 'string') {
        const mark = callback.indexOf('?');
        const query =
            mark === -1 ? (callback.includes('=') ? callback : '') : callback.slice(mark + 1);

        return Object.fromEntries(new URLSearchParams(query.split('#')[0]).entries());
    }
    if (typeof callback === 'object' && callback !== null) {
        return callback as Record<string, unknown>;
    }

    return {};
}

function errorFrom(status: number, data: Record<string, unknown>): OAuthError {
    if (typeof data.error === 'string' && data.error !== '') {
        return new OAuthError(
            data.error,
            typeof data.error_description === 'string' ? data.error_description : '',
        );
    }

    return new OAuthError(
        OAuthErrorCode.INVALID_RESPONSE,
        `NewsMAN answered HTTP ${status} with a body that is not an OAuth answer`,
    );
}
