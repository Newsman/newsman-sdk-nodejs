# Subscribers

The examples on this page use `newsman`, a client, and `listId`, the id of an email list:

```js
import { Newsman } from '@newsman/newsman-sdk';

const newsman = new Newsman(process.env.NEWSMAN_API_TOKEN);

const lists = await newsman.list.all();
const listId = lists[0].list_id;
```

`process.env.NEWSMAN_API_TOKEN` reads an environment variable: a named value that the system
hands to a program when it starts it. Node keeps them in `process.env`. This way the token is
not written in the code.

Every call returns a promise, so the examples `await` it. Node allows `await` outside a function
in a file that uses `import`.

## Subscribe

```js
const subscriberId = await newsman.subscriber.saveSubscribe({
    list_id: listId,
    email: 'john@example.org',
    firstname: 'John',
    lastname: 'Doe',
    ip: '203.0.113.7', // the address the person subscribed from
    props: { city: 'Cluj', tag_vip: '1' },
});
```

- The call subscribes the person directly. For a subscription that waits for a click in a
  confirmation email, see the next section.
- An address that is already on the list is updated: the names and props given replace the
  stored ones, and an address that had unsubscribed is subscribed again. So call it only when
  the person asked for it.
- `firstname`, `lastname` and `props` may be left out. NewsMAN wants them present, so the SDK
  sends `null` for the ones you leave out.
- `props` are the custom properties of the subscriber; a key that starts with `tag_` sets a tag.
- `ip` is the address the person subscribed from. On a server it is the address the request of
  the visitor came from. NewsMAN refuses an empty value, `127.0.0.1` and text that is not an IP
  address (error code 122). When the address is not known, send `0.0.0.0`.
- Addresses at `example.com` are refused (error code 123). For your own tests use a domain you
  own.
- The answer is the id of the subscriber.

### With a confirmation email (double opt-in)

```js
await newsman.subscriber.initSubscribe({
    list_id: listId,
    email: 'john@example.org',
    firstname: 'John',
    lastname: 'Doe',
    ip: '203.0.113.7',
    options: { segments: [segmentId] }, // may be left out
});
```

NewsMAN sends the confirmation email; the person is subscribed only after the click. `options`
may hold `form_id` (the NewsMAN form whose confirmation email and settings are used),
`template_id`, `segments` and `check_already_subscribed`. Leave `form_id` out when you have
none: an unknown form id makes the call fail. At most 100 calls an hour.

## Unsubscribe

```js
await newsman.subscriber.saveUnsubscribe({
    list_id: listId,
    email: 'john@example.org',
    ip: '203.0.113.7', // '0.0.0.0' when the address of the person is not known
});
```

An address that is not on the list is an error (code 121). `subscriber.saveUnsubscribeById` does
the same from a subscriber id, and `subscriber.initUnsubscribe` sends the person an email with a
link that confirms the unsubscribe.

## Look up

```js
import { ApiError } from '@newsman/newsman-sdk';

try {
    const subscriber = await newsman.subscriber.getByEmail({
        list_id: listId,
        email: 'john@example.org',
    });

    console.log(subscriber.subscriber_id);
    console.log(subscriber.status); // 'subscribed', 'unsubscribed'...
    console.log(subscriber.props.city);
} catch (error) {
    if (error instanceof ApiError && error.code === 121) {
        // there is no such subscriber on the list
    } else {
        throw error;
    }
}
```

The answer is a plain object, as NewsMAN returns it: `subscriber_id`, `list_id`, `email`,
`status`, `subscribe_date`, `firstname`, `lastname`, `ip`, `tags` and `props`. Every value in
`props` comes back as text. `subscriber.get({ subscriber_id })` gives the same from an id.

### One shape for every answer: `normalizeSubscriber`

The API names the same fields differently from one operation to the next: `subscriber_id` or
`abonat_id`, `status` or `subscription_status`, `subscribe_date` or `subscription_date`.
`normalizeSubscriber()` reads all of them into one shape:

```js
import { SubscriberStatus, normalizeSubscriber } from '@newsman/newsman-sdk';

const subscriber = normalizeSubscriber(
    await newsman.subscriber.getByEmail({ list_id: listId, email: 'john@example.org' }),
);

if (subscriber.status === SubscriberStatus.SUBSCRIBED) {
    console.log(subscriber.subscriber_id, subscriber.email, subscriber.props.city);
}
```

The result always has `subscriber_id`, `list_id`, `email`, `firstname`, `lastname`, `status`,
`subscribe_date` and `ip` as text (an empty text when the answer does not carry the field),
`props` as an object and `tags` as a list of texts. It makes no API call: it only renames.

## Properties, tags, segments

