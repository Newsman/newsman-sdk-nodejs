# NewsMAN SDK for Node.js - documentation

## Guide

1. [Getting started](guide/getting-started.md): install, credentials, the first call
2. [Configuration](guide/configuration.md): timeouts, retries, rate limits, logging, your own `fetch`
3. [Errors](guide/errors.md): the errors and what to do with each
4. [Subscribers](guide/subscribers.md): subscribe, confirm, unsubscribe, look up, import, export
5. [Messages](guide/messages.md): transactional email, SMS, WhatsApp
6. [Ecommerce](guide/ecommerce.md): orders, order status, the tracking script
7. [Webhooks](guide/webhooks.md): receive what NewsMAN reports
8. [OAuth](guide/oauth.md): connect a customer's account without asking for a key
9. [Command line](guide/cli.md): the `newsman` tool
10. [AI agents](guide/ai-agents.md): the MCP server and the notes for agents
11. [Testing your code](guide/testing.md): without the network
12. [Runtimes](guide/runtimes.md): Node.js, Bun, Deno, edge workers; `import` and `require`
13. [Coming from `nzm-client`](guide/migration-from-nzm-client.md)

## Reference

[One page per API namespace](reference/README.md), generated from the API description: every
operation with its call, its parameters, its answer and its errors.

The full API documentation is at <https://api.newsman.app/docs/en>.

## Framework packages

Nodemailer, NestJS, Next.js, Nuxt, Strapi, Payload, Vendure and Medusa have packages of their
own (`@newsman/newsman-bridge-<name>`), in a repository of their own.

## For people who work on the SDK

Run `npm run check` before a pull request: generated files up to date, formatting, linter,
types, unit tests, build and package checks.
