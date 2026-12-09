import { accessSync, constants, statSync } from 'node:fs';
import { Newsman } from '../client.ts';
import { DEFAULT_ENDPOINT, type NewsmanOptions } from '../config.ts';
import { TransactionalMailer } from '../email.ts';
import { type ApiError, ImportInterruptedError, isNewsmanError } from '../errors.ts';
import { SubscriberImporter } from '../import.ts';
import { McpServer, patternMatches } from '../mcp/server.ts';
import { operations } from '../operations.ts';
import { paging } from '../pagination.ts';
import { describeOperation } from '../reference.ts';
import { VERSION } from '../version.ts';
import { ConfigurationError, ExitCode, RefusedError, UsageError } from './exit-code.ts';
import { type FileCounters, subscribersFromFile } from './files.ts';
import { HELP } from './help.ts';
import { Input } from './input.ts';
import { cell, encode, Output, shellQuote, type TextSink, wrap } from './output.ts';
import { buildParams, closest, readData } from './params.ts';
import { DEFAULT_PROFILE, ProfileStore } from './profiles.ts';
import { StreamSource, type TextSource } from './stdin.ts';

/** Sent when the IP address of the person is not known: NewsMAN refuses an empty value and 127.0.0.1. */
const UNKNOWN_IP = '0.0.0.0';

/**
 * Where the tool reads, in the environment it is given, what to call the place its token comes
 * from ("newsman doctor" shows it). Set by a program that runs the tool for its own account; not
 * a setting for people.
 */
export const TOKEN_SOURCE = 'NEWSMAN_TOKEN_SOURCE';

export interface ApplicationOptions {
    /** The environment; default: the real one. */
    env?: Readonly<Record<string, string | undefined>>;
    /** Where the results go; default: the standard output. */
    stdout?: TextSink;
    /** Where the messages go; default: the standard error. */
    stderr?: TextSink;
    /** Where answers and piped data are read from; default: the standard input. */
    stdin?: TextSource;
    /** Builds the API client from the settings the tool worked out. For tests and for embedding. */
    createClient?: (options: NewsmanOptions) => Newsman;
    /** Whether questions may be asked; default: only when the standard input is a terminal. */
    interactive?: boolean;
}

interface Settings {
    token: string | null;
    /** Where the token comes from, in words. */
    source: string;
    endpoint: string;
    readOnly: boolean;
    /** Seconds. */
    timeout: number | null;
    noRetry: boolean;
}

interface Check {
    name: string;
    ok: boolean;
    detail: string;
}

const yes = (value: string | undefined): boolean =>
    ['1', 'true', 'yes', 'on'].includes((value ?? '').toLowerCase());

/**
 * The "newsman" command line tool.
 *
 *     process.exitCode = await new Application().run(process.argv.slice(2));
 *
 * Results go to the standard output, messages to the standard error, and the exit code says how
 * the command ended (see ExitCode). Nothing is asked when the standard input is not a terminal.
 */
export class Application {
    readonly #env: Readonly<Record<string, string | undefined>>;
    readonly #output: Output;
    readonly #stdin: TextSource;
    readonly #createClient: (options: NewsmanOptions) => Newsman;
    readonly #interactive: boolean;
    #json = false;
    #compact = false;

