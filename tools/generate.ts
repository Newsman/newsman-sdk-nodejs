/**
 * Generates the endpoint code and the operation registry from the OpenAPI spec snapshot.
 *
 *     node tools/generate.ts            writes the files
 *     node tools/generate.ts --check    writes nothing, exits 1 when a file would change
 *
 * Input:  resources/openapi/newsman-v2.en.json
 * Output: src/generated/registry.ts   what the client needs at run time (verb, parameter types,
 *                                     rate limits)
 *         src/generated/api.ts        one class per API namespace, the parameter types
 *         src/generated/docs.ts       what the CLI and the AI tools show (texts, errors, examples)
 *
 * The generated files are excluded from Prettier and ESLint, so the output of this script is final.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RESULT_TYPES } from './result-types.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Dict = Record<string, any>;

interface Param {
    required: boolean;
    types: string[];
    description: string;
    example: Json;
    hasExample: boolean;
}

interface Rate {
    exempt?: true;
    count?: number;
    per?: string;
    shared_with?: string[];
}

interface Operation {
    id: string;
    namespace: string;
    method: string;
    http: 'GET' | 'POST';
    summary: string;
    description: string;
    params: Record<string, Param>;
    returnTypes: string[];
    returnDescription: string;
    responseExample: Json;
    hasResponseExample: boolean;
    errors: { code: number; message: string; description: string }[];
    rate: Rate | null;
    csv: boolean;
    deprecated: boolean;
}

const spec = JSON.parse(
    readFileSync(join(root, 'resources/openapi/newsman-v2.en.json'), 'utf8'),
) as Dict;
if (typeof spec !== 'object' || spec === null || spec.paths === undefined) {
    fail('The spec snapshot could not be read.');
}

// -------------------------------------------------------------------------------------------------
// Read the spec into a flat list of operations.
// -------------------------------------------------------------------------------------------------

function fail(message: string): never {
    process.stderr.write(message + '\n');
    process.exit(2);
}

/** Sorted JSON type names of a schema. */
function schemaTypes(schema: Dict | undefined): string[] {
    let types: string[] = [];
    if (schema === undefined || schema === null) {
        return types;
    }
    if (Array.isArray(schema.anyOf)) {
        for (const sub of schema.anyOf) {
            types = types.concat(schemaTypes(sub as Dict));
        }
    }
    if (schema.type !== undefined) {
        types = types.concat(Array.isArray(schema.type) ? schema.type : [schema.type]);
    }

    return [...new Set(types.map(String))].sort();
}

function camel(name: string): string {
    const parts = name.split(/[_\-\s]+/);
    let out = parts.shift() ?? '';
    for (const part of parts) {
        out += part.charAt(0).toUpperCase() + part.slice(1);
    }

    return out;
}

function pascal(name: string): string {
    const out = camel(name);

    return out.charAt(0).toUpperCase() + out.slice(1);
}

function cleanText(text: string): string {
    return text.replace(/\r\n?/g, '\n').replaceAll('*/', '* /').trim();
}

function oneLine(text: string): string {
    return cleanText(text).replace(/\s+/g, ' ').trim();
}

