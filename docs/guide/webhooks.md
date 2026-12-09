# Webhooks

NewsMAN can call a URL of yours when something happens on a list: a subscription, an
unsubscribe, a bounce, a spam complaint. That is how your own database stays in step.

Such a URL is called a webhook. The program that answers it runs on your server, never in a
browser. This page shows it twice: with the HTTP server that is built into Node.js, and as a
handler that takes a standard `Request` (the form Next.js route handlers, Cloudflare Workers,
Bun, Deno and Hono use).

## Setting the URL

In the NewsMAN account (list settings), or through the API:

```js
import { WebhookEventType } from '@newsman/newsman-sdk';

const secret = process.env.NEWSMAN_WEBHOOK_SECRET;

await newsman.webhook.setListWebhook({
    list_id: 1000,
    webhook_url: `https://example.org/newsman/webhook?key=${secret}`,
    events: [
        WebhookEventType.SUBSCRIBE,
        WebhookEventType.UNSUBSCRIBE,
        WebhookEventType.BOUNCE,
        WebhookEventType.SPAM,
    ],
});
```

`process.env.NEWSMAN_WEBHOOK_SECRET` reads an environment variable: a named value the system
hands to a program when it starts. Secrets are kept there so that they are not written in the
code.

A list has one webhook: setting it replaces the one it had. `newsman.webhook.getListWebhook()`
reads the current one and `newsman.webhook.removeListWebhook()` removes it.

`events` takes the names NewsMAN accepts for this operation: `import`, `subscribe`,
`newsletter_status`, `unsub`, `spam`, `bounce`, `view`, `click`, `whatsapp`. The constant
`LIST_WEBHOOK_EVENTS` holds this list and `WebhookEventType` holds each name.

NewsMAN does not sign these calls, so put a long
random secret in the URL and check it before you trust what arrives. You can also let only
NewsMAN's own addresses reach that URL, in your web server or firewall: ask NewsMAN for the IP
addresses its webhooks come from. This prints a secret you can use (`node -e` runs one line of
JavaScript):

```sh
node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))"
```

## Receiving the events

NewsMAN sends a form POST with one field, `newsman_events`, that holds a JSON list of events.
Each event has a `type` and its fields under `data`:

```json
[
    { "type": "subscribe", "data": { "email": "john@example.org" } },
    { "type": "unsub", "data": { "email": "mary@example.org" } },
    { "type": "bounce", "data": { "email": "old@example.org", "hard_bounce": true } }
]
```

### With the HTTP server of Node.js

Node.js has an HTTP server of its own, the module `node:http`: `createServer()` takes a
function and calls it for every request that arrives. This is a complete endpoint, registered
at NewsMAN as `https://example.org/newsman/webhook?key=...`:

```js
import { createServer } from 'node:http';
import { InvalidArgumentError, isWebhookSecretValid } from '@newsman/newsman-sdk';
import { webhookEventsFromNodeRequest } from '@newsman/newsman-sdk/node';

const expectedSecret = process.env.NEWSMAN_WEBHOOK_SECRET;

const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    if (request.method !== 'POST' || url.pathname !== '/newsman/webhook') {
        response.writeHead(404).end();
        return;
    }
    if (!isWebhookSecretValid(expectedSecret, url.searchParams.get('key'))) {
        response.writeHead(404).end();
        return;
    }

    let events;
    try {
        events = await webhookEventsFromNodeRequest(request);
    } catch (error) {
        // InvalidArgumentError: the body is too large, or it does not hold a list of events.
        response.writeHead(error instanceof InvalidArgumentError ? 400 : 500).end();
        return;
    }

    for (const event of events) {
        if (event.shouldStopSending) {
            // an unsubscribe, a spam complaint or a hard bounce: stop writing to event.email
        } else if (event.isSubscribe) {
            // mark event.email as subscribed
        }
    }

    response.writeHead(200).end();
});

server.listen(3000);
```

