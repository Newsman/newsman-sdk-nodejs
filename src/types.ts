/**
 * What the API answers, where the answer is known from the real API (the API description gives
 * only "array" or "object" for most answers), and the fixed words NewsMAN uses.
 *
 * An answer can carry more fields than a type lists: NewsMAN adds fields over time.
 */

/** The status of a subscriber. */
export const SubscriberStatus = {
    SUBSCRIBED: 'subscribed',
    UNSUBSCRIBED: 'unsubscribed',
    BOUNCED: 'bounced',
    SPAM: 'spam',
    INACTIVATED: 'inactivated',
} as const;

/** The type of a list: "newsletter" for an email list, "sms" for an SMS list. */
export const ListType = { NEWSLETTER: 'newsletter', SMS: 'sms' } as const;

/** The state of a background import. */
export const ImportState = {
    NEW: 'new',
    RUNNING: 'running',
    FINISHED: 'finished',
    ERROR: 'error',
} as const;

/** The status of a newsletter. The API gives it as a number in a text: "5". */
export const NewsletterStatus = {
    CANCELLED: -1,
    NEW: 0,
    CONFIRMED: 1,
    SENDING: 2,
    PAUSED: 3,
    RESUMED: 4,
    SENT: 5,
} as const;

/** What a transactional history entry records. */
export const TransactionalAction = {
    /** NewsMAN handed the message to the recipient's mail server. */
    SEND: 'send',
    /** The recipient opened the message. */
    VIEW: 'view',
    /** The recipient clicked a link. The name follows the other actions. */
    CLICK: 'click',
    /** The recipient's mail server gave the message back. */
    BOUNCE: 'bounce',
    /** NewsMAN did not send the message, for example a sender on a domain the SMTP account may not use. */
    REJECT: 'reject',
} as const;

/** One list of the account, as list.all returns it. */
export interface MailingList {
    list_id: number | string;
    list_name: string;
    /** "newsletter" or "sms". */
    list_type: string;
    [field: string]: unknown;
}

/** One subscriber, as subscriber.get, subscriber.getByEmail and subscriber.getSubscribersBatch return it. */
export interface Subscriber {
    list_id: number | string;
    subscriber_id: number | string;
    email: string;
    /** "subscribed", "unsubscribed", ... */
    status: string;
    /** How the subscription was made, for example "api_saved". */
    subscription_type?: string;
    /** "YYYY-MM-DD HH:MM:SS", in the time zone of the NewsMAN account. */
    subscribe_date?: string;
    firstname: string;
    lastname: string;
    ip?: string;
    tags: unknown[];
    /** The custom properties. Every value comes back as text. */
    props: Record<string, unknown>;
    [field: string]: unknown;
}

/**
 * One subscriber as subscriber.search returns it: the same things under other names
 * (normalizeSubscriber() reads both).
 */
export interface SubscriberSearchResult {
    abonat_id: number | string;
    email: string;
    /** "subscribed", "unsubscribed", ... */
    subscription_status: string;
    /** "YYYY-MM-DD" */
    subscription_date?: string;
    firstname: string;
    lastname: string;
    [field: string]: unknown;
}

/** One entry of the history of a subscriber, as subscriber.history returns it (the last 100 or so). */
export interface SubscriberEvent {
    /** "send", "subscribe", or another action NewsMAN records. */
    action: string;
    /** Seconds since 1970. NewsMAN rounds it to the minute. */
    timestamp: number;
    /** The same moment as text ("2026-12-05 22:01"), in the time zone of the NewsMAN account. */
    date: string;
    /** The details NewsMAN keeps with the entry; they differ by action. */
    meta?: Record<string, unknown>;
    [field: string]: unknown;
}

/** One segment of a list, as segment.all returns it. */
export interface Segment {
    segment_id: number | string;
    segment_name: string;
    /** How many subscribers it holds. */
    count?: number;
    list_id?: number | string;
    [field: string]: unknown;
}

