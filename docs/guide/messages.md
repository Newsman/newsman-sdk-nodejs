# Messages: transactional email, SMS, WhatsApp

These operations deliver messages to real people. Test with addresses and numbers of your own.

The examples use `newsman`, a client, and `listId`, the id of a list: see
[Getting started](getting-started.md). They `await` every call, because every call returns a
promise.

## Transactional email

A transactional email (order confirmation, password reset) is sent through the SMTP account of
a list. The message is a plain object:

```js
import { TransactionalMailer } from '@newsman/newsman-sdk';

const mailer = new TransactionalMailer(newsman, { listId });

const results = await mailer.send({
    from: { email: 'shop@example.org', name: 'My Shop' },
    to: { email: 'john@example.org', name: 'John', params: { order: '1042' } },
    subject: 'Your order {{order}}',
    html: '<p>Thank you for order {{order}}.</p>',
    text: 'Thank you for order {{order}}.',
    templateEngine: 'handlebars',
    replyTo: { email: 'support@example.org', name: 'Support' },
});

for (const result of results) {
    if (result.status !== 'queued') {
        console.log(result.email, 'was refused:', result.reason);
    }
    // result.send_id identifies the send in the history and in webhook events
}
```

- `from` is an address, or `{ email, name }`.
- `to` is one recipient or a list of them. A recipient is an address, or
  `{ email, name, params }`. Each recipient gets their own copy, and the answer has one result
  per recipient.
- `params` of the message sets values shared by all recipients; `params` of a recipient sets
  values for that recipient only. `templateEngine` names the engine that fills them in the
  placeholders of the message.
- The body is `html`, `text` or both. A template stored in NewsMAN replaces the body:
  `template: 'id'`, or `htmlTemplate` and `textTemplate`. A message with both a body and a
  stored template is refused.
- `bcc` is one address or a list of addresses that get a hidden copy. `headers` is an object of
  extra headers, name and value. `replyTo` is an address, or `{ email, name }`.
- `cc` is one person or a list (at most 50), each an address or `{ email, name }`. Every copy
  shows them in its Cc header, and each copy goes to them too: with two recipients they get two
  copies. For a message written for an ordinary mail server, `...toAndCc(to, cc)` makes a real
  Cc when there is one recipient and adds the people in Cc as recipients when there are
  several, so that nobody gets the message twice.
- Subject, names and header values must be single lines.
- A message that is incomplete or not valid (no sender, no recipient, no subject, no body, an
  address that is not one) throws an `InvalidArgumentError`, and nothing is sent.
- `send()` takes `{ signal, timeout }` as a second argument, for this one call. The timeout is
  in milliseconds.

### Which SMTP account sends

NewsMAN picks the SMTP account from the sender address of the list. When it finds none, the API
answers error 17003 "Could not find the SMTP account"; name the account then. Its id is shown
with the SMTP settings of the NewsMAN account:

```js
import { TransactionalMailer } from '@newsman/newsman-sdk';

const mailer = new TransactionalMailer(newsman, { listId, accountId: 'my_smtp_account_id' });
```

### "queued" is not "sent"

The answer to a send says only that NewsMAN took the message. What happened next is in the
history, and in the webhook events of the list. A sender address on a domain the SMTP account
may not use is the usual surprise: the answer is "queued", nothing is delivered, and the history
gets a "reject" entry with the reason `notallowed_from_domain example.org`. Send from a domain
that is set up for the SMTP account in NewsMAN.

```js
const history = await newsman.transactional.emailHistory({
    list_id: listId,
    email: 'john@example.org',
    account_id: 'my_smtp_account_id', // leave out when the list leads to the account
});
// [{ action: 'send', timestamp: 1788111915, data: { email, send_id, meta: { subject } } }, ...]
// actions seen: send, view, bounce, reject
```

The entries come newest first. `transactional.accountHistory` gives the same for the whole
account. Both take `count` between 50 and 10000 (50 when left out);
`newsman.paginate('transactional.accountHistory', { list_id: listId })` reads all of it.

### What became of a send

The mailer reads the history for you and answers for one message and one recipient:

```js
import { TransactionalMailer } from '@newsman/newsman-sdk';

const mailer = new TransactionalMailer(newsman, { listId });

const results = await mailer.send({
    from: 'shop@example.org',
    to: 'john@example.org',
    subject: 'Your order',
    text: 'Thank you for your order.',
});

// Keep the send ids, for example with the order.
const sendIds = new Map();
for (const result of results) {
    if (result.status === 'queued') {
        sendIds.set(result.email, result.send_id);
    }
}

// A little later:
const status = await mailer.status(sendIds.get('john@example.org'), 'john@example.org');

console.log(status.state); // 'pending', 'sent', 'viewed', 'clicked', 'bounced' or 'rejected'
console.log(status.isFailed); // rejected by NewsMAN, or given back by the recipient's mail server
console.log(status.reason); // why, for example 'notallowed_from_domain example.org'
console.log(status.events); // the history entries of this message, newest first
```

