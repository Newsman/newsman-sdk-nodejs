import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProfileStore } from '../../../src/cli/index.ts';
import { MockApi } from '../../../src/testing.ts';
import { VERSION } from '../../../src/version.ts';
import { cli, json, temporaryDirectory, TOKEN } from './helpers.ts';

let env: Record<string, string>;
let path: string;

beforeEach(() => {
    path = join(temporaryDirectory(), 'home', 'config.json');
    env = { NEWSMAN_CONFIG: path };
});

const lists = (): MockApi => new MockApi().always(() => [{ list_id: 5 }, { list_id: 6 }]);

describe('newsman login', () => {
    it('checks the token and saves the default profile', async () => {
        const api = lists();
        const run = await cli(['login', `--token=${TOKEN}`], { env, api });

        expect(run.code).toBe(0);
        expect(run.out).toBe(
            `NewsMAN accepted the token (2 lists). Profile "default" saved in ${path}.\n`,
        );
        expect(api.lastRequest!.operation).toBe('list.all');
        expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({
            default_profile: 'default',
            profiles: { default: { token: TOKEN, endpoint: '', read_only: false } },
        });
    });

    it('saves a named profile with an endpoint and read-only', async () => {
        const api = lists();
        await cli(['login', `--token=${TOKEN}`], { env, api });
        const run = await cli(
            [
                'login',
                '--profile=shop',
                '--token=7-second',
                '--endpoint=https://eu.example.org/v2/',
                '--read-only',
                '--json',
            ],
            { env, api },
        );

        expect(json(run.out)).toEqual({ profile: 'shop', path, lists: 2, read_only: true });
        expect(api.lastRequest!.url).toBe('https://eu.example.org/v2/list/all');
        const stored = JSON.parse(readFileSync(path, 'utf8'));
        expect(stored.default_profile).toBe('default');
        expect(stored.profiles.shop).toEqual({
            token: '7-second',
            endpoint: 'https://eu.example.org/v2/',
            read_only: true,
        });
    });

    it('makes a profile the default one with --make-default', async () => {
        const api = lists();
        await cli(['login', `--token=${TOKEN}`], { env, api });
        await cli(['login', '--profile=shop', '--token=7-second', '--make-default'], { env, api });

        expect(new ProfileStore(path).defaultName).toBe('shop');
    });

    it('keeps the file private', async () => {
        await cli(['login', `--token=${TOKEN}`], { env, api: lists() });

        expect(statSync(path).mode & 0o777).toBe(0o600);
        expect(statSync(join(path, '..')).mode & 0o777).toBe(0o700);
    });

    it('reads the token from the standard input when it is piped', async () => {
        const run = await cli(['login'], { env, api: lists(), stdin: `${TOKEN}\n` });

        expect(run.code).toBe(0);
        expect(run.err).toBe('');
        expect(new ProfileStore(path).get('default')?.token).toBe(TOKEN);
    });

    it('asks a person for the token', async () => {
        const run = await cli(['login'], {
            env,
            api: lists(),
            stdin: `${TOKEN}\n`,
            interactive: true,
        });

        expect(run.code).toBe(0);
        expect(run.err).toContain('NewsMAN token (user id, a dash, the API key): ');
        expect(run.out + run.err).not.toContain(TOKEN);
    });

    it('takes the token typed where the terminal hides the typing', async () => {
        const run = await cli(['login'], { env, api: lists(), interactive: true, secret: TOKEN });

        expect(run.code).toBe(0);
        expect(run.out + run.err).not.toContain(TOKEN);
        expect(JSON.parse(readFileSync(path, 'utf8')).profiles.default.token).toBe(TOKEN);
    });

    it('saves nothing when NewsMAN refuses the token', async () => {
        const api = new MockApi().replyError(403, 'Invalid API Key');
        const run = await cli(['login', `--token=${TOKEN}`], { env, api });

        expect(run.code).toBe(3);
        expect(existsSync(path)).toBe(false);
    });

    it.each([
        [
            'an invalid profile name',
            ['login', '--profile=../x', `--token=${TOKEN}`],
            'A profile name has letters',
        ],
        ['no token and no input', ['login'], 'No token was given.'],
    ])('%s is a usage error', async (_name, argv, message) => {
        const run = await cli(argv, { env });

        expect(run.code).toBe(2);
        expect(run.err).toContain(message);
        expect(existsSync(path)).toBe(false);
    });

    it('checks the token with the usual retries: a busy NewsMAN does not stop the login', async () => {
        const api = lists().replyRaw(503, 'busy', { 'content-type': 'text/plain' });
        const run = await cli(['login', `--token=${TOKEN}`], { env, api });

        expect(run.code).toBe(0);
        expect(api.requests.map((r) => r.operation)).toEqual(['list.all', 'list.all']);
        expect(new ProfileStore(path).get('default')?.token).toBe(TOKEN);
    });
});

