/**
 * Fetches the CSV files behind the links the "download" operations return.
 *
 *     const link = await newsman.download.subscribed({ list_id: 1000 });
 *     for await (const row of readCsvRows(link)) {     // { email: ..., firstname: ... }
 *     }
 *
 * A link works only from the IP address that asked for it (or the addresses given to
 * download.search), for a limited time and at most 100 times. NewsMAN builds the file when the
 * link is opened, so a large list takes a while. The file is read as it arrives, never held in
 * memory. To save it to disk on Node.js: saveCsvFile() of "@newsman/newsman-sdk/node".
 */

import type { FetchLike } from './config.ts';
import { InvalidArgumentError, InvalidResponseError, TransportError } from './errors.ts';

export interface DownloadOptions {
    /**
     * The longest silence accepted, in milliseconds: until the answer starts, and then between
     * two pieces of the file. Default 600000 (ten minutes: NewsMAN builds the file first).
     */
    timeout?: number;
    /** The function that makes the HTTP call. Default: the `fetch` of the runtime. */
    fetch?: FetchLike;
    /** Stops the download. */
    signal?: AbortSignal;
}

/**
 * Reads the file behind a download link row by row. The first row of the file names the
 * columns; every row comes back as column name => value.
 *
 * The rows arrive while the file is still downloading: a failure on the network shows up in the
 * middle of the loop, after some rows were handed over.
 *
 * @throws InvalidArgumentError When the link is not an https URL (at once, before the loop)
 * @throws TransportError       When the download fails on the network, while iterating
 * @throws InvalidResponseError When the link answers anything but the file (404 once it expired), while iterating
 */
export function readCsvRows(
    url: string,
    options: DownloadOptions = {},
): AsyncGenerator<Record<string, string>, void, undefined> {
    assertDownloadUrl(url);

    return rowsOf(url, options);
}

async function* rowsOf(
    url: string,
    options: DownloadOptions,
): AsyncGenerator<Record<string, string>, void, undefined> {
    // The decoder steps over the UTF-8 byte order mark, when the file starts with one.
    const decoder = new TextDecoder('utf-8');
    const parser = new CsvParser();
    let header: string[] | null = null;

    const records = function* (rows: string[][]): Generator<Record<string, string>> {
        for (const fields of rows) {
            if (header === null) {
                header = fields;
                continue;
            }
            const record: Record<string, string> = {};
            header.forEach((name, index) => {
                record[name] = fields[index] ?? '';
            });
            yield record;
        }
    };

    for await (const chunk of openDownload(url, options)) {
        yield* records(parser.push(decoder.decode(chunk, { stream: true })));
    }
    yield* records(parser.push(decoder.decode()));
    yield* records(parser.end());
}

/**
 * @internal The bytes of the file behind a download link, as they arrive. The call is made when
 * the first piece is asked for.
 */
export async function* openDownload(
    url: string,
    options: DownloadOptions = {},
): AsyncGenerator<Uint8Array, void, undefined> {
    assertDownloadUrl(url);
    const timeout = options.timeout ?? 600_000;
    if (!Number.isFinite(timeout) || timeout <= 0) {
        throw new InvalidArgumentError('The timeout must be greater than zero.');
    }
    const fetcher = options.fetch ?? globalThis.fetch;
    if (typeof fetcher !== 'function') {
        throw new InvalidArgumentError('This runtime has no fetch: give one in the options.');
    }

    const controller = new AbortController();
    const caller = options.signal;
    const onAbort = (): void => controller.abort(caller?.reason);
    caller?.throwIfAborted();
    caller?.addEventListener('abort', onAbort, { once: true });

    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = (): void => {
        timer = setTimeout(() => {
            timedOut = true;
            controller.abort();
        }, timeout);
    };
    const disarm = (): void => clearTimeout(timer);
    const failure = (error: unknown): unknown => {
        if (caller?.aborted === true) {
            return caller.reason;
        }
        if (timedOut) {
            return new TransportError(`The download failed: nothing received for ${timeout} ms.`, {
                code: 'TIMEOUT',
                timedOut: true,
            });
        }
        if (error instanceof InvalidResponseError) {
            return error;
        }
        const details = error as {
            message?: unknown;
            code?: unknown;
            cause?: { message?: unknown; code?: unknown };
        } | null;
        const code = [details?.cause?.code, details?.code].find(
            (value): value is string => typeof value === 'string',
        );
        const reason = [details?.cause?.message, details?.message].find(
            (value): value is string => typeof value === 'string' && value !== '',
        );

        return new TransportError(
            `The download failed: ${reason ?? 'no response'}${code === undefined ? '' : ` (${code})`}.`,
            { code: code ?? '', cause: error },
        );
    };

    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    try {
        arm();
        let response: Response;
        try {
            response = await fetcher(url, {
                method: 'GET',
                headers: { 'User-Agent': 'newsman-sdk-nodejs' },
                redirect: 'manual',
                signal: controller.signal,
            });
            if (response.status !== 200) {
                const excerpt = await response.text().catch(() => '');
                throw new InvalidResponseError(
                    `The download link answered HTTP ${response.status}${
                        response.status === 404
                            ? ' (it expired, or is used from another IP address)'
                            : ''
                    }.`,
                    'download',
                    response.status,
                    excerpt,
                );
            }
        } catch (error) {
            throw failure(error);
        } finally {
            disarm();
        }

        if (response.body === null) {
            return;
        }
        const stream = response.body.getReader();
        reader = stream;
        const next = async (): Promise<Uint8Array | null> => {
            // A fetch of one's own may not tie the body to the signal: checked here as well.
            caller?.throwIfAborted();
            arm();
            try {
                const piece = await stream.read();

                return piece.done ? null : (piece.value as Uint8Array);
            } catch (error) {
                throw failure(error);
            } finally {
                disarm();
            }
        };
        for (let piece = await next(); piece !== null; piece = await next()) {
            yield piece;
        }
    } finally {
        disarm();
        caller?.removeEventListener('abort', onAbort);
        // The loop was left early (a break, an error): the rest of the file is not wanted.
        await reader?.cancel().catch(() => undefined);
    }
}

