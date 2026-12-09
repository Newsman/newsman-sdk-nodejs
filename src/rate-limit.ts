import { ApiErrorCode, InvalidArgumentError, RateLimitError } from './errors.ts';
import { operations } from './operations.ts';
import { elapsedClock } from './util.ts';

/** Paces the API calls on the client side, so that NewsMAN's limits are not hit. */
export interface RateLimiter {
    /**
     * Called before every API call, retries included. Resolves when the call may be sent; it may
     * wait first. Rejects with a RateLimitError when the call would have to wait longer than the
     * limiter accepts.
     *
     * @param operation The operation id, for example "import.jsonl"
     */
    acquire(operation: string): void | Promise<void>;
}

export interface InMemoryRateLimiterOptions {
    /** The part of every limit this process may use, above 0 and up to 1. Default 1. */
    share?: number;
    /** The longest wait before one call, in milliseconds; a longer one throws. Default 120000. */
    maxWait?: number;
    /** @internal Returns the current time in milliseconds. For tests. */
    now?: () => number;
    /** @internal Waits the given number of milliseconds. For tests. */
    sleep?: (milliseconds: number) => Promise<void>;
}

/**
 * A rate limiter that lives in the memory of the current process.
 *
 * It knows the account limit and the per-operation limits of the NewsMAN spec and waits before a
 * call that would pass one of them. It suits a long-running job that makes all the calls of the
 * account. It knows nothing of the calls other processes make (several workers, serverless
 * functions): give it a share below 1 then, or write a limiter over a shared store.
 *
 *     const newsman = new Newsman(token, { rateLimiter: new InMemoryRateLimiter({ share: 0.8 }) });
 */
export class InMemoryRateLimiter implements RateLimiter {
    readonly #share: number;
    readonly #maxWait: number;
    readonly #now: () => number;
    readonly #sleep: (milliseconds: number) => Promise<void>;
    /** Bucket => times of the calls inside the window. */
    readonly #calls = new Map<string, number[]>();
    /** Calls wait their turn here, so two calls made together cannot both take the last place. */
    #queue: Promise<void> = Promise.resolve();

    constructor(options: InMemoryRateLimiterOptions = {}) {
        const share = options.share ?? 1;
        const maxWait = options.maxWait ?? 120_000;
        if (!(share > 0 && share <= 1)) {
            throw new InvalidArgumentError(
                'The share of the rate limits must be above 0 and at most 1.',
            );
        }
        if (!(maxWait >= 0)) {
            throw new InvalidArgumentError('The longest wait cannot be negative.');
        }

        this.#share = share;
        this.#maxWait = maxWait;
        this.#now = options.now ?? elapsedClock;
        this.#sleep =
            options.sleep ??
            ((milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)));
    }

    acquire(operation: string): Promise<void> {
        const turn = this.#queue.then(() => this.#take(operation));
        this.#queue = turn.catch(() => undefined);

        return turn;
    }

    async #take(operation: string): Promise<void> {
        const limit = operations.rateLimit(operation);
        if (limit === null) {
            return;
        }

        const allowed = Math.max(1, Math.floor(limit.calls * this.#share));
        const window = limit.seconds * 1000;
        let now = this.#now();
        let calls = (this.#calls.get(limit.bucket) ?? []).filter((time) => time > now - window);

        if (calls.length >= allowed) {
            // The oldest call that still has to leave the window before one more fits.
            const wait = (calls[calls.length - allowed] as number) + window - now;
            if (wait > this.#maxWait) {
                this.#calls.set(limit.bucket, calls);

                throw new RateLimitError(
                    `Client-side rate limit: ${limit.bucket === 'account' ? 'the account' : operation} allows ` +
                        `${allowed} calls per ${limit.seconds} seconds here; the next call is possible in ` +
                        `${Math.ceil(wait / 1000)} seconds.`,
                    ApiErrorCode.RATE_LIMIT,
                    operation,
                    0,
                );
            }
            if (wait > 0) {
                await this.#sleep(wait);
            }
            now = Math.max(now + Math.max(wait, 0), this.#now());
            calls = calls.filter((time) => time > now - window);
        }

        calls.push(now);
        this.#calls.set(limit.bucket, calls);
    }
}
