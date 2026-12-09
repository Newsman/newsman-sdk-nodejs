# Getting started

## Requirements

Node.js 20 or newer. Node.js is the program that runs JavaScript outside a browser: on a server
or in a terminal. The SDK also runs on Bun, Deno and Cloudflare Workers; see
[Runtimes](runtimes.md).

The SDK has no dependencies: installing it brings in no other package.

## Install

```sh
npm install @newsman/newsman-sdk
```

npm is the package manager that comes with Node.js. The command downloads the package into the
`node_modules` folder of your project and writes its name in `package.json`, the file that lists
what the project needs.

## Loading the SDK

A JavaScript file loads a package in one of two ways. The SDK works with both.

- `import` (an ES module, the same syntax as in a browser). Node reads a file this way when its
  name ends in `.mjs`, or when the `package.json` of the project has `"type": "module"`.
- `require` (CommonJS, the older way of Node). Node reads a file this way when its name ends in
  `.cjs`, and by default in a project without `"type": "module"`.

```js
import { Newsman } from '@newsman/newsman-sdk';
```

```js
const { Newsman } = require('@newsman/newsman-sdk');
```

The examples of this guide use `import`, and `await` outside a function, which only an ES module
allows. With `require`, put the calls in an `async` function.

## Credentials

Every call is made for one NewsMAN account. You need its **user id** and an **API key**; both
are in the NewsMAN account under Account > API. Together they form the token the API expects:
the user id, a dash, the API key.

```js
import { Newsman } from '@newsman/newsman-sdk';

// The token:
const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN);

// Or the two parts:
const sameAccount = new Newsman({
    userId: process.env.NEWSMAN_USER_ID,
    apiKey: process.env.NEWSMAN_API_KEY,
});
```

Keep the key out of the code. The examples read it from an environment variable: a named value
the operating system hands to a program when it starts. Node gives them in `process.env`. On
Linux and macOS you can set one for a single run, in the terminal:

```sh
NEWSMAN_API_TOKEN="<user id>-<api key>" node first.mjs
```

When the token is missing, or is not the numeric user id, a dash and the key, `new Newsman()`
throws an `InvalidArgumentError` at once, before any call.

The SDK does not print the key: `console.log(newsman)` and `JSON.stringify(newsman)` show
`<user id>-***` in its place, and the log lines of the SDK never hold it.

The key gives full access to the account, so the client refuses to start in a browser, where
every visitor could read it. Call the API from your server.

## The first call

```js
import { Newsman } from '@newsman/newsman-sdk';

const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN);

const lists = await newsman.list.all();

for (const list of lists) {
    console.log(list.list_id, list.list_name, list.list_type);
}
```

Save it as `first.mjs` and run it with the command above.

Most operations work on a list, so the list id from this answer is what you pass next. For
example this gives the number of subscribers on one:

```js
const count = await newsman.list.count({ list_id: 1000 });
```

## How calls look

The API has 212 operations in 17 namespaces; an operation is named `namespace.method`, for
example `subscriber.saveSubscribe`. Each one is a method of the client:
`newsman.<namespace>.<method>({ parameters })`.

```js
const subscriberId = await newsman.subscriber.saveSubscribe({
    list_id: 1000,
    email: 'john@example.org',
    firstname: 'John', // may be left out
    lastname: 'Doe', // may be left out
    ip: '203.0.113.10', // the IP address the person subscribed from
    props: { city: 'Cluj' }, // properties, may be left out
});
```

- **Parameters** go in ONE object, under the names of the NewsMAN documentation (`list_id`, not
  `listId`). Required and optional parameters sit side by side:

  ```js
  const sent = await newsman.newsletter.all({ list_id: 1000, status: 5, limit: 5 }); // 5: sent
  ```

- **A parameter with the value `null` is sent. One with the value `undefined` is not.** NewsMAN
  requires a few parameters even when they are empty (`firstname`, `lastname` and `props` of
  `subscriber.saveSubscribe`): when you leave such a parameter out, the SDK sends it as `null`.
- **Every call returns a promise**: write `await` in front of it, and the code continues when the
  answer has arrived.
- **A second argument** holds settings for this one call: `{ timeout, signal }`. See
  [Configuration](configuration.md).

  ```js
  const lists = await newsman.list.all({}, { timeout: 5000 }); // 5 seconds for this call
  ```

- **GET or POST** is chosen by the SDK, as NewsMAN documents the operation. Do not build URLs
  by hand.
- **Answers** are plain objects, arrays, numbers and texts, as NewsMAN returns them.

### Answers with types

The SDK is written in TypeScript: JavaScript with types written next to the values. You do not
need TypeScript to use it, but an editor that understands types (VS Code, WebStorm) completes
the method names, shows the parameters of each method and the fields of the answers below.

