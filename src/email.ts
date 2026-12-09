/**
 * Transactional email: the message as a plain object, sent with TransactionalMailer.
 *
 *     const mailer = new TransactionalMailer(newsman, { listId: 1000 });
 *     const results = await mailer.send({
 *         from: { email: 'shop@example.org', name: 'My Shop' },
 *         to: { email: 'john@example.org', name: 'John', params: { order: '1042' } },
 *         subject: 'Your order {{order}}',
 *         html: '<p>Thank you for order {{order}}.</p>',
 *         templateEngine: 'handlebars',
 *     });
 */

import { InvalidArgumentError } from './errors.ts';
import type { ApiCaller, RequestOptions } from './generated/api.ts';
import { type SendResult, type TransactionalEvent, TransactionalAction } from './types.ts';

/** The most people in Cc that NewsMAN takes. */
export const MAX_CC = 50;

export interface EmailAddress {
    email: string;
    name?: string;
}

export interface EmailRecipient extends EmailAddress {
    /** Values for this recipient only, for the placeholders of the message. */
    params?: Record<string, unknown>;
}

/** A file, by its content: `content` (bytes, or a text) or `base64` (already encoded). */
export interface EmailAttachment {
    /** The file name the recipient sees. */
    name: string;
    /** The bytes of the file (a Buffer is fine), or a text, sent as UTF-8. */
    content?: Uint8Array | ArrayBuffer | string;
    /** The file already encoded in base64, in place of `content`. */
    base64?: string;
    /** Default "application/octet-stream". */
    contentType?: string;
}

/** An image shown inside the HTML body, which refers to it as "cid:" and the id: `<img src="cid:logo">`. */
export interface EmailImage {
    /** The id the HTML refers to: letters, digits, dot, dash, underscore. */
    cid: string;
    content?: Uint8Array | ArrayBuffer | string;
    base64?: string;
    /** For example "image/png". */
    contentType: string;
    /** The file name of the image; the id when not given. */
    name?: string;
}

/**
 * A transactional email. The body is either given here (`html`, `text`) or taken from a template
 * stored in NewsMAN (`template`, `htmlTemplate`, `textTemplate`).
 */
export interface EmailMessage {
    /** The sender: an address, or an address with a name. */
    from: string | EmailAddress;
    /** One recipient or several. Each recipient gets their own copy of the message. */
    to: string | EmailRecipient | readonly (string | EmailRecipient)[];
    subject: string;
    html?: string;
    text?: string;
    /** The id of a template stored in the NewsMAN account, used for the body. */
    template?: string;
    htmlTemplate?: string;
    textTemplate?: string;
    /** The engine that fills the placeholders of the message, for example "handlebars". */
    templateEngine?: string;
    /** The values shared by all recipients, for the placeholders of the message. */
    params?: Record<string, unknown>;
    /** Extra headers, name => value. */
    headers?: Record<string, string>;
    /** The address that replies go to (the Reply-To header): an address, or an address with a name. */
    replyTo?: string | EmailAddress;
    /**
     * People in Cc, at most 50. Every copy of the message shows them in its Cc header, and they
     * get a copy of their own with the copy of each recipient: with two recipients, two copies.
     */
    cc?: string | EmailAddress | readonly (string | EmailAddress)[];
    /** Addresses that get a hidden copy of every message. */
    bcc?: string | readonly string[];
    attachments?: readonly EmailAttachment[];
    images?: readonly EmailImage[];
}

/**
 * The recipients and the people in Cc of a message written for an ordinary mail server, the
 * way NewsMAN can deliver it: with one recipient the people in Cc are a real Cc; with several
 * recipients (or none) they are recipients too, each with a copy of their own, so that nobody
 * gets the message twice.
 *
 *     buildEmail({ from, subject, text, ...toAndCc(message.to, message.cc) });
 */
export function toAndCc(
    to: readonly (string | EmailAddress)[],
    cc: readonly (string | EmailAddress)[] = [],
): { to: (string | EmailAddress)[]; cc?: (string | EmailAddress)[] } {
    if (to.length === 1 && cc.length > 0) {
        return { to: [...to], cc: [...cc] };
    }

    return { to: [...to, ...cc] };
}

/** An email message turned into the parameters of the API. */
export interface BuiltEmail {
    operation: 'transactional.messageSend' | 'transactional.messageSendTemplate';
    /** The "message" parameter. */
    message: Record<string, unknown>;
    /** The "recipients" parameter. */
    recipients: { email: string; name: string; params?: Record<string, unknown> }[];
    /** The "params" parameter: the values shared by all recipients, or null when there are none. */
    params: Record<string, unknown> | null;
}