NewsMAN writes the history a moment after the send (about a second), so a
status asked at once is usually `pending`.

| State      | Meaning                                                                    |
| ---------- | -------------------------------------------------------------------------- |
| `pending`  | The history has nothing about the message (yet): ask again a little later. |
| `sent`     | NewsMAN handed it to the recipient's mail server.                          |
| `viewed`   | The recipient opened it.                                                   |
| `clicked`  | The recipient clicked a link.                                              |
| `bounced`  | The recipient's mail server gave it back.                                  |
| `rejected` | NewsMAN did not send it.                                                   |

- The state is the furthest point the message reached. `status.isSent` and `status.isViewed`
  stay true after it; there are also `isPending`, `isBounced`, `isRejected` and
  `status.has('view')`. They are values, not functions: write `status.isFailed`, without
  brackets.
- The constants `SendState.PENDING`, `SendState.SENT` and so on hold the names of the states.
- `mailer.statusOf(result)` does the same from one result of `send()`. It throws an
  `InvalidArgumentError` for a result without a send id (a recipient that was refused).
- `JSON.stringify(status)` gives `send_id`, `email`, `state`, `reason` and `events`, ready for a
  log.
- Each call reads the history of that recipient (one request, more when the address has a long
  history since the send). To follow many messages, take the events from a
  [webhook](webhooks.md) instead.
