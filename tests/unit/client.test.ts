import { describe, expect, it } from 'vitest';
import { last, mockClient, TOKEN } from './helpers.ts';

describe('what a call sends', () => {
    it('returns the decoded result', async () => {
        const { api, client } = mockClient();
        api.reply([{ list_id: '1' }]);

        expect(await client.call('list.all')).toEqual([{ list_id: '1' }]);
    });

    it('sends a GET operation with GET, to the URL of the operation, without body or content type', async () => {
        const { api, client } = mockClient();
        api.reply([]);
        await client.call('list.all');

        const request = last(api);
        expect(request.method).toBe('GET');
        expect(request.url).toBe('https://api.newsman.app/v2/list/all');
        expect(request.body).toBeUndefined();
        expect(request.headers['content-type']).toBeUndefined();
        expect(request.headers.accept).toBe('application/json');
    });

    it('sends an unknown operation with POST, a JSON content type and an empty JSON object', async () => {
        const { api, client } = mockClient();
        api.reply(true);
        await client.call('future.newThing');

        const request = last(api);
        expect(request.method).toBe('POST');
        expect(request.url).toBe('https://api.newsman.app/v2/future/newThing');
        expect(request.body).toBe('{}');
        expect(request.headers['content-type']).toBe('application/json');
    });

    it('puts the parameters of a GET operation in the query string', async () => {
        const { api, client } = mockClient();
        api.reply(5);
        await client.call('list.count', { list_id: 1000 });

        expect(last(api).url).toBe('https://api.newsman.app/v2/list/count?list_id=1000');
    });

    it('encodes a structured value in a GET query as JSON', async () => {
        const { api, client } = mockClient();
        api.reply([]);
        await client.call('subscriber.getByEmail', { list_id: 1, email: ['a@b.ro', 'c@d.ro'] });

        expect(last(api).url).toContain('email=%5B%22a%40b.ro%22%2C%22c%40d.ro%22%5D');
        expect(last(api).params.email).toBe('["a@b.ro","c@d.ro"]');
    });

    it('encodes scalars in a GET query as text', async () => {
        const { api, client } = mockClient();
        api.reply([]);
        await client.call('list.count', {
            list_id: 12,
            a: null,
            b: true,
            c: false,
            d: 1.5,
            e: "it's (a) *!",
        });

        expect(last(api).url).toBe(
            'https://api.newsman.app/v2/list/count?list_id=12&a=null&b=true&c=false&d=1.5&e=it%27s%20%28a%29%20%2A%21',
        );
    });

    it('falls back to POST for a GET that would be too long, with every parameter in the body', async () => {
        const { api, client } = mockClient();
        api.reply([]);
        const keywords = 'k'.repeat(5000);
        await client.call('subscriber.search', { list_id: 1, keywords, status: 'subscribed' });

        const request = last(api);
        expect(request.method).toBe('POST');
        expect(request.url).toBe('https://api.newsman.app/v2/subscriber/search');
        expect(request.params).toEqual({
            list_id: 1,
            keywords,
            status: 'subscribed',
            since: null,
            start: null,
            limit: null,
        });
    });

    it('carries the token in the Authorization header', async () => {
        const { api, client } = mockClient();
        api.reply([]);
        await client.call('list.all');

        expect(last(api).headers.authorization).toBe(`Bearer ${TOKEN}`);
    });

    it('sends the User-Agent with the suffix', async () => {
        const { api, client } = mockClient({ userAgentSuffix: 'MyShop/2.1' });
        api.reply([]);
        await client.call('list.all');

        expect(last(api).headers['user-agent']).toMatch(
            /^newsman-sdk-nodejs\/\S+ node\/\S+ MyShop\/2\.1$/,
        );
    });

    it('returns a number, a text and a JSON null as they are', async () => {
        const { api, client } = mockClient();
        api.reply(42).reply('abc').reply(null);

        expect(await client.call('list.count', { list_id: 1 })).toBe(42);
        expect(await client.call('list.count', { list_id: 1 })).toBe('abc');
        expect(await client.call('list.count', { list_id: 1 })).toBeNull();
    });

    it('sends null parameters in a POST body and leaves undefined ones out', async () => {
        const { api, client } = mockClient();
        api.reply(1);
        await client.call('subscriber.saveSubscribe', {
            list_id: 1,
            email: 'a@newsman.dev',
            firstname: null,
            lastname: undefined,
            ip: '0.0.0.0',
            extra: undefined,
        });

        expect(last(api).body).toBe(
            '{"list_id":1,"email":"a@newsman.dev","firstname":null,"ip":"0.0.0.0","lastname":null,"props":null}',
        );
    });

    it('uses the endpoint of the configuration', async () => {
        const { api, client } = mockClient({ endpoint: 'http://localhost:8377/v2' });
        api.reply([]);
        await client.call('list.all');

        expect(last(api).url).toBe('http://localhost:8377/v2/list/all');
    });

    it('never follows a redirect', async () => {
        let redirect: unknown;
        const { client } = mockClient({
            fetch: (_url: string, init: RequestInit) => {
                redirect = init.redirect;

                return Promise.resolve(new Response('[]'));
            },
        });
        await client.call('list.all');

        expect(redirect).toBe('manual');
    });
});

describe('the generated namespaces', () => {
    it('calls list.all', async () => {
        const { api, client } = mockClient();
        api.reply([{ list_id: '1' }]);

        expect(await client.list.all()).toEqual([{ list_id: '1' }]);
        expect(last(api).url).toBe('https://api.newsman.app/v2/list/all');
    });

    it('gives the same namespace object every time', () => {
        const { client } = mockClient();

        expect(client.subscriber).toBe(client.subscriber);
        expect(typeof client.import.jsonl).toBe('function');
    });

    it('sends the nulls NewsMAN requires when saveSubscribe leaves them out', async () => {
        const { api, client } = mockClient();
        api.reply(65002);

        expect(
            await client.subscriber.saveSubscribe({
                list_id: 1,
                email: 'a@newsman.dev',
                ip: '0.0.0.0',
            }),
        ).toBe(65002);
        expect(last(api).params).toEqual({
            list_id: 1,
            email: 'a@newsman.dev',
            ip: '0.0.0.0',
            firstname: null,
            lastname: null,
            props: null,
        });
    });

    it('sends optional parameters in the query string', async () => {
        const { api, client } = mockClient();
        api.reply([]);
        await client.newsletter.all({ list_id: 1, status: 5 });

        expect(last(api).url).toContain('status=5');
    });

    it('keeps an underscore of the method name in the URL', async () => {
        const { api, client } = mockClient();
        api.reply({});
        await client.download.reportedSpam({ list_id: 1 });

        expect(last(api).url.split('?')[0]).toBe(
            'https://api.newsman.app/v2/download/reported_spam',
        );
    });
});