/**
 * Checks an email message and turns it into the parameters of transactional.messageSend /
 * messageSendTemplate. TransactionalMailer.send() calls it; use it directly to see what would
 * be sent.
 *
 * @throws InvalidArgumentError When the sender, a recipient, the subject or the body is missing or not valid
 */
export function buildEmail(email: EmailMessage): BuiltEmail {
    if (typeof email !== 'object' || email === null) {
        throw new InvalidArgumentError('The email must be an object.');
    }

    const from: EmailAddress | undefined =
        typeof email.from === 'string' ? { email: email.from } : email.from;
    if (from === undefined || (from.email ?? '') === '') {
        throw new InvalidArgumentError('The email has no sender: set "from".');
    }
    const subject = email.subject ?? '';
    if (subject === '') {
        throw new InvalidArgumentError('The email has no subject: set "subject".');
    }

    const message: Record<string, unknown> = {
        from_name: line(from.name ?? '', 'The sender name'),
        from_email: address(from.email),
        subject: line(subject, 'The subject'),
    };

    const stored =
        email.template !== undefined ||
        email.htmlTemplate !== undefined ||
        email.textTemplate !== undefined;
    if (stored) {
        if (email.html !== undefined || email.text !== undefined) {
            throw new InvalidArgumentError(
                'The email has both a stored template and a body: keep one.',
            );
        }
        if (email.template !== undefined) {
            message.template_id = email.template;
        }
        if (email.htmlTemplate !== undefined) {
            message.html_template_id = email.htmlTemplate;
        }
        if (email.textTemplate !== undefined) {
            message.text_template_id = email.textTemplate;
        }
    } else {
        if (email.html === undefined && email.text === undefined) {
            throw new InvalidArgumentError(
                'The email has no body: set "html", "text" or "template".',
            );
        }
        if (email.html !== undefined) {
            message.html = email.html;
        }
        if (email.text !== undefined) {
            message.text = email.text;
        }
    }

    if (email.templateEngine !== undefined) {
        message.template_engine = email.templateEngine;
    }

    const cc =
        email.cc === undefined
            ? []
            : typeof email.cc === 'string' || !Array.isArray(email.cc)
              ? [email.cc as string | EmailAddress]
              : (email.cc as readonly (string | EmailAddress)[]);
    if (cc.length > 0) {
        const unique = new Map<string, { email: string; name: string }>();
        for (const entry of cc) {
            const person: EmailAddress = typeof entry === 'string' ? { email: entry } : entry;
            const built = {
                email: address(person?.email),
                name: line(person.name ?? '', 'The Cc name'),
            };
            unique.set(built.email.toLowerCase(), built);
        }
        if (unique.size > MAX_CC) {
            throw new InvalidArgumentError(`An email may have at most ${MAX_CC} people in Cc.`);
        }
        message.cc = [...unique.values()];
    }

    const bcc =
        email.bcc === undefined ? [] : typeof email.bcc === 'string' ? [email.bcc] : email.bcc;
    if (bcc.length > 0) {
        message.bcc = [...new Set(bcc.map((entry) => address(entry)))];
    }

    if (email.replyTo !== undefined) {
        const replyTo: EmailAddress =
            typeof email.replyTo === 'string' ? { email: email.replyTo } : email.replyTo;
        message.replyto_email = address(replyTo?.email);
        const name = line(replyTo.name ?? '', 'The reply-to name');
        if (name !== '') {
            message.replyto_name = name;
        }
    }

    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(email.headers ?? {})) {
        if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
            throw new InvalidArgumentError('The header name is not valid.');
        }
        if (email.replyTo !== undefined && name.toLowerCase() === 'reply-to') {
            // The replyTo of the email replaces a Reply-To header given by hand.
            continue;
        }
        headers[name] = line(String(value), 'The header value');
    }
    if (Object.keys(headers).length > 0) {
        // NewsMAN takes the headers as a list of name and value, not as a map.
        message.headers = Object.entries(headers).map(([name, value]) => ({ name, value }));
    }

    if ((email.images ?? []).length > 0) {
        message.images = (email.images ?? []).map((image) => {
            if (!/^[A-Za-z0-9._-]+$/.test(image.cid ?? '')) {
                throw new InvalidArgumentError(
                    'The content id of an image may hold letters, digits, dots, dashes and underscores only.',
                );
            }
            const encoded = file({ ...image, name: image.name ?? image.cid });

            return {
                name: encoded.name,
                cid: image.cid,
                content_type: encoded.content_type,
                content: encoded.content,
            };
        });
    }
    if ((email.attachments ?? []).length > 0) {
        message.attachments = (email.attachments ?? []).map((attachment) => file(attachment));
    }

    const to =
        email.to === undefined
            ? []
            : typeof email.to === 'string' || !Array.isArray(email.to)
              ? [email.to as string | EmailRecipient]
              : (email.to as readonly (string | EmailRecipient)[]);
    if (to.length === 0) {
        throw new InvalidArgumentError('The email has no recipient: set "to".');
    }
    const recipients = to.map((entry) => {
        const recipient: EmailRecipient = typeof entry === 'string' ? { email: entry } : entry;
        const built: BuiltEmail['recipients'][number] = {
            email: address(recipient?.email),
            name: line(recipient.name ?? '', 'The recipient name'),
        };
        if (recipient.params !== undefined && Object.keys(recipient.params).length > 0) {
            built.params = recipient.params;
        }

        return built;
    });

    const params =
        email.params !== undefined && Object.keys(email.params).length > 0 ? email.params : null;

    return {
        operation: stored ? 'transactional.messageSendTemplate' : 'transactional.messageSend',
        message,
        recipients,
        params,
    };
}

