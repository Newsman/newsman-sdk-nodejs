import { describe, expect, it } from 'vitest';
import {
    AuthenticationError,
    MissingParameterError,
    UnknownOperationError,
} from '../../src/index.ts';
import { env, hasAccount, liveClient, testListId } from './env.ts';

describe.skipIf(!hasAccount)('the real API, reads', () => {
    it('lists the lists of the account', async () => {
        const lists = (await liveClient().list.all()) as Record<string, unknown>[];

        expect(lists.length).toBeGreaterThan(0);
        expect(Object.keys(lists[0] as object).sort()).toEqual([
            'list_id',
            'list_name',
            'list_type',
        ]);
        expect(lists.map((list) => String(list.list_id))).toContain(testListId);
    });

    it('answers the same to a GET operation sent as POST', async () => {
        const client = liveClient();
        const viaGet = await client.call('list.count', { list_id: testListId });
        // A query string over 4096 characters makes the SDK send POST with a JSON body.
        const viaPost = await client.call('list.count', {
            list_id: testListId,
            padding: 'x'.repeat(5000),
        });

        expect(typeof viaGet).toBe('number');
        expect(viaPost).toBe(viaGet);
    });

    it('refuses a wrong key as an AuthenticationError with code 403', async () => {
        const userId = (env.NEWSMAN_API_TOKEN ?? '').split('-')[0];
        const client = liveClient({ token: `${userId}-00000000000000000000000000000000` });

        await expect(client.list.all()).rejects.toMatchObject({
            name: 'AuthenticationError',
            code: 403,
            status: 400,
        });
        await expect(client.list.all()).rejects.toBeInstanceOf(AuthenticationError);
    });

    it('names a missing parameter', async () => {
        const error: unknown = await liveClient()
            .call('list.count')
            .catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(MissingParameterError);
        expect((error as MissingParameterError).parameter).toBe('list_id');
    });

    it('walks the history of the test list page by page to the same entries as one call', async () => {
        // The list needs its history switched on by NewsMAN; with fewer than a few entries there
        // is nothing to page.
        const client = liveClient();
        const whole = (await client.call('list.subscribersHistory', {
            list_id: testListId,
            count: 5000,
            before_timestamp: 0,
        })) as unknown[];
        if (whole.length < 8) {
            return;
        }
        // The newest entries only: a list in use can get a new entry between two calls.
        const wanted = whole.slice(0, 60);

        for (const pageSize of [4, 7, 50]) {
            const walked: unknown[] = [];
            for await (const entry of client.paginate(
                'list.subscribersHistory',
                { list_id: testListId },
                { pageSize },
            )) {
                walked.push(entry);
                if (walked.length === wanted.length) {
                    break;
                }
            }
            expect(walked).toEqual(wanted);
        }
    });

    it('reports an unknown namespace', async () => {
        await expect(liveClient().call('nope.nope')).rejects.toBeInstanceOf(UnknownOperationError);
    });
});
