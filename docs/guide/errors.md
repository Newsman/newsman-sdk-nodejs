# Errors

Every call returns a promise. When the call fails, the promise is rejected: with `await`, the
error is thrown at that line, and a `try` / `catch` around it receives it.

Every error of the SDK is a `NewsmanError` (or a class that extends it), so one check can cover
them all.

| Error                    | When                                                           | What to do                                   |
| ------------------------ | -------------------------------------------------------------- | -------------------------------------------- |
| `ApiError`               | NewsMAN answered with an error. Base class of the six below.   | Read `code` and `message`.                   |
| `AuthenticationError`    | The token is malformed, the key is wrong, or no such user.     | Check the credentials. Do not retry.         |
| `AccessDeniedError`      | The key is valid but may not call this operation.              | Use a key with the right permissions.        |
| `RateLimitError`         | A rate limit was reached.                                      | Wait and retry; see below.                   |
| `MissingParameterError`  | A required parameter was not sent (`parameter` names it).      | Fix the call.                                |
| `UnknownOperationError`  | NewsMAN does not know the operation.                           | Check the name; update the SDK.              |
| `ServerError`            | NewsMAN failed (an internal error, code 500).                  | Retry later.                                 |
| `TransportError`         | No answer arrived: DNS, connection or timeout.                 | Retry later. The call may have gone through. |
| `InvalidResponseError`   | The answer is not one the API documents.                       | Retry later; report it if it persists.       |
| `InvalidArgumentError`   | The SDK refused a value before sending anything.               | Fix the call.                                |
| `OAuthError`             | The OAuth flow failed; see [OAuth](oauth.md).                  | Read `error`.                                |
| `ImportInterruptedError` | An import stopped part-way; see [Subscribers](subscribers.md). | Keep `importIds`; resend the rest only.      |

```js
import { ApiError, NewsmanError, RateLimitError } from '@newsman/newsman-sdk';

try {
    await newsman.subscriber.saveSubscribe({
        list_id: 1000,
        email: 'john@example.org',
        ip: '203.0.113.10',
    });
} catch (error) {
    if (error instanceof RateLimitError) {
        // try again in a minute
    } else if (error instanceof ApiError) {
        console.warn('NewsMAN refused the subscription', {
            code: error.code, // NewsMAN's error code
            operation: error.operation, // "subscriber.saveSubscribe"
            message: error.message,
        });
    } else if (error instanceof NewsmanError) {
        // No usable answer: queue the subscription and try later
    } else {
        throw error; // not from the SDK: a bug somewhere else
    }
}
```

Check the specific classes first: a `RateLimitError` is also an `ApiError`, and both are a
`NewsmanError`.

## What an error carries

Every error has `message` and `name` (the name of its class, for example `"RateLimitError"`).

