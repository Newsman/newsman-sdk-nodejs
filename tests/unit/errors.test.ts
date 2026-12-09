import { describe, expect, it } from 'vitest';
import * as sdk from '../../src/index.ts';
import { mockClient, thrownBy } from './helpers.ts';

const {
    AccessDeniedError,
    ApiError,
    AuthenticationError,
    InvalidArgumentError,
    InvalidResponseError,
    MissingParameterError,
    NewsmanError,
    RateLimitError,
    ServerError,
    TransportError,
    UnknownOperationError,
    isNewsmanError,
} = sdk;

describe('errors', () => {
    it.each([
        [15, 'Api usage limit exceeded. Max 1000 calls / 60 seconds allowed.', 'RateLimitError'],
        [21, 'Invalid Authorization header', 'AuthenticationError'],
        [403, 'Invalid API Key', 'AuthenticationError'],
        [403, 'API method list.all not allowed for this key', 'AccessDeniedError'],
        [403, 'No headers provided in csv data', 'ApiError'],
        [404, 'Unknown namespace', 'UnknownOperationError'],
        [404, 'Unknown method', 'UnknownOperationError'],
        [404, 'No email header provided in csv data', 'ApiError'],
        [407, 'Missing required param list_id', 'MissingParameterError'],
        [500, 'Internal ERROR', 'ServerError'],
        [501, 'No such user found', 'AuthenticationError'],
        [501, 'Subject key present in props but value is empty', 'ApiError'],
        [122, 'Invalid IP received acme', 'ApiError'],
    ] as const)('turns the envelope %i "%s" into a %s', async (code, message, name) => {
        const { api, client } = mockClient({ maxRetries: 0 });
        api.replyError(code, message);

        const error = await thrownBy(() => client.call('list.count', { list_id: 1 }));

        expect(error.name).toBe(name);
        expect(error.constructor).toBe(sdk[name]);
        expect(error).toBeInstanceOf(ApiError);
        expect(error).toBeInstanceOf(NewsmanError);
        expect(error).toBeInstanceOf(Error);
        expect(error.code).toBe(code);
        expect(error.message).toBe(message);
        expect(error.operation).toBe('list.count');
        expect(error.status).toBe(400);
    });

    it('names the missing parameter', async () => {
        const { api, client } = mockClient();
        api.replyError(407, 'Missing required param list_id');

        const error = await thrownBy(() => client.call('list.count'));

        expect(error).toBeInstanceOf(MissingParameterError);
        expect(error.parameter).toBe('list_id');
    });

    it('reads a code that comes as text', async () => {
        const { api, client } = mockClient();
        api.replyRaw(400, '{"err":true,"message":"Invalid API Key","code":"403"}');

        expect(await thrownBy(() => client.call('list.all'))).toBeInstanceOf(AuthenticationError);
    });

    it('treats a plain "not found" page as an invalid response', async () => {
        const { api, client } = mockClient({ maxRetries: 0 });
        api.replyRaw(404, '<html>Not Found</html>', { 'content-type': 'text/html' });

        const error = await thrownBy(() => client.call('list.all'));

        expect(error).toBeInstanceOf(InvalidResponseError);
        expect(error.status).toBe(404);
        expect(error.operation).toBe('list.all');
        expect(error.bodyExcerpt).toBe('<html>Not Found</html>');
    });

    it('treats a JSON answer with a status other than 200 as an invalid response', async () => {
        const { api, client } = mockClient({ maxRetries: 0 });
        api.replyRaw(502, '{"ok":true}');

        const error = await thrownBy(() => client.call('list.all'));

        expect(error).toBeInstanceOf(InvalidResponseError);
        expect(error.message).toContain('HTTP 502 and no error envelope');
    });

    it('keeps only the first 500 characters of an unexpected body', async () => {
        const { api, client } = mockClient({ maxRetries: 0 });
        api.replyRaw(200, 'x'.repeat(2000));

        expect((await thrownBy(() => client.call('list.all'))).bodyExcerpt).toHaveLength(500);
    });

    it('turns a network failure into a TransportError', async () => {
        const { api, client } = mockClient({ maxRetries: 0 });
        api.fail('ECONNRESET', 'read ECONNRESET');

        const error = await thrownBy(() => client.call('list.all'));

        expect(error).toBeInstanceOf(TransportError);
        expect(error.code).toBe('ECONNRESET');
        expect(error.connectionFailed).toBe(false);
        expect(error.timedOut).toBe(false);
        expect(error.message).toBe(
            'The request to api.newsman.app failed: read ECONNRESET (ECONNRESET).',
        );
        expect(error.cause).toBeInstanceOf(TypeError);
    });

    it('knows when the connection could not be made', async () => {
        const { api, client } = mockClient({ maxRetries: 0 });
        api.fail('ECONNREFUSED', 'connect ECONNREFUSED 127.0.0.1:1');

        expect((await thrownBy(() => client.call('list.all'))).connectionFailed).toBe(true);
    });

    it.each(['list', 'list.', '.all', 'List.all', 'list.all.more', 'list/all', 'list.al l', ''])(
        'refuses the operation name %j and sends nothing',
        async (operation) => {
            const { api, client } = mockClient();

            expect(await thrownBy(() => client.call(operation))).toBeInstanceOf(
                InvalidArgumentError,
            );
            expect(api.requests).toHaveLength(0);
        },
    );

    it('refuses a list of parameters and sends nothing', async () => {
        const { api, client } = mockClient();

        expect(await thrownBy(() => client.call('list.count', [1000]))).toBeInstanceOf(
            InvalidArgumentError,
        );
        expect(await thrownBy(() => client.call('list.count', null as never))).toBeInstanceOf(
            InvalidArgumentError,
        );
        expect(api.requests).toHaveLength(0);
    });

    it('refuses text that is not valid Unicode in a GET and sends nothing', async () => {
        const { api, client } = mockClient();

        const error = await thrownBy(() => client.call('list.count', { list_id: '\uD800' }));

        expect(error).toBeInstanceOf(InvalidArgumentError);
        expect(api.requests).toHaveLength(0);
    });

    it('refuses a value that has no JSON form', async () => {
        const { api, client } = mockClient();
        const loop: Record<string, unknown> = {};
        loop.self = loop;

        expect(
            await thrownBy(() => client.call('subscriber.saveSubscribe', { props: loop })),
        ).toBeInstanceOf(InvalidArgumentError);
        expect(
            await thrownBy(() => client.call('subscriber.saveSubscribe', { list_id: 10n })),
        ).toBeInstanceOf(InvalidArgumentError);
        expect(api.requests).toHaveLength(0);
    });

    it('recognises its errors without instanceof', async () => {
        const { api, client } = mockClient();
        api.replyError(15, 'Api usage limit exceeded.');
        const error = await thrownBy(() => client.call('list.all'));

        expect(isNewsmanError(error)).toBe(true);
        expect(isNewsmanError(error, 'RateLimitError')).toBe(true);
        expect(isNewsmanError(error, 'ApiError')).toBe(true);
        expect(isNewsmanError(error, 'TransportError')).toBe(false);
        expect(isNewsmanError(new Error('x'))).toBe(false);
        expect(isNewsmanError(null)).toBe(false);
        expect(error.kinds).toEqual(['RateLimitError', 'ApiError', 'NewsmanError']);
    });

    it('tells the kinds of rate limit apart', () => {
        const account = new RateLimitError(
            'Api usage limit exceeded. Max 1000 calls',
            15,
            'list.all',
        );
        const method = new RateLimitError('For method segment.all max 20 calls', 15, 'segment.all');
        const local = new RateLimitError('Client-side rate limit', 15, 'list.all', 0);

        expect([account.isMethodLimit, account.isClientSide]).toEqual([false, false]);
        expect(method.isMethodLimit).toBe(true);
        expect(local.isClientSide).toBe(true);
    });

    it('exports every error class', () => {
        for (const errorClass of [AccessDeniedError, ServerError, UnknownOperationError]) {
            expect(new errorClass('m', 1, 'a.b')).toBeInstanceOf(ApiError);
        }
    });
});