    constructor(options: ApplicationOptions = {}) {
        this.#env = options.env ?? process.env;
        this.#output = new Output(
            options.stdout ?? process.stdout,
            options.stderr ?? process.stderr,
        );
        this.#stdin = options.stdin ?? new StreamSource(process.stdin);
        this.#createClient = options.createClient ?? ((settings) => new Newsman(settings));
        this.#interactive = options.interactive ?? this.#stdin.isTerminal;
    }

    /**
     * @param argv The command line without the program name
     *
     * @returns The exit code: one of the ExitCode values
     */
    async run(argv: readonly string[]): Promise<number> {
        this.#json = argv.includes('--json');
        this.#compact = argv.includes('--compact');

        try {
            const input = new Input(argv);
            this.#output.quiet = input.flag('quiet');
            this.#json = input.flag('json');
            this.#compact = input.flag('compact');

            return await this.#dispatch(input);
        } catch (error) {
            return this.#failFor(error);
        }
    }

    #failFor(error: unknown): number {
        const message = error instanceof Error ? error.message : String(error);
        if (error instanceof UsageError) {
            return this.#fail(ExitCode.USAGE, 'usage', message);
        }
        if (error instanceof RefusedError) {
            return this.#fail(ExitCode.REFUSED, 'refused', message);
        }
        if (error instanceof ConfigurationError) {
            return this.#fail(ExitCode.AUTH, 'configuration', message);
        }
        if (isNewsmanError(error, 'ApiError')) {
            const apiError = error as ApiError;
            if (isNewsmanError(error, 'RateLimitError')) {
                return this.#fail(ExitCode.RATE_LIMIT, 'rate_limit', message, apiError);
            }
            if (
                isNewsmanError(error, 'AuthenticationError') ||
                isNewsmanError(error, 'AccessDeniedError')
            ) {
                return this.#fail(ExitCode.AUTH, 'auth', message, apiError);
            }

            // A server error (HTTP 5xx) is NewsMAN being unwell, not the call being wrong.
            return apiError.status >= 500
                ? this.#fail(ExitCode.NETWORK, 'server', message, apiError)
                : this.#fail(ExitCode.API, 'api', message, apiError);
        }
        if (isNewsmanError(error, 'InvalidArgumentError')) {
            return this.#fail(ExitCode.USAGE, 'usage', message);
        }
        if (isNewsmanError(error)) {
            return this.#fail(ExitCode.NETWORK, 'network', message);
        }

        return this.#fail(
            ExitCode.FAILURE,
            'failure',
            `${error instanceof Error ? error.name : 'Error'}: ${message}`,
        );
    }

    #dispatch(input: Input): number | Promise<number> {
        const command = input.command;
        if (command === 'version' || (command === null && input.flag('version'))) {
            this.#output.line(`newsman-sdk-nodejs ${VERSION}`);

            return ExitCode.OK;
        }
        if (command === null || command === 'help' || input.flag('help')) {
            return this.#help(command === 'help' ? input.argument(0) : command);
        }

        switch (command) {
            case 'api':
                return this.#commandApi(input);
            case 'describe':
                return this.#commandDescribe(input);
            case 'list-methods':
            case 'methods':
                return this.#commandListMethods(input);
            case 'lists':
                return this.#commandLists(input);
            case 'subscriber':
                return this.#commandSubscriber(input);
            case 'subscribe':
                return this.#commandSubscribe(input);
            case 'unsubscribe':
                return this.#commandUnsubscribe(input);
            case 'import':
                return this.#commandImport(input);
            case 'send-status':
                return this.#commandSendStatus(input);
            case 'login':
                return this.#commandLogin(input);
            case 'logout':
                return this.#commandLogout(input);
            case 'profiles':
                return this.#commandProfiles(input);
            case 'doctor':
                return this.#commandDoctor(input);
            case 'mcp':
                return this.#commandMcp(input);
        }

        if (operations.has(command)) {
            throw new UsageError(`"${command}" is an API operation: run "newsman api ${command}".`);
        }
        const near = closest(command, Object.keys(HELP));
        throw new UsageError(
            `Unknown command "${command}".${near === null ? '' : ` Did you mean "${near}"?`} Run "newsman help".`,
        );
    }

    #help(topic: string | null): number {
        if (topic !== null && Object.hasOwn(HELP, topic)) {
            this.#output.line(HELP[topic]);
            this.#output.line();
            this.#output.line('Run "newsman help" for the options every command takes.');

            return ExitCode.OK;
        }
        if (topic !== null && topic !== 'help') {
            throw new UsageError(`There is no command "${topic}". Run "newsman help".`);
        }

        this.#output.line(`NewsMAN command line tool (newsman-sdk-nodejs ${VERSION})

Usage: newsman <command> [arguments] [options]
       newsman help <command>

Explore the API
  list-methods [namespace]      List the ${operations.ids().length} operations of the API
  describe <namespace.method>   Show the parameters, the answer and the errors of an operation
  api <namespace.method>        Call any operation: newsman api list.all

Common jobs
  lists                         The lists of the account
  subscriber <list> <email>     Look up a subscriber
  subscribe <list> <email>      Subscribe an address
  unsubscribe <list> <email>    Unsubscribe an address
  import <list> <file>          Import subscribers from a CSV or JSON Lines file
  send-status <list> <send_id> <email>   What became of a transactional email

Account
  login                         Save a token as a profile on this computer
  logout                        Remove a saved profile
  profiles                      List the saved profiles
  doctor                        Check the setup and the connection

For AI agents
  mcp                           Run as an MCP server on the standard input and output

Options for every command
  --token=TOKEN       The token: user id, a dash, the API key. Other users of this computer can
                      see a command line, so prefer the environment or a profile
  --profile=NAME      Use a saved profile
  --endpoint=URL      The API base URL (default ${DEFAULT_ENDPOINT})
  --timeout=SECONDS   Give up on a call after this long (default 30)
  --no-retry          Do not repeat a call that failed
  --read-only         Refuse every operation that changes something
  --json              Print results and errors as JSON
  --compact           Print JSON on one line
  --quiet, -q         Print no notes, only results and errors
  --help, -h          Show the help of a command
  --version, -V       Show the version

Where the token comes from, first match wins
  1. --token                       3. NEWSMAN_API_TOKEN, or NEWSMAN_USER_ID with NEWSMAN_API_KEY
  2. --profile                     4. the profile named by NEWSMAN_PROFILE, or the default profile
Also read from the environment: NEWSMAN_API_ENDPOINT, NEWSMAN_READ_ONLY=1, NEWSMAN_CONFIG (the profile file).