function address(email: unknown): string {
    const trimmed = typeof email === 'string' ? email.trim() : '';
    if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/u.test(trimmed)) {
        throw new InvalidArgumentError('The email address is not valid.');
    }

    return trimmed;
}

function line(value: string, what: string): string {
    if (typeof value !== 'string' || /[\r\n\0]/.test(value)) {
        throw new InvalidArgumentError(`${what} must be a single line.`);
    }

    return value;
}

function file(source: EmailAttachment): { name: string; content_type: string; content: string } {
    if (typeof source.name !== 'string' || source.name.trim() === '') {
        throw new InvalidArgumentError('The file needs a name.');
    }
    let content: string;
    if (typeof source.base64 === 'string') {
        content = source.base64.replace(/\s+/g, '');
        if (!/^[A-Za-z0-9+/]*={0,2}$/.test(content)) {
            throw new InvalidArgumentError(`The file ${source.name} is not valid base64.`);
        }
    } else if (source.content !== undefined) {
        content = toBase64(source.content);
    } else {
        throw new InvalidArgumentError(`The file ${source.name} has no content.`);
    }

    return {
        name: line(source.name, 'The file name'),
        content_type: line(source.contentType ?? 'application/octet-stream', 'The content type'),
        content,
    };
}

function toBase64(content: Uint8Array | ArrayBuffer | string): string {
    const bytes =
        typeof content === 'string'
            ? new TextEncoder().encode(content)
            : content instanceof Uint8Array
              ? content
              : new Uint8Array(content);
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }

    return btoa(binary);
}

/** How far a transactional message got. */
export const SendState = {
    /** The history has nothing about the message (yet): ask again a little later. */
    PENDING: 'pending',
    /** NewsMAN handed the message to the recipient's mail server. */
    SENT: 'sent',
    /** The recipient opened the message. */
    VIEWED: 'viewed',
    /** The recipient clicked a link in the message. */
    CLICKED: 'clicked',
    /** The recipient's mail server gave the message back. */
    BOUNCED: 'bounced',
    /** NewsMAN did not send the message. */
    REJECTED: 'rejected',
} as const;

export type SendStateName = (typeof SendState)[keyof typeof SendState];

/**
 * What became of a transactional message for one recipient. The answer to a send says only
 * "queued"; this says what happened after:
 *
 *     const status = await mailer.statusOf(result);     // result is one SendResult of send()
 *     if (status.isFailed) {
 *         // status.state is "rejected" or "bounced", status.reason says why
 *     }
 *
 * The state is the furthest point the message reached: a message that was sent and then opened
 * is "viewed".
 */
export class SendStatus {
    readonly sendId: string;
    readonly email: string;
    /** The history entries of the message, newest first. */
    readonly events: readonly TransactionalEvent[];

    constructor(sendId: string, email: string, events: readonly TransactionalEvent[]) {
        this.sendId = sendId;
        this.email = email;
        this.events = [...events];
    }