describe('saved profiles', () => {
    beforeEach(async () => {
        const api = lists();
        await cli(['login', `--token=${TOKEN}`], { env, api });
        await cli(
            [
                'login',
                '--profile=shop',
                '--token=7-second',
                '--endpoint=https://eu.example.org/v2/',
                '--read-only',
            ],
            { env, api },
        );
    });

    it('are printed as a table without the tokens', async () => {
        const run = await cli(['profiles'], { env });

        expect(run.code).toBe(0);
        expect(run.out).toBe(
            '   NAME     USER ID  MODE            ENDPOINT\n' +
                '*  default  12345    read and write  https://api.newsman.app/v2/\n' +
                '   shop     7        read-only       https://eu.example.org/v2/\n',
        );
        expect(run.err).toContain(`Saved in ${path}. * is the default profile.`);
        expect(run.out + run.err).not.toContain('abcdef');
    });

    it('are listed as JSON without the tokens', async () => {
        const run = await cli(['profiles', '--json'], { env });

        expect(json(run.out)).toEqual({
            path,
            profiles: [
                {
                    name: 'default',
                    default: true,
                    user_id: '12345',
                    read_only: false,
                    endpoint: 'https://api.newsman.app/v2/',
                },
                {
                    name: 'shop',
                    default: false,
                    user_id: '7',
                    read_only: true,
                    endpoint: 'https://eu.example.org/v2/',
                },
            ],
        });
        expect(run.out).not.toContain('second');
    });

    it('the default profile is used when there is no token in the environment', async () => {
        const api = lists();
        await cli(['api', 'list.all'], { env, api });

        expect(api.lastRequest!.headers.authorization).toBe(`Bearer ${TOKEN}`);
    });

    it('--profile beats the token in the environment and uses the endpoint of the profile', async () => {
        const api = lists();
        await cli(['api', 'list.all', '--profile=shop'], {
            env: { ...env, NEWSMAN_API_TOKEN: '9-fromenv' },
            api,
        });

        expect(api.lastRequest!.headers.authorization).toBe('Bearer 7-second');
        expect(api.lastRequest!.url).toBe('https://eu.example.org/v2/list/all');
    });

    it('NEWSMAN_PROFILE names the profile to use', async () => {
        const api = lists();
        await cli(['api', 'list.all'], { env: { ...env, NEWSMAN_PROFILE: 'shop' }, api });

        expect(api.lastRequest!.headers.authorization).toBe('Bearer 7-second');
    });

    it('a read-only profile refuses a write command', async () => {
        const run = await cli(['subscribe', '5', 'a@newsman.dev', '--profile=shop'], { env });

        expect(run.code).toBe(7);
        expect(run.api.requests).toHaveLength(0);
    });

    it('an unknown profile is an authentication error', async () => {
        const run = await cli(['api', 'list.all', '--profile=nope'], { env });

        expect(run.code).toBe(3);
        expect(run.err).toContain(
            'There is no profile "nope". Run "newsman profiles", or "newsman login --profile=nope".',
        );
    });

    it('logout removes the default profile, says the key is still valid, and another becomes the default', async () => {
        const run = await cli(['logout'], { env });

        expect(run.code).toBe(0);
        expect(run.out).toContain(
            'Profile "default" removed from this computer. The API key is still valid',
        );
        const store = new ProfileStore(path);
        expect(store.get('default')).toBeNull();
        expect(store.defaultName).toBe('shop');
    });

    it('logout of a profile that is gone is a usage error', async () => {
        const run = await cli(['logout', '--profile=nope'], { env });

        expect(run.code).toBe(2);
        expect(run.err).toContain('There is no profile "nope".');
    });
});