Exit codes
  0 done    2 wrong command line    4 NewsMAN answered with an error    6 NewsMAN not reachable
  1 failed  3 token missing/refused 5 rate limit reached                7 refused: read-only, or not confirmed`);

        return ExitCode.OK;
    }

    async #commandApi(input: Input): Promise<number> {
        const operation = input.argument(0);
        if (operation === null) {
            throw new UsageError(
                'Give the operation to call: newsman api <namespace.method>. Run "newsman list-methods" to see them.',
            );
        }
        if (input.argumentCount > 1) {
            const names = Object.keys(operations.paramTypes(operation));
            const hint =
                names.length === 0
                    ? ''
                    : ` ${operation} takes --${names.join(', --')}. Run "newsman describe ${operation}" for what each one is.`;
            throw new UsageError(
                `Unexpected argument "${input.argument(1) ?? ''}". Parameters are given as --name=value.${hint}`,
            );
        }
        const force = input.flag('force');
        if (!operations.has(operation) && !force) {
            const near = closest(operation, operations.ids());
            throw new UsageError(
                `Unknown operation "${operation}".${near === null ? '' : ` Did you mean "${near}"?`} Run "newsman list-methods", or add --force to call it anyway.`,
            );
        }

        const settings = this.#settings(input);
        const dryRun = input.flag('dry-run');
        const confirmed = input.flag('yes');
        const csv = input.flag('csv');
        const all = input.flag('all');
        const jsonl = input.flag('jsonl');
        const pageSize = this.#positiveInt(input, 'page-size');
        const maxItems = this.#positiveInt(input, 'max-items');
        const data = input.value('data');

        const pairs: [string, string][] = [];
        for (const pair of input.values('param')) {
            const equals = pair.indexOf('=');
            if (equals < 1) {
                throw new UsageError(`-p takes name=value; "${pair}" is not.`);
            }
            pairs.push([pair.slice(0, equals), pair.slice(equals + 1)]);
        }
        pairs.push(...input.remaining());

        if (all && !paging.supports(operation)) {
            throw new UsageError(
                `${operation} is not a paged operation. --all works with: ${paging.operations().join(', ')}.`,
            );
        }

        const base = data === null ? {} : await readData(data, () => this.#stdin.readAll());
        // With --all the tool sets the paging parameters itself.
        const pages = all ? paging.describe(operation) : null;
        const params = buildParams(
            operation,
            pairs,
            base,
            pages === null ? [] : [pages.position_param, pages.size_param],
        );

        await this.#guard(operation, settings.readOnly && !dryRun, confirmed || dryRun);

        if (dryRun) {
            return this.#dryRun(operation, params, settings, csv);
        }

        const client = this.#client(settings);
        if (csv) {
            this.#output.write(await client.callCsv(operation, params));

            return ExitCode.OK;
        }

        if (all) {
            const items: unknown[] = [];
            let count = 0;
            const options = pageSize === null ? {} : { pageSize };
            for await (const item of client.paginate(operation, params, options)) {
                if (jsonl) {
                    this.#output.json(item, true);
                } else {
                    items.push(item);
                }
                if (maxItems !== null && ++count >= maxItems) {
                    break;
                }
            }
            if (!jsonl) {
                this.#output.json(items, this.#compact);
            }

            return ExitCode.OK;
        }

        const result = await client.call(operation, params);
        if (jsonl && Array.isArray(result)) {
            for (const item of result) {
                this.#output.json(item, true);
            }
        } else {
            this.#output.json(result, this.#compact || jsonl);
        }

        return ExitCode.OK;
    }

    async #dryRun(
        operation: string,
        params: Record<string, unknown>,
        settings: Settings,
        csv: boolean,
    ): Promise<number> {
        let request: { method: string; url: string; body: unknown } | null = null;
        const client = this.#newClient(
            { ...settings, token: settings.token ?? '0-dryrun' },
            (options) =>
                new Newsman({
                    ...options,
                    maxRetries: 0,
                    // Records the request and sends nothing.
                    fetch: (url, init) => {
                        request = {
                            method: init.method ?? 'GET',
                            url,
                            body:
                                typeof init.body === 'string' && init.body !== ''
                                    ? (JSON.parse(init.body) as unknown)
                                    : null,
                        };

                        return Promise.resolve(
                            new Response('null', {
                                status: 200,
                                headers: { 'content-type': 'application/json' },
                            }),
                        );
                    },
                }),
        );

        try {
            await (csv ? client.callCsv(operation, params) : client.call(operation, params));
        } catch (error) {
            // An answer that is not CSV is expected here; a request that was never built is not.
            if (request === null) {
                throw error;
            }
        }

        const sent = request as { method: string; url: string; body: unknown } | null;
        this.#output.json(
            {
                dry_run: true,
                operation,
                effect: operations.risk(operation),
                http_method: sent?.method ?? '',
                url: sent?.url ?? '',
                body: sent?.body ?? null,
            },
            this.#compact,
        );
        this.#output.note('Dry run: nothing was sent.');

        return ExitCode.OK;
    }

    #commandDescribe(input: Input): number {
        const operation = input.argument(0);
        input.rejectRemaining();
        if (operation === null) {
            throw new UsageError(
                'Give the operation to describe: newsman describe <namespace.method>.',
            );
        }
        const info = describeOperation(operation);
        if (info === null) {
            const near = closest(operation, operations.ids());
            throw new UsageError(
                `Unknown operation "${operation}".${near === null ? '' : ` Did you mean "${near}"?`} Run "newsman list-methods".`,
            );
        }

        if (this.#json) {
            this.#output.json(info, this.#compact);

            return ExitCode.OK;
        }

        const out = this.#output;
        out.line(
            `${info.id}   ${info.http}   ${info.effect}${info.deprecated ? '   DEPRECATED' : ''}`,
        );
        if (info.summary !== '') {
            out.line(wrap(info.summary, ''));
        }
        if (info.description !== '' && info.description !== info.summary) {
            out.line();
            out.line(wrap(info.description, ''));
        }
        if (info.notes.length > 0) {
            out.line();
            out.line("Notes (seen in practice, not in NewsMAN's reference)");
            for (const note of info.notes) {
                out.line(wrap(`- ${note}`, '  '));
            }
        }

        out.line();
        out.line('Parameters');
        if (Object.keys(info.params).length === 0) {
            out.line('  none');
        }
        let example = `newsman api ${operation}`;
        for (const [name, param] of Object.entries(info.params)) {
            out.line(
                `  --${name}   ${param.types.replaceAll('|', ' | ')}   ${param.required ? 'required' : 'optional'}`,
            );
            if (param.description !== '') {
                out.line(wrap(param.description, '      '));
            }
            if ('example' in param) {
                out.line(`      Example: ${encode(param.example, true)}`);
                if (param.required && param.example !== null) {
                    const value =
                        typeof param.example === 'string'
                            ? param.example
                            : encode(param.example, true);
                    example += ` --${name}=${shellQuote(value)}`;
                }
            }
        }

        out.line();
        out.line('Answer');
        out.line(`  ${info.returns.types.replaceAll('|', ' | ')}`);
        if (info.returns.description !== '') {
            out.line(wrap(info.returns.description, '  '));
        }
        if ('example' in info.returns) {
            out.line(`  Example: ${encode(info.returns.example, true)}`);
        }

        if (info.paging !== null) {
            out.line();
            out.line(
                `Paged: add --all to get every item (${info.paging.min_size > 1 ? `${info.paging.min_size} to ` : 'up to '}${info.paging.max_size} per call).`,
            );
        }
        if (info.csv) {
            out.line();
            out.line('Also answers as CSV: add --csv.');
        }
        // The limit of the whole account holds for every operation: only an own limit is worth a line.
        if (info.rate_limit !== null && info.rate_limit.bucket !== 'account') {
            out.line();
            out.line(
                `Rate limit: ${info.rate_limit.calls} calls per ${info.rate_limit.seconds} seconds (${info.rate_limit.bucket})`,
            );
        }
        if (info.errors.length > 0) {
            out.line();
            out.line('Errors');
            for (const error of info.errors) {
                out.line(`  ${String(error.code).padEnd(6)} ${cell(error.message)}`);
            }
        }

        out.line();
        out.line('Example');
        out.line(`  ${example}`);

        return ExitCode.OK;
    }

    #commandListMethods(input: Input): number {
        const namespace = input.argument(0);
        const onlyRead = input.flag('read');
        const onlyWrite = input.flag('write');
        const names = input.flag('names');
        const search = input.value('search');
        input.rejectRemaining();

        if (namespace !== null && !operations.namespaces().includes(namespace)) {
            throw new UsageError(
                `Unknown namespace "${namespace}". The namespaces: ${operations.namespaces().join(', ')}.`,
            );
        }

        const rows: { operation: string; http_method: string; effect: string; summary: string }[] =
            [];
        for (const id of operations.ids()) {
            if (namespace !== null && !id.startsWith(`${namespace}.`)) {
                continue;
            }
            const effect = operations.risk(id);
            if ((onlyRead && effect !== 'read') || (onlyWrite && effect === 'read')) {
                continue;
            }
            const summary = describeOperation(id)?.summary ?? '';
            if (
                search !== null &&
                search !== '' &&
                !`${id} ${summary}`.toLowerCase().includes(search.toLowerCase())
            ) {
                continue;
            }
            rows.push({
                operation: id,
                http_method: operations.httpMethod(id) ?? '',
                effect,
                summary,
            });
        }

        if (names) {
            for (const row of rows) {
                this.#output.line(row.operation);
            }
        } else if (this.#json) {
            this.#output.json(rows, this.#compact);
        } else {
            this.#output.table(
                ['OPERATION', 'HTTP', 'EFFECT', 'SUMMARY'],
                rows.map((row) => {
                    const summary = cell(row.summary);

                    return [
                        row.operation,
                        row.http_method,
                        row.effect,
                        summary.length > 90 ? `${summary.slice(0, 87)}...` : summary,
                    ];
                }),
            );
            this.#output.note(
                `${rows.length} operations. "newsman describe <operation>" shows one in full.`,
            );
        }

        return ExitCode.OK;
    }

    async #commandLists(input: Input): Promise<number> {
        const settings = this.#settings(input);
        input.rejectRemaining();

        const lists = await this.#client(settings).call('list.all');
        if (this.#json) {
            this.#output.json(lists, this.#compact);

            return ExitCode.OK;
        }

        const rows: string[][] = [];
        for (const list of Array.isArray(lists) ? (lists as unknown[]) : []) {
            if (typeof list === 'object' && list !== null) {
                const row = list as Record<string, unknown>;
                rows.push([cell(row.list_id), cell(row.list_type), cell(row.list_name)]);
            }
        }
        this.#output.table(['ID', 'TYPE', 'NAME'], rows);

        return ExitCode.OK;
    }

    async #commandSubscriber(input: Input): Promise<number> {
        const [listId, email] = this.#listAndEmail(input, 'subscriber');
        const settings = this.#settings(input);
        input.rejectRemaining();

        const subscriber = await this.#client(settings).call('subscriber.getByEmail', {
            list_id: listId,
            email,
        });
        if (this.#json || typeof subscriber !== 'object' || subscriber === null) {
            this.#output.json(subscriber, this.#compact);

            return ExitCode.OK;
        }

        this.#output.table(
            ['FIELD', 'VALUE'],
            Object.entries(subscriber).map(([field, value]) => [field, cell(value)]),
        );

        return ExitCode.OK;
    }

    async #commandSubscribe(input: Input): Promise<number> {
        const [listId, email] = this.#listAndEmail(input, 'subscribe');
        const settings = this.#settings(input);
        const doubleOptIn = input.flag('double-opt-in');
        const confirmed = input.flag('yes');
        const formId = input.value('form-id');

        const props: Record<string, string> = {};
        for (const pair of input.values('prop')) {
            const equals = pair.indexOf('=');
            if (equals < 1) {
                throw new UsageError(`--prop takes name=value; "${pair}" is not.`);
            }
            props[pair.slice(0, equals)] = pair.slice(equals + 1);
        }

        const params: Record<string, unknown> = {
            list_id: listId,
            email,
            firstname: input.value('firstname'),
            lastname: input.value('lastname'),
            ip: input.value('ip') ?? UNKNOWN_IP,
            props: Object.keys(props).length === 0 ? null : props,
        };
        input.rejectRemaining();

        if (formId !== null && !doubleOptIn) {
            throw new UsageError('--form-id is used with --double-opt-in.');
        }

        let operation = 'subscriber.saveSubscribe';
        if (doubleOptIn) {
            operation = 'subscriber.initSubscribe';
            params.options = formId === null || formId === '' ? null : { form_id: formId };
        }

        await this.#guard(operation, settings.readOnly, confirmed);
        const result = await this.#client(settings).call(operation, params);

        if (this.#json) {
            this.#output.json({ operation, result }, this.#compact);
        } else if (doubleOptIn) {
            this.#output.line(
                `A confirmation email is on its way to ${email}. The address is subscribed after the click.`,
            );
        } else {
            this.#output.line(
                `${email} is subscribed to list ${listId} (subscriber id ${cell(result)}).`,
            );
        }

        return ExitCode.OK;
    }

    async #commandUnsubscribe(input: Input): Promise<number> {
        const [listId, email] = this.#listAndEmail(input, 'unsubscribe');
        const settings = this.#settings(input);
        const confirmed = input.flag('yes');
        const ip = input.value('ip') ?? UNKNOWN_IP;
        input.rejectRemaining();

        const operation = 'subscriber.saveUnsubscribe';
        await this.#guard(
            operation,
            settings.readOnly,
            confirmed,
            `Unsubscribe ${email} from list ${listId}?`,
        );
        const result = await this.#client(settings).call(operation, { list_id: listId, email, ip });

        if (this.#json) {
            this.#output.json({ operation, result }, this.#compact);
        } else {
            this.#output.line(`${email} is unsubscribed from list ${listId}.`);
        }

        return ExitCode.OK;
    }

    async #commandImport(input: Input): Promise<number> {
        const listArgument = input.argument(0);
        const path = input.argument(1);
        if (listArgument === null || path === null || input.argumentCount > 2) {
            throw new UsageError(
                'Usage: newsman import <list_id> <file>. Run "newsman help import".',
            );
        }
        const listId = id(listArgument);
        const settings = this.#settings(input);
        const segments = input.values('segment').map(id);
        const delay = this.#positiveInt(input, 'delay') ?? 0;
        const wait = input.flag('wait');
        const waitTimeout = this.#positiveInt(input, 'wait-timeout') ?? 600;
        input.rejectRemaining();

        try {
            if (!statSync(path).isFile()) {
                throw new Error('Not a file.');
            }
            accessSync(path, constants.R_OK);
        } catch {
            throw new UsageError(`The file ${path} cannot be read.`);
        }

        await this.#guard('import.jsonl', settings.readOnly, true);

        const importer = new SubscriberImporter(this.#client(settings));
        const counters: FileCounters = { read: 0, skipped: 0 };
        let importIds: string[];
        try {
            importIds = await importer.import(listId, subscribersFromFile(path, counters), {
                segments,
                delaySeconds: delay,
            });
        } catch (error) {
            if (!(error instanceof ImportInterruptedError)) {
                throw error;
            }
            // Part of the file is already with NewsMAN: say which imports, then fail as the cause would.
            this.#output.error(
                `The import stopped part-way. The first ${error.subscribersSent} subscribers were sent; NewsMAN is importing them as: ${error.importIds.join(', ')}. Do not send them again.`,
            );
            throw error.cause instanceof Error ? error.cause : error;
        }

        const { read, skipped } = counters;
        this.#output.note(
            `${read} subscribers sent in ${importIds.length} call(s)${skipped > 0 ? `, ${skipped} line(s) without an email skipped` : ''}.`,
        );

        if (!wait) {
            if (this.#json) {
                this.#output.json(
                    { import_ids: importIds, subscribers: read, skipped },
                    this.#compact,
                );
            } else {
                for (const importId of importIds) {
                    this.#output.line(importId);
                }
                this.#output.note(
                    'NewsMAN imports in the background. Follow one with: newsman api import.status --import_id=ID',
                );
            }

            return ExitCode.OK;
        }

        const statuses = await importer.waitUntilDone(importIds, { timeout: waitTimeout * 1000 });
        let failed = false;
        const rows: string[][] = [];
        for (const [importId, status] of Object.entries(statuses)) {
            const state = typeof status.status === 'string' ? status.status : '';
            const counts = (
                typeof status.data === 'object' && status.data !== null ? status.data : {}
            ) as Record<string, unknown>;
            failed = failed || state !== 'finished';
            rows.push([
                importId,
                state === '' ? 'unknown' : state,
                cell(counts.new ?? 0),
                cell(counts.updated ?? 0),
                cell(counts.invalid ?? 0),
            ]);
        }

        if (this.#json) {
            this.#output.json(
                { import_ids: importIds, subscribers: read, skipped, statuses },
                this.#compact,
            );
        } else {
            this.#output.table(['IMPORT', 'STATUS', 'NEW', 'UPDATED', 'INVALID'], rows);
        }
        if (failed) {
            this.#output.error('Not every import finished: see the status above.');

            return ExitCode.API;
        }

        return ExitCode.OK;
    }

    async #commandSendStatus(input: Input): Promise<number> {
        const listId = input.argument(0);
        const sendId = input.argument(1);
        const email = input.argument(2);
        if (listId === null || sendId === null || email === null || input.argumentCount > 3) {
            throw new UsageError(
                'Usage: newsman send-status <list_id> <send_id> <email>. Run "newsman help send-status".',
            );
        }
        if (!email.includes('@')) {
            throw new UsageError(
                `"${email}" is not an email address. The order is: newsman send-status <list_id> <send_id> <email>.`,
            );
        }
        const accountId = input.value('account-id');
        const settings = this.#settings(input);
        input.rejectRemaining();

        const mailer = new TransactionalMailer(this.#client(settings), {
            listId: id(listId),
            ...(accountId === null || accountId === '' ? {} : { accountId }),
        });
        const status = await mailer.status(sendId, email);

        const events = status.events.map((event) => {
            const meta = event.data?.meta ?? {};
            const text = (value: unknown): string =>
                typeof value === 'string' || typeof value === 'number' ? String(value) : '';

            return {
                action: event.action,
                timestamp: event.timestamp,
                time: `${new Date(Number(event.timestamp) * 1000).toISOString().slice(0, 19).replace('T', ' ')} UTC`,
                reason: text(meta.reason) || text(meta.bounce_error_message),
                subject: text(meta.subject),
            };
        });

        if (this.#json) {
            this.#output.json(
                {
                    send_id: status.sendId,
                    email: status.email,
                    state: status.state,
                    reason: status.reason,
                    events,
                },
                this.#compact,
            );

            return ExitCode.OK;
        }

        this.#output.line(`${status.sendId} to ${status.email}: ${status.state}`);
        if (status.reason !== '') {
            this.#output.line(`Reason: ${cell(status.reason)}`);
        }
        if (events.length === 0) {
            this.#output.line('The history has nothing about this message yet.');

            return ExitCode.OK;
        }
        this.#output.line();
        this.#output.table(
            ['TIME', 'EVENT', 'REASON'],
            events.map((event) => [event.time, cell(event.action), cell(event.reason)]),
        );

        return ExitCode.OK;
    }

    async #commandLogin(input: Input): Promise<number> {
        const name = input.value('profile') ?? this.#env.NEWSMAN_PROFILE ?? DEFAULT_PROFILE;
        const given = input.value('token');
        const endpoint = input.value('endpoint') ?? '';
        const readOnly = input.flag('read-only');
        const makeDefault = input.flag('make-default');
        const timeout = this.#positiveInt(input, 'timeout');
        input.rejectRemaining();

        if (!ProfileStore.isValidName(name)) {
            throw new UsageError(
                'A profile name has letters, digits, dots, dashes and underscores, and starts with a letter or a digit.',
            );
        }
        const store = this.#store();

        const token = (
            given ?? (await this.#askSecret('NewsMAN token (user id, a dash, the API key): '))
        ).trim();
        if (token === '') {
            throw new UsageError(
                'No token was given. Pass --token, or pipe the token on the standard input.',
            );
        }

        const settings: Settings = {
            token,
            source: 'the token given',
            endpoint,
            readOnly,
            timeout,
            noRetry: false,
        };
        const lists = await this.#client(settings).call('list.all');
        store.set(name, token, endpoint, readOnly, makeDefault);

        const count = Array.isArray(lists) ? lists.length : 0;
        if (this.#json) {
            this.#output.json(
                { profile: name, path: store.path, lists: count, read_only: readOnly },
                this.#compact,
            );
        } else {
            this.#output.line(
                `NewsMAN accepted the token (${count} lists). Profile "${name}" saved in ${store.path}.`,
            );
        }

        return ExitCode.OK;
    }

    #commandLogout(input: Input): number {
        const store = this.#store();
        const name = input.value('profile') ?? this.#env.NEWSMAN_PROFILE ?? store.defaultName;
        input.rejectRemaining();

        if (!store.remove(name)) {
            throw new UsageError(`There is no profile "${name}". Run "newsman profiles".`);
        }
        if (this.#json) {
            this.#output.json({ removed: name }, this.#compact);
        } else {
            this.#output.line(
                `Profile "${name}" removed from this computer. The API key is still valid: delete it in the NewsMAN account (Account > API) to revoke it.`,
            );
        }

        return ExitCode.OK;
    }

    #commandProfiles(input: Input): number {
        input.rejectRemaining();
        const store = this.#store();
        const defaultName = store.defaultName;

        const rows: string[][] = [];
        const json: Record<string, unknown>[] = [];
        for (const [name, profile] of Object.entries(store.all())) {
            const userId = profile.token.slice(0, Math.max(0, profile.token.indexOf('-')));
            const endpoint = profile.endpoint === '' ? DEFAULT_ENDPOINT : profile.endpoint;
            rows.push([
                name === defaultName ? '*' : '',
                name,
                userId,
                profile.read_only ? 'read-only' : 'read and write',
                endpoint,
            ]);
            json.push({
                name,
                default: name === defaultName,
                user_id: userId,
                read_only: profile.read_only,
                endpoint,
            });
        }

        if (this.#json) {
            this.#output.json({ path: store.path, profiles: json }, this.#compact);
        } else if (rows.length === 0) {
            this.#output.line(`No profile is saved in ${store.path}. Run "newsman login".`);
        } else {
            this.#output.table(['', 'NAME', 'USER ID', 'MODE', 'ENDPOINT'], rows);
            this.#output.note(`Saved in ${store.path}. * is the default profile.`);
        }

        return ExitCode.OK;
    }

    async #commandDoctor(input: Input): Promise<number> {
        const checks: Check[] = [];
        let exit: number = ExitCode.OK;

        const node = process.versions.node;
        checks.push({
            name: 'Node.js',
            ok: Number(node.split('.')[0]) >= 20,
            detail: `${node} (20 or above is needed)`,
        });
        const hasFetch = typeof globalThis.fetch === 'function';
        checks.push({ name: 'fetch', ok: hasFetch, detail: hasFetch ? 'available' : 'missing' });
        checks.push({
            name: 'SDK',
            ok: true,
            detail: `newsman-sdk-nodejs ${VERSION}, ${operations.ids().length} API operations`,
        });

        let client: Newsman | null = null;
        try {
            const settings = this.#settings(input);
            input.rejectRemaining();
            client = this.#client(settings);
            checks.push({
                name: 'Token',
                ok: true,
                detail: `from ${settings.source}, user id ${client.config.userId}`,
            });
            checks.push({ name: 'Endpoint', ok: true, detail: client.config.endpoint });
            checks.push({
                name: 'Mode',
                ok: true,
                detail: settings.readOnly ? 'read-only' : 'read and write',
            });
        } catch (error) {
            if (!(error instanceof ConfigurationError)) {
                throw error;
            }
            exit = ExitCode.AUTH;
            checks.push({ name: 'Token', ok: false, detail: error.message });
        }

        if (client !== null) {
            try {
                const started = Date.now();
                const lists = await client.call('list.all');
                checks.push({
                    name: 'NewsMAN',
                    ok: true,
                    detail: `accepted the token: ${Array.isArray(lists) ? lists.length : 0} lists, answer in ${Date.now() - started} ms`,
                });
            } catch (error) {
                if (!isNewsmanError(error)) {
                    throw error;
                }
                const detail = error.message;
                if (
                    isNewsmanError(error, 'AuthenticationError') ||
                    isNewsmanError(error, 'AccessDeniedError')
                ) {
                    exit = ExitCode.AUTH;
                    checks.push({
                        name: 'NewsMAN',
                        ok: false,
                        detail: `refused the token: ${detail}`,
                    });
                } else {
                    exit =
                        isNewsmanError(error, 'ApiError') && (error as ApiError).status < 500
                            ? ExitCode.API
                            : ExitCode.NETWORK;
                    checks.push({ name: 'NewsMAN', ok: false, detail });
                }
            }
        }

        if (exit === ExitCode.OK && checks.some((check) => !check.ok)) {
            exit = ExitCode.FAILURE;
        }
        if (this.#json) {
            this.#output.json({ ok: exit === ExitCode.OK, checks }, this.#compact);
        } else {
            for (const check of checks) {
                this.#output.line(
                    `${(check.ok ? 'ok' : 'FAIL').padEnd(5)} ${check.name.padEnd(20)} ${check.detail}`,
                );
            }
        }

        return exit;
    }

    async #commandMcp(input: Input): Promise<number> {
        const settings = this.#settings(input);
        const allowWrites = input.flag('allow-writes');
        const allow = input.values('allow');
        input.rejectRemaining();

        // A pattern that covers nothing is a typing mistake; started anyway, the agent would
        // silently miss the operations the pattern was meant to offer.
        for (const given of allow) {
            const pattern = given.trim();
            if (operations.ids().some((operation) => patternMatches(pattern, operation))) {
                continue;
            }
            const near = closest(pattern, operations.ids());
            throw new UsageError(
                `--allow=${pattern} matches no operation.${near === null ? '' : ` Did you mean ${near}?`} A pattern is an operation (list.all) or a namespace with a star (subscriber.*). Run "newsman list-methods" to see the operations.`,
            );
        }

        const server = new McpServer(this.#client(settings), {
            allowWrites: allowWrites && !settings.readOnly,
            allow,
        });
        await server.run(this.#stdin, this.#output.stdout);

        return ExitCode.OK;
    }

    /** Where the token and the other connection settings come from. See the main help for the order. */
    #settings(input: Input): Settings {
        const env = this.#env;
        let token = input.value('token');
        const profileName = input.value('profile');
        let endpoint = input.value('endpoint') ?? env.NEWSMAN_API_ENDPOINT ?? '';
        let readOnly = input.flag('read-only') || yes(env.NEWSMAN_READ_ONLY);
        const timeout = this.#positiveInt(input, 'timeout');
        const noRetry = input.flag('no-retry');
        let source = '--token';

        if (token === null && profileName === null) {
            if ((env.NEWSMAN_API_TOKEN ?? '') !== '') {
                token = env.NEWSMAN_API_TOKEN as string;
                // A program that runs the tool for its own account names the place the token really comes from.
                source =
                    (env[TOKEN_SOURCE] ?? '') !== ''
                        ? (env[TOKEN_SOURCE] as string)
                        : 'the environment (NEWSMAN_API_TOKEN)';
            } else if ((env.NEWSMAN_USER_ID ?? '') !== '' && (env.NEWSMAN_API_KEY ?? '') !== '') {
                token = `${env.NEWSMAN_USER_ID}-${env.NEWSMAN_API_KEY}`;
                source = 'the environment (NEWSMAN_USER_ID, NEWSMAN_API_KEY)';
            }
        }

        if (token === null) {
            const path = ProfileStore.defaultPath(env);
            const store = path === null ? null : new ProfileStore(path);
            const fromEnv =
                (env.NEWSMAN_PROFILE ?? '') !== '' ? (env.NEWSMAN_PROFILE as string) : null;
            const name = profileName ?? fromEnv ?? store?.defaultName ?? DEFAULT_PROFILE;
            const profile = store?.get(name) ?? null;
            if (profile === null && (profileName !== null || fromEnv !== null)) {
                throw new ConfigurationError(
                    `There is no profile "${name}". Run "newsman profiles", or "newsman login --profile=${name}".`,
                );
            }
            if (profile !== null && store !== null) {
                token = profile.token;
                source = `the profile "${name}" (${store.path})`;
                readOnly = readOnly || profile.read_only;
                if (endpoint === '') {
                    endpoint = profile.endpoint;
                }
            }
        }

        return { token, source, endpoint, readOnly, timeout, noRetry };
    }

    #client(settings: Settings): Newsman {
        return this.#newClient(settings, this.#createClient);
    }

    #newClient(settings: Settings, create: (options: NewsmanOptions) => Newsman): Newsman {
        if (settings.token === null || settings.token === '') {
            throw new ConfigurationError(
                'No NewsMAN token is configured. Set NEWSMAN_API_TOKEN (user id, a dash, the API key), run "newsman login", or pass --token.',
            );
        }
        const options: NewsmanOptions = { token: settings.token, userAgentSuffix: 'cli' };
        if (settings.endpoint !== '') {
            options.endpoint = settings.endpoint;
        }
        if (settings.timeout !== null) {
            options.timeout = settings.timeout * 1000;
        }
        if (settings.noRetry) {
            options.maxRetries = 0;
        }

        try {
            return create(options);
        } catch (error) {
            if (isNewsmanError(error, 'InvalidArgumentError')) {
                throw new ConfigurationError(
                    `The settings from ${settings.source} cannot be used: ${error.message}`,
                );
            }
            throw error;
        }
    }

    #store(): ProfileStore {
        const path = ProfileStore.defaultPath(this.#env);
        if (path === null) {
            throw new ConfigurationError(
                'No home directory is known for the profile file. Set NEWSMAN_CONFIG to the path of the file.',
            );
        }

        return new ProfileStore(path);
    }

    /**
     * Stops an operation that must not run: any change in read-only mode, and a send or a delete
     * that nobody confirmed.
     */
    async #guard(
        operation: string,
        readOnly: boolean,
        confirmed: boolean,
        question = 'Run it?',
    ): Promise<void> {
        const risk = operations.risk(operation);
        if (risk === 'read') {
            return;
        }
        if (readOnly) {
            throw new RefusedError(`Read-only mode: ${operation} changes data, so it was not run.`);
        }
        if (confirmed || risk === 'write') {
            return;
        }

        const effect = {
            send: 'makes NewsMAN send messages to people',
            delete: 'removes data, unsubscribes or cancels, and may not be undoable',
            unknown: 'is not an operation this version knows, so what it does is not known',
        }[risk];

        if (!this.#interactive) {
            throw new RefusedError(
                `${operation} ${effect}. Nothing was done. Add --yes to run it, or --dry-run to see the request.`,
            );
        }

        this.#output.error(`${operation} ${effect}.`);
        this.#output.error(`${question} Type "yes" to go on:`);
        const answer = await this.#stdin.readLine();
        if (answer === null || !['yes', 'y'].includes(answer.trim().toLowerCase())) {
            throw new RefusedError('Not confirmed. Nothing was done.');
        }
    }

    #listAndEmail(input: Input, command: string): [listId: number | string, email: string] {
        const listId = input.argument(0);
        const email = input.argument(1);
        if (listId === null || email === null || input.argumentCount > 2) {
            throw new UsageError(
                `Usage: newsman ${command} <list_id> <email>. Run "newsman help ${command}".`,
            );
        }
        if (!email.includes('@')) {
            throw new UsageError(
                `"${email}" is not an email address. The list id comes first: newsman ${command} <list_id> <email>.`,
            );
        }

        return [id(listId), email];
    }

    #positiveInt(input: Input, name: string): number | null {
        const value = input.value(name);
        if (value === null) {
            return null;
        }
        if (!/^[1-9]\d{0,8}$/.test(value)) {
            throw new UsageError(`--${name} takes a whole number above 0.`);
        }

        return Number(value);
    }

    /** Asks for a value that must not stay on the screen; read as a plain line when piped. */
    async #askSecret(prompt: string): Promise<string> {
        if (!this.#interactive) {
            return (await this.#stdin.readLine()) ?? '';
        }

        this.#output.error(prompt);
        if (this.#stdin.readSecret === undefined) {
            return (await this.#stdin.readLine()) ?? '';
        }
        try {
            return (await this.#stdin.readSecret()) ?? '';
        } finally {
            // The Enter key was not shown either.
            this.#output.error('');
        }
    }

    #fail(exitCode: number, type: string, message: string, error?: ApiError): number {
        if (this.#json) {
            const details: Record<string, unknown> = { type, message, exit_code: exitCode };
            if (error !== undefined) {
                details.code = error.code;
                details.operation = error.operation;
            }
            this.#output.error(encode({ error: details }, true));
        } else {
            this.#output.error(
                `Error: ${message}${error === undefined ? '' : ` (${error.operation}, code ${error.code})`}`,
            );
        }

        return exitCode;
    }
}

/** A whole number as a number, anything else as it is. */
function id(value: string): number | string {
    return /^[1-9]\d{0,17}$/.test(value) && Number.isSafeInteger(Number(value))
        ? Number(value)
        : value;
}
