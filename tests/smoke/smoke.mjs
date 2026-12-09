// Runs against the BUILT package (dist/), with nothing but the runtime: no test runner, no
// TypeScript. CI runs it on the oldest supported Node and on other runtimes.
//     node tests/smoke/smoke.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as esm from '../../dist/index.js';
import { MockApi } from '../../dist/testing.js';
import { saveCsvFile } from '../../dist/node.js';

const require = createRequire(import.meta.url);
const cjs = require('../../dist/index.cjs');
const cjsTesting = require('../../dist/testing.cjs');

for (const [name, sdk, Mock] of [
    ['import', esm, MockApi],
    ['require', cjs, cjsTesting.MockApi],
]) {
    assert.equal(typeof sdk.Newsman, 'function', name);
    assert.equal(sdk.operations.ids().length, 212, name);

    const api = new Mock();
    api.reply([{ list_id: '1', list_name: 'Main', list_type: 'newsletter' }])
        .reply(65002)
        .replyError(403, 'Invalid API Key');
    const newsman = api.client();

    assert.deepEqual(await newsman.list.all(), [
        { list_id: '1', list_name: 'Main', list_type: 'newsletter' },
    ]);
    assert.equal(api.lastRequest.method, 'GET');

    assert.equal(
        await newsman.subscriber.saveSubscribe({
            list_id: 1,
            email: 'a@newsman.dev',
            ip: '0.0.0.0',
        }),
        65002,
    );
    assert.deepEqual(JSON.parse(api.lastRequest.body), {
        list_id: 1,
        email: 'a@newsman.dev',
        ip: '0.0.0.0',
        firstname: null,
        lastname: null,
        props: null,
    });

    await assert.rejects(newsman.list.all(), (error) => {
        assert.equal(error.name, 'AuthenticationError');
        assert.ok(error instanceof sdk.ApiError);
        assert.ok(sdk.isNewsmanError(error, 'ApiError'));

        return true;
    });

    const paged = new Mock();
    paged.reply([{ n: 1 }, { n: 2 }]).reply([{ n: 3 }]);
    const items = [];
    for await (const item of paged
        .client()
        .paginate('subscriber.search', { list_id: 1 }, { pageSize: 2 })) {
        items.push(item.n);
    }
    assert.deepEqual(items, [1, 2, 3]);
}

assert.equal(typeof saveCsvFile, 'function');
const browser = await import('../../dist/browser.js');
assert.equal(
    browser.initTracker({ remarketingId: 'a-b-c-d' }).purchase({ id: 1 }, [{ id: 1 }]),
    false,
);
assert.equal(typeof require('../../dist/browser.cjs').initTracker, 'function');
assert.equal(typeof require('../../dist/node.cjs').saveCsvFile, 'function');

// An error made by one copy of the package is recognised by the other.
assert.ok(esm.isNewsmanError(new cjs.ApiError('x', 1, 'a.b'), 'ApiError'));

const runtime = globalThis.Bun
    ? `bun ${globalThis.Bun.version}`
    : globalThis.Deno
      ? `deno ${globalThis.Deno.version.deno}`
      : `node ${process.version}`;
// The command line tool: as a class in both module systems, and as the command itself.
const { execFileSync } = await import('node:child_process');
const { fileURLToPath } = await import('node:url');
for (const cli of [await import('../../dist/cli.js'), require('../../dist/cli.cjs')]) {
    let out = '';
    const app = new cli.Application({
        env: {},
        stdout: { write: (text) => (out += text) },
        stderr: { write: () => {} },
        stdin: cli.textSource(''),
    });
    assert.equal(await app.run(['list-methods', 'segment', '--names']), cli.ExitCode.OK);
    assert.ok(out.includes('segment.all\n'));
    assert.equal(await app.run(['nope']), cli.ExitCode.USAGE);
}
const bin = fileURLToPath(new URL('../../dist/bin.js', import.meta.url));
assert.match(
    execFileSync(process.execPath, [bin, 'version'], { encoding: 'utf8' }),
    /^newsman-sdk-nodejs \d+\.\d+\.\d+/,
);
assert.match(
    execFileSync(process.execPath, [bin, 'describe', 'list.all'], { encoding: 'utf8' }),
    /^list\.all {3}GET {3}read\n/,
);
// The MCP server, in both module systems: one request in, one answer out.
for (const [mcp, Mock] of [
    [await import('../../dist/mcp.js'), MockApi],
    [require('../../dist/mcp.cjs'), cjsTesting.MockApi],
]) {
    const server = new mcp.McpServer(new Mock().client());
    const answer = JSON.parse(
        await server.handle('{"jsonrpc":"2.0","id":1,"method":"tools/list"}'),
    );
    assert.equal(answer.result.tools.length, 3);
}
const reference = await import('../../dist/reference.js');
assert.equal(reference.describeOperation('list.all').effect, 'read');
assert.equal(require('../../dist/reference.cjs').describeOperation('nope.nope'), null);

console.log(`smoke test passed on ${runtime} (SDK ${esm.VERSION})`);
