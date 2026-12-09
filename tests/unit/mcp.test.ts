import { describe, expect, it } from 'vitest';
import { textSource } from '../../src/cli/stdin.ts';
import { McpServer, patternMatches, type McpServerOptions } from '../../src/mcp/server.ts';
import { MockApi } from '../../src/testing.ts';
import { VERSION } from '../../src/version.ts';

function server(options: McpServerOptions = {}, api = new MockApi()) {
    return { api, mcp: new McpServer(api.client(), options) };
}

/** Sends one JSON-RPC request and gives the decoded response. */
async function rpc(
    mcp: McpServer,
    method: string,
    params?: unknown,
    id: unknown = 1,
): Promise<any> {
    const response = await mcp.handle(JSON.stringify({ jsonrpc: '2.0', id, method, params }));

    return JSON.parse(response ?? 'null');
}

/** Calls a tool and gives the decoded content, with whether it is an error. */
async function tool(mcp: McpServer, name: string, args: Record<string, unknown> = {}) {
    const response = await rpc(mcp, 'tools/call', { name, arguments: args });
    const result = response.result;

    return {
        value: JSON.parse(result.content[0].text),
        isError: result.isError === true,
        response,
    };
}

describe('the protocol', () => {
    it('answers initialize with the requested protocol version and the server info', async () => {
        const { mcp } = server();
        const response = await rpc(mcp, 'initialize', { protocolVersion: '2025-03-26' }, 'a1');

        expect(response.jsonrpc).toBe('2.0');
        expect(response.id).toBe('a1');
        expect(response.result.protocolVersion).toBe('2025-03-26');
        expect(response.result.capabilities).toEqual({ tools: { listChanged: false } });
        expect(response.result.serverInfo).toEqual({
            name: 'newsman',
            title: 'NewsMAN',
            version: VERSION,
        });
    });

    it('says so when it is read-only', async () => {
        const { mcp } = server();
        const { instructions } = (await rpc(mcp, 'initialize', {})).result;

        expect(instructions).toContain('This server is read-only');
        expect(instructions).not.toContain('newsman_write');
    });

    it('asks for confirmation when it may write, and falls back to a version it knows', async () => {
        const { mcp } = server({ allowWrites: true });
        const result = (await rpc(mcp, 'initialize', { protocolVersion: '1999-01-01' })).result;

        expect(result.protocolVersion).toBe('2025-06-18');
        expect(result.instructions).toContain('they need "confirm": true');
        expect(result.instructions).toContain('"dry_run": true');
    });

    it('points at list.all only when it is offered', async () => {
        expect((await rpc(server().mcp, 'initialize', {})).result.instructions).toContain(
            'get the lists with newsman_read {"operation": "list.all"}',
        );
        const narrowed = (await rpc(server({ allow: ['subscriber.*'] }).mcp, 'initialize', {}))
            .result.instructions;
        expect(narrowed).toContain('ask the user for it.');
        expect(narrowed).toContain('offers only a part of the API');
    });

    it('gives no answer to a notification, known or not', async () => {
        const { mcp } = server();

        expect(
            await mcp.handle('{"jsonrpc":"2.0","method":"notifications/initialized"}'),
        ).toBeNull();
        expect(await mcp.handle('{"jsonrpc":"2.0","method":"notifications/whatever"}')).toBeNull();
        expect(await mcp.handle('{"jsonrpc":"2.0","method":"nope/nope"}')).toBeNull();
    });

    it('answers a ping with an empty result and the same id', async () => {
        const { mcp } = server();

        expect(await mcp.handle('{"jsonrpc":"2.0","id":7,"method":"ping"}')).toBe(
            '{"jsonrpc":"2.0","id":7,"result":{}}',
        );
    });

    it.each([
        ['invalid JSON', '{not json', -32700],
        ['a message that is not an object', '[1,2]', -32600],
        ['a request without a method', '{"jsonrpc":"2.0","id":1}', -32600],
        ['an id that is an object', '{"jsonrpc":"2.0","id":{},"method":"ping"}', -32600],
        ['an unknown method', '{"jsonrpc":"2.0","id":1,"method":"nope/nope"}', -32601],
        [
            'a tool call without a name',
            '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{}}',
            -32602,
        ],
        [
            'an unknown tool',
            '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"nope"}}',
            -32602,
        ],
    ])('%s is a JSON-RPC error', async (_name, message, code) => {
        const response = JSON.parse((await server().mcp.handle(message)) ?? 'null');

        expect(response.error.code).toBe(code);
        expect(response.result).toBeUndefined();
    });

    it('serves a stream of messages line by line, on one line each', async () => {
        const { mcp } = server({}, new MockApi().reply([{ list_id: 5, list_name: 'Line\nbreak' }]));
        let out = '';
        await mcp.run(
            textSource(
                [
                    '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}',
                    '{"jsonrpc":"2.0","method":"notifications/initialized"}',
                    '',
                    '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"newsman_read","arguments":{"operation":"list.all"}}}',
                    '{"jsonrpc":"2.0","id":3,"method":"ping"}',
                ].join('\n'),
            ),
            { write: (text) => (out += text) },
        );
        const lines = out.trimEnd().split('\n');

        expect(lines).toHaveLength(3);
        expect(lines.map((line) => JSON.parse(line).id)).toEqual([1, 2, 3]);
        expect(JSON.parse(JSON.parse(lines[1]!).result.content[0].text)).toEqual([
            { list_id: 5, list_name: 'Line\nbreak' },
        ]);
    });
});

