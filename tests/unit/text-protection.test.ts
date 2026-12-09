import { describe, expect, it } from 'vitest';
import { last, mockClient } from './helpers.ts';

async function sentBody(
    params: Record<string, unknown>,
    options = {},
): Promise<Record<string, unknown>> {
    const { api, client } = mockClient(options);
    api.reply(1);
    await client.call('subscriber.saveSubscribe', {
        list_id: 1,
        email: 'a@newsman.dev',
        ip: '0.0.0.0',
        ...params,
    });

    return last(api).params;
}

describe('text protection', () => {
    it.each([
        ['1e3', '"1e3"'],
        ['123', '"123"'],
        ['null', '"null"'],
        ['true', '"true"'],
        ['false', '"false"'],
        ['"quoted"', '"\\"quoted\\""'],
        [' 12 ', '" 12 "'],
        ['[1]', '"[1]"'],
    ])('sends the last name %j as %j so it survives the JSON decode step', async (value, sent) => {
        expect((await sentBody({ lastname: value })).lastname).toBe(sent);
    });

    it.each(['Popescu', "O'Neil", '1e', 'nul', '12 13', 'a"b', '{a}'])(
        'leaves the plain text %j untouched',
        async (value) => {
            expect((await sentBody({ lastname: value })).lastname).toBe(value);
        },
    );

    it('does not quote an email, an id given as a number, or an empty text', async () => {
        const body = await sentBody({ firstname: '' });

        expect(body.email).toBe('a@newsman.dev');
        expect(body.list_id).toBe(1);
        expect(body.firstname).toBe('');
    });

    it('does not quote an id given as text: its type is not text only', async () => {
        const { api, client } = mockClient();
        api.reply(1);
        await client.call('subscriber.saveSubscribe', {
            list_id: '1234',
            email: 'a@newsman.dev',
            ip: '0.0.0.0',
        });

        expect(last(api).params.list_id).toBe('1234');
    });

    it('still sends a null name as null', async () => {
        expect((await sentBody({ firstname: null })).firstname).toBeNull();
    });

    it('leaves the ip parameter alone', async () => {
        expect((await sentBody({ ip: '10' })).ip).toBe('10');
    });

    it('leaves the values inside props alone', async () => {
        expect((await sentBody({ props: { code: '1e3', n: 'null' } })).props).toEqual({
            code: '1e3',
            n: 'null',
        });
    });

    it('leaves a parameter the registry does not know alone', async () => {
        expect((await sentBody({ extra_id: '123' })).extra_id).toBe('123');
    });

    it('leaves prop_value alone when prop_name names a phone or an ip', async () => {
        const { api, client } = mockClient();
        api.reply(true).reply(true);
        await client.call('subscriber.updateProp', {
            subscriber_id: 1,
            prop_name: 'phone',
            prop_value: '0712345678',
        });
        const phone = last(api).params.prop_value;
        await client.call('subscriber.updateProp', {
            subscriber_id: 1,
            prop_name: 'code',
            prop_value: '0712345678',
        });

        expect(phone).toBe('0712345678');
        expect(last(api).params.prop_value).toBe('0712345678');
    });

    it('protects text in the query string of a GET', async () => {
        const { api, client } = mockClient();
        api.reply([]);
        await client.call('subscriber.search', {
            list_id: 1,
            keywords: '123',
            status: 'subscribed',
        });

        expect(last(api).url).toContain('keywords=%22123%22');
    });

    it('can be switched off', async () => {
        expect((await sentBody({ lastname: '1e3' }, { textProtection: false })).lastname).toBe(
            '1e3',
        );
    });
});