const operations = new Map<string, Operation>();
for (const [path, item] of Object.entries(spec.paths as Record<string, Dict>)) {
    for (const [verb, op] of Object.entries(item)) {
        if (typeof op !== 'object' || op === null || op.operationId === undefined) {
            continue;
        }
        const id = String(op.operationId);
        const match = /^([a-z][a-z0-9]*)\.([A-Za-z][A-Za-z0-9_]*)$/.exec(id);
        if (match === null) {
            fail(`Unexpected operation id: ${id}`);
        }
        const [, namespace, method] = match as unknown as [string, string, string];
        if (`/v2/${namespace}/${method}` !== path) {
            fail(`Path ${path} does not match operation id ${id}`);
        }

        const accepted: string[] = (
            (op['x-newsman-accepted-http'] as string[] | undefined) ?? [verb]
        ).map((value) => value.toUpperCase());
        const http = accepted.includes('GET') ? 'GET' : 'POST';

        const all: Record<string, Param> = {};
        for (const param of (op.parameters as Dict[] | undefined) ?? []) {
            const json = param.content?.['application/json'] as Dict | undefined;
            all[String(param.name)] = {
                required: Boolean(param.required),
                types: schemaTypes((param.schema ?? json?.schema) as Dict | undefined),
                description: oneLine(String(param.description ?? '')),
                example: (param.example ?? json?.example ?? null) as Json,
                hasExample: 'example' in param || json?.example !== undefined,
            };
        }
        const body = op.requestBody?.content?.['application/json'] as Dict | undefined;
        if (body !== undefined) {
            const bodyExample = body.example as Dict | undefined;
            const required: string[] = body.schema?.required ?? [];
            for (const [name, schema] of Object.entries(
                (body.schema?.properties ?? {}) as Record<string, Dict>,
            )) {
                const hasExample =
                    typeof bodyExample === 'object' && bodyExample !== null && name in bodyExample;
                all[name] = {
                    required: required.includes(name),
                    types: schemaTypes(schema),
                    description: oneLine(String(schema.description ?? '')),
                    example: hasExample ? (bodyExample[name] as Json) : null,
                    hasExample,
                };
            }
        }

        // Required parameters first, in spec order.
        const params: Record<string, Param> = {};
        for (const [name, param] of Object.entries(all)) {
            if (param.required) {
                params[name] = param;
            }
        }
        for (const [name, param] of Object.entries(all)) {
            if (!param.required) {
                params[name] = param;
            }
        }
        for (const name of Object.keys(params)) {
            if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
                fail(`Bad parameter name in ${id}: ${name}`);
            }
        }

        const ok = (op.responses?.['200'] ?? {}) as Dict;
        const okJson = (ok.content?.['application/json'] ?? {}) as Dict;

        const errors = ((op['x-newsman-errors'] as Dict[] | undefined) ?? []).map((error) => ({
            code: Number(error.code),
            message: oneLine(String(error.message)),
            description: oneLine(String(error.description ?? '')),
        }));

        const rateIn = op['x-newsman-rate-limit'] as Dict | undefined;
        let rate: Rate | null = null;
        if (typeof rateIn === 'object' && rateIn !== null) {
            rate = rateIn.exempt
                ? { exempt: true }
                : {
                      count: Number(rateIn.count),
                      per: String(rateIn.per),
                      shared_with: [...((rateIn.shared_with as string[] | undefined) ?? [])],
                  };
        }

        operations.set(id, {
            id,
            namespace,
            method,
            http,
            summary: oneLine(String(op.summary ?? '')),
            description: cleanText(String(op.description ?? '')),
            params,
            returnTypes: schemaTypes(okJson.schema as Dict | undefined),
            returnDescription: oneLine(String(ok.description ?? '')),
            responseExample: (okJson.example ?? null) as Json,
            hasResponseExample: 'example' in okJson,
            errors,
            rate,
            csv: ((op['x-newsman-output-formats'] as string[] | undefined) ?? []).includes('csv'),
            deprecated: Boolean(op.deprecated),
        });
    }
}