describe('the tools', () => {
    it('are three on a read-only server', async () => {
        const tools = (await rpc(server().mcp, 'tools/list')).result.tools;

        expect(tools.map((entry: any) => entry.name)).toEqual([
            'newsman_list_operations',
            'newsman_describe_operation',
            'newsman_read',
        ]);
    });

    it('include the write tool on a server that may write', async () => {
        const tools = (await rpc(server({ allowWrites: true }).mcp, 'tools/list')).result.tools;

        expect(tools.map((entry: any) => entry.name)).toContain('newsman_write');
        expect(tools[3].annotations).toEqual({
            readOnlyHint: false,
            destructiveHint: true,
            idempotentHint: false,
            openWorldHint: true,
        });
    });

    it('are annotated and have input schemas', async () => {
        const tools = (await rpc(server({ allowWrites: true }).mcp, 'tools/list')).result.tools;

        for (const entry of tools) {
            expect(entry.title).not.toBe('');
            expect(entry.description.length).toBeGreaterThan(40);
            expect(entry.inputSchema.type).toBe('object');
            expect(entry.inputSchema.properties).toBeTypeOf('object');
            expect(Array.isArray(entry.inputSchema.properties)).toBe(false);
            expect(entry.inputSchema.additionalProperties).toBe(false);
        }
        expect(tools[0].annotations.readOnlyHint).toBe(true);
        expect(tools[2].inputSchema.required).toEqual(['operation']);
    });

    it('say what they do to an agent: the three read tools change nothing, and only "read" calls NewsMAN', async () => {
        const tools = (await rpc(server().mcp, 'tools/list')).result.tools;

        expect(tools[0].annotations).toEqual({ readOnlyHint: true, openWorldHint: false });
        expect(tools[1].annotations).toEqual({ readOnlyHint: true, openWorldHint: false });
        expect(tools[2].annotations).toEqual({ readOnlyHint: true, openWorldHint: true });
        // The parameters of an operation are its own: any name must pass the schema.
        expect(tools[2].inputSchema.properties.params.additionalProperties).toBe(true);
    });

    it('the write tool does not exist on a read-only server', async () => {
        const { mcp, api } = server();
        const response = await rpc(mcp, 'tools/call', {
            name: 'newsman_write',
            arguments: { operation: 'segment.delete', params: { segment_id: 1 }, confirm: true },
        });

        expect(response.error.code).toBe(-32602);
        expect(api.requests).toHaveLength(0);
    });
});

