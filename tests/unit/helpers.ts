import { Newsman, type NewsmanOptions } from '../../src/index.ts';
import { MockApi, type RecordedRequest } from '../../src/testing.ts';

export const TOKEN = '12345-abcdef0123456789abcdef0123456789';

/** A client on a mock, with the waits between retries recorded instead of waited. */
export function mockClient(options: NewsmanOptions = {}) {
    const api = new MockApi();
    const slept: number[] = [];
    const settings: NewsmanOptions = {
        token: TOKEN,
        sleep: (milliseconds: number) => {
            slept.push(milliseconds);

            return Promise.resolve();
        },
        ...options,
    };
    // A test that brings its own fetch does not go through the mock.
    const client = settings.fetch === undefined ? api.client(settings) : new Newsman(settings);

    return { api, client, slept };
}

/** The error a promise rejects with; fails when it resolves. */
export async function thrownBy(run: () => unknown): Promise<any> {
    try {
        await run();
    } catch (error) {
        return error;
    }

    throw new Error('Nothing was thrown.');
}

export async function collect<T>(iterable: AsyncIterable<T>): Promise<T[]> {
    const items: T[] = [];
    for await (const item of iterable) {
        items.push(item);
    }

    return items;
}

export function last(api: MockApi): RecordedRequest {
    const request = api.lastRequest;
    if (request === undefined) {
        throw new Error('No request was sent.');
    }

    return request;
}
