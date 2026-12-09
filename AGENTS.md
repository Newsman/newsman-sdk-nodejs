# NewsMAN JavaScript / Node.js SDK - notes for AI agents

This file is for an AI agent that writes code with this SDK, runs its command line tool, or
changes the SDK itself. NewsMAN is an email, SMS and WhatsApp marketing service; the SDK calls
its API V2 (212 operations in 17 namespaces).

## The three ways in

| You want to                             | Use                                                  |
| --------------------------------------- | ---------------------------------------------------- |
| Write JavaScript that calls NewsMAN     | `new Newsman(token)` (below)                         |
| Look something up or run one call       | the `newsman` command (`npx newsman` in the project) |
| Work as an agent with tools             | the MCP server: `newsman mcp`                        |

## Find an operation before you write a call

Do not guess operation names or parameters. Look them up:

```sh
npx newsman list-methods subscriber             # the operations of a namespace
npx newsman list-methods --search=unsubscribe
npx newsman describe subscriber.saveSubscribe   # parameters, answer, errors; add --json
```

`describe` also prints notes on how the API behaves where NewsMAN's reference is silent
or wrong. Read them: they are the traps others already hit.

The same data is available in code: `operations.ids()`, `operations.paramTypes(id)`,
`operations.requiredParams(id)`, `operations.risk(id)` from `@newsman/newsman-sdk`, and
`describeOperation(id)` (texts, examples, errors, notes) from `@newsman/newsman-sdk/reference`.
With TypeScript, the editor shows the parameters of every generated method.

The same reference as pages, one per namespace: `docs/reference/<namespace>.md` (in a project
that installed the package: `node_modules/@newsman/newsman-sdk/docs/reference/`). The guide,
one page per subject (subscribers, messages, ecommerce, webhooks, OAuth, testing...), is in
`docs/guide/`.

## Calling the API from JavaScript

```js
import { Newsman } from '@newsman/newsman-sdk'; // or: const { Newsman } = require('@newsman/newsman-sdk');

const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN); // "<user id>-<api key>"

// Generated methods: newsman.<namespace>.<method>({ parameters by their API names })
const lists = await newsman.list.all();
const id = await newsman.subscriber.saveSubscribe({
    list_id: listId,
    email: 'john@example.org',
    firstname: 'John',
    lastname: 'Doe',
    ip: '203.0.113.7', // the address of the visitor who subscribed
    props: { city: 'Cluj' },
});
const sent = await newsman.newsletter.all({ list_id: listId, status: 5, limit: 5 }); // 5: sent

// The same call by name:
const sameId = await newsman.call('subscriber.saveSubscribe', { list_id: listId, email: 'john@example.org', ip: '203.0.113.7' });
```

- Every call takes ONE object with the parameters under the names of the API (`list_id`, not
  `listId`) and returns a promise. Node 20 or above; works with `import` and with `require`.
- Answers are plain objects, arrays and scalars, as NewsMAN returns them. The answers that
  were checked against the real API have TypeScript types (`Subscriber`, `MailingList`,
  `Newsletter`, `ImportStatus`, `SendResult`, `TransactionalEvent`, ...).
- A second argument takes `{ signal, timeout }` for one call. Times are in milliseconds.
- A transactional send answers "queued", which is not "delivered". Ask
  `mailer.status(sendId, email)` (or `mailer.statusOf(sendResult)`) a moment later: it reads the
  history and gives a `SendStatus` (`state`: pending, sent, viewed, clicked, bounced, rejected,
  with `reason`).