const sorted = [...operations.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

const tagDescriptions: Record<string, string> = {};
for (const tag of (spec.tags as Dict[] | undefined) ?? []) {
    tagDescriptions[String(tag.name)] = oneLine(String(tag.description ?? ''));
}

// -------------------------------------------------------------------------------------------------
// Render.
// -------------------------------------------------------------------------------------------------

const header =
    '/*\n * This file is generated from the NewsMAN OpenAPI spec by tools/generate.ts.\n' +
    ' * Do not edit it by hand: change the generator and run "npm run generate".\n */\n';

function quote(text: string): string {
    return "'" + text.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
}

function key(name: string): string {
    return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : quote(name);
}

function wrap(text: string, width: number): string[] {
    const lines: string[] = [];
    for (const paragraph of text.split('\n')) {
        const trimmed = paragraph.trimEnd();
        if (trimmed === '') {
            lines.push('');
            continue;
        }
        let line = '';
        for (const word of trimmed.split(' ')) {
            if (line !== '' && line.length + 1 + word.length > width) {
                lines.push(line);
                line = word;
            } else {
                line = line === '' ? word : `${line} ${word}`;
            }
        }
        lines.push(line);
    }

    return lines;
}

function comment(lines: string[], indent: string): string {
    return (
        `${indent}/**\n` +
        lines.map((line) => `${indent} * ${line}`.trimEnd()).join('\n') +
        `\n${indent} */\n`
    );
}

/** The TypeScript type of a set of JSON type names. */
function tsType(types: string[]): string {
    if (types.length === 0) {
        return 'unknown';
    }
    const map: Record<string, string> = {
        integer: 'number',
        number: 'number',
        string: 'string',
        boolean: 'boolean',
        array: 'unknown[]',
        object: 'Record<string, unknown>',
        null: 'null',
    };
    const order = ['integer', 'number', 'string', 'boolean', 'array', 'object', 'null'];
    const out: string[] = [];
    for (const type of order) {
        const mapped = map[type] as string;
        if (types.includes(type) && !out.includes(mapped)) {
            out.push(mapped);
        }
    }

    return out.length === 0 ? 'unknown' : out.join(' | ');
}

const files = new Map<string, string>();

// --- src/generated/registry.ts (run time) --------------------------------------------------------
const seconds: Record<string, number> = { second: 1, minute: 60, hour: 3600, day: 86400 };
const defaultRate = (spec['x-newsman-rate-limits']?.default ?? { count: 1000, per: 'minute' }) as {
    count: number;
    per: string;
};
if (seconds[defaultRate.per] === undefined) {
    fail(`Unknown rate limit period: ${defaultRate.per}`);
}

let registry = header + '\n';
registry += "export type HttpVerb = 'GET' | 'POST';\n\n";
registry +=
    '/** [HTTP verb, parameter => JSON types joined by "|", number of required parameters (they come first)] */\n';
registry +=
    'export type OperationEntry = readonly [verb: HttpVerb, params: Readonly<Record<string, string>>, required: number];\n\n';
registry += 'export const OPERATIONS: Readonly<Record<string, OperationEntry>> = {\n';
for (const op of sorted) {
    const types = Object.entries(op.params)
        .map(([name, param]) => `${key(name)}: ${quote(param.types.join('|'))}`)
        .join(', ');
    const required = Object.values(op.params).filter((param) => param.required).length;
    registry += `    ${quote(op.id)}: [${quote(op.http)}, {${types === '' ? '' : ` ${types} `}}, ${required}],\n`;
}
registry += '};\n\n';

registry += '/**\n';
registry += ' * account: [calls, seconds] for all operations together;\n';
registry +=
    ' * methods: operation id => [bucket shared by the listed operations, calls, seconds] (replaces the account limit);\n';
registry += ' * exempt:  operations that count against no limit.\n';
registry += ' */\n';
registry += 'export const RATE_LIMITS: {\n';
registry += '    readonly account: readonly [calls: number, seconds: number];\n';
registry +=
    '    readonly methods: Readonly<Record<string, readonly [bucket: string, calls: number, seconds: number]>>;\n';
registry += '    readonly exempt: readonly string[];\n';
registry += '} = {\n';
registry += `    account: [${defaultRate.count}, ${seconds[defaultRate.per]}],\n`;
registry += '    methods: {\n';
const exempt: string[] = [];
for (const op of sorted) {
    if (op.rate === null) {
        continue;
    }
    if (op.rate.exempt) {
        exempt.push(op.id);
        continue;
    }
    const per = seconds[op.rate.per ?? ''];
    if (per === undefined) {
        fail(`Unknown rate limit period in ${op.id}: ${op.rate.per}`);
    }
    const group = [...new Set([op.id, ...(op.rate.shared_with ?? [])])].sort();
    registry += `        ${quote(op.id)}: [${quote(group.join(','))}, ${op.rate.count}, ${per}],\n`;
}
registry += '    },\n';
registry += `    exempt: [${exempt.map(quote).join(', ')}],\n`;
registry += '};\n';
files.set('src/generated/registry.ts', registry);

// --- src/generated/docs.ts (CLI, AI tools, reference) --------------------------------------------
const docs: Record<string, Dict> = {};
for (const op of sorted) {
    const params: Record<string, Dict> = {};
    for (const [name, param] of Object.entries(op.params)) {
        params[name] = param.hasExample
            ? { description: param.description, example: param.example }
            : { description: param.description };
    }
    const entry: Dict = {
        summary: op.summary,
        description: op.description === op.summary ? '' : op.description,
        params,
        returns: op.hasResponseExample
            ? {
                  types: op.returnTypes.join('|'),
                  description: op.returnDescription,
                  example: op.responseExample,
              }
            : { types: op.returnTypes.join('|'), description: op.returnDescription },
        errors: op.errors,
    };
    if (op.rate !== null) {
        entry.rate_limit = op.rate;
    }
    if (op.csv) {
        entry.csv = true;
    }
    if (op.deprecated) {
        entry.deprecated = true;
    }
    docs[op.id] = entry;
}
let docsFile = header + '\n';
docsFile +=
    '/** Texts, examples, errors and limits of one operation, as the API description gives them. */\n';
docsFile += 'export interface OperationDoc {\n';
docsFile += '    summary: string;\n';
docsFile += '    description: string;\n';
docsFile += '    params: Record<string, { description: string; example?: unknown }>;\n';
docsFile += '    returns: { types: string; description: string; example?: unknown };\n';
docsFile += '    errors: { code: number; message: string; description: string }[];\n';
docsFile +=
    '    rate_limit?: { exempt?: boolean; count?: number; per?: string; shared_with?: string[] };\n';
docsFile += '    csv?: boolean;\n';
docsFile += '    deprecated?: boolean;\n';
docsFile += '}\n\n';
docsFile += 'export const OPERATION_DOCS: Readonly<Record<string, OperationDoc>> = ';
docsFile += JSON.stringify(docs, null, 1) + ';\n';
files.set('src/generated/docs.ts', docsFile);

// --- src/generated/api.ts ------------------------------------------------------------------------
const byNamespace = new Map<string, Operation[]>();
for (const op of sorted) {
    const list = byNamespace.get(op.namespace) ?? [];
    list.push(op);
    byNamespace.set(op.namespace, list);
}

const usedResultTypes = new Set<string>();
function resultType(op: Operation): string {
    const override = RESULT_TYPES[op.id];
    if (override !== undefined) {
        for (const name of override.match(/\b[A-Z][A-Za-z0-9]*\b/g) ?? []) {
            if (name !== 'Record') {
                usedResultTypes.add(name);
            }
        }

        return override;
    }

    return tsType(op.returnTypes);
}
for (const id of Object.keys(RESULT_TYPES)) {
    if (!operations.has(id)) {
        fail(`tools/result-types.ts names an operation the spec does not have: ${id}`);
    }
}

let paramTypes = '';
let operationMap = 'export interface OperationMap {\n';
let classes = '';
let apisInterface =
    '/** One object per API namespace. The client carries them all. */\nexport interface Apis {\n';
let apisFactory =
    '/** @internal */\nexport function createApis(caller: ApiCaller): Apis {\n    return {\n';

for (const [namespace, ops] of byNamespace) {
    const className = `${pascal(namespace)}Api`;
    const methodNames = new Set<string>();
    let methods = '';

    for (const op of ops) {
        const paramsName = `${pascal(namespace)}${pascal(op.method)}Params`;
        const entries = Object.entries(op.params);
        const result = resultType(op);

        // The parameter type.
        if (entries.length === 0) {
            paramTypes += `/** ${op.id} takes no parameters. */\nexport type ${paramsName} = Record<string, never>;\n\n`;
        } else {
            paramTypes += `/** Parameters of ${op.id}. */\nexport interface ${paramsName} {\n`;
            for (const [name, param] of entries) {
                const nullable = param.types.includes('null');
                const optional = !param.required || nullable;
                const lines = wrap(param.description === '' ? name : param.description, 92);
                if (param.required && nullable) {
                    lines.push('NewsMAN requires it; the SDK sends null when it is left out.');
                }
                paramTypes += comment(lines, '    ');
                paramTypes += `    ${key(name)}${optional ? '?' : ''}: ${tsType(param.types)};\n`;
            }
            paramTypes += '}\n\n';
        }
        operationMap += `    ${quote(op.id)}: { params: ${paramsName}; result: ${result} };\n`;

        const mustPass = entries.some(
            ([, param]) => param.required && !param.types.includes('null'),
        );
        const variants = [{ name: camel(op.method), csv: false }];
        if (op.csv) {
            variants.push({ name: `${camel(op.method)}Csv`, csv: true });
        }

        for (const variant of variants) {
            if (methodNames.has(variant.name.toLowerCase())) {
                fail(`Method name clash in ${className}: ${variant.name}`);
            }
            methodNames.add(variant.name.toLowerCase());

            const doc: string[] = [];
            const summary = op.summary.replace(/\.$/, '');
            doc.push(...wrap(summary + (variant.csv ? ', as CSV text.' : '.'), 96));
            if (op.description !== '' && op.description !== op.summary) {
                doc.push('', ...wrap(op.description, 96));
            }
            doc.push(
                '',
                `API operation: ${op.id} (${op.http})${variant.csv ? ', CSV output' : ''}`,
            );
            if (op.rate !== null) {
                if (op.rate.exempt) {
                    doc.push('Rate limit: not counted against the account limit.');
                } else {
                    const shared = op.rate.shared_with ?? [];
                    doc.push(
                        `Rate limit: ${op.rate.count} calls per ${op.rate.per}` +
                            (shared.length === 0 ? '.' : `, shared with ${shared.join(', ')}.`),
                    );
                }
            }
            doc.push('');
            if (variant.csv) {
                doc.push('@returns The CSV text');
            } else if (op.returnDescription !== '') {
                const lines = wrap(op.returnDescription, 86);
                doc.push(
                    `@returns ${lines[0]}`,
                    ...lines.slice(1).map((line) => `         ${line}`),
                );
            }

            const codes = new Map<number, string[]>();
            for (const error of op.errors) {
                if (error.code === 407) {
                    continue;
                }
                const messages = codes.get(error.code) ?? [];
                if (!messages.includes(error.message)) {
                    messages.push(error.message);
                }
                codes.set(error.code, messages);
            }
            if (codes.size === 0) {
                doc.push('@throws {ApiError} When NewsMAN refuses the call');
            } else {
                doc.push(
                    '@throws {ApiError} When NewsMAN refuses the call. Codes of this operation:',
                );
                for (const [code, messages] of codes) {
                    const text =
                        `${code}: ${messages.slice(0, 3).join(' / ')}` +
                        (messages.length > 3 ? ' / ...' : '');
                    wrap(text, 90).forEach((line, index) => {
                        doc.push(`        ${index === 0 ? '- ' : '  '}${line}`);
                    });
                }
            }
            doc.push(
                '@throws {NewsmanError} For every other failure (network, unexpected response, bad input)',
            );
            if (op.deprecated) {
                doc.push('', '@deprecated Marked as deprecated by NewsMAN');
            }

            const returns = variant.csv ? 'string' : result;
            methods += comment(doc, '    ');
            methods += `    ${variant.name}(params: ${paramsName}${mustPass ? '' : ' = {}'}, options?: RequestOptions): Promise<${returns}> {\n`;
            methods += `        return this.#caller.${variant.csv ? 'callCsv' : 'call'}(${quote(op.id)}, params, options)`;
            methods += variant.csv ? ';\n' : ` as Promise<${returns}>;\n`;
            methods += '    }\n\n';
        }
    }

    const classDoc = tagDescriptions[namespace] ?? '';
    classes += comment(
        [
            `The "${namespace}" namespace of the NewsMAN API` +
                (classDoc === ''
                    ? '.'
                    : `: ${classDoc.charAt(0).toLowerCase()}${classDoc.slice(1).replace(/\.$/, '')}.`),
            '',
            `Reached through \`newsman.${namespace}\`.`,
        ],
        '',
    );
    classes += `export class ${className} {\n    readonly #caller: ApiCaller;\n\n`;
    classes +=
        '    /** @internal */\n    constructor(caller: ApiCaller) {\n        this.#caller = caller;\n    }\n\n';
    classes += methods.trimEnd() + '\n}\n\n';

    apisInterface += comment(
        [classDoc === '' ? `The "${namespace}" namespace.` : classDoc],
        '    ',
    );
    apisInterface += `    readonly ${key(namespace)}: ${className};\n`;
    apisFactory += `        ${key(namespace)}: new ${className}(caller),\n`;
}
operationMap += '}\n\n';
apisInterface += '}\n\n';
apisFactory += '    };\n}\n';

let api = header + '\n';
if (usedResultTypes.size > 0) {
    api += `import type { ${[...usedResultTypes].sort().join(', ')} } from '../types.ts';\n\n`;
}
api += '/** Settings of one call. */\n';
api += 'export interface RequestOptions {\n';
api += '    /** Stops the call when the signal is aborted. */\n';
api += '    signal?: AbortSignal;\n';
api +=
    '    /** How long this call may take, in milliseconds, in place of the timeout of the client. */\n';
api += '    timeout?: number;\n';
api += '}\n\n';
api += '/** @internal What the generated classes need from the client. */\n';
api += 'export interface ApiCaller {\n';
api +=
    '    call(operation: string, params?: object, options?: RequestOptions): Promise<unknown>;\n';
api +=
    '    callCsv(operation: string, params?: object, options?: RequestOptions): Promise<string>;\n';
api += '}\n\n';
api += paramTypes;
api += '/** Every operation the SDK knows: its parameters and what it answers. */\n';
api += operationMap;
api += '/** The id of an operation the SDK knows, for example "subscriber.saveSubscribe". */\n';
api += 'export type OperationId = keyof OperationMap;\n\n';
api += classes;
api += apisInterface;
api += apisFactory;
files.set('src/generated/api.ts', api);

// -------------------------------------------------------------------------------------------------
// Write.
// -------------------------------------------------------------------------------------------------

let changed = 0;
for (const [relative, content] of files) {
    const target = join(root, relative);
    const current = existsSync(target) ? readFileSync(target, 'utf8') : null;
    if (current === content) {
        continue;
    }
    changed++;
    if (check) {
        console.log(`would change ${relative}`);
        continue;
    }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
}

console.log(
    `${sorted.length} operations in ${byNamespace.size} namespaces; ${changed}` +
        (check ? ' file(s) would change' : ' file(s) written'),
);
process.exit(check && changed > 0 ? 1 : 0);
