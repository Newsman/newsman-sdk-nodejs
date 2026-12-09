import { ImportInterruptedError, InvalidArgumentError } from './errors.ts';
import type { ApiCaller, RequestOptions } from './generated/api.ts';
import type { ImportStatus } from './types.ts';
import { byteLength, isPlainObject, sleep } from './util.ts';

/** One subscriber of an import: "email" is required, any key that is not a standard field is saved as a property. */
export interface ImportSubscriber {
    email: string;
    firstname?: string | null;
    lastname?: string | null;
    ip?: string | null;
    [property: string]: unknown;
}

export interface SubscriberImporterOptions {
    /** The most subscribers sent in one API call. Default 50000; NewsMAN accepts 100000. */
    linesPerCall?: number;
    /** The most bytes of one API call, counted as the request body is sent. Default 15 MB; NewsMAN accepts 20 MB. */
    bytesPerCall?: number;
    /** @internal Replaces the wait between status calls. For tests. */
    sleep?: (milliseconds: number) => Promise<void>;
    /** @internal Replaces the clock. For tests. */
    now?: () => number;
}

export interface ImportOptions extends RequestOptions {
    /** Segment ids to add the subscribers to; a tag is set with the "tag_" prefix, for example "tag_vip". */
    segments?: readonly (number | string)[];
    /** Start the imports after this many SECONDS (the unit NewsMAN takes); 0 or left out for now. */
    delaySeconds?: number;
}

export interface WaitOptions {
    /** Milliseconds to wait at most. Default 600000 (ten minutes). */
    timeout?: number;
    /** Milliseconds between two rounds of status calls. Default 5000. */
    interval?: number;
    /** Stops the wait. */
    signal?: AbortSignal;
}

const STATUS_DONE = ['finished', 'error'];
/** Bytes kept free in a call for what surrounds the lines in the request body (list, segments, delay). */
const BODY_OVERHEAD = 1024;

/**
 * Imports any number of subscribers into a list, in as few API calls as possible, and follows
 * the background imports NewsMAN creates until they are done.
 *
 *     const importer = new SubscriberImporter(newsman);
 *     const importIds = await importer.import(1000, rows);   // rows: an array, or anything "for await" reads
 *     const statuses = await importer.waitUntilDone(importIds);
 *
 * NewsMAN accepts at most 100000 lines and 20 MB per call, and 30 import calls per hour.
 */
export class SubscriberImporter {
    static readonly MAX_LINES_PER_CALL = 100_000;
    static readonly MAX_BYTES_PER_CALL = 20_000_000;

    readonly #client: ApiCaller;
    readonly #linesPerCall: number;
    readonly #bytesPerCall: number;
    readonly #sleep: ((milliseconds: number) => Promise<void>) | null;
    readonly #now: () => number;

    constructor(client: ApiCaller, options: SubscriberImporterOptions = {}) {
        const linesPerCall = options.linesPerCall ?? 50_000;
        const bytesPerCall = options.bytesPerCall ?? 15_000_000;
        if (
            !Number.isInteger(linesPerCall) ||
            linesPerCall < 1 ||
            linesPerCall > SubscriberImporter.MAX_LINES_PER_CALL
        ) {
            throw new InvalidArgumentError(
                `Lines per call must be between 1 and ${SubscriberImporter.MAX_LINES_PER_CALL}.`,
            );
        }
        if (
            !Number.isInteger(bytesPerCall) ||
            bytesPerCall < 1024 ||
            bytesPerCall > SubscriberImporter.MAX_BYTES_PER_CALL
        ) {
            throw new InvalidArgumentError(
                `Bytes per call must be between 1024 and ${SubscriberImporter.MAX_BYTES_PER_CALL}.`,
            );
        }
        this.#client = client;
        this.#linesPerCall = linesPerCall;
        this.#bytesPerCall = bytesPerCall;
        this.#sleep = options.sleep ?? null;
        this.#now = options.now ?? Date.now;
    }

