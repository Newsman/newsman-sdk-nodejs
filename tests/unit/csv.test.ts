import { describe, expect, it } from 'vitest';
import { ApiError, InvalidResponseError } from '../../src/index.ts';
import { last, mockClient, thrownBy } from './helpers.ts';

describe('CSV output', () => {
    it('returns the CSV text, from the .csv URL, asking for CSV or JSON', async () => {
        const { api, client } = mockClient();
        api.replyCsv('id,subject\n1,Hello\n');

        expect(await client.newsletter.allCsv({ list_id: 1 })).toBe('id,subject\n1,Hello\n');
        expect(last(api).url.split('?')[0]).toBe('https://api.newsman.app/v2/newsletter/all.csv');
        expect(last(api).headers.accept).toBe('text/csv, application/json');
    });

    it('raises an error envelope as an ApiError', async () => {
        const { api, client } = mockClient();
        api.replyError(405, 'Output format not allowed');

        const error = await thrownBy(() => client.callCsv('list.count', { list_id: 1 }));

        expect(error).toBeInstanceOf(ApiError);
        expect(error.code).toBe(405);
    });

    it('treats a JSON answer to a CSV call as an invalid response', async () => {
        const { api, client } = mockClient({ maxRetries: 0 });
        api.reply([1, 2]);

        expect(
            await thrownBy(() => client.callCsv('newsletter.all', { list_id: 1 })),
        ).toBeInstanceOf(InvalidResponseError);
    });
});
