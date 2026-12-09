# Testing your code

Code that calls NewsMAN should be tested without the network. The package ships a stand-in for
the API: `MockApi` answers from a queue and records what was sent. Nothing leaves the computer.

```js
import assert from 'node:assert/strict';
import { MockApi } from '@newsman/newsman-sdk/testing';

// Your code. It receives the client, so a test can hand it another one.
async function signUp(newsman, email) {
    return newsman.subscriber.saveSubscribe({ list_id: 1000, email, ip: '0.0.0.0' });
}

const api = new MockApi();
const newsman = api.client(); // a Newsman that talks to the mock, never to the network

api.reply(98765); // what the next call returns

assert.equal(await signUp(newsman, 'john@example.org'), 98765);

const request = api.lastRequest;
assert.equal(request.method, 'POST');
assert.equal(request.operation, 'subscriber.saveSubscribe');
assert.equal(request.params.email, 'john@example.org');
assert.equal(api.queued, 0); // every prepared answer was used
```

`node:assert/strict` is the checking function that comes with Node: `assert.equal(a, b)` throws
when the two differ. The example runs as it is (`node signup.test.mjs`); the same lines fit
inside the tests of any test runner (Vitest, Jest, the `node --test` of Node itself).

`api.client()` gives a real `Newsman` client with a test token. Only its `fetch` is replaced, so
everything else of the SDK runs as in production: the parameters are checked and encoded, the
answers decoded, the errors built, the calls retried. It takes the same settings as
`new Newsman()`: `api.client({ maxRetries: 0 })`.

## Preparing answers

| Method                            | The next call...                                               |
| --------------------------------- | -------------------------------------------------------------- |
| `reply(result)`                   | returns `result`                                               |
| `replyError(code, message)`       | throws the error NewsMAN's error code maps to                  |
| `fail(code)`                      | throws a `TransportError` (no answer arrived)                  |
| `replyCsv(text)`                  | returns this CSV text (for the `...Csv` methods and `callCsv`) |
| `replyRaw(status, body, headers)` | gets this exact HTTP response                                  |
| `replyWith((request) => result)`  | returns what the function works out from the request           |

`always((request) => result)` is not queued: its function answers every call that finds the
queue empty.

Each method returns the mock itself, so they can be chained: `api.reply([]).reply(3)`.

- Answers are handed out in the order they were queued, one per HTTP call. A paged read takes
  one per page, and a call that is retried takes one per try.
- An answer nobody asked for stays in the queue and goes to the NEXT call. `api.queued` says how
  many are left: check it is 0 when a step is done.
- A call that finds the queue empty, with no `always()` function set, fails with a
  `TransportError` whose message says "MockApi has no queued response left". So a test cannot
  reach the network by accident.

`always()` suits code that makes many calls in an order the test does not care about:

```js
import assert from 'node:assert/strict';
import { MockApi } from '@newsman/newsman-sdk/testing';

const api = new MockApi();
api.always((request) => (request.operation === 'list.count' ? 42 : []));

const newsman = api.client();

assert.equal(await newsman.list.count({ list_id: 1000 }), 42);
assert.deepEqual(await newsman.list.all(), []);
```

## What was sent

`api.requests` holds every request, oldest first; `api.lastRequest` is the last one (`undefined`
when nothing was sent). A request has:

| Field       | What it holds                                                      |
| ----------- | ------------------------------------------------------------------ |
| `method`    | `"GET"` or `"POST"`                                                |
| `url`       | the whole URL, with the query string of a GET                      |
| `operation` | the operation id worked out from the URL, for example `"list.all"` |
| `headers`   | header name in lower case => value                                 |
| `body`      | the JSON text of a POST; `undefined` for a GET                     |
| `params`    | the parameters as the server would read them                       |

Three things to know about `params`:

- For a POST it is the decoded JSON body, so a number is a number. For a GET it is the query
  string, where every value is text: `"1000"`, not `1000`, and `"null"` for a `null`.
- Parameters NewsMAN requires but accepts empty are there as `null` even when your code left them
  out (`firstname`, `lastname` and `props` of `subscriber.saveSubscribe`).
- A text that looks like a number, `true`, `false` or `null` shows inside double quotes: the
  first name `1e3` is recorded as `"1e3"` with the quotes in the text. That is the text protection
  of the SDK at work; see [Configuration](configuration.md).

