/**
 * The errors the SDK throws. Every one extends NewsmanError.
 *
 *     try {
 *         await newsman.subscriber.getByEmail({ list_id, email });
 *     } catch (error) {
 *         if (error instanceof ApiError && error.code === 404) { ... }
 *     }
 *
 * When a project ends up with two copies of the package (one loaded with `import`, one with
 * `require`), `instanceof` fails across the copies. `isNewsmanError(error, 'ApiError')` works in
 * both cases.
 */

const BRAND = Symbol.for('newsman.sdk.error');

/** The names of the error classes, as found in `error.name`. */
export type NewsmanErrorName =
    | 'NewsmanError'
    | 'ApiError'
    | 'RateLimitError'
    | 'AuthenticationError'
    | 'AccessDeniedError'
    | 'MissingParameterError'
    | 'UnknownOperationError'
    | 'ServerError'
    | 'TransportError'
    | 'InvalidResponseError'
    | 'InvalidArgumentError'
    | 'OAuthError'
    | 'ImportInterruptedError';

/** Base class of every error thrown by the SDK. */
export class NewsmanError extends Error {
    /** The names of this class and of the SDK classes it extends, most specific first. */
    readonly kinds: readonly NewsmanErrorName[];

    constructor(message: string, options?: { cause?: unknown }) {
        super(message, options);
        this.name = 'NewsmanError';
        this.kinds = ['NewsmanError'];
        Object.defineProperty(this, BRAND, { value: true });
    }

    /** @internal Sets the class name and records the chain of names. */
    protected mark(name: NewsmanErrorName): void {
        this.name = name;
        (this as { kinds: readonly NewsmanErrorName[] }).kinds = [name, ...this.kinds];
    }
}

/**
 * True when the value is an error of the SDK, also when it comes from another copy of the
 * package. With a name, true when the error is of that class or of a class that extends it.
 */
export function isNewsmanError(value: unknown, name?: NewsmanErrorName): value is NewsmanError {
    if (typeof value !== 'object' || value === null) {
        return false;
    }
    if ((value as Record<symbol, unknown>)[BRAND] !== true) {
        return false;
    }
    if (name === undefined) {
        return true;
    }
    const kinds = (value as { kinds?: unknown }).kinds;

    return Array.isArray(kinds) && kinds.includes(name);
}

/** API error codes that mean the same on every operation. */
export const ApiErrorCode = {
    RATE_LIMIT: 15,
    INVALID_AUTHORIZATION_HEADER: 21,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    MISSING_PARAM: 407,
    INTERNAL_ERROR: 500,
    NO_SUCH_USER: 501,
} as const;

/**
 * NewsMAN refused the call and returned its error envelope: {"err": true, "message": ..., "code": ...}.
 *
 * The code is an API code, not an HTTP status: NewsMAN answers HTTP 400 for every error. The same
 * number can mean different things on different operations, so read the code together with the
 * operation.
 */
export class ApiError extends NewsmanError {
    /** The API error code of the envelope. */
    readonly code: number;
    /** The operation that failed, for example "subscriber.saveSubscribe". */
    readonly operation: string;
    /** The HTTP status of the answer (400 for almost every error). */
    readonly status: number;

    constructor(message: string, code: number, operation: string, status = 400) {
        super(message);
        this.code = code;
        this.operation = operation;
        this.status = status;
        this.mark('ApiError');
    }
}

/**
 * Code 15: the account-wide limit or the limit of the called operation was exceeded.
 *
 * After the account-wide limit is hit, NewsMAN refuses the account for the next 60 seconds.
 */
export class RateLimitError extends ApiError {
    constructor(message: string, code: number, operation: string, status = 400) {
        super(message, code, operation, status);
        this.mark('RateLimitError');
    }

    /** True when the limit of the called operation was hit, false for the account-wide limit. */
    get isMethodLimit(): boolean {
        return this.message.toLowerCase().includes('for method');
    }

    /** True when the SDK's own rate limiter refused the call before it was sent. */
    get isClientSide(): boolean {
        return this.status === 0;
    }
}