Save it as `webhook-server.mjs` (the ending `.mjs` tells Node.js that the file uses `import`)
and start it with `node webhook-server.mjs`. `listen(3000)` makes the server wait for requests
on port 3000 of the computer.

`webhookEventsFromNodeRequest()` comes from `@newsman/newsman-sdk/node`, the part of the package
that needs Node.js itself. It also reads the request of Express, with or without a body parser
in front, and the one of Fastify (pass `request.raw`).

### With a standard Request

Next.js route handlers, Cloudflare Workers, Bun, Deno and Hono hand your code the same `Request`
object a browser's `fetch()` works with, and expect a `Response` back. For these,
`webhookEventsFromRequest()` reads the body:

```js
import {
    InvalidArgumentError,
    isWebhookSecretValid,
    webhookEventsFromRequest,
} from '@newsman/newsman-sdk';

export async function handleNewsmanWebhook(request, expectedSecret) {
    const key = new URL(request.url).searchParams.get('key');
    if (!isWebhookSecretValid(expectedSecret, key)) {
        return new Response(null, { status: 404 });
    }

    let events;
    try {
        events = await webhookEventsFromRequest(request);
    } catch (error) {
        if (error instanceof InvalidArgumentError) {
            return new Response(null, { status: 400 });
        }
        throw error;
    }

    for (const event of events) {
        if (event.shouldStopSending) {
            // stop writing to event.email
        } else if (event.isSubscribe) {
            // mark event.email as subscribed
        }
    }

    return new Response(null, { status: 200 });
}
```

The body of a request can be read once, and `webhookEventsFromRequest()` reads it: do not call
`request.text()` or `request.formData()` before it.

### With a form that is already read

When something else has read the form (in Express, `express.urlencoded()`), pass the fields to
`webhookEventsFromForm()`:

```js no-check
app.post('/newsman/webhook', express.urlencoded({ extended: false }), (req, res) => {
    if (!isWebhookSecretValid(process.env.NEWSMAN_WEBHOOK_SECRET, req.query.key)) {
        return res.sendStatus(404);
    }
    for (const event of webhookEventsFromForm(req.body)) {
        // ...
    }
    res.sendStatus(200);
});
```

### The functions

| Function                                | Give it                                                      |
| --------------------------------------- | ------------------------------------------------------------ |
| `webhookEventsFromRequest(request)`     | A standard `Request`. Returns a promise                      |
| `webhookEventsFromNodeRequest(request)` | A Node.js request; from `/node`. Returns a promise           |
| `webhookEventsFromForm(form)`           | The form fields (see below)                                  |
| `parseWebhookEvents(events)`            | The value of `newsman_events`: JSON text or the decoded list |
| `isWebhookSecretValid(expected, given)` | The secret you registered and the one the request carries    |

- `webhookEventsFromForm()` takes the fields as an object, as `URLSearchParams`, as `FormData`,
  or the body as text (`newsman_events=...`).
- Each of the first four gives an array of `WebhookEvent` objects. An item of the list that has
  no `type` is left out.
- A request without the field `newsman_events` gives an empty array: it is not a NewsMAN
  webhook call.
- They throw an `InvalidArgumentError` when the field does not hold a list of events.
- The two that read a request also throw it when the body is larger than 5 MB. A second
  argument changes the limit: `webhookEventsFromRequest(request, { maxBytes: 1_000_000 })`.
- `isWebhookSecretValid()` compares in constant time, so the time it takes does not give the
  secret away. It is false when the expected secret is empty or when the request carries none.

## The event

Every value below is a property, read without brackets: `event.email`, not `event.email()`.
Only `meta()` and `get()` are functions.

