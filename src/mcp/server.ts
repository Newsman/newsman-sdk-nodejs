/**
 * A Model Context Protocol server over a pair of text streams (the "stdio" transport): one
 * JSON-RPC message per line. It lets an AI agent explore the NewsMAN API and call it.
 *
 * The agent gets a few tools, not one per operation: it lists the operations, reads the
 * description of the one it needs, then calls it.
 *
 *     newsman_list_operations      find operations
 *     newsman_describe_operation   parameters, answer and errors of one operation
 *     newsman_read                 call an operation that only reads
 *     newsman_write                call an operation that changes something (only with writes allowed)
 *
 * Safety: without `allowWrites` there is no write tool at all. With it, an operation that sends
 * messages or deletes runs only when the agent passes "confirm": true, and "dry_run": true shows
 * the request without sending it. `allow` narrows the operations the agent can see and call.
 *
 *     newsman mcp [--allow-writes] [--allow=PATTERN ...]
 */

import type { Newsman } from '../client.ts';
import { type ApiError, isNewsmanError } from '../errors.ts';
import { operations } from '../operations.ts';
import { paging } from '../pagination.ts';
import { describeOperation } from '../reference.ts';
import { byteLength, levenshtein } from '../util.ts';
import { VERSION } from '../version.ts';

export const MCP_PROTOCOL_VERSIONS: readonly string[] = ['2025-06-18', '2025-03-26', '2024-11-05'];

const DEFAULT_MAX_ITEMS = 100;
const MAX_MAX_ITEMS = 1000;
/** A list longer than this as JSON is cut: an agent's client refuses or truncates huge results. */
const MAX_RESULT_BYTES = 60_000;

export interface McpServerOptions {
    /** Offer the write tool. Off by default: the server only reads. */
    allowWrites?: boolean;
    /**
     * Patterns of the operations offered: an operation id, or a namespace with a star
     * ("subscriber.*"). Empty for all.
     */
    allow?: readonly string[];
}

/** What the server needs of the API client. */
type Client = Pick<Newsman, 'call' | 'paginate'>;

type Json = Record<string, unknown>;

/** A JSON-RPC error: the request itself is wrong. */
class RpcError extends Error {
    readonly code: number;

    constructor(message: string, code: number) {
        super(message);
        this.code = code;
    }
}

/** A tool call that cannot be run: reported to the agent as the result of the tool. */
class ToolError extends Error {}

const isObject = (value: unknown): value is Json =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

export class McpServer {
    readonly #client: Client;
    readonly #allowWrites: boolean;
    readonly #allow: string[];

    constructor(client: Client, options: McpServerOptions = {}) {
        this.#client = client;
        this.#allowWrites = options.allowWrites ?? false;
        this.#allow = (options.allow ?? [])
            .map((pattern) => pattern.trim())
            .filter((pattern) => pattern !== '');
    }

    /**
     * Serves until the input ends.
     *
     * @param input  Gives the messages, one per line; null at the end
     * @param output Takes the answers
     */
    async run(
        input: { readLine(): Promise<string | null> },
        output: { write(text: string): unknown },
    ): Promise<void> {
        for (;;) {
            const line = await input.readLine();
            if (line === null) {
                return;
            }
            if (line.trim() === '') {
                continue;
            }
            const response = await this.handle(line);
            if (response !== null) {
                output.write(response + '\n');
            }
        }
    }

    /**
     * Answers one JSON-RPC message.
     *
     * @returns The response as JSON on one line; null when the message needs none
     */
    async handle(message: string): Promise<string | null> {
        const failure = (id: unknown, code: number, reason: string): string =>
            JSON.stringify({ jsonrpc: '2.0', id, error: { code, message: reason } });

        let request: unknown;
        try {
            request = JSON.parse(message);
        } catch {
            return failure(null, -32700, 'Parse error');
        }
        if (!isObject(request)) {
            return failure(null, -32600, 'Invalid request');
        }

        const id = request.id ?? null;
        const method = request.method;
        if (
            typeof method !== 'string' ||
            (id !== null && typeof id !== 'string' && !Number.isInteger(id))
        ) {
            return failure(null, -32600, 'Invalid request');
        }
        const isNotification = !('id' in request);
        const params = isObject(request.params) ? request.params : {};

        try {
            const result = await this.#dispatch(method, params);

            return isNotification ? null : JSON.stringify({ jsonrpc: '2.0', id, result });
        } catch (error) {
            if (isNotification) {
                return null;
            }
            if (error instanceof RpcError) {
                return failure(id, error.code, error.message);
            }

            return failure(
                id,
                -32603,
                `Internal error: ${error instanceof Error ? error.name : 'Error'}`,
            );
        }
    }

