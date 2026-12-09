/**
 * Reads the events NewsMAN posts to a webhook.
 *
 * NewsMAN sends a form POST with one field, "newsman_events", holding a JSON array of events.
 *
 *     // A standard Request (Next.js route handler, Cloudflare Worker, Bun, Deno, Hono):
 *     for (const event of await webhookEventsFromRequest(request)) {
 *         if (event.shouldStopSending) {
 *             // mark event.email as unsubscribed in the shop
 *         }
 *     }
 *
 *     // Express, with express.urlencoded() in front:
 *     const events = webhookEventsFromForm(req.body);
 *
 * NewsMAN does not sign these calls. Give the webhook a URL that carries a long random secret
 * and check it with isWebhookSecretValid() before trusting the events.
 */

import { InvalidArgumentError } from './errors.ts';
import { constantTimeEqual } from './util.ts';

/** The name of the form field that holds the events. */
export const WEBHOOK_FIELD = 'newsman_events';

/** The types of the events. */
export const WebhookEventType = {
    SUBSCRIBE: 'subscribe',
    SUBSCRIBE_CONFIRM: 'subscribe_confirm',
    UNSUBSCRIBE: 'unsub',
    IMPORT: 'import',
    BOUNCE: 'bounce',
    SPAM: 'spam',
    VIEW: 'view',
    CLICK: 'click',
    NEWSLETTER_STATUS: 'newsletter_status',
    WHATSAPP: 'whatsapp',
    /** Transactional mail: the message was refused before it was sent. */
    REJECT: 'reject',
} as const;

/** The event names webhook.setListWebhook accepts. */
export const LIST_WEBHOOK_EVENTS: readonly string[] = [
    WebhookEventType.IMPORT,
    WebhookEventType.SUBSCRIBE,
    WebhookEventType.NEWSLETTER_STATUS,
    WebhookEventType.UNSUBSCRIBE,
    WebhookEventType.SPAM,
    WebhookEventType.BOUNCE,
    WebhookEventType.VIEW,
    WebhookEventType.CLICK,
    WebhookEventType.WHATSAPP,
];

/**
 * One event NewsMAN sent to a webhook: its type, the time it happened and its data.
 *
 * The payloads are not part of the published API reference. The fields with a property here are
 * the ones NewsMAN's own plugins and other integrations read, and the ones of the view, click
 * and newsletter_status events as NewsMAN describes them; `data` and `get()`
 * reach the rest.
 */
export class WebhookEvent {
    readonly type: string;
    /** The "data" part of the event. */
    readonly data: Readonly<Record<string, unknown>>;
    /** The whole event as it was received. */
    readonly raw: Readonly<Record<string, unknown>>;

    constructor(type: string, data: Record<string, unknown> = {}, raw?: Record<string, unknown>) {
        this.type = type;
        this.data = data;
        this.raw = raw ?? { type, data };
    }

    /** True for both kinds of subscription event: a direct subscribe and a confirmed opt-in. */
    get isSubscribe(): boolean {
        return (
            this.type === WebhookEventType.SUBSCRIBE ||
            this.type === WebhookEventType.SUBSCRIBE_CONFIRM
        );
    }

    get isUnsubscribe(): boolean {
        return this.type === WebhookEventType.UNSUBSCRIBE;
    }

    /**
     * True when the address should not be written to again: an unsubscribe, a spam complaint or
     * a hard bounce.
     */
    get shouldStopSending(): boolean {
        return (
            this.type === WebhookEventType.UNSUBSCRIBE ||
            this.type === WebhookEventType.SPAM ||
            this.isHardBounce
        );
    }

    /** The email address the event is about; empty when the event carries none. */
    get email(): string {
        return typeof this.data.email === 'string' ? this.data.email.trim() : '';
    }