```js
const { subscriber_id: subscriberId } = await newsman.subscriber.getByEmail({
    list_id: listId,
    email: 'john@example.org',
});

await newsman.subscriber.updateProp({
    subscriber_id: subscriberId,
    prop_name: 'city',
    prop_value: 'Iasi',
});
await newsman.subscriber.addTag({ subscriber_id: subscriberId, tag: 'vip' });
await newsman.subscriber.addToSegment({ subscriber_id: subscriberId, segment_id: segmentId });

const segments = await newsman.segment.all({ list_id: listId }); // at most 20 calls a minute
```

A segment has `segment_id` and `segment_name`.

## Many subscribers: import

Never loop over `saveSubscribe()` for more than a handful of people: use an import. NewsMAN
does the work in the background, and the SDK cuts the data into calls that stay under the limits
of the API (100000 lines and 20 MB per call; 30 import calls an hour).

```js
import { SubscriberImporter } from '@newsman/newsman-sdk';

const rows = [
    { email: 'john@example.org', firstname: 'John', city: 'Cluj' },
    { email: 'ana@example.org', firstname: 'Ana', city: 'Iasi' },
];

const importer = new SubscriberImporter(newsman);
const importIds = await importer.import(listId, rows, { segments: [segmentId] });

const statuses = await importer.waitUntilDone(importIds); // optional: wait for NewsMAN

if (!SubscriberImporter.allFinished(statuses)) {
    console.log(statuses); // an import failed, or the time ran out
}
```

`email` is required in every row; `firstname`, `lastname` and `ip` are the usual others; any
other key is saved as a property.

The third argument of `import()` is optional:

- `segments`: the ids of the segments the subscribers are added to. A tag is set with the `tag_`
  prefix, for example `'tag_vip'`.
- `delaySeconds`: NewsMAN starts the imports after this many seconds. Note the unit: the other
  times of the SDK are in milliseconds.
- `signal` and `timeout`, for each API call the import makes. A signal is an `AbortSignal`, the
  standard way to stop work that is under way: make an `AbortController`, pass its `signal`,
  and call `abort()` on the controller to stop. Browsers use the same object to cancel a
  `fetch`.

By default one call carries at most 50000 rows and 15 MB. `new SubscriberImporter(newsman,
{ linesPerCall, bytesPerCall })` changes that, up to the limits of NewsMAN.

### Rows that do not fit in memory

The rows can be an array, or anything a `for await` loop can read. A generator is the usual way:
a function written with `function*` that hands over one value at each `yield` and is asked for
the next one only when it is needed. With it the rows of a large table are never all in memory
at once.

```js
import { SubscriberImporter } from '@newsman/newsman-sdk';

async function* customers() {
    // Read your database here, a page at a time, and hand over one row at a time.
    yield { email: 'john@example.org', firstname: 'John', city: 'Cluj' };
    yield { email: 'ana@example.org', firstname: 'Ana', city: 'Iasi' };
}

const importer = new SubscriberImporter(newsman);
const importIds = await importer.import(listId, customers());
```

### Following the imports

`import()` answers with the ids of the imports NewsMAN queued. `waitUntilDone()` asks NewsMAN
for their status every few seconds, until all of them are finished or failed, or until the time
is up. It does not throw when the time is up: it returns the last status of each import.

```js
import { ImportState, SubscriberImporter } from '@newsman/newsman-sdk';

const importer = new SubscriberImporter(newsman);
const importIds = await importer.import(listId, [{ email: 'john@example.org' }]);

const statuses = await importer.waitUntilDone(importIds, {
    timeout: 120_000, // milliseconds to wait at most (default 600000, ten minutes)
    interval: 10_000, // milliseconds between two rounds of status calls (default 5000)
});

for (const [importId, status] of Object.entries(statuses)) {
    if (status.status !== ImportState.FINISHED) {
        console.log(importId, status.status); // 'new', 'running' or 'error'
    }
}
```

A status has `status` (`new`, `running`, `finished` or `error`), `total_rows` and `data`, the
counters of NewsMAN. `waitUntilDone()` also takes a `signal` that stops the wait. To ask once,
without waiting: `await newsman.import.status({ import_id })`.

### When an import stops part-way

A large import goes out in several calls. When something fails after the first ones went
through (a row without an email, a rate limit, the source of the rows), `import()` throws an
`ImportInterruptedError`:

```js
import { ImportInterruptedError, SubscriberImporter } from '@newsman/newsman-sdk';

const importer = new SubscriberImporter(newsman);
const rows = [{ email: 'john@example.org' }, { email: 'ana@example.org' }];

try {
    await importer.import(listId, rows);
} catch (error) {
    if (error instanceof ImportInterruptedError) {
        console.log(error.importIds); // the imports NewsMAN already runs
        console.log(error.subscribersSent); // how many rows, from the start, they cover
        console.log(error.cause); // what went wrong
    } else {
        throw error;
    }
}
```

