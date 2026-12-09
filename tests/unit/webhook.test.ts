import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import {
    InvalidArgumentError,
    LIST_WEBHOOK_EVENTS,
    WebhookEvent,
    isWebhookSecretValid,
    parseWebhookEvents,
    webhookEventsFromForm,
    webhookEventsFromRequest,
} from '../../src/index.ts';
import { webhookEventsFromNodeRequest } from '../../src/node.ts';
import { thrownBy } from './helpers.ts';

const EVENTS = [
    { type: 'unsub', data: { email: ' ana@example.org ', list_id: 1000 } },
    { type: 'bounce', data: { email: 'ion@example.org', hard_bounce: '1' } },
    {
        type: 'bounce',
        data: { email: 'soft@example.org', meta: { reason: 'Soft bounce: mailbox full' } },
    },
    { type: 'bounce', data: { email: 'hard@example.org', meta: { reason: 'no such user' } } },
    { type: 'subscribe_confirm', data: { email: 'new@example.org' } },
    {
        type: 'view',
        data: {
            email: 'v@example.org',
            send_id: 'd28a6e4a',
            meta: { subject: 'Hello', ip: '1.2.3.4' },
        },
    },
    { no_type: true },
    'junk',
];
const BODY = 'newsman_events=' + encodeURIComponent(JSON.stringify(EVENTS));

