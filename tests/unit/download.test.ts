import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
    InvalidArgumentError,
    InvalidResponseError,
    TransportError,
    readCsvRows,
} from '../../src/index.ts';
import { CsvParser } from '../../src/download.ts';
import { saveCsvFile } from '../../src/node.ts';
import { collect, thrownBy } from './helpers.ts';

const LINK = 'https://newsman.app/download/abc.csv';

/** A fetch that answers with the bytes in pieces of the given size. */
function serving(body: string | Uint8Array, status = 200, pieceSize = 0) {
    const calls: { url: string; init: RequestInit }[] = [];
    const bytes = typeof body === 'string' ? new TextEncoder().encode(body) : body;
    const fetch = (url: string, init: RequestInit): Promise<Response> => {
        calls.push({ url, init });
        if (pieceSize === 0) {
            return Promise.resolve(new Response(bytes, { status }));
        }
        let offset = 0;
        const stream = new ReadableStream<Uint8Array>({
            pull(controller) {
                if (offset >= bytes.length) {
                    controller.close();

                    return;
                }
                controller.enqueue(bytes.slice(offset, offset + pieceSize));
                offset += pieceSize;
            },
        });

        return Promise.resolve(new Response(stream, { status }));
    };

    return { fetch, calls };
}

const CSV =
    '﻿"email","firstname","note"\r\n' +
    '"ana@newsman.dev","Ana","says ""hi"", twice"\r\n' +
    '\r\n' +
    'ion@newsman.dev,Ion,"two\nlines"\r\n' +
    '"șt@newsman.dev","Ștefan"\r\n' +
    'last@newsman.dev,,';

const RECORDS = [
    { email: 'ana@newsman.dev', firstname: 'Ana', note: 'says "hi", twice' },
    { email: 'ion@newsman.dev', firstname: 'Ion', note: 'two\nlines' },
    { email: 'șt@newsman.dev', firstname: 'Ștefan', note: '' },
    { email: 'last@newsman.dev', firstname: '', note: '' },
];

describe('reading the rows of a download', () => {
    it('reads the rows as records keyed by the header', async () => {
        const { fetch, calls } = serving(CSV);

        expect(await collect(readCsvRows(LINK, { fetch }))).toEqual(RECORDS);
        expect(calls).toHaveLength(1);
        expect(calls[0]?.url).toBe(LINK);
        expect(calls[0]?.init.redirect).toBe('manual');
    });

    it.each([1, 2, 3, 7])(
        'reads the same when the file arrives %d byte(s) at a time',
        async (pieceSize) => {
            expect(
                await collect(readCsvRows(LINK, { fetch: serving(CSV, 200, pieceSize).fetch })),
            ).toEqual(RECORDS);
        },
    );

    it('gives nothing for an empty file or a file with only a header', async () => {
        expect(await collect(readCsvRows(LINK, { fetch: serving('').fetch }))).toEqual([]);
        expect(
            await collect(readCsvRows(LINK, { fetch: serving('email,firstname\n').fetch })),
        ).toEqual([]);
    });

    it.each([
        'http://newsman.app/x.csv',
        'file:///etc/passwd',
        'ftp://newsman.app/x',
        'not a url',
        '',
    ])('refuses the address %j at once', (url) => {
        const { fetch, calls } = serving(CSV);

        expect(() => readCsvRows(url, { fetch })).toThrow(InvalidArgumentError);
        expect(calls).toHaveLength(0);
    });

    it('accepts plain http for this machine only', async () => {
        expect(
            await collect(
                readCsvRows('http://127.0.0.1:8080/x.csv', { fetch: serving('a\n1\n').fetch }),
            ),
        ).toEqual([{ a: '1' }]);
    });

    it('reports a link that expired', async () => {
        const error = await thrownBy(() =>
            collect(readCsvRows(LINK, { fetch: serving('Not found', 404).fetch })),
        );

        expect(error).toBeInstanceOf(InvalidResponseError);
        expect(error.status).toBe(404);
        expect(error.message).toBe(
            'The download link answered HTTP 404 (it expired, or is used from another IP address).',
        );
        expect(error.bodyExcerpt).toBe('Not found');
    });

    it('does not follow a redirect', async () => {
        const error = await thrownBy(() =>
            collect(readCsvRows(LINK, { fetch: serving('', 302).fetch })),
        );

        expect(error).toBeInstanceOf(InvalidResponseError);
        expect(error.status).toBe(302);
    });

    it('reports a network failure as a TransportError', async () => {
        const fetch = (): Promise<Response> =>
            Promise.reject(
                Object.assign(new TypeError('fetch failed'), {
                    cause: { code: 'ECONNRESET', message: 'socket hang up' },
                }),
            );

        const error = await thrownBy(() => collect(readCsvRows(LINK, { fetch })));

        expect(error).toBeInstanceOf(TransportError);
        expect(error.code).toBe('ECONNRESET');
        expect(error.message).toBe('The download failed: socket hang up (ECONNRESET).');
    });

    it('gives up when nothing arrives for longer than the timeout', async () => {
        const fetch = (_url: string, init: RequestInit): Promise<Response> =>
            new Promise((_resolve, reject) => {
                init.signal?.addEventListener('abort', () =>
                    reject(new DOMException('aborted', 'AbortError')),
                );
            });

        const error = await thrownBy(() => collect(readCsvRows(LINK, { fetch, timeout: 20 })));

        expect(error).toBeInstanceOf(TransportError);
        expect(error.timedOut).toBe(true);
    });

    it('stops with the reason of the caller', async () => {
        const controller = new AbortController();
        const rows = readCsvRows(LINK, {
            fetch: serving(CSV, 200, 1).fetch,
            signal: controller.signal,
        });

        const error = await thrownBy(async () => {
            for await (const row of rows) {
                expect(row.email).toBe('ana@newsman.dev');
                controller.abort(new Error('enough'));
            }
        });

        expect(error.message).toBe('enough');
    });
});

