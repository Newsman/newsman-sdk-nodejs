# OAuth: connecting a customer's account

When your application works with the NewsMAN accounts of your customers, do not ask them to
copy an API key. Send them to NewsMAN, where they approve your application and choose the
lists it may use; your application then receives a key for their account.

You need a **client id** (and usually a **client secret**) for your application. NewsMAN issues
them by hand, for each application, together with the callback URL you register: the address of
your application that NewsMAN sends the customer back to.

```js
import { OAuthClient } from '@newsman/newsman-sdk';

const oauth = new OAuthClient({
    clientId: 'my-app',
    clientSecret: process.env.NEWSMAN_OAUTH_SECRET,
    redirectUri: 'https://my-app.example.org/newsman/callback',
});
```

`process.env.NEWSMAN_OAUTH_SECRET` reads an environment variable: a named value the system
hands to a program when it starts. The client secret is kept there so that it is not written in
the code. All of this runs on your server: the client secret must never reach a browser.

Each example below builds the same client first, so that it can be copied on its own.

| Setting        | Meaning                                                                 |
| -------------- | ----------------------------------------------------------------------- |
| `clientId`     | Required                                                                |
| `clientSecret` | Leave it out for a client that was registered without one               |
| `redirectUri`  | Required: the callback URL, the same to start the flow and to finish it |
| `baseUrl`      | NewsMAN's OAuth address. Default `https://newsman.app/admin/oauth/`     |
| `timeout`      | Milliseconds one HTTP call may take. Default 30000                      |
| `fetch`        | The function that makes the HTTP calls. Default: the runtime's `fetch`  |

## 1. Send the customer to NewsMAN

```js
import { OAuthClient } from '@newsman/newsman-sdk';

const oauth = new OAuthClient({
    clientId: 'my-app',
    clientSecret: process.env.NEWSMAN_OAUTH_SECRET,
    redirectUri: 'https://my-app.example.org/newsman/callback',
});

const state = OAuthClient.generateState();
// Keep `state` in the session of the customer, then redirect the browser to this URL:
const url = oauth.authorizationUrl(state);
```

`generateState()` gives a random value. It travels to NewsMAN and comes back with the callback,
which is how step 2 knows that the callback answers the request you started. The session is
whatever your framework keeps on the server for one visitor between two requests.

`authorizationUrl()` throws an `InvalidArgumentError` when the state is empty. A second
argument takes more query parameters, when NewsMAN asked you to send some:
`oauth.authorizationUrl(state, { name: 'value' })`.

## 2. The callback

NewsMAN sends the browser of the customer to your callback URL, with the answer in the query
string (the part of the URL after `?`).

```js
import { Newsman, OAuthClient, OAuthError } from '@newsman/newsman-sdk';

const oauth = new OAuthClient({
    clientId: 'my-app',
    clientSecret: process.env.NEWSMAN_OAUTH_SECRET,
    redirectUri: 'https://my-app.example.org/newsman/callback',
});

// callbackUrl: the URL of the request that arrived; stateFromSession: the value kept in step 1.
export async function connectCustomer(callbackUrl, stateFromSession) {
    let token;
    try {
        const code = oauth.codeFromCallback(callbackUrl, stateFromSession);
        token = await oauth.exchangeCode(code);
    } catch (error) {
        if (error instanceof OAuthError && error.isDeclinedByUser) {
            return null; // the customer pressed "decline": not an error
        }
        throw error; // for an OAuthError, error.error says what went wrong
    }

    // Store these for the customer:
    const stored = {
        userId: token.userId,
        apiKey: token.accessToken, // the API key
        endpoint: token.apiEndpoint,
        lists: token.lists, // the ids of the lists the key may use
    };

    const newsman = new Newsman(token.toOptions());

    return { stored, newsman };
}
```

- `codeFromCallback()` checks that the callback belongs to the request you started (the
  `state`); never skip it. An empty expected state (the session expired, or the flow was not
  started here) is refused like a wrong one.