describe('webhook events', () => {
    it('are read from the JSON text of the field', () => {
        const events = parseWebhookEvents(JSON.stringify(EVENTS));

        expect(events.map((event) => event.type)).toEqual([
            'unsub',
            'bounce',
            'bounce',
            'bounce',
            'subscribe_confirm',
            'view',
        ]);
        expect(events[0]?.email).toBe('ana@example.org');
        expect(events[0]?.isUnsubscribe).toBe(true);
        expect(events[0]?.get('list_id')).toBe(1000);
        expect(events[0]?.get('nope')).toBeUndefined();
        expect(events.map((event) => event.shouldStopSending)).toEqual([
            true,
            true,
            false,
            true,
            false,
            false,
        ]);
        expect(events.map((event) => event.isHardBounce)).toEqual([
            false,
            true,
            false,
            true,
            false,
            false,
        ]);
        expect(events[4]?.isSubscribe).toBe(true);
        expect(events[5]?.sendId).toBe('d28a6e4a');
        expect(events[5]?.meta('subject')).toBe('Hello');
        expect(events[5]?.meta('nope')).toBeUndefined();
        expect(JSON.parse(JSON.stringify(events[5]))).toEqual(EVENTS[5]);
    });

    it('are read from a decoded list and from one event on its own', () => {
        expect(parseWebhookEvents(EVENTS)).toHaveLength(6);
        expect(
            parseWebhookEvents({ type: 'spam', data: { email: 'a@example.org' } })[0]
                ?.shouldStopSending,
        ).toBe(true);
        expect(parseWebhookEvents('[]')).toEqual([]);
    });

    it.each(['not json', '"text"', '12', 'null', 5, null])(
        'refuse %j as the list of events',
        (value) => {
            expect(() => parseWebhookEvents(value)).toThrow(InvalidArgumentError);
        },
    );

    it('treat a hard bounce flag that says no as a soft bounce', () => {
        expect(
            new WebhookEvent('bounce', { hard_bounce: 0, meta: { reason: 'no such user' } })
                .isHardBounce,
        ).toBe(false);
        expect(new WebhookEvent('bounce', { hard_bounce: true }).isHardBounce).toBe(true);
        expect(new WebhookEvent('bounce', {}).isHardBounce).toBe(false);
        expect(new WebhookEvent('view', { hard_bounce: true }).isHardBounce).toBe(false);
        expect(new WebhookEvent('view').toJSON()).toEqual({ type: 'view', data: {} });
    });

    it.each([
        ['an object of form fields', { newsman_events: JSON.stringify(EVENTS) }],
        ['an object with the list already decoded', { newsman_events: EVENTS }],
        ['URLSearchParams', new URLSearchParams(BODY)],
        ['the raw body', BODY],
    ])('are read from %s', (_name, form) => {
        expect(webhookEventsFromForm(form)).toHaveLength(6);
    });

    it('are none when the request is not a NewsMAN call', () => {
        expect(webhookEventsFromForm({})).toEqual([]);
        expect(webhookEventsFromForm({ newsman_events: '' })).toEqual([]);
        expect(webhookEventsFromForm('a=1')).toEqual([]);
        expect(webhookEventsFromForm(null)).toEqual([]);
        expect(() => webhookEventsFromForm({ newsman_events: 'x' })).toThrow(InvalidArgumentError);
    });

    it('are read from a standard Request', async () => {
        const request = new Request('https://shop.example/hook?secret=abc', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: BODY,
        });

        expect(await webhookEventsFromRequest(request)).toHaveLength(6);
    });

    it('are read from a JSON Request too, and a body that is too large is refused', async () => {
        const json = (body: string) =>
            new Request('https://shop.example/hook', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body,
            });

        expect(await webhookEventsFromRequest(json(JSON.stringify(EVENTS)))).toHaveLength(6);
        expect(
            await webhookEventsFromRequest(json(JSON.stringify({ newsman_events: EVENTS }))),
        ).toHaveLength(6);
        expect(await webhookEventsFromRequest(json('{broken'))).toEqual([]);
        expect(
            await thrownBy(() =>
                webhookEventsFromRequest(json(JSON.stringify(EVENTS)), { maxBytes: 10 }),
            ),
        ).toBeInstanceOf(InvalidArgumentError);
    });

    it('are read from a Node.js request, parsed already or not', async () => {
        const raw = Object.assign(
            Readable.from([Buffer.from(BODY.slice(0, 40)), Buffer.from(BODY.slice(40))]),
            {
                headers: { 'content-type': 'application/x-www-form-urlencoded' },
            },
        );
        const parsed = Object.assign(Readable.from([]), {
            headers: {},
            body: { newsman_events: JSON.stringify(EVENTS) },
        });
        const text = Object.assign(Readable.from([]), { headers: {}, body: BODY });
        const large = Object.assign(Readable.from([Buffer.alloc(2000)]), { headers: {} });

        expect(await webhookEventsFromNodeRequest(raw)).toHaveLength(6);
        expect(await webhookEventsFromNodeRequest(parsed)).toHaveLength(6);
        expect(await webhookEventsFromNodeRequest(text)).toHaveLength(6);
        expect(
            await thrownBy(() => webhookEventsFromNodeRequest(large, { maxBytes: 1000 })),
        ).toBeInstanceOf(InvalidArgumentError);
    });

    it('check the secret of the URL', () => {
        expect(isWebhookSecretValid('s3cret-long', 's3cret-long')).toBe(true);
        expect(isWebhookSecretValid('s3cret-long', 's3cret-lonG')).toBe(false);
        expect(isWebhookSecretValid('s3cret-long', 's3cret-long-and-more')).toBe(false);
        expect(isWebhookSecretValid('s3cret-long', 's3')).toBe(false);
        expect(isWebhookSecretValid('s3cret-long', undefined)).toBe(false);
        expect(isWebhookSecretValid('s3cret-long', ['s3cret-long'])).toBe(false);
        expect(isWebhookSecretValid('', '')).toBe(false);
    });

    it('list the event names webhook.setListWebhook accepts', () => {
        expect(LIST_WEBHOOK_EVENTS).toEqual([
            'import',
            'subscribe',
            'newsletter_status',
            'unsub',
            'spam',
            'bounce',
            'view',
            'click',
            'whatsapp',
        ]);
    });

    // The payloads as NewsMAN describes them.
    const LIST_EVENTS = [
        {
            type: 'view',
            timestamp: 1765195320,
            data: {
                newsletter_id: 512345,
                subject: 'Reduceri de iarnă -30%',
                view_online_url: 'https://short.example/aB3xY',
                subscriber_id: 98765432,
                email: 'ana.popescu@example.com',
                firstname: 'Ana',
                lastname: 'Popescu',
            },
        },
        {
            type: 'click',
            timestamp: 1765195377,
            data: {
                newsletter_id: 512345,
                subject: 'Reduceri de iarnă -30%',
                view_online_url: 'https://short.example/aB3xY',
                subscriber_id: 98765432,
                email: 'ana.popescu@example.com',
                firstname: 'Ana',
                lastname: 'Popescu',
                link: 'https://shop.example.com/promo?utm_source=newsman',
            },
        },
        {
            type: 'newsletter_status',
            timestamp: 1765190400,
            data: { newsletter_id: 512345, status: 5 },
        },
    ];

    it('give the fields of a view and of a click by name', () => {
        const [view, click] = parseWebhookEvents(JSON.stringify(LIST_EVENTS));

        expect(view?.type).toBe('view');
        expect(view?.timestamp).toBe(1765195320);
        expect(view?.date?.toISOString()).toBe('2025-12-08T12:02:00.000Z');
        expect(view?.newsletterId).toBe('512345');
        expect(view?.subscriberId).toBe('98765432');
        expect(view?.subject).toBe('Reduceri de iarnă -30%');
        expect(view?.viewOnlineUrl).toBe('https://short.example/aB3xY');
        expect(view?.email).toBe('ana.popescu@example.com');
        expect(view?.firstname).toBe('Ana');
        expect(view?.lastname).toBe('Popescu');
        expect(view?.link).toBe('');
        expect(view?.newsletterStatus).toBeUndefined();
        expect(view?.shouldStopSending).toBe(false);

        expect(click?.timestamp).toBe(1765195377);
        expect(click?.link).toBe('https://shop.example.com/promo?utm_source=newsman');
        expect(click?.newsletterId).toBe('512345');
    });

    it('give the status of a newsletter_status event as a number', () => {
        const status = parseWebhookEvents(LIST_EVENTS)[2];

        expect(status?.newsletterId).toBe('512345');
        expect(status?.newsletterStatus).toBe(5);
        expect(status?.email).toBe('');
        expect(status?.subscriberId).toBe('');
        expect(new WebhookEvent('newsletter_status', { status: '2' }).newsletterStatus).toBe(2);
        expect(
            new WebhookEvent('newsletter_status', { status: '' }).newsletterStatus,
        ).toBeUndefined();
        expect(new WebhookEvent('newsletter_status', {}).newsletterStatus).toBeUndefined();
    });

    it('give no time and empty fields for an event that carries none', () => {
        const event = new WebhookEvent('subscribe', { email: 'a@example.org' });

        expect(event.timestamp).toBeUndefined();
        expect(event.date).toBeUndefined();
        expect(event.newsletterId).toBe('');
        expect(event.subject).toBe('');
        expect(event.viewOnlineUrl).toBe('');
        expect(event.firstname).toBe('');
        expect(event.lastname).toBe('');
        // A time sent as text is read; one that is not a number is not.
        expect(
            new WebhookEvent('view', {}, { type: 'view', timestamp: '1765195320' }).timestamp,
        ).toBe(1765195320);
        expect(
            new WebhookEvent('view', {}, { type: 'view', timestamp: 'soon' }).timestamp,
        ).toBeUndefined();
        expect(
            new WebhookEvent('view', {}, { type: 'view', timestamp: '' }).timestamp,
        ).toBeUndefined();
    });

    it('take the subject of a transactional event from its meta part', () => {
        const events = parseWebhookEvents(JSON.stringify(EVENTS));

        expect(events[5]?.subject).toBe('Hello');
        expect(
            new WebhookEvent('view', { subject: ' Own ', meta: { subject: 'Meta' } }).subject,
        ).toBe('Own');
        expect(new WebhookEvent('view', { meta: { subject: 7 } }).subject).toBe('');
    });
});
