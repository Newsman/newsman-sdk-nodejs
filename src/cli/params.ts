/**
 * Turns the values typed on the command line into the parameters of an API operation, using the
 * parameter types of the operation registry.
 *
 * A value is given as "name=value". Two suffixes on the name say how to read the value:
 * "name:json=VALUE" takes it as JSON, exactly (the way to send null, a number as text or a
 * nested structure), and "name:file=PATH" takes the content of a file as text.
 */

import { readFileSync } from 'node:fs';
import { operations } from '../operations.ts';
import { levenshtein } from '../util.ts';
import { UsageError } from './exit-code.ts';

/**
 * @param pairs     Name (with an optional suffix) and value, as typed
 * @param base      Parameters given as a whole (--data); the pairs win
 * @param notNeeded Required parameters that may be left out here (the paging ones, with --all)
 *
 * @throws UsageError When a parameter is unknown, missing or has a value of the wrong kind
 */
export function buildParams(
    operation: string,
    pairs: readonly (readonly [name: string, value: string])[],
    base: Record<string, unknown> = {},
    notNeeded: readonly string[] = [],
): Record<string, unknown> {
    const known = operations.has(operation);
    const types = operations.paramTypes(operation);
    const names = Object.keys(types);
    const params: Record<string, unknown> = { ...base };

    for (const [typed, value] of pairs) {
        const suffix = /^(.+):(json|file)$/.exec(typed);
        let name = suffix?.[1] ?? typed;
        const mode = suffix?.[2] ?? '';
        if (known && !Object.hasOwn(types, name)) {
            const underscored = name.replaceAll('-', '_');
            if (!Object.hasOwn(types, underscored)) {
                throw new UsageError(unknownParameter(operation, name, names));
            }
            name = underscored;
        }

        if (mode === 'json') {
            params[name] = parseJson(value, name);
        } else if (mode === 'file') {
            params[name] = readFile(value, name);
        } else {
            const type = Object.hasOwn(types, name) ? types[name] : undefined;
            params[name] = type === undefined ? value : convert(value, type, name);
        }
    }

    if (!known) {
        return params;
    }
    for (const name of Object.keys(params)) {
        if (!Object.hasOwn(types, name)) {
            throw new UsageError(unknownParameter(operation, name, names));
        }
    }

    // A required parameter that may be null is sent as null when it is not given.
    const missing: string[] = [];
    for (const name of operations.requiredParams(operation)) {
        if (Object.hasOwn(params, name) || notNeeded.includes(name)) {
            continue;
        }
        if ((types[name] ?? '').split('|').includes('null')) {
            params[name] = null;
        } else {
            missing.push(`--${name}`);
        }
    }
    if (missing.length > 0) {
        throw new UsageError(
            `${operation} needs ${missing.join(', ')}. Run "newsman describe ${operation}".`,
        );
    }

    return params;
}

/**
 * Reads the value of --data: a JSON object, "@path" for a file that holds one, or "-" for the
 * standard input.
 */
export async function readData(
    value: string,
    readStdin: () => Promise<string>,
): Promise<Record<string, unknown>> {
    const json =
        value === '-'
            ? await readStdin()
            : value.startsWith('@')
              ? readFile(value.slice(1), 'data')
              : value;
    let decoded: unknown = null;
    try {
        decoded = JSON.parse(json);
    } catch {
        // Refused below.
    }
    if (typeof decoded !== 'object' || decoded === null || Array.isArray(decoded)) {
        throw new UsageError('--data must be a JSON object: {"name": value, ...}.');
    }

    return decoded as Record<string, unknown>;
}

function convert(value: string, typeList: string, name: string): unknown {
    const types = typeList.split('|');
    if (types.includes('integer') && /^-?(0|[1-9]\d{0,17})$/.test(value)) {
        const number = Number(value);
        if (Number.isSafeInteger(number)) {
            return number;
        }
    }
    if (types.includes('number') && value.trim() !== '' && Number.isFinite(Number(value))) {
        return Number(value);
    }
    if (types.includes('boolean') && ['true', 'false'].includes(value.toLowerCase())) {
        return value.toLowerCase() === 'true';
    }
    if ((types.includes('array') || types.includes('object')) && /^[[{]/.test(value)) {
        try {
            const decoded: unknown = JSON.parse(value);
            if (typeof decoded === 'object' && decoded !== null) {
                return decoded;
            }
        } catch (error) {
            if (!types.includes('string')) {
                throw new UsageError(
                    `--${name} is not valid JSON: ${error instanceof Error ? error.message : String(error)}.`,
                );
            }
        }
    }
    if (types.includes('string') || types.includes('integer')) {
        // An id too long for a number is sent as the text it is.
        if (types.includes('string') || /^-?\d+$/.test(value)) {
            return value;
        }
    }
    if (types.includes('null') && (value === '' || value.toLowerCase() === 'null')) {
        return null;
    }

    throw new UsageError(
        `--${name} takes ${typeList.replaceAll('|', ' or ')}; "${value.length > 40 ? value.slice(0, 40) + '...' : value}" is not one. A list or an object is written as JSON, for example --${name}='[1, 2]'.`,
    );
}

function parseJson(value: string, name: string): unknown {
    try {
        return JSON.parse(value);
    } catch (error) {
        throw new UsageError(
            `--${name}:json is not valid JSON: ${error instanceof Error ? error.message : String(error)}.`,
        );
    }
}

function readFile(path: string, name: string): string {
    try {
        return readFileSync(path, 'utf8');
    } catch {
        throw new UsageError(`The file ${path} given for ${name} cannot be read.`);
    }
}

function unknownParameter(operation: string, name: string, names: readonly string[]): string {
    const near = closest(name, names);

    return `${operation} has no parameter "${name}".${near === null ? '' : ` Did you mean "${near}"?`} Its parameters: ${names.length === 0 ? 'none' : names.join(', ')}.`;
}

/** The candidate closest to a mistyped word, when one is close enough. */
export function closest(word: string, candidates: readonly string[]): string | null {
    let best: string | null = null;
    let bestDistance = Math.max(2, Math.floor(word.length / 3)) + 1;
    for (const candidate of candidates) {
        if (candidate.length > 255 || word.length > 255) {
            continue;
        }
        const distance = levenshtein(word.toLowerCase(), candidate.toLowerCase());
        if (distance < bestDistance) {
            best = candidate;
            bestDistance = distance;
        }
    }

    return best;
}