- Every failure is a `NewsmanError`. `ApiError` carries `code` (NewsMAN's code) and
  `operation`; subclasses: `AuthenticationError`, `AccessDeniedError`, `RateLimitError`,
  `MissingParameterError`, `UnknownOperationError`, `ServerError`. No HTTP answer at all is a
  `TransportError`. `isNewsmanError(error, 'ApiError')` also works when a project ended up with
  two copies of the package, where `instanceof` does not.
- The client refuses to start in a browser: the API key would be readable by every visitor.

### Helpers worth knowing

| Job                                  | Use                                                                   |
| ------------------------------------ | --------------------------------------------------------------------- |
| Read every page of a paged operation | `for await (const item of newsman.paginate('subscriber.search', params))` |
| Import many subscribers              | `new SubscriberImporter(newsman)`: `import()`, `waitUntilDone()`      |
| Send shop orders                     | `new OrderSync(newsman)` with `createOrder({...})`                    |
| Read a `download.*` CSV              | `readCsvRows(url)`; to a file: `saveCsvFile()` from `/node`           |
| Send a transactional email           | `new TransactionalMailer(newsman, { listId })`, `send({ from, to, subject, html })` |
| Connect a customer account (OAuth)   | `new OAuthClient({ clientId, clientSecret, redirectUri })`            |
| Read the events NewsMAN posts to you | `webhookEventsFromRequest(request)`; Node's own server: `webhookEventsFromNodeRequest()` from `/node` |
| Print the tracking script on a page  | `new TrackingScript(remarketingId)` (server side)                     |
| Track from a page without reloads    | `initTracker()` from `@newsman/newsman-sdk/browser` (no API key in it) |
| Use another HTTP function            | the `fetch` option of `new Newsman(token, { fetch })`                 |
| Test code without the network        | `MockApi` from `@newsman/newsman-sdk/testing`                         |

### Sending a transactional email

```js
import { Newsman, TransactionalMailer } from '@newsman/newsman-sdk';

const mailer = new TransactionalMailer(newsman, { listId: 1000 }); // accountId: optional
const results = await mailer.send({
    from: 'news@example.org', // or { email, name }
    to: 'anna@example.org', // one or a list; { email, name, params } for merge values
    subject: 'Hello',
    html: '<p>Hello</p>', // and / or text; attachments: [{ name, content }]
});
// One result per recipient: [{ email, status: 'queued', send_id, reason }]
const status = await mailer.statusOf(results[0]); // status.state, status.reason
```

### Testing code that uses the SDK

```js
import { MockApi } from '@newsman/newsman-sdk/testing';

const api = new MockApi();
const newsman = api.client(); // a Newsman that talks to the mock, never to the network

api.reply([{ list_id: '1', list_name: 'Main', list_type: 'newsletter' }]); // the next answer
api.replyError(123, 'Invalid email address'); // then an API error (an ApiError is thrown)
api.replyCsv('email\na@example.org\n'); // a CSV answer
api.fail('ECONNREFUSED'); // a network failure (a TransportError is thrown)
api.always((request) => []); // the answer to every call that finds the queue empty
```

Answers are handed out in the order they were queued, one per HTTP call (a paged read takes
one per page), and a queued answer nobody asked for goes to the NEXT call: check `api.queued`
(how many are left) is 0 when a step is done. `api.requests` holds every request,
`api.lastRequest` the last one: `{ method, url, operation, headers, body, params }`, where
`params` is what the server would read (for a GET every value is text: `"1000"`, `"null"`).

## Traps

- **A required parameter that may be null**: `subscriber.saveSubscribe` needs `firstname`,
  `lastname` and `props` even when they are `null`. The SDK sends `null` for the ones you leave
  out (generated methods, `call()`, the command line tool and the MCP tools all do).
- **Every API error is HTTP 400** with `{"err": true, "message": ..., "code": ...}`. Branch on
  the error class or on `error.code`, never on the HTTP status.
- **Subscriber IP**: an empty value and `127.0.0.1` are refused (code 122). When the person's
  address is not known, send `0.0.0.0`.
- **Test addresses**: addresses at `example.com` are refused (code 123). Use a domain you own.
- **Text that looks like JSON**: NewsMAN decodes top-level text values once (`"1e3"` would become
  `1000`, `"null"` would become empty). The SDK protects such values by default (the
  `textProtection` setting); do not add your own escaping.
- **Rate limits**: 1000 calls a minute per account; `import.*` 30 calls an hour together;
  `segment.all` 20 a minute; `subscriber.initSubscribe` 100 an hour. For many subscribers use
  `SubscriberImporter`, never a loop of `saveSubscribe`.
- **Imports and order batches run in the background.** The call returns an id; follow it with
  `import.status` or `importer.waitUntilDone()`.
- **Paging differs per operation** (page from 0, page from 1, offset, cursor). Use
  `paginate(operation, params, { pageSize })`: it sets the paging parameters itself (a `limit`
  or `start` you pass is replaced; the page size goes in the third argument) and stops at the
  first page that comes back shorter than the page size.
- **Subscriber status when reading** (`subscriber.search`, `list.getSubscribers`): required, one
  of `subscribed`, `unsubscribed`, `bounced`, `inactivated`. There is no "all", and a misspelt
  status is silently read as `subscribed`. To read a whole list, loop over the statuses.
- **Webhook events** are `{"type": ..., "data": {"email": ...}}` inside the form field
  `newsman_events`; build test payloads in that shape.
- **To see a request without sending it**: `newsman api <operation> ... --dry-run`, or in code a
  `MockApi` and its `lastRequest`.
- **GET and POST are chosen for you** from the API description. Do not build URLs by hand.
- **Never log or print the token.** The client and its settings keep it out of `console.log()`,
  `JSON.stringify()` and the log lines.

## Safety: this acts on real people

`operations.risk(id)` gives the effect of an operation: `read`, `write`, `send` (NewsMAN
delivers email, SMS or WhatsApp messages) or `delete` (removes data, unsubscribes, anonymises,
cancels a send).

- Run a `send` or `delete` operation only when the user asked for exactly that action, on
  exactly that list. Never "to test".
- Prefer a dry run first: `newsman api <operation> ... --dry-run` prints the request and sends
  nothing.
- Never change the webhook of a list (`webhook.setListWebhook`) or the settings of an
  integration without being asked: a live shop may depend on them.

## The command line tool

```sh
npx newsman api subscriber.getByEmail --list_id=1000 --email=john@example.org
npx newsman api subscriber.search --list_id=1000 --keywords=example.org --status=subscribed --all --jsonl
npx newsman api subscriber.saveSubscribe --list_id=1000 --email=john@example.org --ip=203.0.113.10 \
    --props='{"city":"Cluj"}'
```

- Parameters are `--name=value` with the API names. `--name:json=VALUE` passes exact JSON
  (`--firstname:json=null`), `--name:file=PATH` passes the content of a file, `--data=JSON` (or
  `--data=@file`, `--data=-`) passes all parameters as one object.
- The answer is JSON on the standard output. Add `--json` to get errors as JSON on the standard
  error: `{"error": {"type", "message", "exit_code", "code", "operation"}}`.
- The token comes from `--token`, then `--profile`, then `NEWSMAN_API_TOKEN` (or
  `NEWSMAN_USER_ID` with `NEWSMAN_API_KEY`), then the saved default profile (`newsman login`).
- `--read-only` (or `NEWSMAN_READ_ONLY=1`) refuses every operation that is not a read.
- A `send` or `delete` operation needs `--yes` when no person is at the keyboard. Do not add
  `--yes` on your own initiative.

Exit codes: 0 done, 1 unexpected failure, 2 wrong command line, 3 token missing or refused,
4 NewsMAN answered with an error, 5 rate limit, 6 NewsMAN not reachable, 7 refused (read-only
mode, or not confirmed).

The tool, its options, its exit codes and its profile file are the same as in the NewsMAN PHP
SDK: what you know of one holds for the other.

## The MCP server

`newsman mcp` speaks the Model Context Protocol on the standard input and output. Example
client configuration:

```json
{
    "mcpServers": {
        "newsman": {
            "command": "npx",
            "args": ["-y", "@newsman/newsman-sdk", "mcp"],
            "env": { "NEWSMAN_API_TOKEN": "<user id>-<api key>" }
        }
    }
}
```

An MCP client starts the server with an almost empty environment: a token exported in your
shell is not seen. Give it in `"env"` as above, or save a profile once with `newsman login`
(then no token is needed in the configuration).

Tools: `newsman_list_operations`, `newsman_describe_operation`, `newsman_read`, and
`newsman_write` only when the server is started with `--allow-writes`. `newsman_write` runs a
`send` or `delete` operation only with `"confirm": true`, and has `"dry_run": true`.
`--allow='subscriber.*'` narrows the operations offered; it may be repeated. A program can run
the same server on its own streams: `McpServer` from `@newsman/newsman-sdk/mcp`.

## Changing the SDK itself

- TypeScript that Node runs as it is: no enums, no namespaces, no constructor parameter
  properties (`erasableSyntaxOnly`), imports with the `.ts` extension.
- No runtime dependencies. Do not add one.
- The core (`src/` outside `src/node.ts`, `src/cli/`, `src/mcp/`) must run on any JavaScript
  runtime with `fetch`: no `node:` imports there (the linter refuses them).
- Do not edit `src/generated/*`: it is made from the API description by `npm run generate`.
  `src/operation-notes.ts` is kept by hand: add a note there only for behaviour you checked
  against the real API (and keep it the same as the PHP SDK's `resources/operation-notes.php`).
- Before finishing: `npm run check` (generated files up to date, formatting, linter, types,
  unit tests, build, the built package run with `import` and `require`, package checks). Every
  change in behaviour comes with a test in `tests/unit/`.
