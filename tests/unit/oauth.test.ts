import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';
import {
    InvalidArgumentError,
    Newsman,
    OAuthClient,
    OAuthError,
    OAuthToken,
    TransportError,
    isNewsmanError,
} from '../../src/index.ts';
import { thrownBy } from './helpers.ts';

function oauth(answers: [number, unknown][] = [], options = {}) {
    const calls: { url: string; init: RequestInit }[] = [];
    const client = new OAuthClient({
        clientId: 'myapp',
        clientSecret: 's3cret',
        redirectUri: 'https://myapp.example/newsman/callback?shop=1',
        fetch: (url, init) => {
            calls.push({ url, init });
            const [status, body] = answers.shift() ?? [500, 'nothing queued'];

            return Promise.resolve(
                new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
            );
        },
        ...options,
    });

    return { client, calls };
}

const TOKEN_ANSWER = {
    access_token: 'abc123def456',
    user_id: 4711,
    api_endpoint: 'https://ssl.newsman.app/api/v2/',
    lists: [1000, '1001'],
    lists_data: {
        1000: { list_id: 1000, name: 'Main', type: 'newsletter' },
        1001: { name: 'SMS', type: 'sms' },
    },
    username: 'ana',
    firstname: 'Ana',
    lastname: 'Pop',
};

