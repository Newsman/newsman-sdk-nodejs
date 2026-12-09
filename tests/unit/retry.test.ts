import { describe, expect, it } from 'vitest';
import { RateLimitError, ServerError, TransportError } from '../../src/index.ts';
import { mockClient, thrownBy } from './helpers.ts';

describe('retries', () => {
    it('tries a read again twice, then succeeds, waiting longer each time', async () => {
        const { api, client, slept } = mockClient();
        api.fail().replyError(500, 'Internal ERROR').reply([1]);

        expect(await client.call('list.all')).toEqual([1]);
        expect(api.requests).toHaveLength(3);
        expect(slept).toHaveLength(2);
        expect(slept[0]).toBeGreaterThanOrEqual(500);
        expect(slept[0]).toBeLessThanOrEqual(625);
        expect(slept[1]).toBeGreaterThanOrEqual(1000);
        expect(slept[1]).toBeLessThanOrEqual(1250);
    });

    it('gives up a read after the maximum of retries', async () => {
        const { api, client } = mockClient();
        api.fail().fail().fail();

        expect(await thrownBy(() => client.call('list.all'))).toBeInstanceOf(TransportError);
        expect(api.requests).toHaveLength(3);
        expect(api.queued).toBe(0);
    });

    it('tries a read again after a 5xx answer that is not JSON', async () => {
        const { api, client } = mockClient();
        api.replyRaw(503, 'Service Unavailable').reply([2]);

        expect(await client.call('list.all')).toEqual([2]);
    });

    it('does not try a write again after the connection broke', async () => {
        const { api, client, slept } = mockClient();
        api.fail('UND_ERR_SOCKET');

        expect(
            await thrownBy(() => client.call('subscriber.saveSubscribe', { list_id: 1 })),
        ).toBeInstanceOf(TransportError);
        expect(api.requests).toHaveLength(1);
        expect(slept).toEqual([]);
    });

    it('does not try a write again after a server error', async () => {
        const { api, client } = mockClient();
        api.replyError(500, 'Internal ERROR');

        expect(
            await thrownBy(() => client.call('subscriber.saveSubscribe', { list_id: 1 })),
        ).toBeInstanceOf(ServerError);
        expect(api.requests).toHaveLength(1);
    });

    it('tries a write again when nothing was sent', async () => {
        const { api, client } = mockClient();
        api.fail('ECONNREFUSED').reply(5);

        expect(await client.call('subscriber.saveSubscribe', { list_id: 1 })).toBe(5);
        expect(api.requests).toHaveLength(2);
    });

    it('can have the retries switched off', async () => {
        const { api, client } = mockClient({ maxRetries: 0 });
        api.fail();

        expect(await thrownBy(() => client.call('list.all'))).toBeInstanceOf(TransportError);
        expect(api.requests).toHaveLength(1);
    });

    it('does not wait for a rate limit unless asked', async () => {
        const { api, client, slept } = mockClient();
        api.replyError(15, 'Api usage limit exceeded. Max 1000 calls / 60 seconds allowed.');

        const error = await thrownBy(() => client.call('list.all'));

        expect(error).toBeInstanceOf(RateLimitError);
        expect(error.isMethodLimit).toBe(false);
        expect(error.isClientSide).toBe(false);
        expect(slept).toEqual([]);
    });

    it('waits 61 seconds for the account rate limit when asked, once', async () => {
        const { api, client, slept } = mockClient({ waitOnRateLimit: true });
        const limit = 'Api usage limit exceeded. Max 1000 calls / 60 seconds allowed.';
        api.replyError(15, limit).reply(true).replyError(15, limit).replyError(15, limit);

        expect(await client.call('subscriber.saveSubscribe', { list_id: 1 })).toBe(true);
        expect(slept).toEqual([61_000]);

        expect(await thrownBy(() => client.call('list.all'))).toBeInstanceOf(RateLimitError);
        expect(slept).toEqual([61_000, 61_000]);
    });

    it('never waits for the limit of one method', async () => {
        const { api, client, slept } = mockClient({ waitOnRateLimit: true });
        api.replyError(
            15,
            'Api usage limit exceeded. For method segment.all max 20 calls / minute are allowed.',
        );

        const error = await thrownBy(() => client.call('segment.all', { list_id: 1 }));

        expect(error.isMethodLimit).toBe(true);
        expect(slept).toEqual([]);
    });

    it('does not try again after an error of the caller', async () => {
        const { api, client } = mockClient();
        api.replyError(407, 'Missing required param list_id');

        await thrownBy(() => client.call('list.count'));

        expect(api.requests).toHaveLength(1);
    });
});

describe('stopping a call', () => {
    it('fails with a TransportError when the answer takes longer than the timeout', async () => {
        const { client } = mockClient({
            maxRetries: 0,
            timeout: 20,
            fetch: (_url: string, init: RequestInit) =>
                new Promise<Response>((_resolve, reject) => {
                    init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
                }),
        });

        const error = await thrownBy(() => client.call('list.all'));

        expect(error).toBeInstanceOf(TransportError);
        expect(error.timedOut).toBe(true);
        expect(error.code).toBe('TIMEOUT');
        expect(error.message).toBe(
            'The request to api.newsman.app failed: no answer within 20 ms.',
        );
    });

    it('takes a timeout for one call', async () => {
        const { client } = mockClient({
            maxRetries: 0,
            fetch: (_url: string, init: RequestInit) =>
                new Promise<Response>((_resolve, reject) => {
                    init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
                }),
        });

        const error = await thrownBy(() => client.list.all({}, { timeout: 10 }));

        expect(error.timedOut).toBe(true);
    });

    it('hands back the reason of the caller when the caller stops the call, and does not retry', async () => {
        let calls = 0;
        const { client } = mockClient({
            fetch: (_url: string, init: RequestInit) => {
                calls++;

                return new Promise<Response>((_resolve, reject) => {
                    init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
                });
            },
        });
        const controller = new AbortController();
        const pending = thrownBy(() => client.call('list.all', {}, { signal: controller.signal }));
        controller.abort(new Error('the visitor left'));

        expect((await pending).message).toBe('the visitor left');
        expect(calls).toBe(1);
    });

    it('sends nothing when the signal is already aborted', async () => {
        const { api, client } = mockClient();

        const error = await thrownBy(() =>
            client.call('list.all', {}, { signal: AbortSignal.abort() }),
        );

        expect(error.name).toBe('AbortError');
        expect(api.requests).toHaveLength(0);
    });

    it('stops waiting for a retry when the caller stops the call', async () => {
        const { api } = mockClient();
        api.fail().reply([1]);
        const client = api.client({ sleep: undefined, retryDelay: 60_000 });
        const controller = new AbortController();
        const pending = thrownBy(() => client.call('list.all', {}, { signal: controller.signal }));
        setTimeout(() => controller.abort(new Error('enough')), 10);

        expect((await pending).message).toBe('enough');
        expect(api.requests).toHaveLength(1);
    });
});
