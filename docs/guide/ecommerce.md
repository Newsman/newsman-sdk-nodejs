# Ecommerce: orders and the tracking script

NewsMAN Remarketing needs two things from a shop: the orders, and what visitors do on the
site. The orders are sent from the server; the visits are reported by a script in the page.

The examples use `newsman`, a client, and `listId`: see [Getting started](getting-started.md).
Here `listId` is the list linked to the website in NewsMAN. The examples `await` every call,
because every call returns a promise.

## Orders

```js
import { OrderSync, createOrder } from '@newsman/newsman-sdk';

const order = createOrder({
    order_no: 1042,
    email: 'john@example.org',
    firstname: 'John',
    lastname: 'Doe',
    phone: '40700000000',
    products: [
        { id: 23, quantity: 3, price: 24.99, variation_code: 'ZX-90' },
        { id: 'sku-2', quantity: 1, price: 10 },
    ],
    shipping: 15,
    discount: 5,
    discount_code: 'SAVE5',
    status: 'processing',
    created_at: new Date(),
    total: 94.97,
    currency: 'EUR',
});

const sync = new OrderSync(newsman);
const purchaseId = await sync.saveOrder(listId, order); // one order, when it is placed
```

`createOrder()` checks the order and fills in what NewsMAN expects to be there. It makes no API
call; the result is a plain object.

- Required: `order_no` (a text, or a whole number above 0), `email`, `total` with `currency`,
  and at least one product. Without them it throws an `InvalidArgumentError`.
- A product has `id`, `quantity`, `price` (the sale price of one unit) and, when it has one,
  `variation_code`.
- `total` is what the buyer pays in the end: after discounts and with shipping.
- `created_at` takes a `Date` or a text. A text ("YYYY-MM-DD HH:MM:SS") is sent as it is. A
  `Date` is sent in that form too, in the time zone of the running process (the time zone the
  server is set to), without the offset.
- `shipping` and `fees` are 0 when left out. The optional ones are `firstname`, `lastname`,
  `phone`, `status`, `created_at`, `discount`, `discount_code` and `rebates`.

`saveOrder()` answers with the NewsMAN id of the saved purchase, with `'already_saved'` when the
same order was received in the last hour, or with `false` when it could not be queued.

### Many orders

For the order history of a shop, send any number of orders. The SDK groups them into calls and
NewsMAN saves them in the background:

```js
import { OrderSync, createOrder } from '@newsman/newsman-sdk';

async function* shopOrders() {
    // Read the orders of your shop here, a page at a time, and hand over one at a time.
    yield createOrder({
        order_no: 1042,
        email: 'john@example.org',
        products: [{ id: 23, quantity: 3, price: 24.99 }],
        total: 74.97,
        currency: 'EUR',
    });
}

const sync = new OrderSync(newsman);
const results = await sync.saveOrders(listId, shopOrders());

for (const [orderNo, result] of Object.entries(results)) {
    if (!result.saved) {
        console.log(orderNo, result.errors);
    }
}
```

- The orders can be an array, or anything a `for await` loop can read. Above it is a generator:
  a function written with `function*` that hands over one value at each `yield`, and is asked
  for the next one only when it is needed. This way a long history is never all in memory.
- An order is the result of `createOrder()`, or a plain object in the same shape.
- The answer has one entry per order, keyed by the order number: `{ saved, errors }`. NewsMAN
  leaves out an order whose order number it does not accept.
- One call carries 1000 orders. `new OrderSync(newsman, { ordersPerCall: 5000 })` changes that;
  5000 is the most NewsMAN accepts.
- When a call fails, the error is thrown, and the orders of the earlier calls are already
  queued.
- A list that has no remarketing is refused (error 1508).

`saveOrder()` and `saveOrders()` take `{ signal, timeout }` as a last argument, for each API
call they make. The timeout is in milliseconds. A signal is an `AbortSignal`, the standard way
to stop work that is under way: make an `AbortController`, pass its `signal`, and call `abort()`
on the controller to stop. Browsers use the same object to cancel a `fetch`.