describe('the CSV reader', () => {
    const parse = (text: string): string[][] => {
        const parser = new CsvParser();

        return [...parser.push(text), ...parser.end()];
    };

    it.each([
        [
            'a,b\n1,2\n',
            [
                ['a', 'b'],
                ['1', '2'],
            ],
        ],
        [
            'a,b\r\n1,2',
            [
                ['a', 'b'],
                ['1', '2'],
            ],
        ],
        [
            'a,b\r1,2\r',
            [
                ['a', 'b'],
                ['1', '2'],
            ],
        ],
        ['"a,1","b""c"\n', [['a,1', 'b"c']]],
        ['"",x\n', [['', 'x']]],
        ['""\n', [['']]],
        ['a,\n', [['a', '']]],
        [',\n', [['', '']]],
        ['\n\n a \n\n', [[' a ']]],
        ['"multi\r\nline",z', [['multi\r\nline', 'z']]],
        ['a"b,c\n', [['a"b', 'c']]],
    ])('reads %j', (text, rows) => {
        expect(parse(text)).toEqual(rows);
    });
});

describe('saving a download to a file', () => {
    let directory: string;
    beforeEach(() => {
        directory = mkdtempSync(join(tmpdir(), 'newsman-sdk-test-'));
    });
    afterEach(() => {
        rmSync(directory, { recursive: true, force: true });
    });

    it('writes the file and gives back its size', async () => {
        const path = join(directory, 'subscribed.csv');

        const size = await saveCsvFile(LINK, path, { fetch: serving(CSV, 200, 5).fetch });

        expect(readFileSync(path, 'utf8')).toBe(CSV);
        expect(size).toBe(new TextEncoder().encode(CSV).length);
        expect(readdirSync(directory)).toEqual(['subscribed.csv']);
    });

    it('replaces the file that was already there', async () => {
        const path = join(directory, 'subscribed.csv');
        writeFileSync(path, 'old');
        await saveCsvFile(LINK, path, { fetch: serving('new\n').fetch });

        expect(readFileSync(path, 'utf8')).toBe('new\n');
    });

    it('leaves no file after a 404, and keeps the file that was already there', async () => {
        const fresh = join(directory, 'fresh.csv');
        const kept = join(directory, 'kept.csv');
        writeFileSync(kept, 'old');

        expect(
            await thrownBy(() => saveCsvFile(LINK, fresh, { fetch: serving('gone', 404).fetch })),
        ).toBeInstanceOf(InvalidResponseError);
        expect(
            await thrownBy(() => saveCsvFile(LINK, kept, { fetch: serving('gone', 404).fetch })),
        ).toBeInstanceOf(InvalidResponseError);
        expect(readdirSync(directory)).toEqual(['kept.csv']);
        expect(readFileSync(kept, 'utf8')).toBe('old');
    });

    it('refuses a file address and a path that cannot be written, without using the link', async () => {
        const { fetch, calls } = serving(CSV);

        expect(
            await thrownBy(() =>
                saveCsvFile('file:///etc/passwd', join(directory, 'x.csv'), { fetch }),
            ),
        ).toBeInstanceOf(InvalidArgumentError);
        const error = await thrownBy(() =>
            saveCsvFile(LINK, join(directory, 'missing', 'x.csv'), { fetch }),
        );
        expect(error).toBeInstanceOf(InvalidArgumentError);
        expect(error.message).toContain('cannot be written');
        expect(calls).toHaveLength(0);
    });
});
