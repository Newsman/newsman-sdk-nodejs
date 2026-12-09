# Configuration

The settings of a client are given when it is made, in an object after the token. Only the token
is needed; every setting has a default.

```js
import { Newsman } from '@newsman/newsman-sdk';

const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN, {
    timeout: 15000,
    maxRetries: 3,
    userAgentSuffix: 'my-app/2.1',
});

console.log(newsman.config.timeout); // 15000
```

`process.env.NEWSMAN_API_TOKEN` reads the token from an environment variable: a named value the
operating system hands to the program when it starts.

The token can also sit in the same object, as `token`, or as `userId` and `apiKey`:

```js
import { Newsman } from '@newsman/newsman-sdk';

const newsman = new Newsman({ token: process.env.NEWSMAN_API_TOKEN, timeout: 15000 });
```

| Setting                   | Default                       | What it does                                            |
| ------------------------- | ----------------------------- | ------------------------------------------------------- |
| `endpoint`                | `https://api.newsman.app/v2/` | The API base URL (below).                               |
| `timeout`                 | 30000                         | The longest one HTTP call may take.                     |
| `maxRetries`              | 2                             | How many times a failed call is tried again. 0: never.  |
| `retryDelay`              | 500                           | The wait before the first retry; it doubles after each. |
| `waitOnRateLimit`         | false                         | On the account-wide rate limit, wait and try once more. |
| `rateLimiter`             | none                          | Stay under the rate limits on your side (below).        |
| `textProtection`          | true                          | Keep text values that look like JSON as text (below).   |
| `userAgentSuffix`         | none                          | Adds the name of your application to the User-Agent.    |
| `fetch`                   | the `fetch` of the runtime    | The function that makes the HTTP calls (below).         |
| `logger`                  | none                          | Receives a line about every call, retry and failure.    |
| `dangerouslyAllowBrowser` | false                         | Lets the client start in a browser. Do not; see below.  |

All times are in milliseconds: 30000 is 30 seconds.

The client checks the settings when it is made and throws an `InvalidArgumentError` for a value
it cannot use (a timeout of zero, a negative number of retries, an endpoint that is not https).

`newsman.config` holds the checked settings. It is read-only: to change a setting, make a new
client. The token is not shown when it is printed.

## Settings for one call

Every method takes a second argument with settings for that call only.

```js
const controller = new AbortController();
setTimeout(() => controller.abort(), 2000);

const count = await newsman.list.count(
    { list_id: 1000 },
    { timeout: 5000, signal: controller.signal },
);
```

- `timeout` replaces the timeout of the client for this call.
- `signal` stops the call from outside. An `AbortSignal` is the standard JavaScript object for
  that, the one the `fetch` of a browser takes: you make an `AbortController`, pass its `signal`,
  and call `abort()` when the answer is no longer wanted (the visitor went away). The call then
  fails with the reason of the signal, and a wait between two retries ends at once. See
  [Errors](errors.md).

`newsman.call()` and `newsman.paginate()` take the same settings as their third argument.

## Timeout

`fetch` has no time limit of its own, so the SDK sets one: 30 seconds unless you say otherwise.
The time covers one HTTP call, from sending the request to reading the whole answer. There is no
separate limit for making the connection. A call that is tried again gets the full time again.

A call that runs out of time fails with a `TransportError` whose `timedOut` is true.

## Retries

A call is tried again only when doing so cannot repeat an action:

- an operation that **reads** (one NewsMAN documents as GET) is retried after a network failure,
  a timeout, the internal error of NewsMAN (code 500) or an HTTP answer of 500 and above that is
  not a NewsMAN error;
- an operation that **writes** is retried only when the connection could not be made at all (the
  host was not found or refused the connection), so NewsMAN cannot have received it. Where the
  runtime does not say why a call failed, a write is not retried.

Any other error NewsMAN answers with (a wrong parameter, a missing subscriber) is never retried.

The wait before the first retry is `retryDelay`; it doubles with each retry, and up to a quarter
is added by chance, so that many clients do not all come back in the same instant.

## Rate limits

NewsMAN allows 1000 calls a minute per account, and less for a few operations (`import.*`: 30
an hour together; `segment.all`: 20 a minute; `subscriber.initSubscribe`: 100 an hour). Past a
limit the call fails with a `RateLimitError`. Such a call is not retried.

With `waitOnRateLimit: true` the client waits about a minute when the account-wide limit is hit,
then tries once more. It is meant for scripts and background jobs, not for code that answers a
web request. The limit of one operation is never waited for.

For a long-running job, let the SDK pace the calls so the limit is never reached:

```js
import { InMemoryRateLimiter, Newsman } from '@newsman/newsman-sdk';

const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN, {
    rateLimiter: new InMemoryRateLimiter(),
});
```

The limiter knows the limits above and waits before a call that would pass one of them. Its
settings:

