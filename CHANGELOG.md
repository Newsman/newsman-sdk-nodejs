# Changelog

All notable changes to this package are written here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html); see "Versions" in the
[README](README.md) for what that covers.

## Unreleased

First version: it will be released as 1.0.0. Nothing has been tagged or published yet.

### Added

- Browser tracker: the currency is sent with every hit that carries prices, also after a
  change of page without a load (NewsMAN's script keeps it for one hit only); a purchase is
  sent in the currency of its order when the order has one.

- Client for the NewsMAN API V2 with one typed method for each of the 212 operations in 17
  namespaces, generated from the API description; GET and POST as the API documents them.
  Runs on Node.js 20 and newer, Bun, Deno and edge workers; works with `import` and `require`;
  no dependencies.
- Settings: timeout, retries that never repeat an action, waiting on the rate limit, an
  optional client-side rate limiter, a logger that never gets the token or the parameters,
  your own `fetch`. A call can be stopped with an `AbortSignal`.
- An error class for each kind of failure, with the API error code; `isNewsmanError()` for
  projects that end up with two copies of the package.
- Protection of text values that the API would otherwise read as JSON.
- Paging over the paged operations, whatever their style (`newsman.paginate()`), with the
  type of the items where the answer is known.
- Helpers: subscriber import in batches (an import that stops part-way reports the imports
  already queued, `ImportInterruptedError`), order synchronisation, CSV download as rows or
  to a file.
- Builders: transactional email and mailer (Cc and `toAndCc()`, Bcc, reply-to with a name,
  attachments, inline images, stored templates),
  remarketing order, the remarketing tracking script for server-rendered pages. The mailer
  also tells what became of a send (`status()`: sent, viewed, bounced, rejected).
- Types for the answers used most (`Subscriber`, `SubscriberEvent`, `MailingList`,
  `Newsletter`, `ImportStatus`, `SendResult`, `TransactionalEvent`).
- OAuth client for connecting a customer's account; webhook parser for form bodies, fetch
  requests and Node requests.
- `@newsman/newsman-sdk/browser`: the remarketing tracker for shops whose pages are drawn in
  the browser (page views after navigation, a purchase sent once).
- `@newsman/newsman-sdk/testing`: `MockApi`, a stand-in for the API for the tests of an
  application.
- Command line tool `newsman` with profiles, a read-only mode, a dry run and confirmation
  before operations that send or delete; the same commands, options, exit codes and profile
  file as the tool of the PHP SDK.
- MCP server for AI agents (`newsman mcp`): four tools (list, describe, read, write) with the
  same safety settings as the command line tool. `AGENTS.md` and `llms.txt` for agents that
  write code against the SDK.
- Documentation: a guide (`docs/guide`) and a reference page per API namespace
  (`docs/reference`), both shipped in the package.