```js
import assert from 'node:assert/strict';
import { MockApi } from '@newsman/newsman-sdk/testing';

const api = new MockApi();
const newsman = api.client();

api.reply(3);
await newsman.list.count({ list_id: 1000 });

assert.equal(api.lastRequest.method, 'GET');
assert.equal(api.lastRequest.url, 'https://api.newsman.app/v2/list/count?list_id=1000');
assert.deepEqual(api.lastRequest.params, { list_id: '1000' });
assert.equal(api.lastRequest.headers.authorization, 'Bearer 1-testkey'); // the test token
```

## Failures

```js
import assert from 'node:assert/strict';
import { RateLimitError, TransportError } from '@newsman/newsman-sdk';
import { MockApi } from '@newsman/newsman-sdk/testing';

const api = new MockApi();
const newsman = api.client({ maxRetries: 0 });

api.replyError(15, 'Too many requests');
await assert.rejects(newsman.list.all(), RateLimitError);

api.fail();
await assert.rejects(newsman.list.all(), TransportError);
```

`replyError()` answers the way NewsMAN does: HTTP 400 with the code and the message. The SDK
then throws the same error class as in production (see [Errors](errors.md)).

`fail()` takes the reason as Node names it. It decides whether a write is tried again:

- `fail()` or `fail('UND_ERR_SOCKET')`: the connection broke after the request left. A read is
  retried, a write is not.
- `fail('ECONNREFUSED')` or `fail('ENOTFOUND')`: the connection was never made, nothing was sent.
  Reads and writes are both retried.

By default a read that got no answer or the internal error of NewsMAN (code 500) is retried
twice, and each retry takes one more queued answer. An error NewsMAN answers with - a rate limit
included - is not retried. In tests either queue the answers of the retries too, or switch
retries off with `api.client({ maxRetries: 0 })`.

```js
import assert from 'node:assert/strict';
import { MockApi } from '@newsman/newsman-sdk/testing';

const api = new MockApi();
const newsman = api.client();

api.fail()
    .fail()
    .reply([{ list_id: '1', list_name: 'Main', list_type: 'newsletter' }]);

const lists = await newsman.list.all(); // two failures, then the answer

assert.equal(lists.length, 1);
assert.equal(api.requests.length, 3);
```

The client of `api.client()` does not wait between retries, so such a test is fast.

## Paged reads

`paginate()` makes one call per page: queue one answer per page. The loop ends at the first page
shorter than the page size.

```js
import assert from 'node:assert/strict';
import { MockApi } from '@newsman/newsman-sdk/testing';

const api = new MockApi();
const newsman = api.client();

api.reply([{ email: 'a@example.org' }, { email: 'b@example.org' }]); // a full page
api.reply([{ email: 'c@example.org' }]); // a shorter one: the last

const emails = [];
for await (const subscriber of newsman.paginate(
    'subscriber.search',
    { list_id: 1000, keywords: '', status: 'subscribed' },
    { pageSize: 2 },
)) {
    emails.push(subscriber.email);
}

assert.deepEqual(emails, ['a@example.org', 'b@example.org', 'c@example.org']);
assert.equal(api.requests.length, 2);
```

## A client you build yourself

When your code makes its own client, give it the mock as its `fetch`:

```js
import { Newsman } from '@newsman/newsman-sdk';
import { MockApi } from '@newsman/newsman-sdk/testing';

const api = new MockApi();
const newsman = new Newsman('1-testkey', { fetch: api.fetch, maxRetries: 0 });
```

Such a client waits between retries as in production (half a second, then a second). Switch the
retries off as above, or set `retryDelay: 0`.

A client takes its `fetch` when it is made. Replacing the global `fetch` afterwards does not
change a client that already exists, so pass the mock in, as above.

## Tests that imitate a browser

The client refuses to start where it finds a browser page (`window.document`). A test
environment that imitates a browser inside Node defines one, so the client refuses there too,
the one of `api.client()` included. For such tests only:
`api.client({ dangerouslyAllowBrowser: true })`.

## A dry run on the command line

The command line tool can show a request without sending it:

```sh
npx newsman api subscriber.getByEmail --list_id=1000 --email=john@example.org --dry-run
```

It prints the request the SDK would send (HTTP method, URL, body) and sends nothing. It is a
quick way to see what a call looks like. See [The command line tool](cli.md).

Next: [Runtimes](runtimes.md)
