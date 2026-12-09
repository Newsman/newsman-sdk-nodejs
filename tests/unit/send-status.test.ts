import { describe, expect, it } from 'vitest';
import type { SendStatus } from '../../src/index.ts';
import { InvalidArgumentError, SendState, TransactionalMailer } from '../../src/index.ts';
import { timeOfSendId } from '../../src/email.ts';
import { mockClient, thrownBy } from './helpers.ts';

const SEND_ID = 'd28a6e4a-f0e7-11f1-b74a-f779be742060';
const OTHER_ID = 'ffffffff-f0e7-11f1-b74a-f779be742060';
const SENT_AT = 1796501388;
const EMAIL = 'john@x.ro';

function entry(
    action: string,
    timestamp: number,
    sendId: string | null,
    meta: Record<string, unknown> = {},
) {
    const data: Record<string, unknown> = {
        meta: { ...meta, subject: 'Your order' },
        email: EMAIL,
    };
    if (sendId !== null) {
        data.send_id = sendId;
    }

    return { action, timestamp, data };
}

async function statusAndApi(sendId: string, ...pages: unknown[][]) {
    const { api, client } = mockClient();
    for (const page of pages) {
        api.reply(page);
    }
    const status = await new TransactionalMailer(client, { listId: 9, accountId: 'acc1' }).status(
        sendId,
        EMAIL,
    );

    return { status, api };
}

const statusFrom = async (...pages: unknown[][]): Promise<SendStatus> =>
    (await statusAndApi(SEND_ID, ...pages)).status;