describe('newsman_list_operations', () => {
    it('lists a namespace', async () => {
        const { value } = await tool(server().mcp, 'newsman_list_operations', {
            namespace: 'segment',
        });

        expect(value.count).toBe(value.operations.length);
        expect(value.operations.every((entry: any) => entry.operation.startsWith('segment.'))).toBe(
            true,
        );
        expect(value.operations).toContainEqual({
            operation: 'segment.delete',
            effect: 'delete',
            summary: 'Removes a segment from the database',
        });
    });

    it('filters by effect and by search text', async () => {
        const { value } = await tool(server().mcp, 'newsman_list_operations', {
            effect: 'send',
            search: 'SMS',
        });

        expect(value.count).toBeGreaterThan(0);
        expect(value.operations.every((entry: any) => entry.effect === 'send')).toBe(true);
    });

    it('keeps only the operations whose name or summary has the search text', async () => {
        const all = await tool(server().mcp, 'newsman_list_operations', {});
        const { value } = await tool(server().mcp, 'newsman_list_operations', { search: 'SMS' });

        expect(value.count).toBeGreaterThan(0);
        expect(value.count).toBeLessThan(all.value.count);
        for (const entry of value.operations) {
            expect(`${entry.operation} ${entry.summary}`.toLowerCase()).toContain('sms');
        }
    });

    it('an unknown namespace is a tool error', async () => {
        const { value, isError } = await tool(server().mcp, 'newsman_list_operations', {
            namespace: 'nope',
        });

        expect(isError).toBe(true);
        expect(value.error).toContain('Unknown namespace "nope".');
    });

    it('shows only the operations an allow list offers', async () => {
        const { value } = await tool(
            server({ allow: ['list.all', ' subscriber.* ', ''] }).mcp,
            'newsman_list_operations',
        );
        const names: string[] = value.operations.map((entry: any) => entry.operation);

        expect(names).toContain('list.all');
        expect(names).toContain('subscriber.getByEmail');
        expect(names.every((name) => name === 'list.all' || name.startsWith('subscriber.'))).toBe(
            true,
        );
    });
});

describe('newsman_describe_operation', () => {
    it('says a delete operation needs confirmation', async () => {
        const { value } = await tool(
            server({ allowWrites: true }).mcp,
            'newsman_describe_operation',
            {
                operation: 'segment.delete',
            },
        );

        expect(value).toMatchObject({
            operation: 'segment.delete',
            effect: 'delete',
            call_with: 'newsman_write',
            needs_confirm: true,
        });
        expect(value.params.segment_id).toMatchObject({ required: true });
    });

    it('says a write is not available on a read-only server', async () => {
        const { value } = await tool(server().mcp, 'newsman_describe_operation', {
            operation: 'segment.delete',
        });

        expect(value.call_with).toBe('not available: this server is read-only');
    });

    it('points a paged read operation to the read tool', async () => {
        const { value } = await tool(server().mcp, 'newsman_describe_operation', {
            operation: 'subscriber.search',
        });

        expect(value).toMatchObject({
            effect: 'read',
            call_with: 'newsman_read',
            needs_confirm: false,
            paged: true,
        });
    });

    it('gives the notes from practice', async () => {
        const { value } = await tool(server().mcp, 'newsman_describe_operation', {
            operation: 'subscriber.saveSubscribe',
        });

        expect(value.notes.join(' ')).toContain('127.0.0.1');
    });

    it('suggests the operation for a mistyped one', async () => {
        const { value, isError } = await tool(server().mcp, 'newsman_describe_operation', {
            operation: 'list.al',
        });

        expect(isError).toBe(true);
        expect(value.error).toBe(
            'Unknown operation "list.al". Did you mean "list.all"? Find operations with newsman_list_operations.',
        );
    });
});

