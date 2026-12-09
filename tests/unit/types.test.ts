import { describe, expect, expectTypeOf, it } from 'vitest';
import {
    ImportState,
    ListType,
    NewsletterStatus,
    SubscriberStatus,
    TransactionalAction,
    normalizeSubscriber,
    type ImportStatus,
    type MailingList,
    type Newsman,
    type SendResult,
    type Subscriber,
    type SubscriberSearchResult,
    type TransactionalEvent,
} from '../../src/index.ts';

describe('a subscriber from any operation', () => {
    it('is read from the answer of subscriber.getByEmail', () => {
        // As the real API answered on 2026-12-07.
        const subscriber = normalizeSubscriber({
            list_id: 1234,
            subscriber_id: 600000001,
            email: 'ana@newsman.dev',
            status: 'subscribed',
            subscription_type: 'api_saved',
            subscribe_date: '2026-12-05 17:54:02',
            firstname: '12.50',
            lastname: '1e3',
            ip: '203.0.113.10',
            tags: ['vip', 7, { odd: true }],
            props: { sdk_check: 'yes' },
        });

        expect(subscriber).toEqual({
            subscriber_id: '600000001',
            list_id: '1234',
            email: 'ana@newsman.dev',
            firstname: '12.50',
            lastname: '1e3',
            status: 'subscribed',
            subscribe_date: '2026-12-05 17:54:02',
            ip: '203.0.113.10',
            props: { sdk_check: 'yes' },
            tags: ['vip', '7'],
        });
        expect(subscriber.status === SubscriberStatus.SUBSCRIBED).toBe(true);
    });

    it('is read from the answer of subscriber.search, which names the fields differently', () => {
        expect(
            normalizeSubscriber({
                abonat_id: 656990632,
                email: 'ion@newsman.dev',
                subscription_status: 'unsubscribed',
                subscription_date: '2026-12-05',
                firstname: 'Ion',
                lastname: 'Pop',
            }),
        ).toMatchObject({
            subscriber_id: '656990632',
            status: 'unsubscribed',
            subscribe_date: '2026-12-05',
            props: {},
            tags: [],
        });
    });

    it('takes the status in words where an answer has it also as a number', () => {
        expect(normalizeSubscriber({ status: 'subscribed', subscription_status: 1 }).status).toBe(
            'subscribed',
        );
        expect(normalizeSubscriber({ subscription_status: '1' }).status).toBe('');
    });

    it('gives empty values for anything that is not a subscriber', () => {
        expect(normalizeSubscriber(null)).toMatchObject({
            subscriber_id: '',
            email: '',
            status: '',
        });
        expect(normalizeSubscriber('x').props).toEqual({});
    });
});

describe('the fixed words', () => {
    it('are the ones NewsMAN uses', () => {
        expect(SubscriberStatus).toEqual({
            SUBSCRIBED: 'subscribed',
            UNSUBSCRIBED: 'unsubscribed',
            BOUNCED: 'bounced',
            SPAM: 'spam',
            INACTIVATED: 'inactivated',
        });
        expect(ListType).toEqual({ NEWSLETTER: 'newsletter', SMS: 'sms' });
        expect(ImportState).toEqual({
            NEW: 'new',
            RUNNING: 'running',
            FINISHED: 'finished',
            ERROR: 'error',
        });
        expect(NewsletterStatus.SENT).toBe(5);
        expect(TransactionalAction.REJECT).toBe('reject');
    });
});

describe('the types of the answers', () => {
    it('are what the methods return', () => {
        expectTypeOf<Newsman['list']['all']>().returns.resolves.toEqualTypeOf<MailingList[]>();
        expectTypeOf<
            Newsman['subscriber']['getByEmail']
        >().returns.resolves.toEqualTypeOf<Subscriber>();
        expectTypeOf<Newsman['subscriber']['search']>().returns.resolves.toEqualTypeOf<
            SubscriberSearchResult[]
        >();
        expectTypeOf<Newsman['import']['status']>().returns.resolves.toEqualTypeOf<ImportStatus>();
        expectTypeOf<Newsman['transactional']['messageSend']>().returns.resolves.toEqualTypeOf<
            SendResult[]
        >();
        expectTypeOf<Newsman['transactional']['emailHistory']>().returns.resolves.toEqualTypeOf<
            TransactionalEvent[]
        >();
    });

    it('are the items paginate() hands over, where the answer of the operation is known', () => {
        // Never run: only what the compiler makes of the calls is looked at.
        const known = (newsman: Newsman) => newsman.paginate('subscriber.search', {});
        const unknownAnswer = (newsman: Newsman) => newsman.paginate('sms.allCampaigns', {});
        const given = (newsman: Newsman) => newsman.paginate<{ id: number }>('my.own', {});

        expectTypeOf(known).returns.toEqualTypeOf<
            AsyncGenerator<SubscriberSearchResult, void, undefined>
        >();
        expectTypeOf(unknownAnswer).returns.toEqualTypeOf<
            AsyncGenerator<unknown, void, undefined>
        >();
        expectTypeOf(given).returns.toEqualTypeOf<
            AsyncGenerator<{ id: number }, void, undefined>
        >();
    });
});