For Medusa, Vendure and other frameworks there are packages of their own: see "Framework
packages" in the [documentation index](../README.md).

## Order status

When the status of an order changes in the shop:

```js
await newsman.remarketing.setPurchaseStatus({
    list_id: listId,
    order_id: '1042',
    status: 'completed',
});
```

The status is the shop platform's own word for it (WordPress: pending, processing, on-hold,
completed...; Magento: processing, complete, canceled...). `order_id` is a text. With `email`,
the cart of that customer is cleared as well. When NewsMAN does not have the order yet, it tries
again in the background.

## The tracking script

There are two helpers, for two kinds of pages:

- `TrackingScript`, for pages whose HTML is made on the server, one page per request.
- `initTracker()`, for pages that change in the browser without a reload (React, Vue, Svelte,
  Next.js, Nuxt).

Both need the remarketing id of the list: four parts joined by dashes, "site-list-form-hash",
from the NewsMAN account (Settings > Remarketing). It is not a secret: it is printed in the
page.

### In pages made on the server

```js
import { TrackingScript } from '@newsman/newsman-sdk';

const cspNonce = 'bm9uY2U'; // the value your server made for this page

const settings = await newsman.remarketing.getSettings({ list_id: listId });
const script = TrackingScript.fromSettings(settings).currency('EUR');

// When the site has a Content Security Policy:
script.nonce(cspNonce);

// On a product page:
script.viewProduct({ id: 'S-003', name: 'Elkton Jacket', category: 'Jackets', price: '249' });

// Once the visitor is known (logged in, or gave an email):
script.identify('john@example.org', 'John', 'Doe');

const html = script.render(); // a <script> element, to print before </body>
```

`getSettings()` is an API call: read the remarketing id once (`script.remarketingId`), keep it
in your configuration, and build the script from it on every page:

```js
import { TrackingScript } from '@newsman/newsman-sdk';

const remarketingId = '12345-1000-000000000000000000000000-abcdef'; // from your configuration

const script = new TrackingScript(remarketingId).currency('EUR');
const page = `<!doctype html><html><body><h1>Welcome</h1>${script.render()}</body></html>`;
```

| Page or action           | Method                                   |
| ------------------------ | ---------------------------------------- |
| Any page                 | nothing more: a page view is always sent |
| Category, search results | `viewList(products)`                     |
| Product page             | `viewProduct(product)`                   |
| Add to cart              | `addToCart(product)`                     |
| Remove from cart         | `removeFromCart(product)`                |
| Order placed             | `purchase(order, products)`, once        |
| Anything else            | `track(event, properties)`, `run(...)`   |

- Every method returns the script, so the calls can be chained. The events are printed in the
  order of the calls.
- A product is an object with an `id` and what the event needs: `name`, `category`, `price`,
  `quantity`, and optionally `brand`, `variant`, `list`, `position`. A product without an id
  throws an `InvalidArgumentError`.
- `purchase()` takes the order (`id` and `revenue`, and optionally `affiliation`, `tax`,
  `shipping`) and its products. Print it once, on the page shown right after the purchase.
- Names, search terms and product titles can be passed as they are: every value is encoded so
  it cannot close the script element or break out of a string.
- `renderJs()` gives the JavaScript without the `<script>` element, for a page that prints
  scripts through its own mechanism.
- `withoutPageview()` leaves out the page view, for a script that only reports an action made
  on a page already tracked.
- `scriptHost(url)` loads NewsMAN's script from another host (your own proxy of
  `t.newsmanapp.com`), and `config(name, value)` sets one option of the tracker.

```js
import { TrackingScript } from '@newsman/newsman-sdk';

const script = new TrackingScript('12345-1000-000000000000000000000000-abcdef')
    .currency('EUR')
    .purchase({ id: '1042', revenue: '94.97', shipping: '15' }, [
        { id: '23', name: 'Elkton Jacket', category: 'Jackets', price: '24.99', quantity: 3 },
        { id: 'sku-2', name: 'Wool Socks', category: 'Socks', price: '10', quantity: 1 },
    ]);
```