describe('newsman_read', () => {
    it('calls a read operation and returns the result', async () => {
        const { mcp, api } = server(
            {},
            new MockApi().reply({ email: 'a@x.ro', status: 'subscribed' }),
        );
        const { value, isError } = await tool(mcp, 'newsman_read', {
            operation: 'subscriber.getByEmail',
            params: { list_id: 5, email: 'a@x.ro' },
        });

        expect(isError).toBe(false);
        expect(value).toEqual({ email: 'a@x.ro', status: 'subscribed' });
        expect(api.lastRequest!.operation).toBe('subscriber.getByEmail');
        expect(api.lastRequest!.params).toEqual({ list_id: '5', email: 'a@x.ro' });
    });

    it.each([
        [
            'a write operation',
            { operation: 'subscriber.saveSubscribe', params: {} },
            'changes data (effect "write"), so newsman_read does not run it. This server is read-only.',
        ],
        [
            'missing required parameters',
            { operation: 'subscriber.getByEmail', params: { list_id: 5 } },
            'subscriber.getByEmail needs: email. See newsman_describe_operation.',
        ],
        [
            'an unknown parameter',
            { operation: 'subscriber.getByEmail', params: { list_id: 5, emial: 'a@x.ro' } },
            'subscriber.getByEmail has no parameter "emial". Its parameters: list_id, email.',
        ],
        [
            '"all" on an operation that is not paged',
            { operation: 'list.all', all: true },
            'list.all is not a paged operation: call it without "all".',
        ],
        [
            'parameters that are not an object',
            { operation: 'list.all', params: [1] },
            '"params" must be an object',
        ],
        ['a call without an operation', {}, 'Give the operation, as "namespace.method".'],
        [
            'an operation this version does not know',
            { operation: 'future.thing' },
            'Unknown operation "future.thing".',
        ],
    ])('refuses %s without calling the API', async (_name, args, message) => {
        const { mcp, api } = server();
        const { value, isError } = await tool(mcp, 'newsman_read', args);

        expect(isError).toBe(true);
        expect(value.error).toContain(message);
        expect(api.requests).toHaveLength(0);
    });

    it('points to the write tool on a server that may write', async () => {
        const { value } = await tool(server({ allowWrites: true }).mcp, 'newsman_read', {
            operation: 'segment.delete',
        });

        expect(value.error).toContain('Use newsman_write.');
    });

    it('cuts a long list and says how many items it had', async () => {
        const list = Array.from({ length: 250 }, (_unused, n) => ({ n }));
        const { value } = await tool(server({}, new MockApi().reply(list)).mcp, 'newsman_read', {
            operation: 'list.all',
        });

        expect(value.items).toHaveLength(100);
        expect(value.returned).toBe(100);
        expect(value.in_answer).toBe(250);
        expect(value.note).toContain('Raise max_items (up to 1000)');
    });

    it('takes max_items, within its limits', async () => {
        const list = Array.from({ length: 1500 }, (_unused, n) => n);
        const three = await tool(server({}, new MockApi().reply(list)).mcp, 'newsman_read', {
            operation: 'list.all',
            max_items: 3,
        });
        const most = await tool(server({}, new MockApi().reply(list)).mcp, 'newsman_read', {
            operation: 'list.all',
            max_items: 99999,
        });

        expect(three.value.items).toEqual([0, 1, 2]);
        expect(most.value.items).toHaveLength(1000);
    });

    it('takes max_items written as a text too (some clients send every argument as text)', async () => {
        const list = Array.from({ length: 1500 }, (_unused, n) => n);
        const three = await tool(server({}, new MockApi().reply(list)).mcp, 'newsman_read', {
            operation: 'list.all',
            max_items: '3',
        });

        expect(three.value.items).toEqual([0, 1, 2]);
    });

    it('cuts a list too large for one result by size, and still says how many items it had', async () => {
        const list = Array.from({ length: 50 }, (_unused, n) => ({ n, text: 'x'.repeat(5000) }));
        const { value } = await tool(server({}, new MockApi().reply(list)).mcp, 'newsman_read', {
            operation: 'list.all',
        });

        expect(value.items.length).toBeGreaterThan(5);
        expect(value.items.length).toBeLessThan(15);
        expect(value.returned).toBe(value.items.length);
        expect(value.in_answer).toBe(50);
        expect(value.note).toContain('cut to fit about 60,000 characters');
    });

    it('still returns one huge item', async () => {
        const list = [{ text: 'x'.repeat(200_000) }, { text: 'y' }];
        const { value } = await tool(server({}, new MockApi().reply(list)).mcp, 'newsman_read', {
            operation: 'list.all',
        });

        expect(value.items).toHaveLength(1);
        expect(value.in_answer).toBe(2);
    });

    it('returns a short list, an empty list and an object as they are', async () => {
        const api = new MockApi()
            .reply([{ n: 1 }])
            .reply([])
            .reply({ items: 3 });
        const { mcp } = server({}, api);

        expect((await tool(mcp, 'newsman_read', { operation: 'list.all' })).value).toEqual([
            { n: 1 },
        ]);
        expect((await tool(mcp, 'newsman_read', { operation: 'list.all' })).value).toEqual([]);
        expect((await tool(mcp, 'newsman_read', { operation: 'list.all' })).value).toEqual({
            items: 3,
        });
    });

    it('a paged read stops at the item limit, says more is available, and asks for one item more than the limit', async () => {
        const api = new MockApi().always((request) =>
            Array.from({ length: Number(request.params.limit) }, (_unused, n) => ({ n })),
        );
        const { value } = await tool(server({}, api).mcp, 'newsman_read', {
            operation: 'newsletter.all',
            params: { list_id: 5 },
            all: true,
            max_items: 4,
        });

        expect(value).toMatchObject({ returned: 4, more_available: true });
        expect(value.items).toHaveLength(4);
        expect(api.requests).toHaveLength(1);
        expect(api.requests[0]!.params.limit).toBe('5');
    });

    it('a paged read says when there is no more', async () => {
        const api = new MockApi().reply([{ n: 1 }, { n: 2 }]);
        const { value } = await tool(server({}, api).mcp, 'newsman_read', {
            operation: 'newsletter.all',
            params: { list_id: 5 },
            all: true,
        });

        expect(value).toEqual({ items: [{ n: 1 }, { n: 2 }], returned: 2, more_available: false });
    });

    it('a paged read too large for one result is cut by size and says more is available', async () => {
        const api = new MockApi().reply(
            Array.from({ length: 50 }, (_unused, n) => ({ n, text: 'x'.repeat(5000) })),
        );
        const { value } = await tool(server({}, api).mcp, 'newsman_read', {
            operation: 'newsletter.all',
            params: { list_id: 5 },
            all: true,
        });

        expect(value.items.length).toBeLessThan(15);
        expect(value.more_available).toBe(true);
        expect(value.note).toContain('cut to fit');
    });

    it('a paged read never asks for less than the smallest page the operation takes', async () => {
        const api = new MockApi().reply([]);
        await tool(server({}, api).mcp, 'newsman_read', {
            operation: 'transactional.emailHistory',
            params: { list_id: 5, email: 'a@x.ro' },
            all: true,
            max_items: 3,
        });

        expect(api.lastRequest!.params.count).toBe('50');
    });

    it('reports an API error as a tool error, with the code', async () => {
        const api = new MockApi().replyError(121, 'Could not load subscriber');
        const { value, isError } = await tool(server({}, api).mcp, 'newsman_read', {
            operation: 'subscriber.getByEmail',
            params: { list_id: 5, email: 'a@x.ro' },
        });

        expect(isError).toBe(true);
        expect(value).toEqual({
            error: 'Could not load subscriber',
            code: 121,
            operation: 'subscriber.getByEmail',
        });
    });

    it('reports a failure to reach NewsMAN as a tool error', async () => {
        const api = new MockApi().fail('ECONNREFUSED', 'connect ECONNREFUSED');
        const { value, isError } = await tool(
            new McpServer(api.client({ maxRetries: 0 })),
            'newsman_read',
            { operation: 'list.all' },
        );

        expect(isError).toBe(true);
        expect(value.error).not.toBe('');
    });

    it('refuses an operation outside the allow list', async () => {
        const { mcp, api } = server({ allow: ['subscriber.*'] });
        const { value, isError } = await tool(mcp, 'newsman_read', { operation: 'list.all' });

        expect(isError).toBe(true);
        expect(value.error).toBe('list.all is not among the operations this server offers.');
        expect(api.requests).toHaveLength(0);
    });
});

