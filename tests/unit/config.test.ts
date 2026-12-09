import { inspect } from 'node:util';
import { describe, expect, it } from 'vitest';
import { Config, InvalidArgumentError, Newsman, VERSION } from '../../src/index.ts';
import packageJson from '../../package.json' with { type: 'json' };
import { TOKEN } from './helpers.ts';

describe('configuration', () => {
    it.each(['', 'abc', '12345', '12345-', '-abc', '12345-ab cd', 'x12345-abc', '12345-abc-def!'])(
        'refuses the bad token %j',
        (token) => {
            expect(() => new Config({ token })).toThrow(InvalidArgumentError);
        },
    );

    it('trims the token', () => {
        expect(new Config({ token: `  ${TOKEN}\n` }).token).toBe(TOKEN);
    });

    it('builds the token from the user id and the API key', () => {
        expect(new Config({ userId: 12, apiKey: ' abc ' }).token).toBe('12-abc');
    });

    it('asks for a token or for the user id and the key', () => {
        expect(() => new Config({})).toThrow(InvalidArgumentError);
        expect(() => new Config({ userId: 1 })).toThrow(InvalidArgumentError);
    });

    it('takes the user id from the token', () => {
        expect(new Config({ token: TOKEN }).userId).toBe('12345');
    });

    it('gives the endpoint a trailing slash', () => {
        expect(new Config({ token: TOKEN, endpoint: 'https://api.example.test/v2' }).endpoint).toBe(
            'https://api.example.test/v2/',
        );
        expect(
            new Config({ token: TOKEN, endpoint: 'https://api.example.test/v2///' }).endpoint,
        ).toBe('https://api.example.test/v2/');
        expect(new Config({ token: TOKEN }).endpoint).toBe('https://api.newsman.app/v2/');
    });

    it.each(['http://localhost:8080/v2', 'http://127.0.0.1/v2/', 'http://[::1]:9000/'])(
        'allows the http endpoint %s on a loopback host',
        (endpoint) => {
            expect(new Config({ token: TOKEN, endpoint }).endpoint.startsWith('http://')).toBe(
                true,
            );
        },
    );

    it.each([
        'api.newsman.app/v2',
        'ftp://api.newsman.app/v2',
        'http://api.newsman.app/v2',
        'https://user:secret@api.newsman.app/v2',
        'https://api.newsman.app/v2?x=1',
        'https://api.newsman.app/v2#top',
        '',
    ])('refuses the bad endpoint %j', (endpoint) => {
        expect(() => new Config({ token: TOKEN, endpoint })).toThrow(InvalidArgumentError);
    });

    it('checks the numbers', () => {
        expect(() => new Config({ token: TOKEN, timeout: 0 })).toThrow(InvalidArgumentError);
        expect(() => new Config({ token: TOKEN, maxRetries: -1 })).toThrow(InvalidArgumentError);
        expect(() => new Config({ token: TOKEN, maxRetries: 1.5 })).toThrow(InvalidArgumentError);
        expect(() => new Config({ token: TOKEN, retryDelay: -1 })).toThrow(InvalidArgumentError);
        expect(() => new Config({ token: TOKEN, userAgentSuffix: 'a\nb' })).toThrow(
            InvalidArgumentError,
        );
    });

    it('has the documented defaults', () => {
        const config = new Config({ token: TOKEN });

        expect(config.timeout).toBe(30_000);
        expect(config.maxRetries).toBe(2);
        expect(config.retryDelay).toBe(500);
        expect(config.textProtection).toBe(true);
        expect(config.waitOnRateLimit).toBe(false);
        expect(config.rateLimiter).toBeNull();
    });

    it('cannot be changed', () => {
        const config = new Config({ token: TOKEN });

        expect(() => {
            (config as { timeout: number }).timeout = 1;
        }).toThrow(TypeError);
    });

    it('keeps the token out of console.log, of JSON and of the client', () => {
        const client = new Newsman(TOKEN, { fetch: () => Promise.reject(new Error('unused')) });
        const key = TOKEN.slice(TOKEN.indexOf('-') + 1);

        for (const text of [
            inspect(client.config, { depth: 5 }),
            inspect(client, { depth: 5, showHidden: true }),
            JSON.stringify(client.config),
            JSON.stringify(client),
        ]) {
            expect(text).not.toContain(key);
        }
        expect(JSON.stringify(client.config)).toContain('12345-***');
    });

    it('keeps the token out of the error of a bad token', () => {
        expect(() => new Config({ token: '12345-secret key' })).toThrow(
            expect.objectContaining({ message: expect.not.stringContaining('secret') }),
        );
    });

    it('names the SDK, the runtime and the suffix in the User-Agent', () => {
        const config = new Config({ token: TOKEN, userAgentSuffix: ' MyShop/2.1 ' });

        expect(config.userAgent).toMatch(
            new RegExp(
                `^newsman-sdk-nodejs/${VERSION.replaceAll('.', '\\.')} node/\\d+\\.\\d+ MyShop/2\\.1$`,
            ),
        );
    });

    it('has the version of package.json', () => {
        expect(VERSION).toBe(packageJson.version);
    });
});

describe('the client constructor', () => {
    it('takes the token alone, the token with options, or options', () => {
        const fetch = () => Promise.reject(new Error('unused'));

        expect(new Newsman(TOKEN).config.userId).toBe('12345');
        expect(new Newsman(TOKEN, { timeout: 5000, fetch }).config.timeout).toBe(5000);
        expect(new Newsman({ userId: '7', apiKey: 'k', fetch }).config.userId).toBe('7');
    });

    it('refuses to start in a browser', () => {
        const scope = globalThis as { window?: unknown };
        scope.window = { document: {} };
        try {
            expect(() => new Newsman(TOKEN)).toThrow(/must not run in a browser/);
            expect(new Newsman(TOKEN, { dangerouslyAllowBrowser: true }).config.userId).toBe(
                '12345',
            );
        } finally {
            delete scope.window;
        }
    });

    it('refuses a logger that is not a function', () => {
        expect(() => new Newsman(TOKEN, { logger: {} as never })).toThrow(InvalidArgumentError);
    });
});
