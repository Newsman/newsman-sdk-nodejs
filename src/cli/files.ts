import { createReadStream, readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { createInterface } from 'node:readline';
import { CsvParser } from '../download.ts';
import type { ImportSubscriber } from '../import.ts';
import { UsageError } from './exit-code.ts';

/** Counted while a file is read: the rows handed over and the rows left out for having no email. */
export interface FileCounters {
    read: number;
    skipped: number;
}

const hasEmail = (row: unknown): row is ImportSubscriber =>
    typeof row === 'object' &&
    row !== null &&
    !Array.isArray(row) &&
    typeof (row as { email?: unknown }).email === 'string' &&
    (row as { email: string }).email.trim() !== '';

/** Reads the subscribers of a CSV, JSON Lines or JSON file, one at a time. */
export async function* subscribersFromFile(
    path: string,
    counters: FileCounters,
): AsyncGenerator<ImportSubscriber, void, undefined> {
    const extension = extname(path).slice(1).toLowerCase();

    if (extension === 'json') {
        let decoded: unknown = null;
        try {
            decoded = JSON.parse(readFileSync(path, 'utf8'));
        } catch {
            // Refused below.
        }
        if (typeof decoded !== 'object' || decoded === null) {
            throw new UsageError(`The file ${path} is not a JSON list of subscribers.`);
        }
        for (const row of Object.values(decoded)) {
            if (hasEmail(row)) {
                counters.read++;
                yield row;
            } else {
                counters.skipped++;
            }
        }

        return;
    }

    if (extension === 'jsonl' || extension === 'ndjson') {
        const lines = createInterface({
            input: createReadStream(path, 'utf8'),
            crlfDelay: Infinity,
        });
        let lineNumber = 0;
        for await (const line of lines) {
            lineNumber++;
            if (line.trim() === '') {
                continue;
            }
            let row: unknown = null;
            try {
                row = JSON.parse(line);
            } catch {
                // Refused below.
            }
            if (typeof row !== 'object' || row === null) {
                throw new UsageError(`Line ${lineNumber} of ${path} is not a JSON object.`);
            }
            if (hasEmail(row)) {
                counters.read++;
                yield row;
            } else {
                counters.skipped++;
            }
        }

        return;
    }

    // CSV. A byte order mark is skipped; the separator is the one the header line uses most.
    let parser: CsvParser | null = null;
    let columns: string[] | null = null;
    let pending = '';
    let first = true;

    const rowsOf = function* (rows: string[][]): Generator<ImportSubscriber, void, undefined> {
        for (const cells of rows) {
            if (columns === null) {
                columns = cells.map((cell) => {
                    const name = cell.trim();
                    const lower = name.toLowerCase();

                    return ['email', 'firstname', 'lastname', 'ip'].includes(lower) ? lower : name;
                });
                if (!columns.includes('email')) {
                    throw new UsageError(
                        `The first line of ${path} must name the columns, and one of them must be "email".`,
                    );
                }
                continue;
            }
            const row: Record<string, string> = {};
            columns.forEach((column, index) => {
                const value = cells[index];
                if (column !== '' && value !== undefined && value !== '') {
                    row[column] = value;
                }
            });
            const email = (row.email ?? '').trim();
            if (email === '') {
                counters.skipped++;
                continue;
            }
            row.email = email;
            counters.read++;
            yield row as ImportSubscriber;
        }
    };

    for await (const chunk of createReadStream(path, 'utf8') as AsyncIterable<string>) {
        let text = chunk;
        if (first) {
            first = false;
            text = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
        }
        if (parser === null) {
            // The separator is chosen from the whole first line.
            pending += text;
            const end = pending.search(/\r|\n/);
            if (end === -1) {
                continue;
            }
            parser = new CsvParser(separatorOf(pending.slice(0, end)));
            text = pending;
            pending = '';
        }
        yield* rowsOf(parser.push(text));
    }
    if (parser === null) {
        if (pending === '') {
            throw new UsageError(`The file ${path} is empty.`);
        }
        parser = new CsvParser(separatorOf(pending));
        yield* rowsOf(parser.push(pending));
    }
    yield* rowsOf(parser.end());
    if (columns === null) {
        throw new UsageError(`The file ${path} is empty.`);
    }
}

function separatorOf(headerLine: string): string {
    const count = (separator: string): number => headerLine.split(separator).length - 1;
    let separator = ',';
    for (const candidate of [';', '\t']) {
        if (count(candidate) > count(separator)) {
            separator = candidate;
        }
    }

    return separator;
}
