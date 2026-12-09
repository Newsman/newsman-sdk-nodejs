/**
 * One transactional message that CANNOT be delivered: its sender is on a domain the SMTP
 * account may not use, so NewsMAN accepts the call ("queued"), then rejects the message. It
 * reaches nobody. It shows the real shape of a send answer and of the history.
 *
 * Not part of the usual live run (it leaves an entry in the account's history each time):
 *
 *     NEWSMAN_LIVE_REJECTED_SEND=1 npm run test:live -- send
 */

import { setTimeout as wait } from 'node:timers/promises';
import { describe, expect, it } from 'vitest';
import { TransactionalMailer } from '../../src/index.ts';
import { hasAccount, liveClient, smtpAccountId, testAddress, testListId } from './env.ts';

const wanted = process.env.NEWSMAN_LIVE_REJECTED_SEND === '1' && hasAccount && smtpAccountId !== '';

describe.skipIf(!wanted)('the real API, a send that cannot be delivered', () => {
    it('is answered "queued" with a send id, then found rejected in the history', async () => {
        const mailer = new TransactionalMailer(liveClient(), {
            listId: testListId,
            accountId: smtpAccountId,
        });

        const results = await mailer.send({
            from: { email: 'sdk-nodejs-test@example.org', name: 'SDK test' },
            to: { email: testAddress, name: 'Sdk Test', params: { run: 'nodejs' } },
            subject: 'SDK test {{run}} (never delivered)',
            text: 'This message is rejected by NewsMAN: the sender domain is not allowed.',
            templateEngine: 'handlebars',
        });

        expect(results).toHaveLength(1);
        expect(results[0]).toMatchObject({ email: testAddress, status: 'queued' });
        expect(results[0]?.send_id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-1[0-9a-f]{3}-/);

        let status = await mailer.statusOf(results[0] as never);
        for (let round = 0; round < 10 && status.isPending; round++) {
            await wait(2000);
            status = await mailer.statusOf(results[0] as never);
        }

        expect(status.state).toBe('rejected');
        expect(status.reason).toMatch(/^notallowed_from_domain /);
        expect(status.isSent).toBe(false);
        console.log(JSON.stringify({ result: results[0], events: status.events }));
    }, 60_000);
});