/** The token is wrong, unknown, or not in the form "<user_id>-<api_key>". */
export class AuthenticationError extends ApiError {
    constructor(message: string, code: number, operation: string, status = 400) {
        super(message, code, operation, status);
        this.mark('AuthenticationError');
    }
}

/** The API key is a limited one and may not call this operation. */
export class AccessDeniedError extends ApiError {
    constructor(message: string, code: number, operation: string, status = 400) {
        super(message, code, operation, status);
        this.mark('AccessDeniedError');
    }
}

/**
 * Code 407: a required parameter was not sent.
 *
 * NewsMAN requires some parameters even when their value is null.
 */
export class MissingParameterError extends ApiError {
    constructor(message: string, code: number, operation: string, status = 400) {
        super(message, code, operation, status);
        this.mark('MissingParameterError');
    }

    /** The name of the missing parameter, or null when the message does not name it. */
    get parameter(): string | null {
        const match = /^Missing required param\s+(\S+)/i.exec(this.message);

        return match?.[1] ?? null;
    }
}

/** NewsMAN does not know the namespace or the method. */
export class UnknownOperationError extends ApiError {
    constructor(message: string, code: number, operation: string, status = 400) {
        super(message, code, operation, status);
        this.mark('UnknownOperationError');
    }
}

/** Code 500: NewsMAN reported an internal error. */
export class ServerError extends ApiError {
    constructor(message: string, code: number, operation: string, status = 400) {
        super(message, code, operation, status);
        this.mark('ServerError');
    }
}

/**
 * Builds the most specific error for an error envelope.
 *
 * The account-level errors are told apart by code and message, because operations reuse some of
 * their codes (403, 404, 501) with other meanings.
 */
export function apiErrorFromEnvelope(
    message: string,
    code: number,
    operation: string,
    status = 400,
): ApiError {
    switch (code) {
        case ApiErrorCode.RATE_LIMIT:
            return new RateLimitError(message, code, operation, status);
        case ApiErrorCode.INVALID_AUTHORIZATION_HEADER:
            return new AuthenticationError(message, code, operation, status);
        case ApiErrorCode.FORBIDDEN:
            if (/^Invalid API Key/i.test(message)) {
                return new AuthenticationError(message, code, operation, status);
            }
            if (/^API method .+ not allowed for this key/i.test(message)) {
                return new AccessDeniedError(message, code, operation, status);
            }
            break;
        case ApiErrorCode.NOT_FOUND:
            if (/^Unknown (namespace|method)\b/i.test(message)) {
                return new UnknownOperationError(message, code, operation, status);
            }
            break;
        case ApiErrorCode.MISSING_PARAM:
            if (/^Missing required param/i.test(message)) {
                return new MissingParameterError(message, code, operation, status);
            }
            break;
        case ApiErrorCode.INTERNAL_ERROR:
            return new ServerError(message, code, operation, status);
        case ApiErrorCode.NO_SUCH_USER:
            if (/^No such user found/i.test(message)) {
                return new AuthenticationError(message, code, operation, status);
            }
            break;
    }

    return new ApiError(message, code, operation, status);
}

/**
 * No HTTP answer was received: the host was not found, the connection failed, the call took
 * longer than the timeout, or the connection broke while the answer was read.
 */
export class TransportError extends NewsmanError {
    /**
     * The reason as the runtime names it ("ECONNREFUSED", "ENOTFOUND", "UND_ERR_SOCKET", ...),
     * "TIMEOUT" for the SDK's own timeout, or "" when the runtime gives no name.
     */
    readonly code: string;
    /** True when the connection could not be made at all, so nothing was sent. */
    readonly connectionFailed: boolean;
    /** True when the call was stopped by the timeout of the SDK. */
    readonly timedOut: boolean;

    constructor(
        message: string,
        details: {
            code?: string;
            connectionFailed?: boolean;
            timedOut?: boolean;
            cause?: unknown;
        } = {},
    ) {
        super(message, details.cause === undefined ? undefined : { cause: details.cause });
        this.code = details.code ?? '';
        this.connectionFailed = details.connectionFailed ?? false;
        this.timedOut = details.timedOut ?? false;
        this.mark('TransportError');
    }
}