    async #dispatch(method: string, params: Json): Promise<Json> {
        switch (method) {
            case 'initialize': {
                const asked = params.protocolVersion;

                return {
                    protocolVersion:
                        typeof asked === 'string' && MCP_PROTOCOL_VERSIONS.includes(asked)
                            ? asked
                            : MCP_PROTOCOL_VERSIONS[0],
                    capabilities: { tools: { listChanged: false } },
                    serverInfo: { name: 'newsman', title: 'NewsMAN', version: VERSION },
                    instructions: this.#instructions(),
                };
            }
            case 'ping':
                return {};
            case 'tools/list':
                return { tools: this.#tools() };
            case 'tools/call': {
                if (typeof params.name !== 'string') {
                    throw new RpcError('Invalid params: the tool name is missing', -32602);
                }

                return this.#callTool(
                    params.name,
                    isObject(params.arguments) ? params.arguments : {},
                );
            }
        }
        if (method.startsWith('notifications/')) {
            return {};
        }

        throw new RpcError(`Method not found: ${method}`, -32601);
    }

    #instructions(): string {
        let instructions =
            'NewsMAN is an email, SMS and WhatsApp marketing service. This server calls the NewsMAN API with the account' +
            ' configured on the server; you never need a key. Operations are named "namespace.method", for example "list.all".' +
            ' Work in three steps: newsman_list_operations to find an operation, newsman_describe_operation to read its' +
            ' parameters (its "notes" tell how the API behaves; read them), then newsman_read to call it.' +
            ' Most operations need a list_id: ' +
            (this.#isOffered('list.all')
                ? 'get the lists with newsman_read {"operation": "list.all"}.'
                : 'ask the user for it.') +
            ' Every required parameter must be given, with null where a value may be null.';
        if (this.#allow.length > 0) {
            instructions +=
                ' This server offers only a part of the API: newsman_list_operations shows which operations.';
        }
        if (this.#allowWrites) {
            return (
                instructions +
                ' Operations that change something go through newsman_write. They act on real people: an "effect" of' +
                ' "send" delivers email, SMS or WhatsApp messages, and "delete" removes data or unsubscribes people. Run those' +
                ' only when the user asked for exactly that; they need "confirm": true. Use "dry_run": true to see a request' +
                ' without sending it.'
            );
        }

        return (
            instructions +
            ' This server is read-only: operations that change something are not available.'
        );
    }

    #tools(): Json[] {
        const operation = {
            type: 'string',
            description:
                'The operation, as "namespace.method", for example "subscriber.getByEmail".',
        };
        const params = {
            type: 'object',
            description:
                'The parameters of the operation, by their API names (see newsman_describe_operation).',
            additionalProperties: true,
        };

        const tools: Json[] = [
            {
                name: 'newsman_list_operations',
                title: 'List NewsMAN API operations',
                description:
                    'Lists the operations of the NewsMAN API with a one-line summary and their effect (read, write, send, delete).' +
                    ` Narrow the list with a namespace or with a search text. Namespaces: ${operations.namespaces().join(', ')}.`,
                inputSchema: {
                    type: 'object',
                    properties: {
                        namespace: {
                            type: 'string',
                            description:
                                'Only the operations of this namespace, for example "subscriber".',
                        },
                        search: {
                            type: 'string',
                            description: 'Only the operations whose name or summary has this text.',
                        },
                        effect: {
                            type: 'string',
                            enum: ['read', 'write', 'send', 'delete'],
                            description: 'Only the operations with this effect.',
                        },
                    },
                    additionalProperties: false,
                },
                annotations: { readOnlyHint: true, openWorldHint: false },
            },
            {
                name: 'newsman_describe_operation',
                title: 'Describe a NewsMAN API operation',
                description:
                    'Shows one operation in full: what it does, each parameter with its type and whether it is required,' +
                    ' the answer, the error codes, the rate limit and whether it is paged. Read it before calling an operation.',
                inputSchema: {
                    type: 'object',
                    properties: { operation },
                    required: ['operation'],
                    additionalProperties: false,
                },
                annotations: { readOnlyHint: true, openWorldHint: false },
            },
            {
                name: 'newsman_read',
                title: 'Read from NewsMAN',
                description:
                    'Calls a NewsMAN API operation that only reads data (effect "read") and returns its answer as JSON.' +
                    ` A long list is cut to max_items and to about ${MAX_RESULT_BYTES / 1000},000 characters; a cut list comes as` +
                    ' {"items", "returned", "in_answer" or "more_available", "note"}, where in_answer is how many items NewsMAN' +
                    ' returned in all (to count, ask with "max_items": 1). For a paged operation, "all": true follows the pages.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        operation,
                        params,
                        all: {
                            type: 'boolean',
                            description:
                                'For a paged operation: follow the pages until max_items items are read.',
                        },
                        max_items: {
                            type: 'integer',
                            minimum: 1,
                            maximum: MAX_MAX_ITEMS,
                            description: `The most items of a list to return. Default ${DEFAULT_MAX_ITEMS}.`,
                        },
                    },
                    required: ['operation'],
                    additionalProperties: false,
                },
                annotations: { readOnlyHint: true, openWorldHint: true },
            },
        ];

        if (this.#allowWrites) {
            tools.push({
                name: 'newsman_write',
                title: 'Change data in NewsMAN',
                description:
                    'Calls a NewsMAN API operation that changes something. It acts on a real account and real people.' +
                    ' An operation with effect "send" (delivers messages) or "delete" (removes, unsubscribes, cancels) runs only' +
                    ' with "confirm": true: set it only when the user asked for exactly this action. "dry_run": true returns the' +
                    ' request that would be sent and sends nothing.',
                inputSchema: {
                    type: 'object',
                    properties: {
                        operation,
                        params,
                        confirm: {
                            type: 'boolean',
                            description:
                                'Required as true for an operation with effect "send" or "delete".',
                        },
                        dry_run: {
                            type: 'boolean',
                            description: 'Check the call and show the request; send nothing.',
                        },
                    },
                    required: ['operation'],
                    additionalProperties: false,
                },
                annotations: {
                    readOnlyHint: false,
                    destructiveHint: true,
                    idempotentHint: false,
                    openWorldHint: true,
                },
            });
        }

        return tools;
    }

    async #callTool(name: string, args: Json): Promise<Json> {
        try {
            switch (name) {
                case 'newsman_list_operations':
                    return result(this.#listOperations(args));
                case 'newsman_describe_operation':
                    return result(this.#describeOperation(args));
                case 'newsman_read':
                    return result(await this.#read(args));
                case 'newsman_write':
                    if (!this.#allowWrites) {
                        break;
                    }

                    return result(await this.#write(args));
            }
        } catch (error) {
            if (error instanceof ToolError) {
                return result({ error: error.message }, true);
            }
            if (isNewsmanError(error, 'ApiError')) {
                const apiError = error as ApiError;

                return result(
                    { error: apiError.message, code: apiError.code, operation: apiError.operation },
                    true,
                );
            }
            if (isNewsmanError(error)) {
                return result({ error: error.message }, true);
            }
            throw error;
        }

        throw new RpcError(`Unknown tool: ${name}`, -32602);
    }

    #listOperations(args: Json): Json {
        const namespace = text(args.namespace);
        const search = text(args.search).toLowerCase();
        const effect = text(args.effect);
        if (namespace !== '' && !operations.namespaces().includes(namespace)) {
            throw new ToolError(
                `Unknown namespace "${namespace}". The namespaces: ${operations.namespaces().join(', ')}.`,
            );
        }

        const found: Json[] = [];
        for (const id of operations.ids()) {
            if (!this.#isOffered(id) || (namespace !== '' && !id.startsWith(`${namespace}.`))) {
                continue;
            }
            const risk = operations.risk(id);
            if (effect !== '' && effect !== risk) {
                continue;
            }
            const summary = describeOperation(id)?.summary ?? '';
            if (search !== '' && !`${id} ${summary}`.toLowerCase().includes(search)) {
                continue;
            }
            found.push({ operation: id, effect: risk, summary });
        }

        return { count: found.length, operations: found };
    }

    #describeOperation(args: Json): Json {
        const operation = this.#operation(args);
        const info = describeOperation(operation);
        if (info === null) {
            throw new ToolError(`Unknown operation "${operation}".`);
        }

        return {
            operation,
            effect: info.effect,
            call_with:
                info.effect === 'read'
                    ? 'newsman_read'
                    : this.#allowWrites
                      ? 'newsman_write'
                      : 'not available: this server is read-only',
            needs_confirm: info.effect === 'send' || info.effect === 'delete',
            summary: info.summary,
            description: info.description,
            notes: info.notes,
            params: info.params,
            returns: info.returns,
            errors: info.errors,
            rate_limit: info.rate_limit,
            paged: info.paging !== null,
            deprecated: info.deprecated,
        };
    }

    async #read(args: Json): Promise<unknown> {
        const operation = this.#operation(args);
        const risk = operations.risk(operation);
        if (risk !== 'read') {
            throw new ToolError(
                `${operation} changes data (effect "${risk}"), so newsman_read does not run it.${this.#allowWrites ? ' Use newsman_write.' : ' This server is read-only.'}`,
            );
        }
        const params = this.#params(operation, args);

        let maxItems = DEFAULT_MAX_ITEMS;
        const asked = Number(args.max_items);
        if (
            (typeof args.max_items === 'number' || typeof args.max_items === 'string') &&
            Number.isFinite(asked)
        ) {
            maxItems = Math.max(1, Math.min(MAX_MAX_ITEMS, Math.trunc(asked)));
        }

        if (args.all === true) {
            const pages = paging.describe(operation);
            if (pages === null) {
                throw new ToolError(
                    `${operation} is not a paged operation: call it without "all".`,
                );
            }
            // One item more than asked is requested per page, so a single call can tell whether there is more.
            const pageSize = Math.max(pages.min_size, Math.min(pages.max_size, maxItems + 1));
            const items: unknown[] = [];
            let more = false;
            for await (const item of this.#client.paginate(operation, params, { pageSize })) {
                if (items.length >= maxItems) {
                    more = true;
                    break;
                }
                items.push(item);
            }
            const fit = fitting(items);
            if (fit.length < items.length) {
                return { items: fit, returned: fit.length, more_available: true, note: SIZE_NOTE };
            }

            return { items, returned: items.length, more_available: more };
        }

        const answer = await this.#client.call(operation, params);
        if (!Array.isArray(answer) || answer.length === 0) {
            return answer;
        }
        const list = answer as unknown[];
        const items = list.length > maxItems ? list.slice(0, maxItems) : list;
        const fit = fitting(items);
        if (fit.length < items.length) {
            return { items: fit, returned: fit.length, in_answer: list.length, note: SIZE_NOTE };
        }
        if (items.length < list.length) {
            return {
                items,
                returned: maxItems,
                in_answer: list.length,
                note: `The list was cut to max_items. Raise max_items (up to ${MAX_MAX_ITEMS}) or narrow the call.`,
            };
        }

        return list;
    }

    async #write(args: Json): Promise<Json> {
        const operation = this.#operation(args);
        const risk = operations.risk(operation);
        if (risk === 'read') {
            throw new ToolError(`${operation} only reads: use newsman_read.`);
        }
        // A flag that is not a real boolean ("true", 1) is refused: read loosely, a dry run would
        // be sent for real or a confirmation would be assumed.
        for (const flag of ['dry_run', 'confirm']) {
            if (flag in args && typeof args[flag] !== 'boolean') {
                throw new ToolError(
                    `"${flag}" must be the JSON value true or false, not ${args[flag] === null ? 'null' : typeof args[flag]}. Nothing was sent.`,
                );
            }
        }

        const params = this.#params(operation, args);
        const needsConfirm = risk === 'send' || risk === 'delete';
        if (args.dry_run === true) {
            return {
                dry_run: true,
                sent: false,
                operation,
                effect: risk,
                needs_confirm: needsConfirm,
                params,
            };
        }
        if (needsConfirm && args.confirm !== true) {
            throw new ToolError(
                `Not run: ${operation} has the effect "${risk}" (${risk === 'send' ? 'it makes NewsMAN send messages to people' : 'it removes data, unsubscribes or cancels'}). Call again with "confirm": true only if the user asked for exactly this.`,
            );
        }

        return { operation, result: await this.#client.call(operation, params) };
    }

    #operation(args: Json): string {
        const operation = args.operation;
        if (typeof operation !== 'string' || operation === '') {
            throw new ToolError('Give the operation, as "namespace.method".');
        }
        if (!operations.has(operation)) {
            const near = closestOperation(operation);
            throw new ToolError(
                `Unknown operation "${operation}".${near === null ? '' : ` Did you mean "${near}"?`} Find operations with newsman_list_operations.`,
            );
        }
        if (!this.#isOffered(operation)) {
            throw new ToolError(`${operation} is not among the operations this server offers.`);
        }

        return operation;
    }

    /** Checks the parameters against the operation and fills the required ones that may be null. */
    #params(operation: string, args: Json): Json {
        const given = args.params ?? {};
        if (!isObject(given)) {
            throw new ToolError('"params" must be an object: {"name": value, ...}.');
        }
        const types = operations.paramTypes(operation);
        const names = Object.keys(types);

        const params: Json = {};
        for (const [name, value] of Object.entries(given)) {
            if (!Object.hasOwn(types, name)) {
                throw new ToolError(
                    `${operation} has no parameter "${name}". Its parameters: ${names.length === 0 ? 'none' : names.join(', ')}.`,
                );
            }
            params[name] = value;
        }

        const missing: string[] = [];
        for (const name of operations.requiredParams(operation)) {
            if (Object.hasOwn(params, name)) {
                continue;
            }
            if ((types[name] ?? '').split('|').includes('null')) {
                params[name] = null;
            } else {
                missing.push(name);
            }
        }
        if (missing.length > 0) {
            throw new ToolError(
                `${operation} needs: ${missing.join(', ')}. See newsman_describe_operation.`,
            );
        }

        return params;
    }

    #isOffered(operation: string): boolean {
        return (
            this.#allow.length === 0 ||
            this.#allow.some((pattern) => patternMatches(pattern, operation))
        );
    }
}