    /** One of SendState. */
    get state(): SendStateName {
        const order = [
            [TransactionalAction.REJECT, SendState.REJECTED],
            [TransactionalAction.BOUNCE, SendState.BOUNCED],
            [TransactionalAction.CLICK, SendState.CLICKED],
            [TransactionalAction.VIEW, SendState.VIEWED],
            [TransactionalAction.SEND, SendState.SENT],
        ] as const;

        return order.find(([action]) => this.has(action))?.[1] ?? SendState.PENDING;
    }

    /** True when the history has nothing about the message (yet). */
    get isPending(): boolean {
        return this.state === SendState.PENDING;
    }

    /** True when NewsMAN handed the message to the recipient's mail server, whatever came after. */
    get isSent(): boolean {
        return this.has(TransactionalAction.SEND);
    }

    /** True when the recipient opened the message. */
    get isViewed(): boolean {
        return this.has(TransactionalAction.VIEW);
    }

    get isBounced(): boolean {
        return this.has(TransactionalAction.BOUNCE);
    }

    get isRejected(): boolean {
        return this.has(TransactionalAction.REJECT);
    }

    /** True when the message did not reach the recipient: rejected by NewsMAN or given back. */
    get isFailed(): boolean {
        return this.isRejected || this.isBounced;
    }

    /** Why the message was rejected or given back; empty when it was not. */
    get reason(): string {
        for (const action of [TransactionalAction.REJECT, TransactionalAction.BOUNCE]) {
            const event = this.events.find((entry) => entry.action === action);
            if (event !== undefined) {
                return metaText(event, 'reason') || metaText(event, 'bounce_error_message');
            }
        }

        return '';
    }

    /** True when the history has an entry with this action ("send", "view", "bounce", ...). */
    has(action: string): boolean {
        return this.events.some((event) => event.action === action);
    }

    toJSON(): Record<string, unknown> {
        return {
            send_id: this.sendId,
            email: this.email,
            state: this.state,
            reason: this.reason,
            events: this.events,
        };
    }
}