/** @internal */
export function assertDownloadUrl(url: string): void {
    let parsed: URL | null = null;
    try {
        parsed = new URL(url);
    } catch {
        // Refused below.
    }
    const loopback =
        parsed !== null && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
    if (
        parsed === null ||
        parsed.hostname === '' ||
        !(parsed.protocol === 'https:' || (parsed.protocol === 'http:' && loopback))
    ) {
        throw new InvalidArgumentError('The download link must be an https URL.');
    }
}

/**
 * @internal Reads CSV text given in pieces: fields in double quotes may hold commas, line breaks
 * and doubled quotes; empty lines are skipped.
 */
export class CsvParser {
    #row: string[] = [];
    #field = '';
    /** Inside a quoted field. */
    #quoted = false;
    /** A quote was seen inside a quoted field: the next character says whether it closes the field. */
    #quotePending = false;
    /** The field under way was opened with a quote (so an empty one still counts). */
    #wasQuoted = false;
    #afterCarriageReturn = false;
    readonly #separator: string;

    /** @param separator The character between two fields */
    constructor(separator = ',') {
        this.#separator = separator;
    }

    push(text: string): string[][] {
        const rows: string[][] = [];
        for (let index = 0; index < text.length; index++) {
            const char = text[index] as string;

            if (this.#quoted) {
                if (this.#quotePending) {
                    this.#quotePending = false;
                    if (char === '"') {
                        this.#field += '"';
                        continue;
                    }
                    this.#quoted = false;
                    // The quote closed the field: the character is read as any other, below.
                } else if (char === '"') {
                    this.#quotePending = true;
                    continue;
                } else {
                    this.#field += char;
                    continue;
                }
            }

            const afterCarriageReturn = this.#afterCarriageReturn;
            this.#afterCarriageReturn = false;
            if (char === '"' && this.#field === '' && !this.#wasQuoted) {
                this.#quoted = true;
                this.#wasQuoted = true;
            } else if (char === this.#separator) {
                this.#row.push(this.#field);
                this.#field = '';
                this.#wasQuoted = false;
                // A row that ends on a comma still has its last, empty field.
                this.#rowOpen = true;
            } else if (char === '\n') {
                if (!afterCarriageReturn) {
                    this.#endRow(rows);
                }
            } else if (char === '\r') {
                this.#endRow(rows);
                this.#afterCarriageReturn = true;
            } else {
                this.#field += char;
            }
        }

        return rows;
    }

    /** The last row, when the text does not end with a line break. */
    end(): string[][] {
        const rows: string[][] = [];
        this.#quoted = false;
        this.#quotePending = false;
        this.#endRow(rows);

        return rows;
    }

    #rowOpen = false;

    #endRow(rows: string[][]): void {
        if (this.#rowOpen || this.#field !== '' || this.#wasQuoted) {
            this.#row.push(this.#field);
            rows.push(this.#row);
        }
        this.#row = [];
        this.#field = '';
        this.#wasQuoted = false;
        this.#rowOpen = false;
    }
}