    /**
     * Sends the subscribers to NewsMAN, which imports them in the background.
     *
     * @param listId      The list to import into
     * @param subscribers One object per subscriber: an array, a generator, a database cursor,
     *                    anything `for await` can read
     * @returns The ids of the imports NewsMAN queued, for waitUntilDone() or import.status
     *
     * @throws InvalidArgumentError   When a subscriber has no email or cannot be encoded, and nothing was sent yet
     * @throws NewsmanError           When the first call fails
     * @throws ImportInterruptedError When anything fails after earlier calls went through: it carries
     *                                the ids of the imports already queued and the cause
     */
    async import(
        listId: number | string,
        subscribers: Iterable<ImportSubscriber> | AsyncIterable<ImportSubscriber>,
        options: ImportOptions = {},
    ): Promise<string[]> {
        const { segments = [], delaySeconds = 0, ...requestOptions } = options;
        if (!Number.isInteger(delaySeconds) || delaySeconds < 0) {
            throw new InvalidArgumentError(
                'The delay must be a whole number of seconds, zero or more.',
            );
        }

        const importIds: string[] = [];
        let lines: string[] = [];
        let bytes = BODY_OVERHEAD;
        let row = 0;
        let sent = 0;

        const flush = async (): Promise<void> => {
            const params: Record<string, unknown> = {
                list_id: listId,
                segments: segments.length === 0 ? null : [...segments],
                json_lines: lines.join('\n'),
            };
            const result =
                delaySeconds > 0
                    ? await this.#client.call(
                          'import.schedulejsonl',
                          { ...params, delay: delaySeconds },
                          requestOptions,
                      )
                    : await this.#client.call('import.jsonl', params, requestOptions);
            for (const importId of Array.isArray(result) ? result : [result]) {
                if (
                    typeof importId === 'string' &&
                    importId !== '' &&
                    !importIds.includes(importId)
                ) {
                    importIds.push(importId);
                }
            }
            sent += lines.length;
            lines = [];
            bytes = BODY_OVERHEAD;
        };

        try {
            for await (const subscriber of subscribers) {
                row++;
                const line = encodeLine(subscriber, row);
                const length = lengthInBody(line);
                if (
                    lines.length > 0 &&
                    (lines.length >= this.#linesPerCall || bytes + length > this.#bytesPerCall)
                ) {
                    await flush();
                }
                lines.push(line);
                bytes += length;
            }
            if (lines.length > 0) {
                await flush();
            }
        } catch (error) {
            // Whatever stopped it (a bad row, a failed call, the source of the rows): the imports
            // already queued must not be lost with it.
            if (sent === 0) {
                throw error;
            }
            throw new ImportInterruptedError(importIds, sent, error);
        }

        return importIds;
    }

    /**
     * Asks NewsMAN for the status of the imports until all of them are finished or failed, or
     * until the time is up.
     *
     * @returns Import id => the last status NewsMAN reported. Check "status" yourself (or use
     *          SubscriberImporter.allFinished) when the time may have run out.
     */
    async waitUntilDone(
        importIds: readonly string[],
        options: WaitOptions = {},
    ): Promise<Record<string, ImportStatus>> {
        const timeout = options.timeout ?? 600_000;
        const interval = options.interval ?? 5000;
        const statuses: Record<string, ImportStatus> = {};
        let pending = [...new Set(importIds)];
        const deadline = this.#now() + timeout;

        for (;;) {
            const still: string[] = [];
            for (const importId of pending) {
                const answer = await this.#client.call(
                    'import.status',
                    { import_id: importId },
                    options.signal === undefined ? {} : { signal: options.signal },
                );
                const status: ImportStatus = isPlainObject(answer)
                    ? answer
                    : { status: typeof answer === 'string' ? answer : undefined };
                statuses[importId] = status;
                if (!STATUS_DONE.includes(status.status ?? '')) {
                    still.push(importId);
                }
            }
            pending = still;
            if (pending.length === 0 || this.#now() + interval > deadline) {
                break;
            }
            if (this.#sleep !== null) {
                await this.#sleep(interval);
                options.signal?.throwIfAborted();
            } else {
                await sleep(interval, options.signal);
            }
        }

        return statuses;
    }

    /** True when every status of waitUntilDone() says the import finished without failing. */
    static allFinished(statuses: Record<string, ImportStatus>): boolean {
        return Object.values(statuses).every((status) => status.status === 'finished');
    }
}

function encodeLine(subscriber: unknown, row: number): string {
    if (!isPlainObject(subscriber)) {
        throw new InvalidArgumentError(`Subscriber ${row} must be an object.`);
    }
    const email = subscriber.email;
    if (typeof email !== 'string' || email.trim() === '') {
        throw new InvalidArgumentError(`Subscriber ${row} has no email.`);
    }
    try {
        return JSON.stringify(subscriber);
    } catch (error) {
        throw new InvalidArgumentError(
            `Subscriber ${row} cannot be encoded as JSON: ${error instanceof Error ? error.message : String(error)}.`,
            { cause: error },
        );
    }
}

/**
 * The bytes a line takes in the request body: the lines travel inside one JSON text, where
 * every quote and backslash of a line is escaped, and so is the line break after it.
 */
function lengthInBody(line: string): number {
    return byteLength(JSON.stringify(line)) - 2 + 2;
}
