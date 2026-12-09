import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { MockApi } from '../../../src/testing.ts';
import { cli, json, temporaryDirectory } from './helpers.ts';

let dir: string;

beforeEach(() => {
    dir = temporaryDirectory();
    writeFileSync(
        join(dir, 'people.csv'),
        '\uFEFFEmail;FirstName;City;\r\n a@x.ro ;Ana;Cluj\r\n;Nobody;Arad\r\n\r\nb@x.ro;;"Ia;și"\r\n',
    );
    writeFileSync(
        join(dir, 'people.jsonl'),
        '{"email":"a@x.ro","firstname":"Ana"}\n\n{"firstname":"No address"}\n',
    );
    writeFileSync(
        join(dir, 'people.json'),
        '[{"email":"a@x.ro"},{"email":"b@x.ro","city":"Arad"},{"email":" "},7]',
    );
});

const linesOf = (api: MockApi): unknown[] =>
    String(api.lastRequest!.params.json_lines)
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line) as unknown);

describe('newsman import', () => {
    it('imports a CSV file and prints the import id', async () => {
        const api = new MockApi().reply(['imp1']);
        const run = await cli(['import', '5', join(dir, 'people.csv')], { api });

        expect(run.code).toBe(0);
        expect(run.out).toBe('imp1\n');
        expect(run.err).toContain(
            '2 subscribers sent in 1 call(s), 1 line(s) without an email skipped.',
        );
        expect(run.err).toContain('newsman api import.status --import_id=ID');
    });

    it('sends a CSV file as JSON lines with the list and the segment', async () => {
        const api = new MockApi().reply(['imp1']);
        await cli(['import', '5', join(dir, 'people.csv'), '--segment=12', '--segment', '13'], {
            api,
        });

        expect(api.lastRequest!.operation).toBe('import.jsonl');
        expect(api.lastRequest!.params).toMatchObject({ list_id: 5, segments: [12, 13] });
    });

    it('sends the CSV rows without the byte order mark, split at semicolons and trimmed', async () => {
        const api = new MockApi().reply(['imp1']);
        await cli(['import', '5', join(dir, 'people.csv')], { api });

        expect(linesOf(api)).toEqual([
            { email: 'a@x.ro', firstname: 'Ana', City: 'Cluj' },
            { email: 'b@x.ro', City: 'Ia;și' },
        ]);
    });

    it('reads a CSV file with commas and one with tabs', async () => {
        writeFileSync(join(dir, 'comma.csv'), 'email,lastname\na@x.ro,"Pop, Ana"\nb@x.ro,Rus');
        writeFileSync(join(dir, 'tab.csv'), 'email\tlastname\na@x.ro\tPop\nb@x.ro\tRus\n');
        const api = new MockApi().reply(['imp1']).reply(['imp2']);

        await cli(['import', '5', join(dir, 'comma.csv')], { api });
        expect(linesOf(api)).toEqual([
            { email: 'a@x.ro', lastname: 'Pop, Ana' },
            { email: 'b@x.ro', lastname: 'Rus' },
        ]);
        await cli(['import', '5', join(dir, 'tab.csv')], { api });
        expect(linesOf(api)).toEqual([
            { email: 'a@x.ro', lastname: 'Pop' },
            { email: 'b@x.ro', lastname: 'Rus' },
        ]);
    });

    it('imports a JSON file', async () => {
        const api = new MockApi().reply(['imp1']);
        const run = await cli(['import', '5', join(dir, 'people.json'), '--json'], { api });

        expect(json(run.out)).toEqual({ import_ids: ['imp1'], subscribers: 2, skipped: 2 });
        expect(linesOf(api)).toEqual([{ email: 'a@x.ro' }, { email: 'b@x.ro', city: 'Arad' }]);
    });

    it('starts the import later with --delay', async () => {
        const api = new MockApi().reply(['imp1']);
        await cli(['import', '5', join(dir, 'people.json'), '--delay=120'], { api });

        expect(api.lastRequest!.operation).toBe('import.schedulejsonl');
        expect(api.lastRequest!.params).toMatchObject({ delay: 120 });
    });

    it('imports a JSON Lines file and waits for the result', async () => {
        const api = new MockApi()
            .reply(['imp2'])
            .reply({ status: 'finished', total_rows: 1, data: { new: 1, updated: 0, invalid: 0 } });
        const run = await cli(['import', '5', join(dir, 'people.jsonl'), '--wait', '--json'], {
            api,
        });
        const result = json(run.out);

        expect(run.code).toBe(0);
        expect(result.import_ids).toEqual(['imp2']);
        expect(result.subscribers).toBe(1);
        expect(result.skipped).toBe(1);
        expect(result.statuses.imp2.status).toBe('finished');
        expect(api.requests[1]!.operation).toBe('import.status');
    });

    it('prints the result of a waited import as a table', async () => {
        const api = new MockApi()
            .reply(['imp2'])
            .reply({ status: 'finished', data: { new: 1, updated: 2, invalid: 3 } });
        const run = await cli(['import', '5', join(dir, 'people.jsonl'), '--wait'], { api });

        expect(run.out).toBe(
            'IMPORT  STATUS    NEW  UPDATED  INVALID\nimp2    finished  1    2        3\n',
        );
    });

    it('gives the API exit code for an import that ends in an error', async () => {
        const api = new MockApi().reply(['imp2']).reply({ status: 'error', data: {} });
        const run = await cli(['import', '5', join(dir, 'people.jsonl'), '--wait'], { api });

        expect(run.code).toBe(4);
        expect(run.err).toContain('Not every import finished: see the status above.');
    });

    it.each([
        ['a missing file', 'nope.csv', 'cannot be read'],
        ['a directory', '.', 'cannot be read'],
    ])('%s is a usage error', async (_name, file, message) => {
        const run = await cli(['import', '5', join(dir, file)]);

        expect(run.code).toBe(2);
        expect(run.err).toContain(message);
        expect(run.api.requests).toHaveLength(0);
    });

    it('without a file shows how the command is used', async () => {
        const run = await cli(['import', '5']);

        expect(run.code).toBe(2);
        expect(run.err).toContain('Usage: newsman import <list_id> <file>.');
    });

    it('a JSON file that holds no list is a usage error', async () => {
        for (const content of ['5', '"a@x.ro"', 'null', '{']) {
            writeFileSync(join(dir, 'odd.json'), content);
            const run = await cli(['import', '5', join(dir, 'odd.json')]);

            expect(run.code).toBe(2);
            expect(run.err).toContain('is not a JSON list of subscribers.');
            expect(run.api.requests).toHaveLength(0);
        }
    });

    it('a CSV file without an email column is a usage error and nothing is sent', async () => {
        writeFileSync(join(dir, 'bad.csv'), 'name,city\nAna,Cluj\n');
        const run = await cli(['import', '5', join(dir, 'bad.csv')]);

        expect(run.code).toBe(2);
        expect(run.err).toContain('must name the columns, and one of them must be "email"');
        expect(run.api.requests).toHaveLength(0);
    });

    it('an empty file and a JSON Lines file with a broken line are usage errors', async () => {
        writeFileSync(join(dir, 'empty.csv'), '');
        writeFileSync(join(dir, 'broken.jsonl'), '{"email":"a@x.ro"}\nnot json\n');

        const empty = await cli(['import', '5', join(dir, 'empty.csv')]);
        expect(empty.code).toBe(2);
        expect(empty.err).toContain('is empty');

        const broken = await cli(['import', '5', join(dir, 'broken.jsonl')]);
        expect(broken.code).toBe(2);
        expect(broken.err).toContain('Line 2 of');
        expect(broken.api.requests).toHaveLength(0);
    });

    it('is refused in read-only mode', async () => {
        const run = await cli(['import', '5', join(dir, 'people.csv'), '--read-only']);

        expect(run.code).toBe(7);
        expect(run.api.requests).toHaveLength(0);
    });

    it('names the imports already queued when it stops part-way, and fails as its cause', async () => {
        // More rows than one call takes (50000), so there is a second call to fail.
        let rows = 'email\n';
        for (let n = 0; n < 50001; n++) {
            rows += `u${n}@x.ro\n`;
        }
        writeFileSync(join(dir, 'many.csv'), rows);
        const api = new MockApi().reply(['imp1']).replyError(15, 'Too many requests');
        const run = await cli(['import', '5', join(dir, 'many.csv')], { api });

        expect(run.code).toBe(5);
        expect(run.out).toBe('');
        expect(run.err).toContain(
            'The first 50000 subscribers were sent; NewsMAN is importing them as: imp1.',
        );
        expect(run.err).toContain('Too many requests');
        expect(api.requests).toHaveLength(2);
    });

    it('waits no longer than --wait-timeout: below the 5 s between two checks it asks once', async () => {
        const api = new MockApi().reply(['imp2']).always(() => ({ status: 'running' }));
        const run = await cli(
            ['import', '5', join(dir, 'people.jsonl'), '--wait', '--wait-timeout=4', '--json'],
            { api },
        );

        expect(run.code).not.toBe(0);
        expect(json(run.out).statuses.imp2.status).toBe('running');
        expect(api.requests.filter((r) => r.operation === 'import.status')).toHaveLength(1);
    }, 3000);

    it('keeps a list id or a segment id that is not a plain whole number as the text it is', async () => {
        const api = new MockApi().reply(['imp1']);
        await cli(['import', '007', join(dir, 'people.csv'), '--segment=1e3', '--segment=12'], {
            api,
        });

        expect(api.lastRequest!.params).toMatchObject({ list_id: '007', segments: ['1e3', 12] });
    });
});
