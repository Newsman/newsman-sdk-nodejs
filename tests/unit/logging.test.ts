import { describe, expect, it, vi } from 'vitest';
import type { LogLevel } from '../../src/index.ts';
import { mockClient, thrownBy, TOKEN } from './helpers.ts';

function logged() {
    const entries: { level: LogLevel; message: string; context: Record<string, unknown> }[] = [];
    const logger = (level: LogLevel, message: string, context: Record<string, unknown>) => {
        entries.push({ level, message, context });
    };

    return { entries, logger };
}

describe('logging', () => {
    it('writes a debug entry for a call that succeeds', async () => {
        const { entries, logger } = logged();
        const { api, client } = mockClient({ logger });
        api.reply([]);
        await client.call('list.all');

        expect(entries).toHaveLength(1);
        expect(entries[0]?.level).toBe('debug');
        expect(entries[0]?.message).toBe('NewsMAN API call list.all succeeded');
        expect(entries[0]?.context).toMatchObject({
            operation: 'list.all',
            http_method: 'GET',
            http_status: 200,
        });
        expect(typeof entries[0]?.context.duration_ms).toBe('number');
    });

    it('measures the duration in whole milliseconds without reading the time of day', async () => {
        // Next.js refuses Date.now() while it prerenders a page, and allows a duration clock.
        const { entries, logger } = logged();
        const { api, client } = mockClient({ logger });
        api.reply([]);
        const timeOfDay = vi.spyOn(Date, 'now');
        try {
            await client.call('list.all');

            expect(timeOfDay).not.toHaveBeenCalled();
        } finally {
            timeOfDay.mockRestore();
        }
        expect(Number.isInteger(entries[0]?.context.duration_ms)).toBe(true);
        expect(entries[0]?.context.duration_ms).toBeGreaterThanOrEqual(0);
    });

    it('writes a warning for an API error, an error for no answer, an info for a retry', async () => {
        const { entries, logger } = logged();
        const { api, client } = mockClient({ logger });
        api.replyError(122, 'Invalid IP received').fail().reply([]);

        await thrownBy(() => client.call('subscriber.saveSubscribe', { list_id: 1 }));
        await client.call('list.all');

        expect(entries.map((entry) => entry.level)).toEqual(['warn', 'error', 'info', 'debug']);
        expect(entries[0]?.context.error_code).toBe(122);
        expect(entries[2]?.context).toMatchObject({ operation: 'list.all', retry: 1 });
    });

    it('never writes the token, the parameters or the answer', async () => {
        const { entries, logger } = logged();
        const { api, client } = mockClient({ logger });
        api.reply({ secret_answer: 'zzz' }).replyError(403, 'Invalid API Key');

        await client.call('subscriber.getByEmail', { list_id: 1, email: 'private@newsman.dev' });
        await thrownBy(() => client.call('list.all'));

        const text = JSON.stringify(entries);
        expect(text).not.toContain(TOKEN.split('-')[1]);
        expect(text).not.toContain('private@newsman.dev');
        expect(text).not.toContain('zzz');
    });

    it('is not broken by a logger that throws', async () => {
        const { api, client } = mockClient({
            logger: () => {
                throw new Error('disk full');
            },
        });
        api.reply([1]);

        expect(await client.call('list.all')).toEqual([1]);
    });
});