- NewsMAN records a rejected message without its send id. The mailer recognises it by the
  recipient and the moment of the send (NewsMAN's send ids carry their time), so two messages
  to one address within half a minute, both rejected, are not told apart.
- The `clicked` state follows the name of the other actions.

### Templates stored in NewsMAN

A template lives in the SMTP account under an id you choose, one for HTML and one for text.

```js
import { TransactionalMailer } from '@newsman/newsman-sdk';

// Leave account_id (and accountId below) out when the list leads to the account.
const smtp = { list_id: listId, account_id: 'my_smtp_account_id' };
const templates = newsman.transactional;

await templates.templateSave({
    ...smtp,
    template_id: 'order_html',
    type: 'html',
    content: '<p>Hello {{name}}, order {{order}}</p>',
});
await templates.templateSave({
    ...smtp,
    template_id: 'order_text',
    type: 'text',
    content: 'Hello {{name}}, order {{order}}',
});

const rendered = await templates.templateRender({
    ...smtp,
    template_id: 'order_html',
    template_engine: 'handlebars',
    params: { name: 'Ana', order: '1042' },
});
console.log(rendered.content); // '<p>Hello Ana, order 1042</p>'

const mailer = new TransactionalMailer(newsman, { listId, accountId: 'my_smtp_account_id' });
await mailer.send({
    from: { email: 'shop@example.org', name: 'My Shop' },
    to: { email: 'ana@example.org', name: 'Ana', params: { name: 'Ana' } },
    subject: 'Your order',
    htmlTemplate: 'order_html',
    textTemplate: 'order_text',
    templateEngine: 'handlebars',
    params: { order: '1042' },
});

const all = await templates.templateAll(smtp); // { order_html: { content, type, props }, ... }
await templates.templateDelete({ ...smtp, template_id: 'order_html' });
```

`templateRender` answers `{ content, engine, type, props }`, and `templateGet` gives one template
as `{ content, type, props }`. Handlebars escapes HTML in the values it fills in. A send that
names a template the account does not have is refused (error 17005, "No template found"); a
render of an unknown id is error 17006.

### See what would be sent

A send is a send: the mailer has no test mode. To look at a message before it goes, build it
without sending it, or send it into the mock API, which records the request and reaches no
network:

```js
import { TransactionalMailer, buildEmail } from '@newsman/newsman-sdk';
import { MockApi } from '@newsman/newsman-sdk/testing';

const email = {
    from: { email: 'shop@example.org', name: 'My Shop' },
    to: { email: 'john@example.org', name: 'John', params: { order: '1042' } },
    subject: 'Your order {{order}}',
    html: '<p>Thank you for order {{order}}.</p>',
    templateEngine: 'handlebars',
};

const built = buildEmail(email); // checks the message, as send() does
console.log(built.operation); // 'transactional.messageSend'
console.log(built.message); // sender, subject, bodies, headers, attachments
console.log(built.recipients); // one entry per recipient, with their own values

const api = new MockApi();
api.reply([{ email: 'john@example.org', send_id: 'test-1', status: 'queued' }]);

const mailer = new TransactionalMailer(api.client(), { listId: 1000 });
await mailer.send(email);

const request = api.lastRequest;
console.log(request.method, request.url);
console.log(JSON.stringify(request.params, null, 2));
```

The queued answer above is the shape NewsMAN gives back: one item per recipient with `email`,
`send_id` and `status` ("queued", or a refusal with a `reason`). More about the mock API:
[Testing your code](testing.md).

### Attachments and images inside the body

```js
import { readFile } from 'node:fs/promises';
import { TransactionalMailer } from '@newsman/newsman-sdk';
import { attachmentFromFile } from '@newsman/newsman-sdk/node';

const mailer = new TransactionalMailer(newsman, { listId });

await mailer.send({
    from: 'shop@example.org',
    to: 'john@example.org',
    subject: 'Your invoice',
    // An image shown inside the HTML: give it an id and refer to it as "cid:" and the id.
    html: '<p><img src="cid:logo" alt="My Shop"> Your invoice is attached.</p>',
    images: [
        {
            cid: 'logo',
            content: await readFile('/path/logo.png'),
            contentType: 'image/png',
            name: 'logo.png',
        },
    ],
    attachments: [
        await attachmentFromFile('/path/invoice-1042.pdf', {
            name: 'invoice.pdf',
            contentType: 'application/pdf',
        }),
        { name: 'notes.txt', content: 'Thank you.', contentType: 'text/plain' },
    ],
});
```

`node:fs/promises` is the part of Node that reads and writes files; a browser has nothing like
it. Its `readFile()` gives the content of a file as a `Buffer`, the object Node uses for raw
bytes (a kind of `Uint8Array`).

- You hand over the content as it is, and the mailer encodes it. `content` takes bytes (a
  `Buffer`, a `Uint8Array`, an `ArrayBuffer`) or a text, which is sent as UTF-8. When you
  already have the file in base64, give `base64` in place of `content`.
- An attachment has `name`, the file name the recipient sees, and `contentType`
  (`application/octet-stream` when left out).
- An image has `cid`, the id the HTML refers to (letters, digits, dots, dashes and underscores),
  and `contentType`. Its file name is the id when `name` is not given.
- `attachmentFromFile(path, { name, contentType })` reads a file from disk into an attachment.
  Without `name` the attachment has the name of the file. It is in the `/node` part of the
  package, because it needs Node's access to files.
- In the request an attachment is `{ name, content_type, content }` and an image
  `{ name, cid, content_type, content }`, with `content` in base64, and the headers are a list
  of `{ name, value }`: the API refuses other shapes (error 17005). The mailer builds all of
  them.

If you already have a MIME message (the full text of an email: headers and body, as a mail
library builds it), `sendRaw()` hands it over unchanged, attachments included. Its recipients
are plain addresses:

```js
import { readFile } from 'node:fs/promises';
import { TransactionalMailer } from '@newsman/newsman-sdk';

const mailer = new TransactionalMailer(newsman, { listId });

const mimeMessage = await readFile('/path/message.eml', 'utf8');
const results = await mailer.sendRaw(mimeMessage, ['john@example.org']);
```

For Nodemailer and several frameworks there are packages of their own: see "Framework packages"
in the [documentation index](../README.md).

## SMS

```js
import { ListType } from '@newsman/newsman-sdk';

const lists = await newsman.list.all();
const smsList = lists.find((list) => list.list_type === ListType.SMS);

const result = await newsman.sms.sendone({
    list_id: smsList.list_id,
    text: 'Your code is 1234',
    to: '40700000000',
});
console.log(result.send_id, result.status);
```

The list must be an SMS list: `list_type` is `sms` in `list.all()`, and `sms.lists()` returns
only those. A number written with the country code and without "+" (as above) is the form that
was delivered in a real send. `sms.sendone` is not counted against the rate limit of the
account. The SMS credits left: `await newsman.sms.getCurrentCreditsNumber()`.

The people of an SMS list are subscribed and unsubscribed by phone number:

```js
const smsListId = 1000;

await newsman.sms.saveSubscribe({
    list_id: smsListId,
    telephone: '40700000000',
    firstname: 'John',
    ip: '203.0.113.7', // the address the person subscribed from
});

await newsman.sms.saveUnsubscribe({
    list_id: smsListId,
    telephone: '40700000000',
    ip: '203.0.113.7',
});
```

The `sms` namespace also has the operations of SMS campaigns. `npx newsman list-methods sms`
lists them, and so does the [reference](../reference/sms.md).

## WhatsApp

```js
await newsman.whatsapp.sendTemplate({
    list_id: listId,
    to: '40700000000',
    template_name: 'order_shipped',
    template_language: 'en',
    body_params: ['John', '1042'],
});

await newsman.whatsapp.sendMessage({
    list_id: listId,
    to: '40700000000',
    body: 'Thank you!',
});
```

`list_id` is a list with WhatsApp configured. `template_name` is the name of a template
approved in Meta, and `body_params` are the values of its variables, in order. A free text
message is allowed only inside the 24-hour window that opens with the last message of the
customer; outside it the call is refused with error 21001: send an approved template instead.

Next: [Ecommerce](ecommerce.md).
