/**
 * The NewsMAN SDKs must send the same requests for the same input, whatever the language.
 * tests/contract/php-sdk.json is written by the PHP SDK (tools/export-contract.php there): for
 * every operation the request it sends, and a list of hand-picked requests and error envelopes.
 * This suite replays them here.
 *
 * To refresh the file, in the PHP SDK repository:
 *     php tools/export-contract.php > ../newsman-sdk-nodejs/tests/contract/php-sdk.json
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAX_QUERY_STRING_LENGTH, operations, paging } from '../../src/index.ts';
import { apiErrorFromEnvelope } from '../../src/errors.ts';
import { mockClient } from './helpers.ts';

interface ContractRequest {
    operation: string;
    params: Record<string, unknown>;
    csv: boolean;
    text_protection: boolean;
    method: string;
    url: string;
    body: string | null;
    accept: string;
    content_type: string | null;
}

interface Contract {
    from: string;
    max_query_string_length: number;
    operations: Record<
        string,
        {
            http: string;
            risk: string;
            required: string[];
            types: Record<string, string>;
            rate_limit: unknown;
            paging: unknown;
            csv: boolean;
            request: ContractRequest;
        }
    >;
    requests: ContractRequest[];
    errors: { code: number; message: string; class: string }[];
}

const contract = JSON.parse(
    readFileSync(new URL('../contract/php-sdk.json', import.meta.url), 'utf8'),
) as Contract;

async function expectSameRequest(expected: ContractRequest): Promise<void> {
    const { api, client } = mockClient({ textProtection: expected.text_protection });
    api.reply(true);
    await (
        expected.csv
            ? client.callCsv(expected.operation, expected.params)
            : client.call(expected.operation, expected.params)
    ).catch(() => undefined);

    const request = api.lastRequest;
    expect(request?.method).toBe(expected.method);
    expect(request?.url).toBe(expected.url);
    expect(request?.headers.accept).toBe(expected.accept);
    expect(request?.headers['content-type'] ?? null).toBe(expected.content_type);
    if (expected.body === null) {
        expect(request?.body).toBeUndefined();
    } else {
        expect(JSON.parse(request?.body ?? 'null')).toEqual(JSON.parse(expected.body));
    }
}

describe(`the same as ${contract.from}`, () => {
    it('knows the same operations', () => {
        expect(operations.ids()).toEqual(Object.keys(contract.operations));
        expect(MAX_QUERY_STRING_LENGTH).toBe(contract.max_query_string_length);
    });

    it.each(Object.entries(contract.operations))(
        '%s: registry and request',
        async (id, expected) => {
            expect(operations.httpMethod(id)).toBe(expected.http);
            expect(operations.risk(id)).toBe(expected.risk);
            expect(operations.requiredParams(id)).toEqual(expected.required);
            expect(operations.paramTypes(id)).toEqual(expected.types);
            expect(operations.rateLimit(id)).toEqual(expected.rate_limit);
            expect(paging.describe(id)).toEqual(expected.paging);

            await expectSameRequest(expected.request);
        },
    );

    it.each(
        contract.requests.map((request, index) => [index, request.operation, request] as const),
    )('request %i (%s)', async (_index, _operation, expected) => {
        await expectSameRequest(expected);
    });

    it.each(contract.errors)(
        'error $code "$message" is a $class',
        ({ code, message, class: name }) => {
            expect(apiErrorFromEnvelope(message, code, 'list.count').name).toBe(
                name.replace(/Exception$/, 'Error'),
            );
        },
    );
});