| Property            | Meaning                                                                 |
| ------------------- | ----------------------------------------------------------------------- |
| `type`              | The type as NewsMAN names it: `subscribe`, `unsub`, `bounce`, `spam`... |
| `email`             | The address the event is about; `''` when it carries none               |
| `isSubscribe`       | A direct subscription or a confirmed one                                |
| `isUnsubscribe`     | The person unsubscribed                                                 |
| `isHardBounce`      | A bounce NewsMAN marks as hard, or gives a reason for that is not soft  |
| `shouldStopSending` | Unsubscribe, spam complaint or hard bounce                              |
| `sendId`            | On transactional mail: the `send_id` the send answered with             |
| `timestamp`, `date` | When it happened: seconds since 1970, and the same as a `Date`          |
| `newsletterId`      | On view, click and newsletter_status: the id of the newsletter          |
| `subscriberId`      | On view and click: the id of the subscriber                             |
| `subject`           | The subject of the newsletter, or of the transactional message          |
| `link`              | On click: the link that was clicked                                     |
| `viewOnlineUrl`     | On view and click: the newsletter's "view online" page                  |
| `firstname`, `lastname` | The name of the subscriber, on view and click                       |
| `newsletterStatus`  | On newsletter_status: the new status, a number (5 is sent)              |
| `meta(name)`        | One value of the `meta` part of the data: `subject`, `reason`, `ip`     |
| `get(name)`, `data` | Any other field of the event                                            |
| `raw`               | The whole event as it was received                                      |

The types are `subscribe`, `subscribe_confirm`, `unsub`, `import`, `bounce`, `spam`, `view`,
`click`, `newsletter_status`, `whatsapp` and `reject`; `WebhookEventType` holds these names.

The payloads are not part of the published API reference. The properties above cover the fields
NewsMAN's own plugins and other integrations read, and the view, click and newsletter_status
events as NewsMAN describes them:

```json
[
    {
        "type": "view",
        "timestamp": 1765195320,
        "data": {
            "newsletter_id": 512345,
            "subject": "Winter sale",
            "view_online_url": "https://<short link domain>/aB3xY",
            "subscriber_id": 98765432,
            "email": "ana@example.org",
            "firstname": "Ana",
            "lastname": "Popescu"
        }
    },
    {
        "type": "click",
        "timestamp": 1765195377,
        "data": {
            "newsletter_id": 512345,
            "subject": "Winter sale",
            "view_online_url": "https://<short link domain>/aB3xY",
            "subscriber_id": 98765432,
            "email": "ana@example.org",
            "firstname": "Ana",
            "lastname": "Popescu",
            "link": "https://shop.example.org/promo?utm_source=newsman"
        }
    },
    { "type": "newsletter_status", "timestamp": 1765190400, "data": { "newsletter_id": 512345, "status": 5 } }
]
```

The status of a newsletter is the number `newsletter.all` gives (5 is sent). NewsMAN does not
send `whatsapp` events for now, though the event can be chosen. For anything else read the data
with `data` or `get()` and log a few real events before you build on them.
`JSON.stringify(event)` gives the event as it was received. The type `reject` comes with
transactional mail: the message was refused before it was sent.

An event without the field a property reads gives an empty value, not an error: the texts
(`email`, `sendId`, `newsletterId`, `subject`, `link`...) are `''`, and `timestamp`, `date`,
`newsletterStatus`, `get()` and `meta()` give `undefined`.

Answer with a 2xx status as soon as you can, and do slow work after the answer.

## Trying the endpoint

Post the same form NewsMAN would, with events of your own. `curl` is a command line program
that makes HTTP requests; `--data-urlencode` makes it send a form POST:

```sh
curl 'http://localhost:3000/newsman/webhook?key=SECRET' \
    --data-urlencode 'newsman_events=[{"type":"unsub","data":{"email":"mary@example.org"}}]'
```

In a test of your own code no server is needed. Build the request and read it:

```js
import { webhookEventsFromRequest } from '@newsman/newsman-sdk';

const request = new Request('https://example.org/newsman/webhook', {
    method: 'POST',
    body: new URLSearchParams({
        newsman_events: JSON.stringify([{ type: 'unsub', data: { email: 'mary@example.org' } }]),
    }),
});

const [event] = await webhookEventsFromRequest(request);
console.log(event.type, event.email, event.shouldStopSending); // unsub mary@example.org true
```

Next: [OAuth: connecting a customer's account](oauth.md)