- `share` (default 1): the part of every limit this process may use. The limiter counts the calls
  of the current process only. A process is one running copy of your program; a server often runs
  several, and serverless hosts start many. When several share the account, give each a share:
  `new InMemoryRateLimiter({ share: 0.25 })` uses a quarter of every limit.
- `maxWait` (default 120000, two minutes): the longest it waits before one call. When the wait
  would be longer, the call fails with a `RateLimitError` whose `isClientSide` is true, and
  nothing is sent. The hourly limit of `import.*` can ask for such a wait.

For a limit shared through Redis or a database, write a limiter of your own. It is an object with
one method, `acquire(operation)`, called before every HTTP call, retries included. It returns
(or its promise resolves) when the call may go, and may wait first.

```js
import { Newsman, operations } from '@newsman/newsman-sdk';

const limiter = {
    async acquire(operation) {
        const limit = operations.rateLimit(operation); // { bucket, calls, seconds }, or null
        // Ask the shared store here, and wait until the call fits the limit.
    },
};

const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN, { rateLimiter: limiter });
```

`operations.rateLimit(operation)` gives the limit a call counts against. Operations that share a
limit have the same `bucket`. It gives `null` for the few operations that count against none.

## Logging

The logger is a function. Give it any shape of output you like: the console, or the logging
library of your application.

```js
import { Newsman } from '@newsman/newsman-sdk';

const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN, {
    logger: (level, message, context) => console[level](message, context),
});
```

`level` is one of `debug`, `info`, `warn`, `error`:

| Level   | When                                                           |
| ------- | -------------------------------------------------------------- |
| `debug` | A call succeeded.                                              |
| `info`  | A call is about to be tried again.                             |
| `warn`  | NewsMAN answered with an error.                                |
| `error` | No answer arrived, or the answer is not one the API documents. |

`context` is an object with the operation, and where known the HTTP method (`http_method`), the
HTTP status (`http_status`), the duration in milliseconds (`duration_ms`), the error code of
NewsMAN (`error_code`) and the error message (`error`). The line about a retry has the wait
(`delay_ms`) and the number of the retry (`retry`).

The token, the parameters and the answers are never logged. One thing to know: the error message
of NewsMAN is logged, and NewsMAN may quote in it a value you sent (an email address it refused).

A logger that throws does not break the call.

## Your own fetch

The SDK makes its HTTP calls with `fetch`, the function a browser has too; Node, Bun, Deno and
Cloudflare Workers have it built in. To send the calls another way (through a proxy, with your
own measuring, to a recording in tests) pass a function with the same shape:

```js
import { Newsman } from '@newsman/newsman-sdk';

const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN, {
    fetch: async (url, init) => {
        const startedAt = performance.now();
        const response = await fetch(url, init);
        const took = Math.round(performance.now() - startedAt);
        console.log(init.method, new URL(url).pathname, response.status, `${took} ms`);

        return response;
    },
});
```

- `url` is a text. `init` holds `method`, `headers`, `body` (a JSON text, for a POST), `redirect`
  and `signal`.
- Pass `init` on as it is. Its `signal` is how the timeout and your own `signal` stop the call,
  and its `redirect: 'manual'` keeps a redirect from being followed: NewsMAN never redirects, and
  a followed redirect could hand the token to another host.
- The token is in the `Authorization` header. Do not log `init.headers`.
- What your function throws becomes a `TransportError`.

More about `fetch`, proxies and the places the SDK runs in: [Runtimes](runtimes.md). For tests
there is a ready-made one: [Testing your code](testing.md).

## Endpoint

`endpoint` is the base URL of the API. Leave it alone unless NewsMAN gave you another one, for
example the `api_endpoint` value an OAuth exchange returns; see [OAuth](oauth.md).

It must be an https URL without a user name, a password, a query string or a fragment. Plain
http is accepted only for the computer itself (`localhost`, `127.0.0.1`, `[::1]`), because the
token would travel unencrypted.

## Several accounts

A client is made for one account and cannot change it. For several NewsMAN accounts (a shop
platform that runs several stores, each with its own account) make one client per account and
keep them, for example in a `Map` keyed by the store.

## Text protection

NewsMAN reads a text parameter as JSON when it can: the text `1e3` would be saved as `1000`, and
the text `null` as nothing. So that what you send is what is saved, the SDK sends such values in
a form that survives that step, for the parameters the API types as text only. You do not need
to do anything, and you must not add your own escaping. Switch it off with
`textProtection: false` only if you rely on the API's own behaviour.

## Never in a browser

The API key gives full access to the account, and code that runs in a browser is readable by
every visitor. The client looks for a browser page when it is made and throws an
`InvalidArgumentError` there. `dangerouslyAllowBrowser: true` switches the check off; it does not
make the key any safer. See [Runtimes](runtimes.md).

Next: [Errors](errors.md)