| Error                    | Fields                                                                        |
| ------------------------ | ----------------------------------------------------------------------------- |
| `ApiError` and the six   | `code` (NewsMAN's code), `operation`, `status` (the HTTP status)              |
| `RateLimitError`         | also `isMethodLimit`, `isClientSide`                                          |
| `MissingParameterError`  | also `parameter`: the missing name, or `null` when the message does not say   |
| `TransportError`         | `code`, `timedOut`, `connectionFailed`, `cause`                               |
| `InvalidResponseError`   | `operation`, `status`, `bodyExcerpt` (the first 500 characters of the answer) |
| `OAuthError`             | `error`, `errorDescription`, `isDeclinedByUser`                               |
| `ImportInterruptedError` | `importIds`, `subscribersSent`, `cause`                                       |

A `TransportError` says what it knows about the failure:

- `timedOut` is true when the SDK stopped the call because it took longer than the timeout.
- `connectionFailed` is true when the connection could not be made at all, so nothing was sent.
  When it is false the request may have reached NewsMAN: a write may have been done.
- `code` is the reason as the runtime names it (`"ECONNREFUSED"`, `"ENOTFOUND"`,
  `"UND_ERR_SOCKET"`), `"TIMEOUT"` for the timeout of the SDK, or an empty text when the runtime
  gives no name. `cause` is the error the runtime threw.

```js
import { TransportError } from '@newsman/newsman-sdk';

try {
    await newsman.list.all();
} catch (error) {
    if (error instanceof TransportError) {
        console.error(error.message, error.code, error.timedOut, error.connectionFailed);
    } else {
        throw error;
    }
}
```

## Error codes

NewsMAN answers every error with HTTP status 400 and a code of its own, so branch on the error
class or on `error.code`, not on the HTTP status. The codes of an operation are listed in the
description your editor shows for its method, in [the reference](../reference/README.md), by
`npx newsman describe <operation>`, and in code by `describeOperation(operation).errors` from
`@newsman/newsman-sdk/reference`.

```js
import { ApiError } from '@newsman/newsman-sdk';

try {
    await newsman.subscriber.saveSubscribe({
        list_id: 1000,
        email: 'john@example.org',
        ip: '203.0.113.10',
    });
} catch (error) {
    if (error instanceof ApiError && error.code === 123) {
        // 123 on this operation: an email address NewsMAN does not accept
    } else {
        throw error;
    }
}
```

The same number can mean different things in different operations (403, 404 and 501 are used
both for general errors and for errors of one operation). Read the code together with the
operation. The SDK tells the general ones apart for you: a general error becomes one of the
specific classes above, anything else stays an `ApiError`.

The codes that mean the same on every operation are in `ApiErrorCode`: `RATE_LIMIT` (15),
`INVALID_AUTHORIZATION_HEADER` (21), `FORBIDDEN` (403), `NOT_FOUND` (404), `MISSING_PARAM` (407),
`INTERNAL_ERROR` (500), `NO_SUCH_USER` (501).

## Rate limits

NewsMAN answers a call past a limit with error code 15. After the account-wide limit is hit,
NewsMAN refuses the account for the next 60 seconds.

The SDK does not repeat such a call by itself. Either catch the `RateLimitError` and try later,
or let the SDK wait for the account limit to clear with the `waitOnRateLimit` setting (it waits
about a minute, once), or stay under the limits with a rate limiter. Both are in
[Configuration](configuration.md).

`isMethodLimit` is true when NewsMAN says the limit of one operation was reached (for example
`import.*`), false for the limit of the whole account. `isClientSide` is true when the SDK's own
rate limiter refused the call because the wait would have been too long; nothing was sent in
that case.

## A call you stopped yourself

When you pass a `signal` to a call and abort it, the call fails with the reason of the signal,
not with an error of the SDK. Unless you gave a reason of your own, that is the standard
`AbortError` of JavaScript, the one an aborted `fetch` gives in a browser. Ask the signal to tell
the two cases apart:

```js
const controller = new AbortController();
setTimeout(() => controller.abort(), 2000);

try {
    await newsman.list.all({}, { signal: controller.signal });
} catch (error) {
    if (controller.signal.aborted) {
        // stopped by you: nothing to report
    } else {
        throw error;
    }
}
```

The timeout of the SDK is different: it gives a `TransportError` with `timedOut`.

## Two copies of the package

`instanceof` compares with one exact class. A project can end up with two copies of the SDK
loaded (one through `import`, one through `require`), and then an error made by one copy is not
an `instanceof` the class of the other. `isNewsmanError()` works in both cases. With a class
name, it is true for that class and for the classes that extend it.

```js
import { isNewsmanError } from '@newsman/newsman-sdk';

try {
    await newsman.list.all();
} catch (error) {
    if (isNewsmanError(error, 'RateLimitError')) {
        // try again in a minute
    } else if (isNewsmanError(error, 'ApiError')) {
        console.warn(error.name, error.message);
    } else if (isNewsmanError(error)) {
        // any other error of the SDK
    } else {
        throw error;
    }
}
```

Every error also has `kinds`: the names of its class and of the classes it extends, most
specific first (`['RateLimitError', 'ApiError', 'NewsmanError']`).

## Never break the page

A subscription form, a checkout or an account page must keep working when NewsMAN does not
answer. Catch `NewsmanError` around calls made while a page is built, log, and carry on. For
anything that can wait, call NewsMAN from a queue or a scheduled job.

```js
import { NewsmanError } from '@newsman/newsman-sdk';

async function subscribeQuietly(email, ip) {
    try {
        await newsman.subscriber.saveSubscribe({ list_id: 1000, email, ip });
    } catch (error) {
        if (!(error instanceof NewsmanError)) {
            throw error;
        }
        console.error('NewsMAN subscription failed:', error.name, error.message);
    }
}

await subscribeQuietly('john@example.org', '203.0.113.10');
```

Do not leave a call without `await` and without a `catch`: in Node, a rejected promise that
nothing handles stops the whole program by default.

Next: [Subscribers](subscribers.md)