- It takes the callback in any of these forms: the full URL, the query string, a `URL`, a
  `URLSearchParams`, or the query parameters as an object (`req.query` in Express).
- Exchange the code as soon as it arrives, and once: a code lives five hours, and NewsMAN
  answers every exchange of the same code with another new key. A key
  your application did not store stays valid in the customer's account, and whoever reads a
  callback URL within those hours can get a key: keep callback URLs out of logs.
- The key does not expire. It stops working when the customer deletes it in their account or
  your application revokes it.

### What the token holds

| Property                            | Meaning                                                    |
| ----------------------------------- | ---------------------------------------------------------- |
| `accessToken`                       | The API key of the customer's account                      |
| `userId`                            | The user id of the account; store it together with the key |
| `apiEndpoint`                       | The API base URL of the account; store it too              |
| `lists`                             | The ids of the lists the key may work with                 |
| `listsData`                         | List id to `{ list_id, name, type }`; may be empty         |
| `username`, `firstname`, `lastname` | These fields of NewsMAN's answer; empty when it sent none  |
| `raw`                               | The whole answer of NewsMAN, the key included              |
| `toOptions()`                       | The settings of a client: `new Newsman(token.toOptions())` |

Store `apiEndpoint` because it may differ from the default one. `listsData` may be empty: rely
on `lists`.

The key is kept out of `console.log(token)` and of `JSON.stringify(token)`: both show `***` in
its place. Read `token.accessToken` to store it.

Later, build the client for a customer from what you stored:

```js
import { Newsman } from '@newsman/newsman-sdk';

// stored: the userId, apiKey and endpoint kept in step 2.
export function newsmanFor(stored) {
    return new Newsman({
        userId: stored.userId,
        apiKey: stored.apiKey,
        // An empty endpoint is refused: leave it out when NewsMAN gave none.
        endpoint: stored.endpoint || undefined,
    });
}
```

### When it fails

`codeFromCallback()` and `exchangeCode()` throw an `OAuthError`. Its `error` property says what
went wrong and `errorDescription` holds the text that came with it, if any. The constant
`OAuthErrorCode` holds the values:

| `error`            | Meaning                                                                |
| ------------------ | ---------------------------------------------------------------------- |
| `access_denied`    | The customer did not approve, or cannot approve yet                    |
| `missing_lists`    | There is no list the customer can grant access to                      |
| `server_error`     | NewsMAN could not complete the step; nothing was stored, try it again  |
| `invalid_grant`    | The code is unknown, older than five hours, or its grant is gone       |
| `invalid_client`   | The client secret is missing or wrong, or the code is another client's |
| `invalid_request`  | Set by the SDK when the callback carries no code                       |
| `state_mismatch`   | Set by the SDK: the `state` of the callback is not the one you kept    |
| `invalid_response` | Set by the SDK: the answer of NewsMAN could not be read                |

After `invalid_grant`, run the flow again from step 1. `OAuthErrorCode` also names
`unsupported_grant_type`, `redirect_uri_mismatch`, `invalid_token` and `unsupported_token_type`.

`error.isDeclinedByUser` is true when the customer pressed the decline button, which is a normal
outcome. When no HTTP answer arrives at all, `exchangeCode()` and `revoke()` throw a
`TransportError` instead.

## 3. When the customer disconnects

```js
import { OAuthClient } from '@newsman/newsman-sdk';

const oauth = new OAuthClient({
    clientId: 'my-app',
    clientSecret: process.env.NEWSMAN_OAUTH_SECRET,
    redirectUri: 'https://my-app.example.org/newsman/callback',
});

const storedApiKey = 'the key stored for the customer';
const revokedNow = await oauth.revoke(storedApiKey);
```

`revoke()` returns false when the key was already revoked or is not known, which is fine. It
throws an `OAuthError` when the key cannot be revoked here, for example with the error
`unsupported_token_type` for a key that belongs to the NewsMAN mobile app.

Next: [The command line tool](cli.md)