| Type                     | The answer of                                                    |
| ------------------------ | ---------------------------------------------------------------- |
| `MailingList`            | an item of `list.all`                                            |
| `Subscriber`             | `subscriber.get`, `getByEmail`, an item of `getSubscribersBatch` |
| `SubscriberSearchResult` | an item of `subscriber.search`                                   |
| `SubscriberEvent`        | an entry of `subscriber.history`                                 |
| `Segment`                | an item of `segment.all`                                         |
| `Newsletter`             | an item of `newsletter.all`, with its figures                    |
| `ImportStatus`           | `import.status`                                                  |
| `SendResult`             | an item of the answer to a transactional send                    |
| `TransactionalEvent`     | an entry of `transactional.emailHistory` / `accountHistory`      |

These are descriptions of plain data, not classes: there is nothing to build and no getters.
An answer can carry more fields than its type lists, because NewsMAN adds fields over time. The
other operations answer with what the API description says (an array, an object, a number).

The fixed words of the API are exported as constants, so they need not be typed by hand:
`SubscriberStatus`, `ListType`, `ImportState`, `NewsletterStatus`, `TransactionalAction`.

```js
import { NewsletterStatus } from '@newsman/newsman-sdk';

const sent = await newsman.newsletter.all({
    list_id: 1000,
    status: NewsletterStatus.SENT,
    limit: 5,
});

for (const newsletter of sent) {
    console.log(newsletter.subject, newsletter.stats?.unique_views, newsletter.stats?.total_sent);
}
```

NewsMAN names the fields of a subscriber differently from one operation to the next
(`subscriber_id` or `abonat_id`, `status` or `subscription_status`). `normalizeSubscriber(answer)`
reads all of them into one shape.

### A call by name

The same call can be made by name, which is handy when the operation comes from configuration:

```js
const subscriber = await newsman.call('subscriber.getByEmail', {
    list_id: 1000,
    email: 'john@example.org',
});
```

`call()` also sends an operation this version of the SDK does not know yet; it goes as POST.

### Answers as CSV

Three operations can answer with a CSV text in place of JSON. Each has a second method whose
name ends in `Csv`: `newsman.automation.statsCsv()`, `newsman.list.subscribersEvolutionCsv()`
and `newsman.newsletter.allCsv()`. By name it is `newsman.callCsv(operation, params)`.

```js
const csv = await newsman.newsletter.allCsv({ list_id: 1000 });
```

## Reading every page

Thirteen operations answer one page at a time, and they do not page the same way. `paginate()`
hides the difference: it asks for the pages as they are needed and hands the items over one by
one. `for await` is the loop for values that arrive over time.

```js
for await (const subscriber of newsman.paginate(
    'subscriber.search',
    { list_id: 1000, keywords: '', status: 'subscribed' },
    { pageSize: 500 },
)) {
    console.log(subscriber.email);
}
```

- Pass the parameters of the operation without the paging ones (`start`, `limit`, `count`,
  `before_timestamp` and the like): the SDK sets them.
- The page size goes in the third argument (`pageSize`). Each operation has its own default and
  its own largest size; a size outside the range throws an `InvalidArgumentError`. The third
  argument also takes `timeout` and `signal`, used for every page.
- The loop ends at the first page that comes back shorter than the page size.
- `paging.operations()` lists the paged operations, and `paging.describe(operation)` says how
  one of them pages (`paging` is exported by the SDK). `paginate()` with any other operation
  throws an `InvalidArgumentError`.

## Finding an operation

- Your editor completes `newsman.` with the namespaces and their methods; each method shows the
  description of the API, its parameters, its answer and its error codes.
- On the command line (`npx` runs a command of an installed package):

  ```sh
  npx newsman list-methods subscriber
  npx newsman describe subscriber.saveSubscribe
  ```

- In code:

  ```js
  import { operations } from '@newsman/newsman-sdk';
  import { describeOperation } from '@newsman/newsman-sdk/reference';

  console.log(operations.ids()); // every operation id
  console.log(operations.requiredParams('subscriber.saveSubscribe'));
  console.log(describeOperation('subscriber.saveSubscribe').summary);
  ```

- [The reference](../reference/README.md) has a page per namespace: every operation with its
  call, its parameters, its answer, its error codes and what was seen in practice.
- [The NewsMAN API documentation](https://api.newsman.app/docs/en) has every operation, by
  namespace.

## When a call fails

Every failure is an error that is thrown; see [Errors](errors.md).

```js
import { ApiError, NewsmanError } from '@newsman/newsman-sdk';

try {
    const subscriber = await newsman.subscriber.getByEmail({
        list_id: 1000,
        email: 'john@example.org',
    });
    console.log(subscriber.status);
} catch (error) {
    if (error instanceof ApiError) {
        // NewsMAN answered with an error: error.code, error.message
    } else if (error instanceof NewsmanError) {
        // NewsMAN could not be reached, or its answer could not be read
    } else {
        throw error;
    }
}
```

Next: [Configuration](configuration.md)
