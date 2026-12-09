/**
 * Turns the parameters of a call into what goes on the wire.
 *
 * NewsMAN passes every top-level scalar parameter through a JSON decode step, whatever the
 * channel: the text "1e3" arrives as the number 1000 and the text "null" as null. For a parameter
 * the API types as text only, a value that would be changed that way is sent JSON-encoded once
 * more, so that the decode step gives back the original text.
 *
 * @internal
 */

import { InvalidArgumentError } from './errors.ts';

/** Parameters NewsMAN does not pass through the JSON decode step. */
const EXEMPT = ['ip', 'telephone', 'phone'];

/**
 * @param params The parameters of the call
 * @param types  Parameter name => JSON types joined by "|", from the registry
 */
export function protectText(
    params: Record<string, unknown>,
    types: Readonly<Record<string, string>>,
): Record<string, unknown> {
    const out: Record<string, unknown> = { ...params };
    for (const [name, value] of Object.entries(params)) {
        if (typeof value !== 'string' || value === '') {
            continue;
        }
        const type = types[name] ?? '';
        if (type !== 'string' && type !== 'null|string') {
            continue;
        }
        if (EXEMPT.includes(name)) {
            continue;
        }
        if (name === 'prop_value' && EXEMPT.includes(params.prop_name as string)) {
            continue;
        }
        if (isJsonText(value)) {
            out[name] = toJson(value);
        }
    }

    return out;
}

export function toJsonBody(params: Record<string, unknown>): string {
    return toJson(params);
}

export function toQueryString(params: Record<string, unknown>): string {
    const pairs: string[] = [];
    for (const [name, value] of Object.entries(params)) {
        let text: string;
        if (value === null) {
            text = 'null';
        } else if (typeof value === 'boolean') {
            text = value ? 'true' : 'false';
        } else if (typeof value === 'string') {
            text = value;
        } else {
            // Numbers, and the structured values NewsMAN wants JSON-encoded in the query string.
            text = toJson(value);
        }

        try {
            pairs.push(`${encode(name)}=${encode(text)}`);
        } catch (error) {
            throw new InvalidArgumentError(
                `The parameter ${name} cannot be sent: it is not valid Unicode text.`,
                { cause: error },
            );
        }
    }

    return pairs.join('&');
}

/** Percent-encodes like RFC 3986: everything except letters, digits and "-", "_", ".", "~". */
function encode(text: string): string {
    return encodeURIComponent(text).replace(
        /[!'()*]/g,
        (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
}

function isJsonText(value: string): boolean {
    try {
        JSON.parse(value);

        return true;
    } catch {
        return false;
    }
}

function toJson(value: unknown): string {
    let json: string | undefined;
    try {
        json = JSON.stringify(value);
    } catch (error) {
        throw new InvalidArgumentError(
            `The parameters cannot be encoded as JSON: ${error instanceof Error ? error.message : String(error)}.`,
            { cause: error },
        );
    }
    if (json === undefined) {
        throw new InvalidArgumentError(
            'The parameters cannot be encoded as JSON: a value has no JSON form.',
        );
    }

    return json;
}