describe('the status of a send', () => {
    it('reads the time a send id carries', () => {
        expect(timeOfSendId(SEND_ID)).toBe(SENT_AT);
        expect(timeOfSendId(SEND_ID.toUpperCase())).toBe(SENT_AT);
        expect(timeOfSendId('d28a6e4a-f0e7-41f1-b74a-f779be742060')).toBeNull();
        expect(timeOfSendId('abc')).toBeNull();
    });

    it('is "viewed" for a message that was sent and opened', async () => {
        const status = await statusFrom([
            entry('view', SENT_AT + 23, SEND_ID, { ip: '1.2.3.4', useragent: 'Mozilla/5.0' }),
            entry('send', SENT_AT + 1, SEND_ID),
        ]);

        expect(status.state).toBe(SendState.VIEWED);
        expect(status.isSent).toBe(true);
        expect(status.isViewed).toBe(true);
        expect(status.isFailed).toBe(false);
        expect(status.isPending).toBe(false);
        expect(status.reason).toBe('');
        expect(status.events.map((event) => event.action)).toEqual(['view', 'send']);
        expect(status.sendId).toBe(SEND_ID);
        expect(status.email).toBe(EMAIL);
        expect(JSON.parse(JSON.stringify(status))).toMatchObject({
            send_id: SEND_ID,
            state: 'viewed',
            reason: '',
        });
    });

    it('is "sent" for a message that was only sent, and "clicked" is further than "viewed"', async () => {
        const sent = await statusFrom([entry('send', SENT_AT + 1, SEND_ID)]);
        const clicked = await statusFrom([
            entry('click', SENT_AT + 40, SEND_ID),
            entry('view', SENT_AT + 23, SEND_ID),
            entry('send', SENT_AT + 1, SEND_ID),
        ]);

        expect(sent.state).toBe('sent');
        expect(sent.isViewed).toBe(false);
        expect(clicked.state).toBe('clicked');
    });

    it('asks the history of the recipient from the SMTP account of the mailer', async () => {
        const { api } = await statusAndApi(SEND_ID, []);
        const url = api.lastRequest?.url ?? '';

        expect(api.requests).toHaveLength(1);
        expect(url).toContain('/transactional/emailHistory?');
        expect(url).toContain('list_id=9');
        expect(url).toContain('email=john%40x.ro');
        expect(url).toContain('account_id=acc1');
        expect(url).toContain('count=100');
    });

    it('counts only the entries of this send', async () => {
        const status = await statusFrom([
            entry('bounce', SENT_AT + 9, OTHER_ID, {
                bounce_error_message: 'smtp; 550 no such user',
            }),
            entry('send', SENT_AT + 1, SEND_ID),
            entry('send', SENT_AT, OTHER_ID),
        ]);

        expect(status.state).toBe('sent');
        expect(status.events).toHaveLength(1);
    });

    it('is "pending" when the history has nothing', async () => {
        const status = await statusFrom([]);

        expect(status.state).toBe('pending');
        expect(status.isPending).toBe(true);
        expect(status.isSent).toBe(false);
        expect(status.events).toEqual([]);
    });

    it('is "bounced", with the answer of the mail server, for a message given back', async () => {
        const status = await statusFrom([
            entry('bounce', SENT_AT + 6, SEND_ID, {
                is_no_user_found: true,
                bounce_error_message: 'smtp; 550 5.1.1 Recipient address rejected',
                bounce_smtp_status: '5.1.1',
            }),
            entry('send', SENT_AT + 1, SEND_ID),
        ]);

        expect(status.state).toBe('bounced');
        expect(status.isBounced).toBe(true);
        expect(status.isFailed).toBe(true);
        expect(status.isSent).toBe(true);
        expect(status.reason).toBe('smtp; 550 5.1.1 Recipient address rejected');
    });

    it.each([-2, 1, 30])(
        "takes a reject %d second(s) from the send as this send's, although it carries no send id",
        async (seconds) => {
            const status = await statusFrom([
                entry('reject', SENT_AT + seconds, null, {
                    reason: 'notallowed_from_domain example.org',
                }),
            ]);

            expect(status.state).toBe('rejected');
            expect(status.isRejected).toBe(true);
            expect(status.isFailed).toBe(true);
            expect(status.isSent).toBe(false);
            expect(status.reason).toBe('notallowed_from_domain example.org');
        },
    );

    it.each([-3, 31, 3600])(
        "does not take a reject %d second(s) from the send as this send's",
        async (seconds) => {
            const status = await statusFrom([
                entry('reject', SENT_AT + seconds, null, {
                    reason: 'notallowed_from_domain example.org',
                }),
            ]);

            expect(status.state).toBe('pending');
        },
    );

    it('does not count a reject of the same moment when the message has its own entries', async () => {
        const status = await statusFrom([
            entry('reject', SENT_AT + 2, null, { reason: 'notallowed_from_domain example.org' }),
            entry('send', SENT_AT + 1, SEND_ID),
        ]);

        expect(status.state).toBe('sent');
        expect(status.events).toHaveLength(1);
    });

    it('stops reading at the entries older than the send', async () => {
        const page = Array.from({ length: 100 }, (_unused, n) =>
            entry('send', SENT_AT - 100 - n, OTHER_ID),
        );
        page[0] = entry('send', SENT_AT + 1, SEND_ID);
        const { status, api } = await statusAndApi(SEND_ID, page);

        expect(status.state).toBe('sent');
        expect(api.requests).toHaveLength(1);
    });

    it('matches a send id without a time by its id only, never to a reject, and stops after a thousand entries', async () => {
        const id = 'not-a-time-based-id';
        const pages = Array.from({ length: 12 }, (_unused, page) =>
            Array.from({ length: 100 }, (_also, n) =>
                entry('reject', SENT_AT - page * 100 - n, null),
            ),
        );
        const { status, api } = await statusAndApi(id, ...pages);

        expect(status.state).toBe('pending');
        expect(api.requests).toHaveLength(10);
    });

    it('takes the id and the address of a send result', async () => {
        const { api, client } = mockClient();
        api.reply([entry('send', SENT_AT + 1, SEND_ID)]);

        const status = await new TransactionalMailer(client, { listId: 9 }).statusOf({
            email: EMAIL,
            status: 'queued',
            send_id: SEND_ID,
        });

        expect(status.state).toBe('sent');
        expect(api.lastRequest?.url).not.toContain('account_id');
    });

    it('has no status to ask for when the recipient was refused', async () => {
        const { api, client } = mockClient();
        const mailer = new TransactionalMailer(client, { listId: 9 });

        expect(
            await thrownBy(() =>
                mailer.statusOf({ email: EMAIL, status: 'rejected', reason: 'x' }),
            ),
        ).toBeInstanceOf(InvalidArgumentError);
        expect(await thrownBy(() => mailer.status(SEND_ID, ' '))).toBeInstanceOf(
            InvalidArgumentError,
        );
        expect(api.requests).toHaveLength(0);
    });
});