describe('the OAuth client', () => {
    it('builds the URL the customer is sent to', () => {
        const url = new URL(
            oauth().client.authorizationUrl('st4te', { hint: "a b'c", client_id: 'evil' }),
        );

        expect(url.origin + url.pathname).toBe('https://newsman.app/admin/oauth/authorize');
        expect(Object.fromEntries(url.searchParams)).toEqual({
            response_type: 'code',
            client_id: 'myapp',
            scope: 'api',
            redirect_uri: 'https://myapp.example/newsman/callback?shop=1',
            hint: "a b'c",
            state: 'st4te',
        });
        expect(url.search).toContain(
            'redirect_uri=https%3A%2F%2Fmyapp.example%2Fnewsman%2Fcallback%3Fshop%3D1',
        );
        expect(url.search).toContain('hint=a%20b%27c');
    });

    it('refuses an empty state', () => {
        expect(() => oauth().client.authorizationUrl('')).toThrow(InvalidArgumentError);
    });

    it('makes a random state of 32 hex characters', () => {
        const a = OAuthClient.generateState();

        expect(a).toMatch(/^[0-9a-f]{32}$/);
        expect(OAuthClient.generateState()).not.toBe(a);
    });

    it.each([
        ['a full URL', 'https://myapp.example/newsman/callback?shop=1&code=c0de&state=st4te'],
        ['a URL object', new URL('https://myapp.example/cb?code=c0de&state=st4te#x')],
        ['a query string', 'code=c0de&state=st4te'],
        ['URLSearchParams', new URLSearchParams({ code: 'c0de', state: 'st4te' })],
        ['an object', { code: 'c0de', state: 'st4te' }],
    ])('reads the code from the callback given as %s', (_name, callback) => {
        expect(oauth().client.codeFromCallback(callback, 'st4te')).toBe('c0de');
    });

    it.each([
        ['a wrong state', { code: 'c', state: 'other' }, 'st4te'],
        ['no state', { code: 'c' }, 'st4te'],
        ['an empty expected state', { code: 'c', state: '' }, ''],
        ['a state that is not text', { code: 'c', state: ['st4te'] }, 'st4te'],
    ])('refuses a callback with %s', (_name, query, expected) => {
        const error = (() => {
            try {
                oauth().client.codeFromCallback(query, expected);
            } catch (caught) {
                return caught as OAuthError;
            }
            throw new Error('nothing thrown');
        })();

        expect(error).toBeInstanceOf(OAuthError);
        expect(error.error).toBe('state_mismatch');
        expect(isNewsmanError(error, 'OAuthError')).toBe(true);
    });

    it('reports a customer who declined, and a callback without a code', () => {
        const { client } = oauth();
        const declined = (() => {
            try {
                client.codeFromCallback(
                    {
                        state: 's',
                        error: 'access_denied',
                        error_description: 'end-user denied authorization',
                    },
                    's',
                );
            } catch (caught) {
                return caught as OAuthError;
            }
            throw new Error('nothing thrown');
        })();

        expect(declined.isDeclinedByUser).toBe(true);
        expect(declined.message).toBe('access_denied: end-user denied authorization');
        expect(() => client.codeFromCallback({ state: 's' }, 's')).toThrow(
            'invalid_request: the callback carries no authorization code',
        );
        expect(() => client.codeFromCallback({ state: 's', error: 'x'.repeat(500) }, 's')).toThrow(
            new RegExp('^x{100}$'),
        );
    });

    it('exchanges the code for a key', async () => {
        const { client, calls } = oauth([[200, TOKEN_ANSWER]]);

        const token = await client.exchangeCode('c0de');

        expect(calls[0]?.url).toBe('https://newsman.app/admin/oauth/token');
        expect(calls[0]?.init.method).toBe('POST');
        expect(calls[0]?.init.redirect).toBe('manual');
        expect((calls[0]?.init.headers as Record<string, string>)['Content-Type']).toBe(
            'application/x-www-form-urlencoded',
        );
        expect(Object.fromEntries(new URLSearchParams(calls[0]?.init.body as string))).toEqual({
            grant_type: 'authorization_code',
            code: 'c0de',
            client_id: 'myapp',
            redirect_uri: 'https://myapp.example/newsman/callback?shop=1',
            client_secret: 's3cret',
        });
        expect(token.accessToken).toBe('abc123def456');
        expect(token.userId).toBe('4711');
        expect(token.apiEndpoint).toBe('https://ssl.newsman.app/api/v2/');
        expect(token.lists).toEqual(['1000', '1001']);
        expect(token.listsData).toEqual({
            1000: { list_id: '1000', name: 'Main', type: 'newsletter' },
            1001: { list_id: '1001', name: 'SMS', type: 'sms' },
        });
        expect([token.username, token.firstname, token.lastname]).toEqual(['ana', 'Ana', 'Pop']);
        expect(token.raw.access_token).toBe('abc123def456');
    });

    it('gives the settings of a client for the customer account', () => {
        const token = new OAuthToken(TOKEN_ANSWER);
        const newsman = new Newsman(token.toOptions());

        expect(newsman.config.token).toBe('4711-abc123def456');
        expect(newsman.config.endpoint).toBe('https://ssl.newsman.app/api/v2/');
        expect(new OAuthToken({ access_token: 'k', user_id: 1 }).toOptions()).toEqual({
            userId: '1',
            apiKey: 'k',
        });
    });

    it('keeps the key and the secret out of logs', () => {
        const token = new OAuthToken(TOKEN_ANSWER);
        const { client } = oauth();

        expect(JSON.stringify(token) + inspect(token)).not.toContain('abc123def456');
        expect(JSON.stringify(client) + inspect(client)).not.toContain('s3cret');
        expect(JSON.parse(JSON.stringify(token))).toMatchObject({
            accessToken: '***',
            userId: '4711',
        });
    });

    it('sends no secret for a client registered without one', async () => {
        const { client, calls } = oauth([[200, TOKEN_ANSWER]], { clientSecret: null });
        await client.exchangeCode('c0de');

        expect(new URLSearchParams(calls[0]?.init.body as string).has('client_secret')).toBe(false);
    });

    it.each<[string, [number, unknown], string]>([
        [
            'a refused code',
            [400, { error: 'invalid_grant', error_description: 'code expired' }],
            'invalid_grant: code expired',
        ],
        [
            'an answer without a key',
            [200, { user_id: 1 }],
            'invalid_response: NewsMAN answered HTTP 200 with a body that is not an OAuth answer',
        ],
        [
            'an answer that is not JSON',
            [502, '<html>Bad gateway</html>'],
            'invalid_response: NewsMAN answered HTTP 502 with a body that is not an OAuth answer',
        ],
    ])('reports %s', async (_name, answer, message) => {
        const error = await thrownBy(() => oauth([answer]).client.exchangeCode('c0de'));

        expect(error).toBeInstanceOf(OAuthError);
        expect(error.message).toBe(message);
    });

    it('revokes a key', async () => {
        const { client, calls } = oauth([
            [200, {}],
            [400, { error: 'invalid_token' }],
            [400, { error: 'unsupported_token_type', error_description: 'mobile key' }],
        ]);

        expect(await client.revoke('abc')).toBe(true);
        expect(calls[0]?.url).toBe('https://newsman.app/admin/oauth/revoke');
        expect(calls[0]?.init.body).toBe('token=abc');
        expect(await client.revoke('abc')).toBe(false);
        expect((await thrownBy(() => client.revoke('abc'))).error).toBe('unsupported_token_type');
    });

    it('reports a network failure as a TransportError', async () => {
        const { client } = oauth([], {
            fetch: () => Promise.reject(new TypeError('fetch failed')),
        });

        const error = await thrownBy(() => client.exchangeCode('c0de'));

        expect(error).toBeInstanceOf(TransportError);
        expect(error.message).toBe('The request to newsman.app failed: fetch failed.');
    });

    it.each([
        [{ clientId: ' ' }, /client id is empty/],
        [{ redirectUri: '/callback' }, /callback URL must be/],
        [{ redirectUri: 'ftp://x.example/cb' }, /callback URL must be/],
        [{ baseUrl: 'http://newsman.app/admin/oauth/' }, /base URL must be/],
        [{ baseUrl: 'https://newsman.app/oauth?x=1' }, /base URL must be/],
        [{ timeout: 0 }, /timeout/],
    ])('refuses the settings %j', (change, message) => {
        expect(() => oauth([], change)).toThrow(InvalidArgumentError);
        expect(() => oauth([], change)).toThrow(message);
    });

    it('uses another base URL, with or without the last slash', async () => {
        const { client, calls } = oauth([[200, TOKEN_ANSWER]], {
            baseUrl: 'https://staging.newsman.app/admin/oauth',
        });
        await client.exchangeCode('c');

        expect(calls[0]?.url).toBe('https://staging.newsman.app/admin/oauth/token');
        expect(client.authorizationUrl('s')).toMatch(
            /^https:\/\/staging\.newsman\.app\/admin\/oauth\/authorize\?/,
        );
    });
});