/**
 * NewsMAN (or something between it and us) answered with a response the API does not document:
 * a body that is not JSON, or a status other than 200 without the error envelope.
 */
export class InvalidResponseError extends NewsmanError {
    readonly operation: string;
    readonly status: number;
    /** The first 500 characters of the response body. */
    readonly bodyExcerpt: string;

    constructor(message: string, operation: string, status: number, body: string) {
        super(message);
        this.operation = operation;
        this.status = status;
        this.bodyExcerpt = body.slice(0, 500);
        this.mark('InvalidResponseError');
    }
}

/** The SDK was given something it cannot use: a bad token, a bad operation id, bad parameters. */
export class InvalidArgumentError extends NewsmanError {
    constructor(message: string, options?: { cause?: unknown }) {
        super(message, options);
        this.mark('InvalidArgumentError');
    }
}

/**
 * An import in several calls stopped part-way: the first calls went through and NewsMAN is
 * importing their subscribers, then a row could not be sent or a call failed.
 *
 * `cause` is what stopped it (an InvalidArgumentError for a bad row, or the error of the failed
 * call). `importIds` are the imports already queued: follow them as usual, and send again only
 * the subscribers after `subscribersSent`.
 */
export class ImportInterruptedError extends NewsmanError {
    /** The ids of the imports NewsMAN already queued. */
    readonly importIds: readonly string[];
    /** How many subscribers, from the start of the input, were sent. */
    readonly subscribersSent: number;

    constructor(importIds: readonly string[], subscribersSent: number, cause: unknown) {
        super(
            `The import stopped after ${subscribersSent} subscriber(s) were sent in ${importIds.length} import(s): ${
                cause instanceof Error ? cause.message : String(cause)
            }`,
            { cause },
        );
        this.importIds = [...importIds];
        this.subscribersSent = subscribersSent;
        this.mark('ImportInterruptedError');
    }
}

/** The values of `OAuthError.error`. */
export const OAuthErrorCode = {
    /** The customer did not approve, or cannot approve yet. */
    ACCESS_DENIED: 'access_denied',
    /** There is no list the customer can grant access to. */
    MISSING_LISTS: 'missing_lists',
    /** NewsMAN could not complete the step; nothing was stored and the step can be tried again. */
    SERVER_ERROR: 'server_error',
    /** The code is unknown, older than five hours, or its grant is gone: run the flow again. */
    INVALID_GRANT: 'invalid_grant',
    /** The client secret is missing or wrong, or the code belongs to another client. */
    INVALID_CLIENT: 'invalid_client',
    INVALID_REQUEST: 'invalid_request',
    UNSUPPORTED_GRANT_TYPE: 'unsupported_grant_type',
    REDIRECT_URI_MISMATCH: 'redirect_uri_mismatch',
    /** The key is already revoked or unknown. */
    INVALID_TOKEN: 'invalid_token',
    /** The key belongs to the NewsMAN mobile app and cannot be revoked through OAuth. */
    UNSUPPORTED_TOKEN_TYPE: 'unsupported_token_type',
    /** Set by the SDK: the "state" of the callback is not the one the flow started with. */
    STATE_MISMATCH: 'state_mismatch',
    /** Set by the SDK: the answer of NewsMAN could not be read. */
    INVALID_RESPONSE: 'invalid_response',
} as const;

/**
 * The OAuth flow failed: the customer did not approve, the callback does not belong to the
 * request, or NewsMAN refused the code or the token.
 */
export class OAuthError extends NewsmanError {
    /** The OAuth error value, for example "access_denied". See OAuthErrorCode. */
    readonly error: string;
    readonly errorDescription: string;

    constructor(error: string, errorDescription = '') {
        super(errorDescription === '' ? error : `${error}: ${errorDescription}`);
        this.error = error;
        this.errorDescription = errorDescription;
        this.mark('OAuthError');
    }

    /** True when the customer pressed the decline button: a normal outcome, not a failure. */
    get isDeclinedByUser(): boolean {
        return (
            this.error === OAuthErrorCode.ACCESS_DENIED &&
            this.errorDescription === 'end-user denied authorization'
        );
    }
}