function metaText(event: TransactionalEvent, key: string): string {
    const value = event.data?.meta?.[key];

    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

export interface TransactionalMailerOptions {
    /** The list from which NewsMAN identifies the SMTP account. */
    listId: number | string;
    /** A specific SMTP account to send through, when the list has several. */
    accountId?: string;
}

/** How many history entries of a recipient status() reads at most. */
const STATUS_HISTORY_LIMIT = 1000;
const STATUS_PAGE_SIZE = 100;
/**
 * A reject is recorded without the send id, about a second after the send. It is taken as this
 * send's when it falls between these seconds before and after the time of the send.
 */
const REJECT_BEFORE = 2;
const REJECT_AFTER = 30;

/** What the mailer needs from the client. */
type MailerClient = ApiCaller & {
    paginate(
        operation: string,
        params?: object,
        options?: RequestOptions & { pageSize?: number },
    ): AsyncIterable<unknown>;
};

/** Sends transactional emails through the NewsMAN HTTP API. */
export class TransactionalMailer {
    readonly #client: MailerClient;
    readonly #listId: number | string;
    readonly #accountId: string | undefined;

    constructor(client: MailerClient, options: TransactionalMailerOptions) {
        if (
            typeof options !== 'object' ||
            options === null ||
            options.listId === undefined ||
            options.listId === ''
        ) {
            throw new InvalidArgumentError(
                'The mailer needs the list that owns the SMTP account: { listId }.',
            );
        }
        this.#client = client;
        this.#listId = options.listId;
        this.#accountId = options.accountId;
    }

    /**
     * @returns One result per recipient
     *
     * @throws InvalidArgumentError When the email is incomplete; nothing is sent
     * @throws NewsmanError         When the call fails
     */
    async send(email: EmailMessage, options: RequestOptions = {}): Promise<SendResult[]> {
        const built = buildEmail(email);

        return results(
            await this.#client.call(
                built.operation,
                this.#withAccount({
                    list_id: this.#listId,
                    message: built.message,
                    recipients: built.recipients,
                    params: built.params,
                }),
                options,
            ),
        );
    }

    /**
     * Sends a message that is already MIME encoded (headers and body).
     *
     * NewsMAN takes the recipients of a MIME message as plain addresses. With the {email, name}
     * form of the other send operations it answers "queued" and delivers nothing, so objects given here are reduced to their address.
     *
     * @returns One result per recipient
     */
    async sendRaw(
        mimeMessage: string,
        recipients: readonly (string | { email: string })[],
        options: RequestOptions = {},
    ): Promise<SendResult[]> {
        const list = recipients.map((recipient) => {
            const value: unknown = typeof recipient === 'string' ? recipient : recipient?.email;
            if (typeof value !== 'string' || value.trim() === '') {
                throw new InvalidArgumentError('A recipient of the message has no email address.');
            }

            return value.trim();
        });
        if (list.length === 0) {
            throw new InvalidArgumentError('The message has no recipient.');
        }

        return results(
            await this.#client.call(
                'transactional.messageSendRaw',
                this.#withAccount({
                    list_id: this.#listId,
                    mime_message: mimeMessage,
                    recipients: list,
                }),
                options,
            ),
        );
    }

    /**
     * What became of a message for one recipient: sent, viewed, bounced, rejected, or nothing
     * known yet. The answer to a send says only "queued"; this reads the history.
     *
     *     for (const result of await mailer.send(email)) {
     *         const status = await mailer.statusOf(result);
     *     }
     *
     * NewsMAN writes the history a moment after the send (about a second), so
     * a status asked at once is usually "pending".
     *
     * @throws InvalidArgumentError When the result has no send id (the recipient was refused) or no address
     */
    statusOf(result: SendResult, options: RequestOptions = {}): Promise<SendStatus> {
        return this.status(result?.send_id ?? '', result?.email ?? '', options);
    }

    /**
     * The same from a send id and the recipient's address, for a send made earlier.
     *
     * A message NewsMAN rejected is recorded without its send id. Such an entry is taken as
     * this send's when it is for the same recipient and from the moment of the send, which is
     * read from the send id (NewsMAN's ids carry their time). Two messages to one recipient
     * within half a minute, both rejected, cannot be told apart.
     */
    async status(sendId: string, email: string, options: RequestOptions = {}): Promise<SendStatus> {
        const id = typeof sendId === 'string' ? sendId.trim() : '';
        const recipient = typeof email === 'string' ? email.trim() : '';
        if (id === '') {
            throw new InvalidArgumentError(
                'The status needs the send id NewsMAN answered the send with.',
            );
        }
        if (recipient === '') {
            throw new InvalidArgumentError('The status needs the email address of the recipient.');
        }

        const sentAt = timeOfSendId(id);
        const own: TransactionalEvent[] = [];
        const rejects: TransactionalEvent[] = [];
        let read = 0;
        const history = this.#client.paginate(
            'transactional.emailHistory',
            this.#withAccount({ list_id: this.#listId, email: recipient }),
            { ...options, pageSize: STATUS_PAGE_SIZE },
        );
        for await (const entry of history) {
            const event = (
                typeof entry === 'object' && entry !== null ? entry : {}
            ) as TransactionalEvent;
            const timestamp = Number(event.timestamp ?? 0);
            if (sentAt !== null && timestamp < sentAt - REJECT_BEFORE) {
                break;
            }
            const eventSendId = typeof event.data?.send_id === 'string' ? event.data.send_id : '';
            if (eventSendId.toLowerCase() === id.toLowerCase()) {
                own.push(event);
            } else if (
                sentAt !== null &&
                eventSendId === '' &&
                event.action === TransactionalAction.REJECT &&
                timestamp <= sentAt + REJECT_AFTER
            ) {
                rejects.push(event);
            }
            if (++read >= STATUS_HISTORY_LIMIT) {
                break;
            }
        }

        // An entry that carries the send id is certain; a reject matched by time is not, so it
        // counts only when the message left no entry of its own.
        return new SendStatus(id, recipient, own.length === 0 ? rejects : own);
    }

    #withAccount(params: Record<string, unknown>): Record<string, unknown> {
        return this.#accountId === undefined ? params : { ...params, account_id: this.#accountId };
    }
}

function results(answer: unknown): SendResult[] {
    return Array.isArray(answer)
        ? answer.filter((item): item is SendResult => typeof item === 'object' && item !== null)
        : [];
}

/**
 * The moment a send id was made, in seconds since 1970, or null when the id does not carry one.
 * NewsMAN's send ids are time-based UUIDs (version 1).
 *
 * @internal
 */
export function timeOfSendId(sendId: string): number | null {
    const part = /^([0-9a-f]{8})-([0-9a-f]{4})-1([0-9a-f]{3})-[0-9a-f]{4}-[0-9a-f]{12}$/i.exec(
        sendId,
    );
    if (part === null) {
        return null;
    }
    // 100-nanosecond steps since 1582-10-15; 122192928000000000 of them lead to 1970.
    const steps = BigInt(`0x${part[3]}${part[2]}${part[1]}`);

    return Number((steps - 122192928000000000n) / 10000000n);
}
