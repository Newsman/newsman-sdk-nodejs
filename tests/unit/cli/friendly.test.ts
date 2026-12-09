import { describe, expect, it } from 'vitest';
import { MockApi } from '../../../src/testing.ts';
import { cli, json } from './helpers.ts';

const SEND_ID = '0f2c6a4e-d2b1-11f0-8f3a-5b7d6c9e1a2b';

describe('newsman lists', () => {
    it('prints a table and makes control characters harmless', async () => {
        const api = new MockApi().reply([
            { list_id: 5, list_name: 'Main', list_type: 'newsletter' },
            { list_id: 16, list_name: 'Evil\u001b[31m\nname', list_type: 'sms' },
        ]);
        const run = await cli(['lists'], { api });

        expect(run.code).toBe(0);
        expect(run.out).toBe(
            'ID  TYPE        NAME\n5   newsletter  Main\n16  sms         Evil [31m name\n',
        );
    });

    it('prints the answer as it is with --json', async () => {
        const api = new MockApi().reply([{ list_id: 5 }]);
        const run = await cli(['lists', '--json', '--compact'], { api });

        expect(run.out).toBe('[{"list_id":5}]\n');
    });
});

describe('newsman subscriber', () => {
    it('prints the fields of the subscriber', async () => {
        const api = new MockApi().reply({
            subscriber_id: 9,
            email: 'a@x.ro',
            props: { city: 'Cluj' },
            active: true,
        });
        const run = await cli(['subscriber', '5', 'a@x.ro'], { api });

        expect(run.code).toBe(0);
        expect(run.out).toBe(
            'FIELD          VALUE\nsubscriber_id  9\nemail          a@x.ro\nprops          {"city":"Cluj"}\nactive         true\n',
        );
        expect(api.lastRequest!.operation).toBe('subscriber.getByEmail');
        expect(api.lastRequest!.params).toEqual({ list_id: '5', email: 'a@x.ro' });
    });

    it('leaves the cell of a field without a value empty', async () => {
        const api = new MockApi().reply({ email: 'a@x.ro', phone: null, city: 'Cluj' });
        const run = await cli(['subscriber', '5', 'a@x.ro'], { api });

        expect(run.out).toBe('FIELD  VALUE\nemail  a@x.ro\nphone\ncity   Cluj\n');
    });

    it('prints the subscriber as it is with --json', async () => {
        const api = new MockApi().reply({ subscriber_id: 9, email: 'a@x.ro' });
        const run = await cli(['subscriber', '5', 'a@x.ro', '--json', '--compact'], { api });

        expect(run.out).toBe('{"subscriber_id":9,"email":"a@x.ro"}\n');
    });
});

describe('newsman subscribe', () => {
    it('saves the subscriber and prints its id', async () => {
        const api = new MockApi().reply(4455);
        const run = await cli(['subscribe', '5', 'a@newsman.dev'], { api });

        expect(run.code).toBe(0);
        expect(run.out).toBe('a@newsman.dev is subscribed to list 5 (subscriber id 4455).\n');
    });

    it('calls saveSubscribe with the given values', async () => {
        const api = new MockApi().reply(4455);
        await cli(
            [
                'subscribe',
                '5',
                'a@newsman.dev',
                '--firstname=Ana',
                '--lastname',
                'Pop',
                '--ip=10.1.2.3',
                '--prop',
                'city=Cluj',
                '--prop=note=a=b',
            ],
            { api },
        );

        expect(api.lastRequest!.operation).toBe('subscriber.saveSubscribe');
        expect(api.lastRequest!.params).toEqual({
            list_id: 5,
            email: 'a@newsman.dev',
            firstname: 'Ana',
            lastname: 'Pop',
            ip: '10.1.2.3',
            props: { city: 'Cluj', note: 'a=b' },
        });
    });

    it('sends 0.0.0.0 when the IP address is not known', async () => {
        const api = new MockApi().reply(1);
        await cli(['subscribe', '5', 'a@newsman.dev'], { api });

        expect(api.lastRequest!.params).toMatchObject({
            ip: '0.0.0.0',
            firstname: null,
            props: null,
        });
    });

    it('with a confirmation email is refused without --yes', async () => {
        const run = await cli(['subscribe', '5', 'a@newsman.dev', '--double-opt-in']);

        expect(run.code).toBe(7);
        expect(run.err).toContain(
            'subscriber.initSubscribe makes NewsMAN send messages to people.',
        );
        expect(run.api.requests).toHaveLength(0);
    });

    it('with a confirmation email calls initSubscribe', async () => {
        const api = new MockApi().reply(true);
        const run = await cli(
            ['subscribe', '5', 'a@newsman.dev', '--double-opt-in', '--form-id=f1', '--yes'],
            { api },
        );

        expect(run.code).toBe(0);
        expect(run.out).toContain('A confirmation email is on its way to a@newsman.dev.');
        expect(api.lastRequest!.operation).toBe('subscriber.initSubscribe');
        expect(api.lastRequest!.params).toMatchObject({ list_id: 5, options: { form_id: 'f1' } });
    });

    it('with a confirmation email and no form sends no form, never an empty one', async () => {
        for (const form of [[], ['--form-id=']]) {
            const api = new MockApi().reply(true);
            const run = await cli(
                ['subscribe', '5', 'a@newsman.dev', '--double-opt-in', ...form, '--yes'],
                { api },
            );

            expect(run.code).toBe(0);
            expect(api.lastRequest!.operation).toBe('subscriber.initSubscribe');
            expect(api.lastRequest!.params.options).toBeNull();
        }
    });

    it('says which operation ran with --json', async () => {
        const api = new MockApi().reply(4455);
        const run = await cli(['subscribe', '5', 'a@newsman.dev', '--json'], { api });

        expect(json(run.out)).toEqual({ operation: 'subscriber.saveSubscribe', result: 4455 });
    });

    it.each([
        [
            'the arguments in the wrong order',
            ['subscribe', 'a@newsman.dev', '5'],
            'is not an email address. The list id comes first',
        ],
        [
            'a form id without a confirmation email',
            ['subscribe', '5', 'a@newsman.dev', '--form-id=f1'],
            '--form-id is used with --double-opt-in.',
        ],
        [
            'an unknown option',
            ['subscribe', '5', 'a@newsman.dev', '--nope=1'],
            'Unknown option --nope. Run "newsman help subscribe".',
        ],
        [
            'a property without a name',
            ['subscribe', '5', 'a@newsman.dev', '--prop', '=x'],
            '--prop takes name=value',
        ],
        ['a missing email', ['subscribe', '5'], 'Usage: newsman subscribe <list_id> <email>.'],
    ])('%s is a usage error', async (_name, argv, message) => {
        const run = await cli(argv);

        expect(run.code).toBe(2);
        expect(run.err).toContain(message);
        expect(run.api.requests).toHaveLength(0);
    });
});