### In pages that change in the browser

This part runs in the browser, so it is imported from `/browser`. It holds no API key and makes
no API call. The API client itself must never run in a browser: the key would be readable by
every visitor.

```js
import { initTracker } from '@newsman/newsman-sdk/browser';

const tracker = initTracker({
    remarketingId: '12345-1000-000000000000000000000000-abcdef',
    currency: 'EUR',
});

tracker.pageview(); // on every route change
tracker.identify({ email: 'john@example.org', first_name: 'John', last_name: 'Doe' });
tracker.viewProduct({ id: 'S-003', name: 'Elkton Jacket', category: 'Jackets', price: '249' });
```

`initTracker()` loads NewsMAN's script once and gives the functions that report to it. When the
script is already in the page (printed by the server, or by an earlier call), it is not added
again. The options are `remarketingId`, and optionally `currency`, `scriptHost`, `config` (an
object of tracker options) and `nonce`.

| Page or action           | Function                                     |
| ------------------------ | -------------------------------------------- |
| Route change             | `pageview()`                                 |
| Login, email known       | `identify({ email, first_name, last_name })` |
| Category, search results | `viewList(products)`                         |
| Product page             | `viewProduct(product)`                       |
| Add to cart              | `addToCart(product)`                         |
| Remove from cart         | `removeFromCart(product)`                    |
| Order placed             | `purchase(order, products, { buyer })`       |
| Anything else            | `track(event, properties)`, `run(...)`       |

- `viewProduct()`, `viewList()` and `purchase()` send the page view with them: do not call
  `pageview()` as well on those pages.
- The `currency` is sent with every hit that carries prices, also on a site that changes pages
  without loading them (NewsMAN's script forgets it after each hit; the helper sets it again).
  `setCurrency(code)` changes it from then on. A purchase whose order has a `currency` is sent
  in that currency.
- NewsMAN's script reports nothing from an address whose host name has no dot, such as
  `http://localhost:3000` (it stops with an error while handling its cookies there, so the
  visitor is never known). To see the tracking work on your own
  computer, open the site as `http://shop.localhost:3000`: Chrome and Firefox send any name
  ending in `.localhost` to your own computer. Elsewhere the site needs HTTPS, which the
  cookie of the script asks for.
- Where there is no page (a framework that first renders the page on the server), every
  function does nothing, so the same code can run in both places.
- A wrong remarketing id, a product without an id, or a purchase without an order id or
  products throws a `TypeError`.

The purchase, on the page shown right after it:

```js
import { initTracker } from '@newsman/newsman-sdk/browser';

const tracker = initTracker({ remarketingId: '12345-1000-000000000000000000000000-abcdef' });

const sent = tracker.purchase(
    { id: '1042', revenue: '94.97', shipping: '15' },
    [{ id: '23', name: 'Elkton Jacket', category: 'Jackets', price: '24.99', quantity: 3 }],
    { buyer: { email: 'john@example.org', first_name: 'John', last_name: 'Doe' } },
);
```

- A reload of that page does not send the purchase again. The helper remembers, in the
  `localStorage` of the browser, the orders whose purchase NewsMAN received; for those
  `purchase()` returns `false` and sends only the page view.
- An order is remembered only after NewsMAN's script confirmed the purchase. When that did not
  happen (the script was blocked, the request failed), the purchase is sent again on the next
  view: a failure may send a purchase twice, never lose it.
- NewsMAN's script drops a purchase from a visitor it does not know yet. So give the `buyer`
  whenever the page has it: the purchase is then sent once the visitor is known.

For Next.js and Nuxt there are packages of their own: see "Framework packages" in the
[documentation index](../README.md).

### Send the order from the server too

`purchase()` reports the order from the browser of the visitor, where a blocked script or a
failed request can lose it. `saveOrder()` from the server does not depend on the browser, so
send the order that way too.

Next: [Webhooks](webhooks.md).
