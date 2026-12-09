# Where the SDK runs

A runtime is the program that runs your JavaScript. A browser is one; on a server it is Node.js
or one of its newer rivals. This page says which runtimes the SDK runs on, and what differs
between them.

## Supported runtimes

- **Node.js 20 or newer.** The automatic checks of the SDK run its unit tests on Node 22, 24
  and 26, and run the built package on Node 20.
- **Bun and Deno.** The same checks run the built package on both: loaded with `import` and with
  `require`, a call answered by a mock, the command line tool.
- **Cloudflare Workers and similar hosts.** These run small pieces of code for each request
  ("edge" or "serverless" functions). Some are not Node, but they have `fetch`. The main part of
  the SDK is written for them: it has no dependency and uses no module of Node. The automatic
  checks of the SDK do not run on these hosts.
- **Never a browser**, except for one small part. See below.

The one thing the SDK needs from the runtime is `fetch`, the function that makes an HTTP call.
It is the `fetch` you know from the browser; Node has it built in. On a runtime without it, the
client throws an `InvalidArgumentError` when it is made, unless you give it a `fetch` of your
own.

The client names the runtime in the `User-Agent` header of its calls: `node/24.1`, `bun/1.2`,
`deno/2.1`, `cloudflare-workers`, or `js` when the runtime does not say what it is.

## import and require

A JavaScript file loads a package in one of two ways: `import` (an ES module, the syntax of the
browser) or `require` (CommonJS, the older way of Node). The SDK works with both, in every part
of the package, and has type files for both.

```js
import { Newsman } from '@newsman/newsman-sdk';

const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN);
const lists = await newsman.list.all();
```

`process.env.NEWSMAN_API_TOKEN` reads the token from an environment variable: a named value the
operating system hands to the program when it starts.

With `require`, `await` is not allowed outside a function, so the calls go inside an `async`
one:

```js
const { Newsman } = require('@newsman/newsman-sdk');

async function main() {
    const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN);
    const lists = await newsman.list.all();
    console.log(lists.length);
}

main().catch((error) => {
    console.error(error.name, error.message);
    process.exitCode = 1; // tells whoever started the program that it failed
});
```

Use one way in a project. When the same package is loaded both ways, there are two copies of it
in memory, and `error instanceof ApiError` fails for an error made by the other copy.
`isNewsmanError(error, 'ApiError')` and `error.name` work in both cases; see
[Errors](errors.md).

## The parts of the package

The package has several entry points. The main one is `@newsman/newsman-sdk`; the others are
sub-paths, a name after it: `@newsman/newsman-sdk/testing`.

| Import from                      | What is there                                       | Needs modules of Node |
| -------------------------------- | --------------------------------------------------- | --------------------- |
| `@newsman/newsman-sdk`           | The client, the helpers, the errors                 | no                    |
| `@newsman/newsman-sdk/testing`   | `MockApi`; see [Testing your code](testing.md)      | no                    |
| `@newsman/newsman-sdk/reference` | `describeOperation()`: the texts of the whole API   | no                    |
| `@newsman/newsman-sdk/mcp`       | `McpServer`; see [AI agents](ai-agents.md)          | no                    |
| `@newsman/newsman-sdk/browser`   | `initTracker()`, for pages in a browser             | no                    |
| `@newsman/newsman-sdk/node`      | Helpers that read and write files                   | yes                   |
| `@newsman/newsman-sdk/cli`       | The `newsman` command as a class; see [CLI](cli.md) | yes                   |

Node comes with modules of its own, loaded under names that start with `node:` (files on disk,
the terminal). Another runtime may not have them. So everything that needs them is kept out of
the main part: on a host that is not Node, import from the entries marked "no".

The reference is a separate entry because it carries the texts of the whole API, about half a
megabyte.

### What is in `/node`

| Function                         | What it does                                                      |
| -------------------------------- | ----------------------------------------------------------------- |
| `saveCsvFile(url, path)`         | Saves the file behind a `download.*` link to disk                 |
| `attachmentFromFile(path)`       | Reads a file from disk as an attachment of a transactional email  |
| `webhookEventsFromNodeRequest()` | Reads the webhook events from a request of Node's own HTTP server |

Bun and Deno have the modules these need.

```js
import { saveCsvFile } from '@newsman/newsman-sdk/node';

const link = await newsman.download.subscribed({ list_id: 1000 });
const bytes = await saveCsvFile(link, '/tmp/subscribed.csv'); // the size of the saved file
```

`saveCsvFile()` writes the file as a stream: piece by piece while it arrives, so a large file is
never held in memory.

Each of the three has a counterpart in the main part that runs everywhere:

- `readCsvRows(url)` reads the same download row by row, with no file.

  ```js
  import { readCsvRows } from '@newsman/newsman-sdk';

  const link = await newsman.download.subscribed({ list_id: 1000 });

  for await (const row of readCsvRows(link)) {
      console.log(row.email);
  }
  ```

- An attachment can be given as bytes (`Uint8Array`, `ArrayBuffer`), as text or already encoded
  in base64. A `Buffer`, the bytes object of Node, is accepted but never required. See
  [Messages](messages.md).
- `webhookEventsFromRequest(request)` takes a standard `Request`, the object Cloudflare Workers,
  Bun, Deno and the route handlers of Next.js hand to your code. See [Webhooks](webhooks.md).

## Never in a browser

The API key gives full access to the NewsMAN account. Code that runs in a browser is readable by
every visitor, so the key must stay on the server.

The client checks this when it is made: where it finds a browser page (`window.document`) it
throws an `InvalidArgumentError`. The setting `dangerouslyAllowBrowser: true` switches the check
off. It does not make the key any safer.

Two parts of the SDK are about the browser, and neither holds the API key:

- `initTracker()` from `@newsman/newsman-sdk/browser` runs in the browser. It is for pages that
  change without a reload (React, Vue, Svelte, Next.js, Nuxt): it loads the tracking script of
  NewsMAN and reports what the visitor does. It makes no API call; the remarketing id it takes is
  public. On the server, during server-side rendering, its functions do nothing.
- `TrackingScript` from the main part runs on the server and gives the tracking snippet as HTML,
  for pages built there.

Both are in [Ecommerce](ecommerce.md).

## Giving your own fetch

By default the client uses the global `fetch` of the runtime. It takes it once, when the client
is made. The `fetch` setting replaces it with a function of the same shape:

```js
import { Newsman } from '@newsman/newsman-sdk';

const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN, {
    fetch: (url, init) => fetch(url, init),
});
```

The function receives the URL as text and an object with `method`, `headers`, `body`, `redirect`
and `signal`, and returns a promise of a standard `Response`. [Configuration](configuration.md)
has a longer example and the rules for such a function.

What to know about `fetch` itself:

- **It has no time limit of its own.** The SDK adds one (30 seconds by default) and stops the
  call through the `signal` it passes. A function that ignores `signal` cannot be stopped.
- **It follows redirects unless told not to.** The SDK tells it not to (`redirect: 'manual'`): a
  redirect must not carry the token to another host.
- **Proxies.** The `fetch` of Node ignores the proxy variables of the environment unless Node is
  told to use them. A `fetch` of your own that goes through the proxy is the sure way.
- **A failed call says little.** `fetch` throws a bare `TypeError`, and the reason is in its
  `cause`, worded differently by each runtime. The SDK reads it to know whether anything was
  sent, because a write is tried again only when nothing was. Where it cannot tell, a write is
  not tried again.

Three helpers make HTTP calls that do not go through the client, and each takes its own `fetch`
setting: `readCsvRows()`, `saveCsvFile()` and `OAuthClient`.

## Next.js

- Make the client only in code that runs on the server.
- The calls of the SDK are ordinary `fetch` calls, made with the global `fetch` as it is when
  the client is made. The SDK passes `method`, `headers`, `body`, `redirect` and `signal`, and no
  setting about caching. To decide such a setting yourself, pass a `fetch` that adds it:

  ```js
  import { Newsman } from '@newsman/newsman-sdk';

  const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN, {
      fetch: (url, init) => fetch(url, { ...init, cache: 'no-store' }),
  });
  ```

- The client does not read the time of day while it makes a call. It measures how long a call
  took on a clock that only goes forward (`performance.now()`). This matters here: Next.js
  (seen with version 16) refuses a read of `Date.now()` while it prerenders a page, and allows
  this one.
- A route handler receives a standard `Request`: `webhookEventsFromRequest(request)` reads the
  NewsMAN webhook events from it.
- In components that run in the browser, use only `@newsman/newsman-sdk/browser`.

## Many processes

A process is one running copy of your program. A server often runs several, and serverless
hosts start many, each for a short time. Two things follow:

- `InMemoryRateLimiter` counts the calls of its own process only. Give each process a share of
  the limits (`share`, below 1), or write a limiter over a shared store. See
  [Configuration](configuration.md).
- A `download.*` link works only from the IP address that asked for it. Open it from the same
  machine that made the API call.

## TypeScript

TypeScript is JavaScript with types written next to the values. The SDK is written in it and
published as plain JavaScript plus type files, for `import` and for `require`. There is nothing
more to install: a TypeScript project gets the types of every method, parameter and error, and
an editor shows them in a plain JavaScript project too.

Next: [Coming from nzm-client](migration-from-nzm-client.md)