    /** For a bounce: true when NewsMAN marks it as a hard bounce, or gives a reason that is not "soft". */
    get isHardBounce(): boolean {
        if (this.type !== WebhookEventType.BOUNCE) {
            return false;
        }
        if (Object.hasOwn(this.data, 'hard_bounce')) {
            return [true, 1, '1', 'true'].includes(this.data.hard_bounce as never);
        }
        const reason = this.meta('reason');

        return (
            typeof reason === 'string' && reason !== '' && !reason.toLowerCase().includes('soft')
        );
    }

    /** On transactional mail: the id of the send, the `send_id` the send answered with. */
    get sendId(): string {
        const sendId = this.data.send_id;

        return typeof sendId === 'string' || typeof sendId === 'number' ? String(sendId) : '';
    }

    /** When it happened, in seconds since 1970 (the "timestamp" beside "type"); undefined when the event carries none. */
    get timestamp(): number | undefined {
        const timestamp = this.raw.timestamp;
        const seconds =
            typeof timestamp === 'number'
                ? timestamp
                : typeof timestamp === 'string' && timestamp.trim() !== ''
                  ? Number(timestamp)
                  : Number.NaN;

        return Number.isFinite(seconds) ? seconds : undefined;
    }

    /** When it happened, as a Date; undefined when the event carries no timestamp. */
    get date(): Date | undefined {
        const seconds = this.timestamp;

        return seconds === undefined ? undefined : new Date(seconds * 1000);
    }

    /** On view, click and newsletter_status: the id of the newsletter; empty when the event carries none. */
    get newsletterId(): string {
        return this.#text('newsletter_id');
    }

    /** On view and click: the id of the subscriber; empty when the event carries none. */
    get subscriberId(): string {
        return this.#text('subscriber_id');
    }

    /** The subject of the newsletter (view, click) or of the transactional message; empty when the event carries none. */
    get subject(): string {
        const subject = this.#text('subject');
        const fromMeta = this.meta('subject');

        return subject !== '' ? subject : typeof fromMeta === 'string' ? fromMeta : '';
    }

    /** On click: the link that was clicked; empty on the other events. */
    get link(): string {
        return this.#text('link');
    }

    /** On view and click: the address of the newsletter's "view online" page; empty when the event carries none. */
    get viewOnlineUrl(): string {
        return this.#text('view_online_url');
    }

    /** The first name of the subscriber, where the event carries it (view, click). */
    get firstname(): string {
        return this.#text('firstname');
    }

    /** The last name of the subscriber, where the event carries it (view, click). */
    get lastname(): string {
        return this.#text('lastname');
    }

    /**
     * On newsletter_status: the new status of the newsletter, a number as newsletter.all gives
     * it (5 is sent); undefined on the other events.
     */
    get newsletterStatus(): number | undefined {
        if (this.type !== WebhookEventType.NEWSLETTER_STATUS) {
            return undefined;
        }
        const status = this.data.status;
        const number =
            typeof status === 'number'
                ? status
                : typeof status === 'string' && status.trim() !== ''
                  ? Number(status)
                  : Number.NaN;

        return Number.isFinite(number) ? number : undefined;
    }

    /** A text or number of the data, as text; empty when it is not there. */
    #text(name: string): string {
        const value = Object.hasOwn(this.data, name) ? this.data[name] : undefined;

        return typeof value === 'string'
            ? value.trim()
            : typeof value === 'number' && Number.isFinite(value)
              ? String(value)
              : '';
    }

    /** One value of the "meta" part of the data (for example "subject", "reason", "ip"). */
    meta(name: string): unknown {
        const meta = this.data.meta;

        return typeof meta === 'object' && meta !== null && Object.hasOwn(meta, name)
            ? (meta as Record<string, unknown>)[name]
            : undefined;
    }

    /** One value of the data. */
    get(name: string): unknown {
        return Object.hasOwn(this.data, name) ? this.data[name] : undefined;
    }

    toJSON(): Record<string, unknown> {
        return { ...this.raw };
    }
}

/**
 * @param events The value of the "newsman_events" field: JSON text, or the decoded list
 * @returns The events; the items that are not events (no type) are left out
 *
 * @throws InvalidArgumentError When the value does not hold a list of events
 */