describe('newsman unsubscribe', () => {
    it('is refused without --yes', async () => {
        const run = await cli(['unsubscribe', '5', 'a@newsman.dev']);

        expect(run.code).toBe(7);
        expect(run.api.requests).toHaveLength(0);
    });

    it('asks a person, naming the address and the list', async () => {
        const api = new MockApi().reply(true);
        const run = await cli(['unsubscribe', '5', 'a@newsman.dev'], {
            api,
            interactive: true,
            stdin: 'yes\n',
        });

        expect(run.code).toBe(0);
        expect(run.err).toContain('Unsubscribe a@newsman.dev from list 5? Type "yes" to go on:');
    });

    it('unsubscribes the address with --yes', async () => {
        const api = new MockApi().reply(true);
        const run = await cli(['unsubscribe', '5', 'a@newsman.dev', '--yes'], { api });

        expect(run.code).toBe(0);
        expect(run.out).toBe('a@newsman.dev is unsubscribed from list 5.\n');
        expect(api.lastRequest!.operation).toBe('subscriber.saveUnsubscribe');
        expect(api.lastRequest!.params).toEqual({
            list_id: 5,
            email: 'a@newsman.dev',
            ip: '0.0.0.0',
        });
    });
});

describe('newsman send-status', () => {
    const history = [
        {
            action: 'view',
            timestamp: 1765100100,
            data: { email: 'a@x.ro', send_id: SEND_ID, meta: { subject: 'Hi' } },
        },
        {
            action: 'send',
            timestamp: 1765100000,
            data: { email: 'a@x.ro', send_id: SEND_ID, meta: { subject: 'Hi' } },
        },
    ];

    it('says what became of an email', async () => {
        const api = new MockApi().always(() => history);
        const run = await cli(['send-status', '5', SEND_ID, 'a@x.ro'], { api });

        expect(run.code).toBe(0);
        expect(run.out).toContain(`${SEND_ID} to a@x.ro: viewed\n`);
        expect(run.out).toContain(
            'TIME                     EVENT  REASON\n2025-12-07 09:35:00 UTC  view\n2025-12-07 09:33:20 UTC  send\n',
        );
        expect(api.requests[0]!.operation).toBe('transactional.emailHistory');
        expect(api.requests[0]!.params).toMatchObject({ list_id: '5', email: 'a@x.ro' });
    });

    it('prints JSON for scripts, and passes the account id', async () => {
        const api = new MockApi().always(() => history);
        const run = await cli(
            ['send-status', '5', SEND_ID, 'a@x.ro', '--account-id=acc1', '--json'],
            { api },
        );
        const status = json(run.out);

        expect(status).toMatchObject({
            send_id: SEND_ID,
            email: 'a@x.ro',
            state: 'viewed',
            reason: '',
        });
        expect(status.events[1]).toEqual({
            action: 'send',
            timestamp: 1765100000,
            time: '2025-12-07 09:33:20 UTC',
            reason: '',
            subject: 'Hi',
        });
        expect(api.requests[0]!.params).toMatchObject({ account_id: 'acc1' });
    });

    it('gives the reason of a bounce, and asks for no account when none is named', async () => {
        const api = new MockApi().always(() => [
            {
                action: 'bounce',
                timestamp: 1765100100,
                data: {
                    email: 'a@x.ro',
                    send_id: SEND_ID,
                    meta: { bounce_error_message: '550 No such user' },
                },
            },
        ]);
        const run = await cli(['send-status', '5', SEND_ID, 'a@x.ro', '--json'], { api });

        expect(json(run.out).events[0]).toMatchObject({
            action: 'bounce',
            reason: '550 No such user',
        });
        expect(api.requests[0]!.params).not.toHaveProperty('account_id');

        const empty = await cli(['send-status', '5', SEND_ID, 'a@x.ro', '--account-id='], {
            api,
        });
        expect(empty.code).toBe(0);
        expect(api.lastRequest!.params).not.toHaveProperty('account_id');
    });

    it('prints the reason of a message NewsMAN rejected, and no reason line without one', async () => {
        const rejected = await cli(['send-status', '5', SEND_ID, 'a@x.ro'], {
            api: new MockApi().always(() => [
                {
                    action: 'reject',
                    timestamp: 1765100000,
                    data: {
                        email: 'a@x.ro',
                        send_id: SEND_ID,
                        meta: { reason: 'notallowed_from_domain example.org' },
                    },
                },
            ]),
        });
        expect(rejected.out).toContain(
            `${SEND_ID} to a@x.ro: rejected\nReason: notallowed_from_domain example.org\n`,
        );

        const viewed = await cli(['send-status', '5', SEND_ID, 'a@x.ro'], {
            api: new MockApi().always(() => history),
        });
        expect(viewed.out).not.toContain('Reason:');
    });

    it('says so when the history has nothing yet, with exit code 0', async () => {
        const api = new MockApi().always(() => []);
        const run = await cli(['send-status', '5', SEND_ID, 'a@x.ro'], { api });

        expect(run.code).toBe(0);
        expect(run.out).toContain(': pending\n');
        expect(run.out).toContain('The history has nothing about this message yet.');
    });

    it('the arguments in the wrong order are a usage error', async () => {
        const run = await cli(['send-status', '5', 'a@x.ro', SEND_ID]);

        expect(run.code).toBe(2);
        expect(run.err).toContain('The order is: newsman send-status <list_id> <send_id> <email>.');
    });
});