describe('newsman_write', () => {
    const DELETE = { operation: 'segment.delete', params: { segment_id: 9 } };

    it('refuses a delete without confirm and explains how to confirm', async () => {
        const { mcp, api } = server({ allowWrites: true });
        const { value, isError } = await tool(mcp, 'newsman_write', DELETE);

        expect(isError).toBe(true);
        expect(value.error).toBe(
            'Not run: segment.delete has the effect "delete" (it removes data, unsubscribes or cancels). Call again with "confirm": true only if the user asked for exactly this.',
        );
        expect(api.requests).toHaveLength(0);
    });

    it('a dry run sends nothing and shows what would be sent', async () => {
        const { mcp, api } = server({ allowWrites: true });
        const { value, isError } = await tool(mcp, 'newsman_write', {
            operation: 'subscriber.saveSubscribe',
            params: { list_id: 5, email: 'a@newsman.dev', ip: '0.0.0.0' },
            dry_run: true,
        });

        expect(isError).toBe(false);
        expect(value).toEqual({
            dry_run: true,
            sent: false,
            operation: 'subscriber.saveSubscribe',
            effect: 'write',
            needs_confirm: false,
            params: {
                list_id: 5,
                email: 'a@newsman.dev',
                ip: '0.0.0.0',
                firstname: null,
                lastname: null,
                props: null,
            },
        });
        expect(api.requests).toHaveLength(0);
    });

    it('refuses a read operation', async () => {
        const { value, isError } = await tool(server({ allowWrites: true }).mcp, 'newsman_write', {
            operation: 'list.all',
        });

        expect(isError).toBe(true);
        expect(value.error).toBe('list.all only reads: use newsman_read.');
    });

    it.each([
        ['confirm', 'true'],
        ['confirm', 1],
        ['confirm', null],
        ['dry_run', 'true'],
        ['dry_run', 1],
        ['dry_run', 'false'],
    ])('with "%s" given as %j (not a boolean) sends nothing', async (flag, value) => {
        const { mcp, api } = server({ allowWrites: true });
        const answer = await tool(mcp, 'newsman_write', { ...DELETE, [flag]: value });

        expect(answer.isError).toBe(true);
        expect(answer.value.error).toContain(`"${flag}" must be the JSON value true or false`);
        expect(answer.value.error).toContain('Nothing was sent.');
        expect(api.requests).toHaveLength(0);
    });

    it('sends a confirmed delete', async () => {
        const { mcp, api } = server({ allowWrites: true }, new MockApi().reply(true));
        const { value, isError } = await tool(mcp, 'newsman_write', { ...DELETE, confirm: true });

        expect(isError).toBe(false);
        expect(value).toEqual({ operation: 'segment.delete', result: true });
        expect(api.lastRequest!.params).toEqual({ segment_id: 9 });
    });

    it('a plain write needs no confirmation, and the parameters that may be null are filled in', async () => {
        const { mcp, api } = server({ allowWrites: true }, new MockApi().reply(77));
        const { value } = await tool(mcp, 'newsman_write', {
            operation: 'subscriber.saveSubscribe',
            params: { list_id: 5, email: 'a@newsman.dev', ip: '0.0.0.0' },
        });

        expect(value).toEqual({ operation: 'subscriber.saveSubscribe', result: 77 });
        expect(api.lastRequest!.params).toEqual({
            list_id: 5,
            email: 'a@newsman.dev',
            ip: '0.0.0.0',
            firstname: null,
            lastname: null,
            props: null,
        });
    });

    it('refuses a write outside the allow list', async () => {
        const { mcp, api } = server({ allowWrites: true, allow: ['subscriber.*'] });
        const { value, isError } = await tool(mcp, 'newsman_write', { ...DELETE, confirm: true });

        expect(isError).toBe(true);
        expect(value.error).toContain('is not among the operations this server offers');
        expect(api.requests).toHaveLength(0);
    });
});

describe('patternMatches', () => {
    it.each([
        ['list.all', 'list.all', true],
        ['list.*', 'list.all', true],
        ['*', 'list.all', true],
        ['list.*', 'newsletter.all', false],
        ['list', 'list.all', false],
        ['lis.*', 'list.all', false],
        ['list.a*', 'list.all', false],
    ])('%s covers %s: %s', (pattern, operation, expected) => {
        expect(patternMatches(pattern, operation)).toBe(expected);
    });
});