export function parseWebhookEvents(events: unknown): WebhookEvent[] {
    let list: unknown = events;
    if (typeof list === 'string') {
        try {
            list = JSON.parse(list);
        } catch {
            list = null;
        }
    }
    if (typeof list !== 'object' || list === null) {
        throw new InvalidArgumentError('The NewsMAN webhook events are not a JSON list.');
    }
    // One event sent on its own, not wrapped in a list.
    const items: unknown[] = Array.isArray(list)
        ? list
        : (list as Record<string, unknown>).type !== undefined
          ? [list]
          : Object.values(list);

    const parsed: WebhookEvent[] = [];
    for (const item of items) {
        if (typeof item !== 'object' || item === null || Array.isArray(item)) {
            continue;
        }
        const event = item as Record<string, unknown>;
        if (typeof event.type !== 'string' || event.type === '') {
            continue;
        }
        const data =
            typeof event.data === 'object' && event.data !== null && !Array.isArray(event.data)
                ? { ...(event.data as Record<string, unknown>) }
                : {};
        parsed.push(new WebhookEvent(event.type, data, { ...event }));
    }

    return parsed;
}

/**
 * @param form The form fields of the request: an object (Express `req.body`), URLSearchParams,
 *             FormData, or the raw body text ("newsman_events=...")
 * @returns Empty when the request is not a NewsMAN webhook call
 *
 * @throws InvalidArgumentError When the field is there but does not hold a list of events
 */
export function webhookEventsFromForm(form: unknown): WebhookEvent[] {
    let value: unknown;
    if (typeof form === 'string') {
        value = new URLSearchParams(form).get(WEBHOOK_FIELD);
    } else if (typeof form === 'object' && form !== null) {
        const getter = (form as { get?: unknown }).get;
        value =
            typeof getter === 'function'
                ? (getter as (name: string) => unknown).call(form, WEBHOOK_FIELD)
                : (form as Record<string, unknown>)[WEBHOOK_FIELD];
    }
    if (value === undefined || value === null || value === '') {
        return [];
    }

    return parseWebhookEvents(value);
}

/**
 * Reads the events from a standard Request (the Fetch API one). The body is consumed.
 *
 * @param maxBytes The largest body read, in bytes. Default 5 MB.
 * @returns Empty when the request is not a NewsMAN webhook call
 *
 * @throws InvalidArgumentError When the body is larger than maxBytes, or the field does not hold a list of events
 */
export async function webhookEventsFromRequest(
    request: { text(): Promise<string>; headers: { get(name: string): string | null } },
    options: { maxBytes?: number } = {},
): Promise<WebhookEvent[]> {
    const maxBytes = options.maxBytes ?? 5_000_000;
    const declared = Number(request.headers.get('content-length') ?? 0);
    if (declared > maxBytes) {
        throw new InvalidArgumentError('The webhook request is larger than the accepted size.');
    }
    const body = await request.text();
    if (body.length > maxBytes) {
        throw new InvalidArgumentError('The webhook request is larger than the accepted size.');
    }
    if ((request.headers.get('content-type') ?? '').toLowerCase().includes('application/json')) {
        // Not what NewsMAN sends, but harmless to accept: the list itself, or { newsman_events }.
        let decoded: unknown;
        try {
            decoded = JSON.parse(body);
        } catch {
            return [];
        }
        if (typeof decoded === 'object' && decoded !== null && WEBHOOK_FIELD in decoded) {
            return webhookEventsFromForm(decoded);
        }

        return decoded === null ? [] : parseWebhookEvents(decoded);
    }

    return webhookEventsFromForm(body);
}

/**
 * Compares the secret the webhook URL carries with the expected one, in constant time.
 *
 * @param expected The secret the webhook URL was registered with
 * @param given    What the request carries (for example the "secret" query parameter)
 */
export function isWebhookSecretValid(expected: string, given: unknown): boolean {
    return (
        typeof expected === 'string' &&
        expected !== '' &&
        typeof given === 'string' &&
        constantTimeEqual(expected, given)
    );
}