describe('newsman mcp', () => {
    const INIT = '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}\n';
    const LIST = '{"jsonrpc":"2.0","id":2,"method":"tools/list"}\n';
    const names = (out: string): string[] =>
        JSON.parse(out.trim().split('\n')[1]!).result.tools.map((entry: any) => entry.name);

    it('serves the standard input and output, read-only unless writes are allowed', async () => {
        const run = await cli(['mcp'], { stdin: INIT + LIST });

        expect(run.code).toBe(0);
        expect(run.err).toBe('');
        expect(JSON.parse(run.out.split('\n')[0]!).result.serverInfo.name).toBe('newsman');
        expect(names(run.out)).toEqual([
            'newsman_list_operations',
            'newsman_describe_operation',
            'newsman_read',
        ]);
    });

    it('offers the write tool with --allow-writes, but not in read-only mode', async () => {
        expect(names((await cli(['mcp', '--allow-writes'], { stdin: INIT + LIST })).out)).toContain(
            'newsman_write',
        );
        expect(
            names(
                (await cli(['mcp', '--allow-writes', '--read-only'], { stdin: INIT + LIST })).out,
            ),
        ).not.toContain('newsman_write');
    });

    it('calls the API with the account of the command line', async () => {
        const api = new MockApi().reply([{ list_id: 5 }]);
        const run = await cli(['mcp', '--allow=list.*'], {
            api,
            stdin: '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"newsman_read","arguments":{"operation":"list.all"}}}\n',
        });

        expect(JSON.parse(JSON.parse(run.out).result.content[0].text)).toEqual([{ list_id: 5 }]);
        expect(api.lastRequest!.headers.authorization).toMatch(/^Bearer 12345-/);
    });

    it('does not start with an allow pattern that matches nothing', async () => {
        const run = await cli(['mcp', '--allow=subscriber.*', '--allow=lists.*'], { stdin: INIT });

        expect(run.code).toBe(2);
        expect(run.out).toBe('');
        expect(run.err).toContain('--allow=lists.* matches no operation.');
        expect(run.err).toContain(
            'A pattern is an operation (list.all) or a namespace with a star (subscriber.*).',
        );
    });

    it('does not start without a token', async () => {
        const run = await cli(['mcp'], { env: {}, stdin: INIT });

        expect(run.code).toBe(3);
        expect(run.out).toBe('');
    });
});
