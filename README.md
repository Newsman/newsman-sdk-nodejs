# NewsMAN SDK for JavaScript and Node.js

A JavaScript / TypeScript library for the [NewsMAN API V2](https://api.newsman.app/docs/en):
email, SMS and WhatsApp marketing - lists, subscribers, segments, newsletters, transactional
messages, imports, ecommerce remarketing and webhooks.

- One method per API operation (212 of them), with types: the editor completes the names and
  shows the parameters.
- No dependencies. It uses the `fetch` that Node, Bun, Deno and Cloudflare Workers already have.
- Works with `import` and with `require`.
- Node.js 20 or newer.

> Version 1.0.0. Not published on npm yet.

## Install

```sh
npm install @newsman/newsman-sdk
```

## First call

The token is on the NewsMAN account page, under API: the user id and the API key joined by a
dash.

```js
import { Newsman } from '@newsman/newsman-sdk';

const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN);

const lists = await newsman.list.all();

await newsman.subscriber.saveSubscribe({
    list_id: lists[0].list_id,
    email: 'ana@example.org',
    firstname: 'Ana',
    ip: '0.0.0.0',
});
```

With `require`:

```js
const { Newsman } = require('@newsman/newsman-sdk');
```

Every call is `newsman.<namespace>.<method>({ parameters })`, with the parameter names of the
NewsMAN documentation. An operation can also be called by its id:

```js
const count = await newsman.call('list.count', { list_id: 1000 });
```

## Paged operations

```js
for await (const subscriber of newsman.paginate('subscriber.search', {
    list_id: 1000,
    keywords: '',
    status: 'subscribed',
})) {
    console.log(subscriber.email);
}
```

## Errors

```js
import { ApiError, RateLimitError, TransportError } from '@newsman/newsman-sdk';

try {
    await newsman.subscriber.getByEmail({ list_id: 1000, email: 'nobody@example.org' });
} catch (error) {
    if (error instanceof RateLimitError) {
        // Too many calls: try again in a minute.
    } else if (error instanceof ApiError) {
        console.log(error.code, error.message, error.operation);
    } else if (error instanceof TransportError) {
        // No answer: network, DNS, timeout.
    } else {
        throw error;
    }
}
```

## Settings

```js
import { Newsman } from '@newsman/newsman-sdk';

const newsman = new Newsman(token, {
    timeout: 10_000, // milliseconds for one HTTP call (default 30000)
    maxRetries: 2, // safe calls are tried again (default 2)
    userAgentSuffix: 'MyShop/2.1',
    logger: (level, message, context) => console[level](message, context),
});
```

## Never in a browser

The API key gives full access to the account. Code that runs in a browser is readable by every
visitor, so the client refuses to start there. Call the API from your server.

## Tests of your own code

```js
import { MockApi } from '@newsman/newsman-sdk/testing';

const api = new MockApi();
api.reply([{ list_id: '1', list_name: 'Main', list_type: 'newsletter' }]);

const lists = await api.client().list.all();
// api.lastRequest.operation === 'list.all'
```

## Command line tool

The package installs a `newsman` command (the same commands, options and exit codes as the
tool of the PHP SDK, and the same profile file, so a login made with one works in the other):

```sh
npx newsman help
npx newsman login                      # checks a token and saves it as a profile on this computer
npx newsman lists
npx newsman list-methods subscriber    # the operations of a namespace
npx newsman describe subscriber.saveSubscribe
npx newsman api subscriber.getByEmail --list_id=1000 --email=john@example.org
npx newsman api subscriber.search --list_id=1000 --keywords= --status=subscribed --all --jsonl
npx newsman import 1000 people.csv --wait
```

It reads the token from `NEWSMAN_API_TOKEN` or from a saved profile. `--read-only` refuses
every change, `--dry-run` shows the request and sends nothing, and an operation that sends
messages or deletes asks first (or needs `--yes`). The exit code says how a command ended:
0 done, 1 unexpected failure, 2 wrong command line, 3 token missing or refused, 4 NewsMAN
answered with an error, 5 rate limit, 6 NewsMAN not reachable, 7 refused.

## Documentation

- [The guide](docs/README.md): subscribers, messages, ecommerce, webhooks, OAuth, the command
  line tool, AI agents, testing, runtimes.
- [The reference](docs/reference/README.md): one page per API namespace, every operation with
  its call, parameters, answer and errors.
- [Notes for AI agents](AGENTS.md) that write code against the SDK.

Both the guide and the reference are in the installed package too
(`node_modules/@newsman/newsman-sdk/docs`).

## Versions

The package follows [Semantic Versioning](https://semver.org). What counts as its public
interface: everything exported from `@newsman/newsman-sdk` and its sub-paths (`/node`,
`/browser`, `/testing`, `/reference`, `/mcp`, `/cli`) except what is marked `@internal`; the
commands, options and exit codes of the `newsman` tool; the names and inputs of the MCP tools.
The first release is 1.0.0; the [changelog](CHANGELOG.md) says what each version changes.

The methods under `newsman.<namespace>` are generated from NewsMAN's API description. When
NewsMAN adds an optional parameter, a field appears in a parameter type; when it adds an
operation, a method appears.

Security: see [SECURITY.md](SECURITY.md).

## License

MIT