/** Whether an "allow" pattern (an operation id, "namespace.*" or "*") covers an operation. */
export function patternMatches(pattern: string, operation: string): boolean {
    if (pattern === operation || pattern === '*') {
        return true;
    }

    return pattern.endsWith('.*') && operation.startsWith(pattern.slice(0, -1));
}

const SIZE_NOTE =
    `The list was cut to fit about ${MAX_RESULT_BYTES / 1000},000 characters in one result.` +
    ' Narrow the call (a filter, a date, a smaller page) or read the rest page by page with the paging parameters of the operation.';

/** The first items of a list that fit the size an agent's client takes in one result; at least one. */
function fitting(items: unknown[]): unknown[] {
    let size = 0;
    for (let index = 0; index < items.length; index++) {
        size += byteLength(JSON.stringify(items[index]) ?? '') + 1;
        if (size > MAX_RESULT_BYTES && index > 0) {
            return items.slice(0, index);
        }
    }

    return items;
}

function closestOperation(operation: string): string | null {
    if (operation.length > 255) {
        return null;
    }
    let best: string | null = null;
    let bestDistance = 4;
    for (const id of operations.ids()) {
        const distance = levenshtein(operation.toLowerCase(), id.toLowerCase());
        if (distance < bestDistance) {
            best = id;
            bestDistance = distance;
        }
    }

    return best;
}

function result(value: unknown, isError = false): Json {
    const content = [{ type: 'text', text: JSON.stringify(value) ?? 'null' }];

    return isError ? { content, isError: true } : { content };
}
