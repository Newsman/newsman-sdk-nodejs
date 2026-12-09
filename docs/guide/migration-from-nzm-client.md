# Coming from `nzm-client` and `nzm-smtp-client`

`nzm-client` (1.0.8) and `nzm-smtp-client` (1.0.0) are NewsMAN's older npm packages. Each is one
small class around the HTTP library axios:

- `nzm-client` posts to NewsMAN API 1.2 (`https://ssl.newsman.app/api/1.2/rest/...`);
- `nzm-smtp-client` posts to the SMTP API 1.0 (`https://cluster.newsmanapp.com/api/1.0/...`),
  for transactional email.

This SDK talks to API V2, which has both: the operations of the lists and, in the namespace
`transactional`, the ones for transactional email. Operations are still named
`namespace.method`.

## `nzm-client`

```js no-check
// Before
const Newsman = require('nzm-client');

const client = new Newsman.Client(userId, apiKey);
const response = await client.callMethod('segment', 'all', { params: { list_id: 1000 } });
console.log(response.data);
```

```js
// After
import { Newsman } from '@newsman/newsman-sdk';

const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN);
const segments = await newsman.segment.all({ list_id: 1000 });
console.log(segments);
```

The token is the user id and the API key joined by a dash: `"<user id>-<api key>"`.
`process.env.NEWSMAN_API_TOKEN` reads it from an environment variable, a named value the system
hands to a program when it starts, so the key is not written in the code. The client also takes
the two values apart: `new Newsman({ userId, apiKey })`.

The examples of this guide use `import`. `require` works too:
`const { Newsman } = require('@newsman/newsman-sdk');`. Note the brackets: the old package
gave an object with a `Client` class in it, this one gives the `Newsman` class by name.

## `nzm-smtp-client`

```js no-check
// Before
const Nzmsmtp = require('nzm-smtp-client');

const client = new Nzmsmtp.method('template', 'get');
const response = await client.callParams({
    account_id: 'youraccount',
    key: 'yourapikey',
    template_id: 'yourtemplateid',
});
console.log(response.data);
```

```js
// After
const template = await newsman.transactional.templateGet({
    list_id: 1000,
    template_id: 'yourtemplateid',
});
console.log(template.content);
```

- There is no separate client and no `key` parameter: the transactional operations are called
  with the same client and the same token as every other operation.
- Each of them takes a `list_id`: NewsMAN finds the SMTP account from the list. `account_id` is
  optional and names a specific SMTP account.
- `newsman list-methods transactional` (see [the command line tool](cli.md)) lists the 18
  operations of the namespace. Look there for the one that matches the `endpoint.method` you
  called.

To send an email, `TransactionalMailer` builds the call from a plain email object:

```js
import { TransactionalMailer } from '@newsman/newsman-sdk';

const mailer = new TransactionalMailer(newsman, { listId: 1000 });
const results = await mailer.send({
    from: 'news@example.org',
    to: 'anna@example.org',
    subject: 'Hello',
    html: '<p>Hello</p>',
});
console.log(results[0].status, results[0].send_id);
```

See [Messages](messages.md) for the rest.

## What you called before, what you call now

| Before                                        | Now                                                   |
| --------------------------------------------- | ----------------------------------------------------- |
| `require('nzm-client')`                       | `import { Newsman } from '@newsman/newsman-sdk'`      |
| `require('nzm-smtp-client')`                  | The same import: one package for both                 |
| `new Newsman.Client(userId, apiKey)`          | `new Newsman(token)`                                  |
| `client.callMethod('segment', 'all', params)` | `newsman.segment.all({ list_id })`                    |
| The same, with the name in a variable         | `newsman.call('segment.all', { list_id })`            |
| `client.callMethod('list', 'all')`            | `newsman.list.all()`                                  |
| `response.data`                               | The value the call gives                              |
| `new Nzmsmtp.method('template', 'get')`       | Nothing to build: the same `newsman`                  |
| `callParams({ account_id, key, ... })`        | `newsman.transactional.templateGet({ list_id, ... })` |
| An axios error in `catch`                     | A `NewsmanError` in `catch`; see below                |

## What changes

| The old packages                                  | This SDK                                          |
| ------------------------------------------------- | ------------------------------------------------- |
| Any namespace and method name is sent             | One method per operation that exists, with types  |
| The answer is an axios response, data in `.data`  | The call gives the decoded answer                 |
| `nzm-client`: user id and key in the URL          | The token in the `Authorization` header           |
| `nzm-smtp-client`: account id and key in the body | The same token, in the same header                |
| `nzm-client`: GET without parameters, POST with   | GET or POST, as NewsMAN documents the operation   |
| No timeout set, no retries                        | Timeout (30 s), safe retries, rate limit handling |
| What axios throws                                 | A family of errors; see [Errors](errors.md)       |
| Depend on axios                                   | No dependencies: the `fetch` of the runtime       |
| `require` only, no types                          | `import` and `require`, TypeScript types          |

This SDK needs Node.js 20 or newer.

### Parameters

Every call takes one object with the parameters under their API names. Pass them directly:
`{ list_id: 1000 }`, not wrapped in `{ params: { ... } }`.

A parameter NewsMAN requires but accepts as null is sent as null when you leave it out.

### Errors

```js no-check
// Before
try {
    await client.callMethod('subscriber', 'getByEmail', { params: { list_id, email } });
} catch (error) {
    // everything: an axios error
}
```

```js
// After
import { ApiError, NewsmanError } from '@newsman/newsman-sdk';

try {
    await newsman.subscriber.getByEmail({ list_id: 1000, email: 'nobody@example.org' });
} catch (error) {
    if (error instanceof ApiError) {
        // NewsMAN answered with an error: error.code, error.message, error.operation
    } else if (error instanceof NewsmanError) {
        // no usable answer
    } else {
        throw error;
    }
}
```

API V2 answers its errors with the HTTP status 400, whatever the error is: branch on the error
class or on `error.code`, never on the HTTP status.

### Check while you migrate

- The old packages sent any name you gave them. Check that each operation you call exists in
  V2: `newsman list-methods --names` prints the 212 names, and
  `newsman list-methods --search=TEXT` finds one by a word.
- Compare the parameters and the answer of each operation with `newsman describe <operation>`,
  and run your calls once against a test list: V2 is another version of the API.
- `newsman.call()` still sends a name the SDK does not know (as POST), for an operation newer
  than your version of the package. A typing mistake there is found only when NewsMAN answers.
  The generated methods do not have this problem: an editor that checks types marks a method
  that does not exist.
- The client refuses to start in a browser: the API key would be readable by every visitor.
  Call the API from your server.

The packages have different names, so a project can have the old ones and this one installed
side by side and move one call at a time. In a file that uses both, give one of the two
`Newsman` names another name.

Next: [the documentation index](../README.md)
