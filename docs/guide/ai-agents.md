# AI agents

There are three ways for an AI agent to work with NewsMAN through this package.

## 1. An agent that writes JavaScript

[`AGENTS.md`](../../AGENTS.md) at the root of the package is written for coding agents: how to
find an operation, how calls are shaped, the traps, the safety rules. Point your agent at
`node_modules/@newsman/newsman-sdk/AGENTS.md`, or copy the parts you need into your project's
own agent notes. [`llms.txt`](../../llms.txt) is the index of the documentation in the format
agents expect.

The type files of the package (`dist/*.d.ts`) carry, above every generated method, the API's
description, parameters, answer and error codes, so an agent that reads the package needs no
other reference. The [reference pages](../reference/README.md) have the
same, one page per namespace.

The same data can be read in code:

```js
import { operations } from '@newsman/newsman-sdk';
import { describeOperation } from '@newsman/newsman-sdk/reference';

const info = describeOperation('subscriber.saveSubscribe');
console.log(info.effect); // write
console.log(Object.keys(info.params)); // list_id, email, firstname, lastname, ip, props
console.log(info.notes); // how the API behaves where NewsMAN's reference is silent

console.log(operations.risk('newsletter.confirm')); // send
```

`describeOperation()` gives `null` for an operation that does not exist.

## 2. An agent with a terminal

The [command line tool](cli.md) was built with agents in mind:

- `newsman list-methods`, `newsman list-methods --search=TEXT` and
  `newsman describe <operation>` answer "what can I call and how", without a token;
- results are JSON on the standard output, errors are JSON with `--json`, and the exit code
  (the number a command hands back when it ends) tells the kind of failure;
- `newsman api <operation> ... --dry-run` shows a request without sending it;
- an operation that sends messages or deletes is refused when no person is at the keyboard,
  unless the command carries `--yes`;
- `NEWSMAN_READ_ONLY=1` in the agent's environment (the named values a program is started
  with) makes every change impossible.

## 3. An MCP server

The [Model Context Protocol](https://modelcontextprotocol.io) (MCP) is the way an AI
application starts a helper program and calls the tools it offers. `newsman mcp` is such a
program. It talks on its standard input and output, the two channels a program has for what is
sent into it and for what it prints: the AI application (the "MCP client") starts the command
and writes to it. Nothing listens on the network.

Configuration for an MCP client:

```json
{
    "mcpServers": {
        "newsman": {
            "command": "npx",
            "args": ["-y", "@newsman/newsman-sdk", "mcp"],
            "env": { "NEWSMAN_API_TOKEN": "<user id>-<api key>" }
        }
    }
}
```

`npx` comes with Node.js and runs the command of a package; `-y` lets it fetch the package
without asking when it is not installed.

An MCP client starts the server with an almost empty environment: a token exported in your
shell is not seen. Give it in `"env"` as above, or save a profile once with `newsman login`
(then no token is needed in the configuration). Without a token the server does not start: it
ends with exit code 3 and says so on the standard error.

The server offers four tools instead of 212, so it does not fill the agent's context:

| Tool                         | What it does                                          |
| ---------------------------- | ----------------------------------------------------- |
| `newsman_list_operations`    | The operations, by namespace, search word or effect   |
| `newsman_describe_operation` | Parameters, answer, errors and notes of one operation |
| `newsman_read`               | Runs an operation that only reads                     |
| `newsman_write`              | Runs an operation that changes something              |

When it starts, the server also tells the agent how to work: list the operations, describe the
one it needs, then call it. The answer of `newsman_describe_operation` names the tool to call
the operation with (`call_with`) and says whether it needs a confirmation (`needs_confirm`).

### What the agent may do

- **By default the server is read-only**: `newsman_write` is not offered at all.
- `"args": ["-y", "@newsman/newsman-sdk", "mcp", "--allow-writes"]` adds `newsman_write`. An
  operation that sends messages or deletes still runs only when the agent passes
  `"confirm": true`, which gives the MCP client a moment to ask you. `"dry_run": true` checks
  the call and shows what would be sent, without sending it.
- `confirm` and `dry_run` must be the JSON values `true` or `false`. Anything else (the text
  `"true"`, the number 1) is refused and nothing is sent.
- `--read-only`, `NEWSMAN_READ_ONLY=1` or a profile saved as read-only keeps the server
  read-only even with `--allow-writes`.
- `--allow=PATTERN` (may be repeated) narrows what is offered: `--allow=subscriber.*`,
  `--allow=list.all`. The agent neither sees nor can call the other operations. A pattern that
  matches no operation is taken for a typing mistake: the server does not start (exit code 2).
- Long lists are cut to `max_items` (100 unless the agent asks for more, 1000 at most) and to
  about 60,000 characters, the size MCP clients take in one result. A cut list comes as
  `{"items", "returned", "in_answer", "note"}`, where `in_answer` is the number of items
  NewsMAN returned. For a paged operation `"all": true` follows the pages until `max_items`
  items are read; the answer is then `{"items", "returned", "more_available"}`.
- The parameters are checked before the call: one the operation does not have, or a required
  one that is missing, is refused with the names the operation takes. A required parameter that
  may be null is sent as null when it is left out.
- An error of NewsMAN is given to the agent as the result of the tool, with its message, its
  code and the operation.

Give an agent the smallest set that does its job, and a key of a test account while you try
things out: an email sent to a list cannot be taken back.

### The server inside a program of your own

`@newsman/newsman-sdk/mcp` has the server as a class, for a program that wants to run it on its
own streams. `allowWrites` and `allow` are the two settings above:

```js
import { Newsman } from '@newsman/newsman-sdk';
import { StreamSource } from '@newsman/newsman-sdk/cli';
import { McpServer } from '@newsman/newsman-sdk/mcp';

const server = new McpServer(new Newsman(process.env.NEWSMAN_API_TOKEN), {
    allowWrites: false,
    allow: ['list.all', 'subscriber.*'],
});

// Serves until the input ends: one JSON message per line in, one per line out.
await server.run(new StreamSource(process.stdin), process.stdout);
```

`server.handle(message)` answers one message, for a program that carries the messages another
way: it takes the JSON text of a request and gives the JSON text of the response, or `null` when
the message needs no answer.

Next: [Testing your code](testing.md)