/** One newsletter of a list, as newsletter.all returns it, with its figures. */
export interface Newsletter {
    newsletter_id: number | string;
    subject: string;
    /** One of NewsletterStatus, as a number in a text: "5". */
    status: number | string;
    /** "YYYY-MM-DD HH:MM:SS", in the time zone of the NewsMAN account. */
    create_date?: string;
    /** When the sending started; empty while it has not. */
    send_date?: string;
    /** The segments it is sent to. Empty when it goes to the whole list. */
    segments?: { segment_id: number | string; segment_name: string }[];
    /** The segments left out. */
    skip_segments?: { segment_id: number | string; segment_name: string }[];
    /** The figures (total_sent, unique_views, unique_view_rate, bounces, ...). Many come as numbers in a text. */
    stats?: Record<string, unknown>;
    /** The public page that shows the newsletter in a browser. */
    view_online_link?: string;
    /** The public page of the click report. */
    visual_report_link?: string;
    [field: string]: unknown;
}

/** The state of a background import, as import.status returns it. */
export interface ImportStatus {
    /** One of ImportState: "new", "running", "finished" or "error". */
    status?: string;
    total_rows?: number | string;
    /** The counters: new, updated, duplicate, invalid, optout, progress, error_b2b, error_hardbounce, error_bad. */
    data?: unknown;
    [field: string]: unknown;
}

/** What NewsMAN answers for one recipient of a transactional send. */
export interface SendResult {
    email: string;
    /** "queued" when NewsMAN accepted the message for this recipient. */
    status: string;
    /** Why the message was not accepted; absent or empty when it was. */
    reason?: string;
    /** The id of the send, the one the history and the webhook events carry. */
    send_id?: string;
    [field: string]: unknown;
}

/** One entry of the transactional history (transactional.emailHistory, transactional.accountHistory). */
export interface TransactionalEvent {
    /** One of TransactionalAction, or another action NewsMAN records. */
    action: string;
    /** Seconds since 1970. */
    timestamp: number;
    data?: {
        email?: string;
        /** The id the send answered with. Absent for a "reject": NewsMAN records those without it. */
        send_id?: string;
        /**
         * The details; they differ by action: "subject" on all; "reason" on a reject; "ip" and
         * "useragent" on a view; "bounce_error_message", "bounce_smtp_status",
         * "is_no_user_found" on a bounce.
         */
        meta?: Record<string, unknown>;
        [field: string]: unknown;
    };
    [field: string]: unknown;
}

/** A subscriber with one name per thing, whatever operation it came from. */
export interface NormalizedSubscriber {
    /** "" when the answer does not carry it. */
    subscriber_id: string;
    list_id: string;
    email: string;
    firstname: string;
    lastname: string;
    /** "subscribed", "unsubscribed", ...; "" when the answer does not carry it as text. */
    status: string;
    subscribe_date: string;
    ip: string;
    props: Record<string, unknown>;
    tags: string[];
}

/**
 * The API names the same fields differently from one method to the next (subscriber_id /
 * abonat_id, status / subscription_status, subscribe_date / subscription_date). This reads all
 * of them into one shape.
 *
 *     const subscriber = normalizeSubscriber(await newsman.subscriber.getByEmail({ list_id, email }));
 *     if (subscriber.status === SubscriberStatus.SUBSCRIBED) { ... }
 */
export function normalizeSubscriber(answer: unknown): NormalizedSubscriber {
    const data = (typeof answer === 'object' && answer !== null ? answer : {}) as Record<
        string,
        unknown
    >;
    const text = (...fields: string[]): string => {
        for (const field of fields) {
            const value = data[field];
            if ((typeof value === 'string' && value !== '') || typeof value === 'number') {
                return String(value);
            }
        }

        return '';
    };
    // "subscription_status" is a word in one answer and a number in another.
    const status = ['status', 'subscription_status']
        .map((field) => data[field])
        .find(
            (value): value is string =>
                typeof value === 'string' && value !== '' && Number.isNaN(Number(value)),
        );
    const props =
        typeof data.props === 'object' && data.props !== null && !Array.isArray(data.props)
            ? { ...(data.props as Record<string, unknown>) }
            : {};
    const tags = Array.isArray(data.tags)
        ? data.tags
              .filter((tag) => ['string', 'number', 'boolean'].includes(typeof tag))
              .map((tag) => String(tag))
        : [];

    return {
        subscriber_id: text('subscriber_id', 'abonat_id', 'ID'),
        list_id: text('list_id'),
        email: text('email'),
        firstname: text('firstname'),
        lastname: text('lastname'),
        status: status ?? '',
        subscribe_date: text('subscribe_date', 'subscription_date'),
        ip: text('ip'),
        props,
        tags,
    };
}