Send again only the rows after `subscribersSent`. A failure before anything was sent comes as
the plain error: an `InvalidArgumentError` for a row that has no email, or the error of the
call.

From the command line: `npx newsman import 1000 subscribers.csv --wait`.

## Reading many subscribers

Paged operations differ in how they page. `paginate()` hides that and gives one item at a time.
It is read with `for await`, a loop that waits for each next item; the pages are fetched as the
loop needs them.

```js
const params = { list_id: listId, keywords: 'example.org', status: 'subscribed' };

for await (const subscriber of newsman.paginate('subscriber.search', params)) {
    console.log(subscriber.abonat_id, subscriber.email);
}
```

`keywords` may be an empty text (every address). `since` may be left out. The SDK sets the
paging parameters itself; the number of items fetched per call goes in a third argument:
`newsman.paginate('subscriber.search', params, { pageSize: 500 })`. A row has `abonat_id` (the
subscriber id), `email`, `firstname`, `lastname`, `subscription_status` and `subscription_date`;
`normalizeSubscriber(row)` gives it the names of the other answers.

The API has no "every status" value: `status` is required and takes one of `subscribed`,
`unsubscribed`, `bounced`, `inactivated`. To read a whole list, ask once per status:

```js
const byEmail = new Map();

for (const status of ['subscribed', 'unsubscribed', 'bounced', 'inactivated']) {
    const params = { list_id: listId, keywords: '', status };

    for await (const row of newsman.paginate('subscriber.search', params)) {
        const email = Array.isArray(row.email) ? row.email[0] : row.email;
        byEmail.set(email, row);
    }
}
```

What the API does here:

- A status it does not know is read as `subscribed`, without an error. Check the spelling.
- `spam` returned the same rows as `unsubscribed`.
- A subscriber that has two records on the list comes back as one row whose values are lists
  (`"email": ["a@b.c", "a@b.c"]`). The `Array.isArray()` above is for it. `normalizeSubscriber()`
  reads single values only: for such a row its fields are empty texts.
- With `list.getSubscribers`, the status `inactivated` returned nothing, while
  `subscriber.search` returned the inactive addresses.
- `list.count` is a little behind the number of rows with the status `subscribed`.

For a full copy of a large list an export is the better tool: see below.

## Exports

The `download.*` operations return a link to a CSV file that NewsMAN builds when the link is
opened. The link works only from the IP address that called the API, for one hour and at most
100 downloads; after that it answers 404.

`readCsvRows()` reads the file behind the link row by row. The first row of the file names the
columns, and every row comes back as an object keyed by those names:

```js
import { readCsvRows } from '@newsman/newsman-sdk';

const url = await newsman.download.unsubscribed({ list_id: listId });

for await (const row of readCsvRows(url)) {
    console.log(row.email);
}
```

The file is read as a stream: in pieces, as they arrive from the network, never whole in
memory. So the rows come while the file is still downloading, and a failure on the network shows
up in the middle of the loop, after some rows were handed over.

To keep the file, use `saveCsvFile()`. It writes to disk, which only Node can do, so it is in
the `/node` part of the package:

```js
import { saveCsvFile } from '@newsman/newsman-sdk/node';

const url = await newsman.download.subscribed({ list_id: listId });
const bytes = await saveCsvFile(url, '/tmp/subscribed.csv'); // the size of the saved file
```

A file already at that path is replaced only when the download succeeded.

- Both functions take options as the last argument: `timeout` (the longest silence accepted, in
  milliseconds; default 600000, ten minutes, because NewsMAN builds the file first) and
  `signal`, to stop the download.
- Both refuse a link that is not an `https` URL (`InvalidArgumentError`). A download that fails
  on the network is a `TransportError`. A link that answers anything but the file is an
  `InvalidResponseError`: it answers 404 once it expired, or when it is opened from another IP
  address.
- Each call opens the link again, and counts as one of its 100 downloads.

The operations, all on `newsman.download`:

| File                                   | Operation                                |
| -------------------------------------- | ---------------------------------------- |
| Subscribed (active and not bounced)    | `subscribed({ list_id })`                |
| Subscribed, of one segment             | `segment({ segment_id })`                |
| Unsubscribed through a newsletter link | `unsubscribed({ list_id })`              |
| Unsubscribed, by any method            | `unsubscribedAll({ list_id })`           |
| Bounced                                | `bounced({ list_id })`                   |
| Reported a newsletter as spam          | `reportedSpam({ list_id })`              |
| By your own criteria                   | `search({ list_id, criteria, options })` |

There is also one per newsletter: `newsletterSent`, `newsletterViewed`, `newsletterClicked`,
`newsletterBounced`, `newsletterUnsubscribes` and `newsletterReportedSpam`. The
[reference](../reference/download.md) has the parameters of each. With `download.search` the
link can also work from other IP addresses and for a longer time.

Next: [Messages](messages.md).