describe('the profile file', () => {
    it('is the one the PHP tool writes: same place, same format', () => {
        expect(ProfileStore.defaultPath({ NEWSMAN_CONFIG: '/x/c.json', HOME: '/home/u' })).toBe(
            '/x/c.json',
        );
        expect(ProfileStore.defaultPath({ XDG_CONFIG_HOME: '/cfg/', HOME: '/home/u' })).toBe(
            '/cfg/newsman/config.json',
        );
        expect(ProfileStore.defaultPath({ HOME: '/home/u' })).toBe(
            '/home/u/.config/newsman/config.json',
        );
        expect(ProfileStore.defaultPath({ APPDATA: 'C:\\Users\\u\\AppData\\Roaming' })).toBe(
            'C:\\Users\\u\\AppData\\Roaming/newsman/config.json',
        );
        expect(ProfileStore.defaultPath({})).toBeNull();

        // As PHP writes it: json_encode with JSON_PRETTY_PRINT.
        mkdirSync(join(path, '..'), { recursive: true });
        writeFileSync(
            path,
            '{\n    "default_profile": "shop",\n    "profiles": {\n        "shop": {\n            "token": "7-second",\n            "endpoint": "",\n            "read_only": true\n        },\n        "broken": {\n            "endpoint": ""\n        }\n    }\n}\n',
        );
        const store = new ProfileStore(path);

        expect(store.defaultName).toBe('shop');
        expect(store.all()).toEqual({ shop: { token: '7-second', endpoint: '', read_only: true } });
    });

    it('that is not JSON is a configuration error', async () => {
        mkdirSync(join(path, '..'), { recursive: true });
        writeFileSync(path, 'not json');
        const run = await cli(['profiles'], { env });

        expect(run.code).toBe(3);
        expect(run.err).toContain(`The configuration file ${path} cannot be read as JSON.`);
    });

    it('needs a known place', async () => {
        const run = await cli(['profiles'], { env: {} });

        expect(run.code).toBe(3);
        expect(run.err).toContain('Set NEWSMAN_CONFIG to the path of the file.');
    });

    it('says so when no profile is saved', async () => {
        const run = await cli(['profiles'], { env });

        expect(run.out).toBe(`No profile is saved in ${path}. Run "newsman login".\n`);
    });

    it('reads a file edited by hand into another shape: what is not a profile is left out', () => {
        mkdirSync(join(path, '..'), { recursive: true });
        writeFileSync(
            path,
            JSON.stringify({
                default_profile: 7,
                profiles: {
                    good: { token: TOKEN, endpoint: 5, read_only: 'yes' },
                    empty: { token: '' },
                    number: { token: 12 },
                    text: 'not a profile',
                    none: null,
                },
            }),
        );
        const store = new ProfileStore(path);

        expect(store.all()).toEqual({ good: { token: TOKEN, endpoint: '', read_only: false } });
        expect(store.defaultName).toBe('default');

        writeFileSync(path, JSON.stringify({ profiles: ['a', 'b'], default_profile: '' }));
        expect(new ProfileStore(path).all()).toEqual({});
        expect(new ProfileStore(path).defaultName).toBe('default');
    });
});

describe('newsman doctor', () => {
    it('reports every check as JSON without the token', async () => {
        const run = await cli(['doctor', '--json'], {
            env: { NEWSMAN_API_TOKEN: TOKEN },
            api: lists(),
        });
        const report = json(run.out);

        expect(run.code).toBe(0);
        expect(report.ok).toBe(true);
        expect(report.checks.map((check: any) => check.name)).toEqual([
            'Node.js',
            'fetch',
            'SDK',
            'Token',
            'Endpoint',
            'Mode',
            'NewsMAN',
        ]);
        expect(report.checks[2].detail).toBe(`newsman-sdk-nodejs ${VERSION}, 212 API operations`);
        expect(report.checks[3].detail).toBe(
            'from the environment (NEWSMAN_API_TOKEN), user id 12345',
        );
        expect(report.checks[6].detail).toMatch(/^accepted the token: 2 lists, answer in \d+ ms$/);
        expect(run.out).not.toContain('abcdef');
    });

    it('prints the checks for people', async () => {
        const run = await cli(['doctor', '--read-only'], {
            env: { NEWSMAN_API_TOKEN: TOKEN },
            api: lists(),
        });

        expect(run.out).toContain('ok    Mode                 read-only\n');
        expect(run.out).toContain('ok    Endpoint             https://api.newsman.app/v2/\n');
    });

    it('names the place a program that embeds the tool gives for its token', async () => {
        const run = await cli(['doctor'], {
            env: {
                NEWSMAN_API_TOKEN: TOKEN,
                NEWSMAN_TOKEN_SOURCE: 'the configuration of the application',
            },
            api: lists(),
        });

        expect(run.out).toContain('from the configuration of the application, user id 12345');
    });

    it('fails when NewsMAN refuses the token', async () => {
        const api = new MockApi().replyError(403, 'Invalid API Key');
        const run = await cli(['doctor'], { env: { NEWSMAN_API_TOKEN: TOKEN }, api });

        expect(run.code).toBe(3);
        expect(run.out).toContain('FAIL  NewsMAN              refused the token: Invalid API Key');
    });

    it('fails with the API exit code for an error of the API, the network one for a server fault', async () => {
        const refused = await cli(['doctor', '--no-retry'], {
            env: { NEWSMAN_API_TOKEN: TOKEN },
            api: new MockApi().replyError(0, 'Something is not right', 400),
        });
        expect(refused.code).toBe(4);
        expect(refused.out).toContain('FAIL  NewsMAN');

        const down = await cli(['doctor', '--no-retry'], {
            env: { NEWSMAN_API_TOKEN: TOKEN },
            api: new MockApi().replyError(0, 'Out of order', 503),
        });
        expect(down.code).toBe(6);
    });

    it('fails with the network exit code when NewsMAN cannot be reached', async () => {
        const api = new MockApi().fail('ECONNREFUSED', 'connect ECONNREFUSED');
        const run = await cli(['doctor', '--no-retry', '--json'], {
            env: { NEWSMAN_API_TOKEN: TOKEN },
            api,
        });

        expect(run.code).toBe(6);
        expect(json(run.out).ok).toBe(false);
    });

    it('fails when there is no token, and calls nothing', async () => {
        const run = await cli(['doctor'], { env: {} });

        expect(run.code).toBe(3);
        expect(run.out).toContain('FAIL  Token                No NewsMAN token is configured.');
        expect(run.api.requests).toHaveLength(0);
    });
});
