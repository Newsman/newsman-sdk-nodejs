import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Input } from '../../../src/cli/input.ts';
import { MockApi } from '../../../src/testing.ts';
import { VERSION } from '../../../src/version.ts';
import { cli, ENV, json, temporaryDirectory, TOKEN } from './helpers.ts';

describe('newsman api', () => {
    it('prints the result of a read operation', async () => {
        const api = new MockApi().reply([{ list_id: 5, list_name: 'Main' }]);
        const run = await cli(['api', 'list.all'], { api });

        expect(run.code).toBe(0);
        expect(json(run.out)).toEqual([{ list_id: 5, list_name: 'Main' }]);
        expect(run.out).toContain('\n    ');
        expect(run.err).toBe('');
    });

    it('sends a read operation as GET with the parameters in the URL', async () => {
        const api = new MockApi().reply({ email: 'john@example.org' });
        await cli(
            ['api', 'subscriber.getByEmail', '--list_id=1000', '--email', 'john@example.org'],
            { api },
        );

        const request = api.lastRequest!;
        expect(request.method).toBe('GET');
        expect(request.url).toBe(
            'https://api.newsman.app/v2/subscriber/getByEmail?list_id=1000&email=john%40example.org',
        );
    });

    it('carries the token and an agent that names the command line tool', async () => {
        const api = new MockApi().reply([]);
        await cli(['api', 'list.all'], { api });

        const headers = api.lastRequest!.headers;
        expect(headers.authorization).toBe(`Bearer ${TOKEN}`);
        expect(headers['user-agent']).toMatch(
            new RegExp(
                `^newsman-sdk-nodejs/${VERSION.replaceAll('.', '\\.')} node/\\d+\\.\\d+ cli$`,
            ),
        );
    });

    it('takes typed values, JSON values, files and dashes for underscores', async () => {
        const directory = temporaryDirectory();
        writeFileSync(join(directory, 'name.txt'), 'From a file');
        const api = new MockApi().reply(77);
        const run = await cli(
            [
                'api',
                'subscriber.saveSubscribe',
                '--list-id=1000',
                '--email=a@newsman.dev',
                `--firstname:file=${join(directory, 'name.txt')}`,
                '--lastname:json=null',
                '--ip=0.0.0.0',
                '--props={"city":"Cluj","age":30}',
                '--compact',
            ],
            { api },
        );

        expect(run.code).toBe(0);
        expect(run.out).toBe('77\n');
        expect(api.lastRequest!.method).toBe('POST');
        expect(api.lastRequest!.params).toEqual({
            list_id: 1000,
            email: 'a@newsman.dev',
            firstname: 'From a file',
            lastname: null,
            ip: '0.0.0.0',
            props: { city: 'Cluj', age: 30 },
        });
    });

    it('keeps digits a text where the parameter is a text, and takes true and false as booleans', async () => {
        const coupon = await cli([
            'api',
            'coupons.addCoupon',
            '--list-id=1000',
            '--name=2026',
            '--type=0',
            '--status=1',
            '--type-data={}',
            '--expire=False',
            '--dry-run',
        ]);
        // A text of digits travels in quotes, so NewsMAN keeps it a text; a number does not.
        expect(json(coupon.out).body).toEqual({
            list_id: 1000,
            name: '"2026"',
            type: '"0"',
            status: 1,
            type_data: {},
            expire: false,
        });

        const variant = await cli([
            'api',
            'abtest.createVariant',
            '--newsletter-id=7',
            '--html=True',
            '--text=false',
            '--props=[]',
            '--dry-run',
        ]);
        expect(json(variant.out).body).toEqual({
            newsletter_id: 7,
            html: true,
            text: false,
            props: [],
        });
    });

    it('takes "null" and an empty value where a parameter may be null, and a list as JSON', async () => {
        const body = async (segments: string): Promise<unknown> =>
            json(
                (
                    await cli([
                        'api',
                        'import.jsonl',
                        '--list-id=5',
                        `--segments=${segments}`,
                        '--json-lines=x',
                        '--dry-run',
                    ])
                ).out,
            ).body.segments;

        expect(await body('null')).toBeNull();
        expect(await body('NULL')).toBeNull();
        expect(await body('')).toBeNull();
        expect(await body('[3, 4]')).toEqual([3, 4]);

        const wrong = await cli([
            'api',
            'import.jsonl',
            '--list-id=5',
            '--segments=abc',
            '--json-lines=x',
            '--dry-run',
        ]);
        expect(wrong.code).toBe(2);
        expect(wrong.err).toContain('--segments takes array or null; "abc" is not one.');
    });

    it('keeps a text that looks like a list a text where the parameter is a text', async () => {
        const run = await cli([
            'api',
            'coupons.addCoupon',
            '--list-id=1000',
            '--name=[1]',
            '--type=x',
            '--status=1',
            '--type-data={}',
            '--expire=false',
            '--dry-run',
        ]);

        // In quotes: the SDK keeps it a text on its way to NewsMAN.
        expect(json(run.out).body.name).toBe('"[1]"');
    });

    it('keeps the word "true" a text where the parameter is a text', async () => {
        const run = await cli([
            'api',
            'coupons.addCoupon',
            '--list-id=1000',
            '--name=true',
            '--type=x',
            '--status=1',
            '--type-data={}',
            '--expire=false',
            '--dry-run',
        ]);

        expect(json(run.out).body.name).toBe('"true"');
    });

    it('takes a short option with its value after "="', async () => {
        const run = await cli([
            'api',
            'subscriber.getByEmail',
            '-p=list_id=5',
            '-p=email=a@b.ro',
            '--dry-run',
        ]);

        expect(run.code).toBe(0);
        expect(json(run.out).url).toContain('list_id=5&email=a%40b.ro');
    });

    it('takes what follows "--" as arguments, never as options', async () => {
        const input = new Input(['api', '--compact', '--', '--dry-run', 'list.all']);

        expect(input.command).toBe('api');
        expect(input.argumentCount).toBe(2);
        expect(input.argument(0)).toBe('--dry-run');
        expect(input.argument(1)).toBe('list.all');
        expect(input.flag('compact')).toBe(true);
        expect(input.flag('dry-run')).toBe(false);
    });

    it('sends a required parameter that may be null as null when it is left out', async () => {
        const api = new MockApi().reply(77);
        await cli(
            [
                'api',
                'subscriber.saveSubscribe',
                '--list_id=1',
                '--email=a@newsman.dev',
                '--ip=0.0.0.0',
            ],
            {
                api,
            },
        );

        expect(api.lastRequest!.params).toEqual({
            list_id: 1,
            email: 'a@newsman.dev',
            firstname: null,
            lastname: null,
            ip: '0.0.0.0',
            props: null,
        });
    });

    it('reads the parameters from the standard input, and options override them', async () => {
        const api = new MockApi().reply({});
        await cli(['api', 'subscriber.getByEmail', '--data=-', '--email=b@newsman.dev'], {
            api,
            stdin: '{"list_id": 9, "email": "a@newsman.dev"}',
        });

        expect(api.lastRequest!.params).toEqual({ list_id: '9', email: 'b@newsman.dev' });
    });

    it('reads the parameters from a file, and takes -p for a name that clashes with an option', async () => {
        const directory = temporaryDirectory();
        writeFileSync(join(directory, 'data.json'), '{"list_id": 9}');
        const api = new MockApi().reply({});
        await cli(
            [
                'api',
                'subscriber.getByEmail',
                `--data=@${join(directory, 'data.json')}`,
                '-p',
                'email=a@newsman.dev',
            ],
            { api },
        );

        expect(api.lastRequest!.params).toEqual({ list_id: '9', email: 'a@newsman.dev' });
    });

    it.each([
        ['no operation', ['api']],
        ['an unknown parameter', ['api', 'list.all', '--nope=1']],
        ['a missing parameter', ['api', 'subscriber.getByEmail', '--list_id=1']],
        [
            'a value of the wrong kind',
            ['api', 'import.csvfile', '--list_id=1', '--segments=abc', '--csv_data=x'],
        ],
        [
            'JSON that is not',
            ['api', 'subscriber.getByEmail', '--list_id:json={', '--email=a@b.ro'],
        ],
        [
            'a file that is not there',
            ['api', 'subscriber.getByEmail', '--list_id=1', '--email:file=/nonexistent/x'],
        ],
        ['data that is a list', ['api', 'list.all', '--data=[1]']],
        ['data that is a number', ['api', 'list.all', '--data=5']],
        ['data that is null', ['api', 'list.all', '--data=null']],
        ['-p without a name', ['api', 'list.all', '-p', '=1']],
        ['--all on an operation without pages', ['api', 'list.all', '--all']],
        [
            'a page size that is not a number',
            ['api', 'newsletter.all', '--list_id=1', '--all', '--page-size=x'],
        ],
        ['an option without its value', ['api', 'subscriber.getByEmail', '--list_id']],
    ])('%s is a usage error and nothing is sent', async (_name, argv) => {
        const run = await cli(argv);

        expect(run.code).toBe(2);
        expect(run.out).toBe('');
        expect(run.err).toMatch(/^Error: /);
        expect(run.api.requests).toHaveLength(0);
    });

    it('names the closest parameter for a mistyped one', async () => {
        const run = await cli(['api', 'subscriber.getByEmail', '--list_id=1', '--emial=a@b.ro']);

        expect(run.err).toContain(
            'subscriber.getByEmail has no parameter "emial". Did you mean "email"?',
        );
        expect(run.err).toContain('Its parameters: list_id, email.');
    });

    it('refuses a positional parameter and names the parameters of the operation', async () => {
        const run = await cli(['api', 'subscriber.getByEmail', '1000', 'a@b.ro']);

        expect(run.code).toBe(2);
        expect(run.err).toContain(
            'Unexpected argument "1000". Parameters are given as --name=value.',
        );
        expect(run.err).toContain('subscriber.getByEmail takes --list_id, --email.');
        expect(run.api.requests).toHaveLength(0);
    });

    it('follows all the pages up to the item limit and prints JSON lines', async () => {
        const api = new MockApi()
            .reply([{ n: 1 }, { n: 2 }])
            .reply([{ n: 3 }, { n: 4 }])
            .reply([{ n: 5 }]);
        const run = await cli(
            [
                'api',
                'newsletter.all',
                '--list_id=1',
                '--all',
                '--page-size=2',
                '--max-items=3',
                '--jsonl',
            ],
            { api },
        );

        expect(run.code).toBe(0);
        expect(run.out).toBe('{"n":1}\n{"n":2}\n{"n":3}\n');
        expect(api.requests).toHaveLength(2);
        expect(api.requests[1]!.params).toMatchObject({ start: '1', limit: '2' });
    });

    it('prints every item of all the pages as one list', async () => {
        const api = new MockApi().reply([{ n: 1 }, { n: 2 }]).reply([{ n: 3 }]);
        const run = await cli(
            ['api', 'newsletter.all', '--list_id=1', '--all', '--page-size=2', '--compact'],
            {
                api,
            },
        );

        expect(run.out).toBe('[{"n":1},{"n":2},{"n":3}]\n');
    });

    it('does not ask for the paging parameters with --all, also where the API requires them', async () => {
        const api = new MockApi().reply([{ code: 'A' }]);
        const run = await cli(
            [
                'api',
                'coupons.getCouponCodes',
                '--list_id=1',
                '--coupon_id=c1',
                '--filter:json=[]',
                '--all',
                '--compact',
            ],
            { api },
        );

        expect(run.code).toBe(0);
        expect(run.out).toBe('[{"code":"A"}]\n');
        expect(api.lastRequest!.params).toMatchObject({ start: '1', limit: '1000' });

        const without = await cli([
            'api',
            'coupons.getCouponCodes',
            '--list_id=1',
            '--coupon_id=c1',
            '--filter:json=[]',
        ]);
        expect(without.code).toBe(2);
        expect(without.err).toContain('coupons.getCouponCodes needs --start, --limit.');
    });

    it('prints a list one item per line with --jsonl', async () => {
        const api = new MockApi().reply([{ a: 1 }, { a: 2 }]);
        const run = await cli(['api', 'list.all', '--jsonl'], { api });

        expect(run.out).toBe('{"a":1}\n{"a":2}\n');
    });

    it('prints on one line with --compact, and an answer that is not a list with --jsonl', async () => {
        const compact = await cli(['api', 'list.all', '--compact'], {
            api: new MockApi().reply([{ a: 1 }]),
        });
        expect(compact.out).toBe('[{"a":1}]\n');

        const spread = await cli(['api', 'list.all'], { api: new MockApi().reply([{ a: 1 }]) });
        expect(spread.out).toBe('[\n    {\n        "a": 1\n    }\n]\n');

        const one = await cli(['api', 'list.all', '--jsonl'], {
            api: new MockApi().reply({ a: { b: 2 } }),
        });
        expect(one.out).toBe('{"a":{"b":2}}\n');
    });

    it('prints the CSV answer as it is, from the CSV variant of the operation', async () => {
        const csv = 'newsletter_id,subject\n7,Hello\n';
        const api = new MockApi().replyCsv(csv);
        const run = await cli(['api', 'newsletter.all', '--list_id=5', '--csv'], { api });

        expect(run.code).toBe(0);
        expect(run.out).toBe(csv);
        expect(api.lastRequest!.url.split('?')[0]).toBe(
            'https://api.newsman.app/v2/newsletter/all.csv',
        );
    });

    it('shows the CSV request of a dry run', async () => {
        const run = await cli(['api', 'newsletter.all', '--list_id=5', '--csv', '--dry-run']);

        expect(run.code).toBe(0);
        expect(json(run.out).url).toContain('/newsletter/all.csv?');
    });

    it('needs no token for a dry run and shows the request without it', async () => {
        const run = await cli(
            [
                'api',
                'subscriber.saveSubscribe',
                '--list_id=5',
                '--email=a@newsman.dev',
                '--ip=0.0.0.0',
                '--dry-run',
            ],
            {
                env: {},
            },
        );

        expect(run.code).toBe(0);
        expect(json(run.out)).toEqual({
            dry_run: true,
            operation: 'subscriber.saveSubscribe',
            effect: 'write',
            http_method: 'POST',
            url: 'https://api.newsman.app/v2/subscriber/saveSubscribe',
            body: {
                list_id: 5,
                email: 'a@newsman.dev',
                firstname: null,
                lastname: null,
                ip: '0.0.0.0',
                props: null,
            },
        });
        expect(run.err).toBe('Dry run: nothing was sent.\n');
        expect(run.api.requests).toHaveLength(0);
    });

    it('never shows the token in a dry run', async () => {
        const run = await cli(
            [
                'api',
                'subscriber.getByEmail',
                '--list_id=5',
                '--email=a@newsman.dev',
                '--dry-run',
                '--quiet',
            ],
            {
                env: ENV,
            },
        );

        expect(run.out + run.err).not.toContain(TOKEN.split('-')[1]);
        expect(run.err).toBe('');
        expect(json(run.out).http_method).toBe('GET');
        expect(json(run.out).body).toBeNull();
    });
});
