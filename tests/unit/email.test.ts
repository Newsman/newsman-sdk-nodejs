import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
    InvalidArgumentError,
    TransactionalMailer,
    buildEmail,
    MAX_CC,
    toAndCc,
    type EmailMessage,
} from '../../src/index.ts';
import { attachmentFromFile } from '../../src/node.ts';
import { mockClient, thrownBy } from './helpers.ts';

const base: EmailMessage = {
    from: { email: 'shop@example.org', name: 'My Shop' },
    to: { email: 'john@example.org', name: 'John', params: { order: '1042' } },
    subject: 'Your order {{order}}',
    html: '<p>Thank you for order {{order}}.</p>',
};

describe('building an email', () => {
    it('carries none of the extras when there are none', () => {
        expect(buildEmail(base)).toEqual({
            operation: 'transactional.messageSend',
            message: {
                from_name: 'My Shop',
                from_email: 'shop@example.org',
                subject: 'Your order {{order}}',
                html: '<p>Thank you for order {{order}}.</p>',
            },
            recipients: [{ email: 'john@example.org', name: 'John', params: { order: '1042' } }],
            params: null,
        });
    });

    it('takes addresses as plain text and several recipients', () => {
        const built = buildEmail({
            ...base,
            from: ' shop@example.org ',
            to: ['a@example.org', { email: 'b@example.org', params: {} }],
            text: 'Thank you',
            params: { shop: 'My Shop' },
        });

        expect(built.message).toMatchObject({
            from_name: '',
            from_email: 'shop@example.org',
            text: 'Thank you',
        });
        expect(built.recipients).toEqual([
            { email: 'a@example.org', name: '' },
            { email: 'b@example.org', name: '' },
        ]);
        expect(built.params).toEqual({ shop: 'My Shop' });
    });

    it('gives attachments, images, headers and hidden copies the shape the API accepts', () => {
        const built = buildEmail({
            ...base,
            templateEngine: 'handlebars',
            headers: { 'X-Order': '1042' },
            replyTo: { email: 'help@example.org', name: 'Help desk' },
            cc: ['boss@example.org', { email: 'team@example.org', name: 'Team' }],
            bcc: ['audit@example.org', 'audit@example.org', 'boss@example.org'],
            attachments: [
                { name: 'a.txt', content: 'héllo' },
                {
                    name: 'b.bin',
                    content: new Uint8Array([0, 255, 16]),
                    contentType: 'application/x-thing',
                },
                { name: 'c.bin', content: new Uint8Array([1, 2]).buffer },
                { name: 'd.pdf', base64: 'JVBERi0x\nLjQ=', contentType: 'application/pdf' },
            ],
            images: [
                {
                    cid: 'logo',
                    content: new Uint8Array([137, 80, 78, 71]),
                    contentType: 'image/png',
                },
            ],
        });

        expect(built.message).toEqual({
            from_name: 'My Shop',
            from_email: 'shop@example.org',
            subject: 'Your order {{order}}',
            html: '<p>Thank you for order {{order}}.</p>',
            template_engine: 'handlebars',
            cc: [
                { email: 'boss@example.org', name: '' },
                { email: 'team@example.org', name: 'Team' },
            ],
            replyto_email: 'help@example.org',
            replyto_name: 'Help desk',
            bcc: ['audit@example.org', 'boss@example.org'],
            headers: [{ name: 'X-Order', value: '1042' }],
            images: [{ name: 'logo', cid: 'logo', content_type: 'image/png', content: 'iVBORw==' }],
            attachments: [
                { name: 'a.txt', content_type: 'application/octet-stream', content: 'aMOpbGxv' },
                { name: 'b.bin', content_type: 'application/x-thing', content: 'AP8Q' },
                { name: 'c.bin', content_type: 'application/octet-stream', content: 'AQI=' },
                { name: 'd.pdf', content_type: 'application/pdf', content: 'JVBERi0xLjQ=' },
            ],
        });
    });

    it('encodes a large attachment whole', () => {
        const bytes = new Uint8Array(200_000).map((_value, index) => index % 251);
        const built = buildEmail({ ...base, attachments: [{ name: 'big.bin', content: bytes }] });
        const content = (built.message.attachments as { content: string }[])[0]?.content ?? '';

        expect(Buffer.from(content, 'base64').equals(Buffer.from(bytes))).toBe(true);
    });

    it('uses the template operation for a stored template', () => {
        const built = buildEmail({
            from: 'shop@example.org',
            to: 'john@example.org',
            subject: 'Hello',
            template: 'welcome',
            htmlTemplate: 'welcome_html',
            textTemplate: 'welcome_text',
        });

        expect(built.operation).toBe('transactional.messageSendTemplate');
        expect(built.message).toEqual({
            from_name: '',
            from_email: 'shop@example.org',
            subject: 'Hello',
            template_id: 'welcome',
            html_template_id: 'welcome_html',
            text_template_id: 'welcome_text',
        });
    });

    it.each<[string, Partial<Record<keyof EmailMessage, unknown>>, RegExp]>([
        ['no sender', { from: undefined }, /no sender/],
        ['no subject', { subject: '' }, /no subject/],
        ['no recipient', { to: [] }, /no recipient/],
        ['no body', { html: undefined }, /no body/],
        [
            'a stored template and a body',
            { template: 'welcome' },
            /both a stored template and a body/,
        ],
        ['a sender that is not an address', { from: 'shop' }, /address is not valid/],
        ['a recipient that is not an address', { to: 'john@example' }, /address is not valid/],
        ['two addresses in one', { to: 'a@example.org, b@example.org' }, /address is not valid/],
        ['a hidden copy that is not an address', { bcc: ['nobody'] }, /address is not valid/],
        ['a reply address that is not an address', { replyTo: 'x' }, /address is not valid/],
        [
            'a line break in the reply-to name',
            { replyTo: { email: 'a@example.org', name: 'A\nB' } },
            /single line/,
        ],
        [
            'a Cc that is not an address',
            { cc: 'a@example.org, b@example.org' },
            /address is not valid/,
        ],
        [
            'a line break in a Cc name',
            { cc: [{ email: 'a@example.org', name: 'A\nBcc: x@y.ro' }] },
            /single line/,
        ],
        [
            'a subject with a line break',
            { subject: 'Hi\r\nBcc: evil@example.org' },
            /The subject must be a single line/,
        ],
        [
            'a sender name with a line break',
            { from: { email: 'a@example.org', name: 'A\nB' } },
            /The sender name must be a single line/,
        ],
        [
            'a recipient name with a line break',
            { to: { email: 'a@example.org', name: 'A\rB' } },
            /The recipient name must be a single line/,
        ],
        [
            'a header value with a line break',
            { headers: { 'X-A': 'a\nb' } },
            /The header value must be a single line/,
        ],
        ['a header name with a colon', { headers: { 'X-A: b': 'a' } }, /header name is not valid/],
        ['a file without a name', { attachments: [{ name: ' ', content: 'x' }] }, /needs a name/],
        [
            'a file name with a line break',
            { attachments: [{ name: 'a\nb', content: 'x' }] },
            /The file name must be a single line/,
        ],
        ['a file without content', { attachments: [{ name: 'a.txt' }] }, /has no content/],
        [
            'a file with broken base64',
            { attachments: [{ name: 'a.txt', base64: 'a b*c' }] },
            /not valid base64/,
        ],
        [
            'an image id that could not be referred to',
            { images: [{ cid: 'my logo', content: 'x', contentType: 'image/png' }] },
            /content id of an image/,
        ],
    ])('refuses %s', (_name, change, message) => {
        expect(() => buildEmail({ ...base, ...change } as EmailMessage)).toThrow(
            InvalidArgumentError,
        );
        expect(() => buildEmail({ ...base, ...change } as EmailMessage)).toThrow(message);
    });
});

