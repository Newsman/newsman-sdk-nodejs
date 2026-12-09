import { describe, expect, it } from 'vitest';
import {
    InMemoryRateLimiter,
    InvalidArgumentError,
    RateLimitError,
    operations,
} from '../../src/index.ts';
import { mockClient, thrownBy } from './helpers.ts';

function limiter(options: { share?: number; maxWait?: number } = {}) {
    const state = { now: 1_000_000, slept: [] as number[] };
    const instance = new InMemoryRateLimiter({
        ...options,
        now: () => state.now,
        sleep: (milliseconds) => {
            state.slept.push(milliseconds);
            state.now += milliseconds;

            return Promise.resolve();
        },
    });

    return { instance, state };
}

describe('the in-memory rate limiter', () => {
    it('lets twenty calls of a limited method through, then waits for the window', async () => {
        const { instance, state } = limiter();
        for (let call = 0; call < 20; call++) {
            await instance.acquire('segment.all');
            state.now += 100;
        }
        expect(state.slept).toEqual([]);

        await instance.acquire('segment.all');

        expect(state.slept).toEqual([58_000]);
    });

    it('does not wait for exempt operations or for other buckets', async () => {
        const { instance, state } = limiter();
        for (let call = 0; call < 20; call++) {
            await instance.acquire('segment.all');
        }
        for (let call = 0; call < 50; call++) {
            await instance.acquire('remarketing.saveOrder');
            await instance.acquire('list.all');
        }

        expect(state.slept).toEqual([]);
    });

    it('refuses a wait longer than the longest it accepts', async () => {
        const { instance } = limiter({ maxWait: 120_000 });
        for (let call = 0; call < 30; call++) {
            await instance.acquire('import.jsonl');
        }

        const error = await thrownBy(() => instance.acquire('import.csvfile'));

        expect(error).toBeInstanceOf(RateLimitError);
        expect(error.isClientSide).toBe(true);
        expect(error.code).toBe(15);
        expect(error.message).toContain('30 calls per 3600 seconds');
    });

    it('uses the share it is given', async () => {
        const { instance, state } = limiter({ share: 0.5 });
        for (let call = 0; call < 500; call++) {
            await instance.acquire('list.all');
        }
        expect(state.slept).toEqual([]);

        await instance.acquire('list.all');

        expect(state.slept).toEqual([60_000]);
    });

    it('keeps calls made together in line', async () => {
        const { instance, state } = limiter();
        await Promise.all(Array.from({ length: 22 }, () => instance.acquire('segment.all')));

        // The 21st waits a minute; by then the window is empty again for the 22nd.
        expect(state.slept).toEqual([60_000]);
    });

    it.each([0, -1, 1.5])('refuses the share %d', (share) => {
        expect(() => new InMemoryRateLimiter({ share })).toThrow(InvalidArgumentError);
    });

    it('is asked before every attempt', async () => {
        const asked: string[] = [];
        const { api, client } = mockClient({
            rateLimiter: { acquire: (operation: string) => void asked.push(operation) },
        });
        api.fail().fail().reply([]);
        await client.call('list.all');

        expect(asked).toEqual(['list.all', 'list.all', 'list.all']);
    });
});

describe('the rate limit of an operation', () => {
    it('is none for an exempt operation', () => {
        expect(operations.rateLimit('remarketing.saveOrder')).toBeNull();
        expect(operations.rateLimit('sms.sendone')).toBeNull();
    });

    it('is the account limit for the others, known or not', () => {
        const account = { bucket: 'account', calls: 1000, seconds: 60 };

        expect(operations.rateLimit('list.all')).toEqual(account);
        expect(operations.rateLimit('nope.nope')).toEqual(account);
    });

    it('is thirty an hour for the imports, which share a bucket', () => {
        const jsonl = operations.rateLimit('import.jsonl');

        expect(jsonl).toMatchObject({ calls: 30, seconds: 3600 });
        expect(operations.rateLimit('import.csvfile')?.bucket).toBe(jsonl?.bucket);
        expect(operations.rateLimit('segment.all')).toEqual({
            bucket: 'segment.all',
            calls: 20,
            seconds: 60,
        });
        expect(operations.rateLimit('subscriber.initSubscribe')).toMatchObject({
            calls: 100,
            seconds: 3600,
        });
    });
});