describe('sending a transactional email', () => {
    it('posts the message with the list id and gives one result per recipient', async () => {
        const { api, client } = mockClient();
        api.reply([
            {
                email: 'john@example.org',
                status: 'queued',
                send_id: 'd28a6e4a-f0e7-11f1-b74a-f779be742060',
            },
            { email: 'bad@example.org', status: 'rejected', reason: 'blacklisted' },
        ]);

        const results = await new TransactionalMailer(client, { listId: 1000 }).send({
            ...base,
            to: [base.to as never, 'bad@example.org'],
        });

        expect(api.lastRequest?.operation).toBe('transactional.messageSend');
        expect(api.lastRequest?.method).toBe('POST');
        expect(api.lastRequest?.params).toEqual({
            list_id: 1000,
            message: buildEmail(base).message,
            recipients: [
                { email: 'john@example.org', name: 'John', params: { order: '1042' } },
                { email: 'bad@example.org', name: '' },
            ],
            params: null,
        });
        expect(results).toEqual([
            {
                email: 'john@example.org',
                status: 'queued',
                send_id: 'd28a6e4a-f0e7-11f1-b74a-f779be742060',
            },
            { email: 'bad@example.org', status: 'rejected', reason: 'blacklisted' },
        ]);
    });

    it('sends the account id when the mailer has one, and uses the template operation', async () => {
        const { api, client } = mockClient();
        api.reply([]);

        await new TransactionalMailer(client, { listId: '1000', accountId: 'acc1' }).send({
            from: 'shop@example.org',
            to: 'john@example.org',
            subject: 'Hello',
            template: 'welcome',
        });

        expect(api.lastRequest?.operation).toBe('transactional.messageSendTemplate');
        expect(api.lastRequest?.params).toMatchObject({
            list_id: '1000',
            account_id: 'acc1',
            params: null,
        });
    });

    it('refuses an incomplete email and sends nothing', async () => {
        const { api, client } = mockClient();
        const mailer = new TransactionalMailer(client, { listId: 1000 });

        expect(await thrownBy(() => mailer.send({ ...base, subject: '' }))).toBeInstanceOf(
            InvalidArgumentError,
        );
        expect(api.requests).toHaveLength(0);
    });

    it('needs a list', () => {
        const { client } = mockClient();

        expect(() => new TransactionalMailer(client, {} as never)).toThrow(InvalidArgumentError);
    });

    it('sends a MIME message to plain addresses', async () => {
        const { api, client } = mockClient();
        api.reply([{ email: 'john@example.org', status: 'queued', send_id: 'x' }]);

        const results = await new TransactionalMailer(client, {
            listId: 1000,
            accountId: 'acc1',
        }).sendRaw('From: a@example.org\r\n\r\nHello', [
            ' john@example.org ',
            { email: 'ana@example.org' },
        ]);

        expect(api.lastRequest?.operation).toBe('transactional.messageSendRaw');
        expect(api.lastRequest?.params).toEqual({
            list_id: 1000,
            mime_message: 'From: a@example.org\r\n\r\nHello',
            recipients: ['john@example.org', 'ana@example.org'],
            account_id: 'acc1',
        });
        expect(results).toHaveLength(1);
    });

    it('refuses a MIME message without a usable recipient before any call', async () => {
        const { api, client } = mockClient();
        const mailer = new TransactionalMailer(client, { listId: 1000 });

        expect(await thrownBy(() => mailer.sendRaw('x', []))).toBeInstanceOf(InvalidArgumentError);
        expect(
            await thrownBy(() => mailer.sendRaw('x', ['a@example.org', { email: ' ' }])),
        ).toBeInstanceOf(InvalidArgumentError);
        expect(api.requests).toHaveLength(0);
    });
});

describe('an attachment from a file', () => {
    it('reads the file and names it after the file', async () => {
        const directory = mkdtempSync(join(tmpdir(), 'newsman-sdk-test-'));
        try {
            writeFileSync(join(directory, 'invoice.pdf'), '%PDF-1.4');
            const attachment = await attachmentFromFile(join(directory, 'invoice.pdf'), {
                contentType: 'application/pdf',
            });
            const built = buildEmail({ ...base, attachments: [attachment] });

            expect(built.message.attachments).toEqual([
                { name: 'invoice.pdf', content_type: 'application/pdf', content: 'JVBERi0xLjQ=' },
            ]);
            expect(
                (await attachmentFromFile(join(directory, 'invoice.pdf'), { name: 'Factura.pdf' }))
                    .name,
            ).toBe('Factura.pdf');
        } finally {
            rmSync(directory, { recursive: true, force: true });
        }
    });

    it('refuses a file that cannot be read', async () => {
        const error = await thrownBy(() => attachmentFromFile('/nonexistent/x.pdf'));

        expect(error).toBeInstanceOf(InvalidArgumentError);
        expect(error.message).toBe('The file /nonexistent/x.pdf cannot be read.');
    });

    it('sends one Cc entry per address, the last name kept, and a reply-to without a name alone', () => {
        const built = buildEmail({
            ...base,
            cc: [
                { email: 'boss@example.org', name: 'The Boss' },
                'team@example.org',
                { email: 'BOSS@example.org', name: 'Boss again' },
            ],
            replyTo: 'help@example.org',
        });

        expect(built.message.cc).toEqual([
            { email: 'BOSS@example.org', name: 'Boss again' },
            { email: 'team@example.org', name: '' },
        ]);
        expect(built.message.replyto_email).toBe('help@example.org');
        expect(built.message).not.toHaveProperty('replyto_name');
        expect(built.message).not.toHaveProperty('headers');
    });

    it('takes at most 50 people in Cc', () => {
        const cc = Array.from({ length: MAX_CC }, (_, i) => `cc${i}@example.org`);
        expect(() => buildEmail({ ...base, cc: [...cc, 'cc0@example.org'] })).not.toThrow();
        expect(() => buildEmail({ ...base, cc: [...cc, 'one-more@example.org'] })).toThrow(
            /at most 50/,
        );
    });

    it('toAndCc makes a real Cc with one recipient only', () => {
        expect(toAndCc(['ana@example.org'], [{ email: 'boss@example.org', name: 'Boss' }])).toEqual(
            {
                to: ['ana@example.org'],
                cc: [{ email: 'boss@example.org', name: 'Boss' }],
            },
        );
        expect(toAndCc(['ana@example.org', 'dan@example.org'], ['boss@example.org'])).toEqual({
            to: ['ana@example.org', 'dan@example.org', 'boss@example.org'],
        });
        expect(toAndCc([], ['boss@example.org'])).toEqual({ to: ['boss@example.org'] });
        expect(toAndCc(['ana@example.org'])).toEqual({ to: ['ana@example.org'] });
    });

    it('sends the keys in the order of the other SDKs, and replyTo replaces a Reply-To header given by hand', () => {
        const built = buildEmail({
            ...base,
            templateEngine: 'handlebars',
            headers: { 'reply-to': 'old@example.org', 'X-A': '1' },
            replyTo: { email: 'new@example.org', name: 'New' },
            cc: 'boss@example.org',
            bcc: 'audit@example.org',
        });

        expect(Object.keys(built.message)).toEqual([
            'from_name',
            'from_email',
            'subject',
            'html',
            'template_engine',
            'cc',
            'bcc',
            'replyto_email',
            'replyto_name',
            'headers',
        ]);
        expect(built.message.headers).toEqual([{ name: 'X-A', value: '1' }]);
        expect(built.message.replyto_email).toBe('new@example.org');
    });
});
