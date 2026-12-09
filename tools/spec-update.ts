/**
 * Compares the live NewsMAN OpenAPI spec with the snapshot in resources/openapi/.
 *
 *     node tools/spec-update.ts            reports the differences, exits 1 when there are any
 *     node tools/spec-update.ts --write    also replaces the snapshot; run "npm run generate" after
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SPEC_URL = 'https://api.newsman.app/docs/spec/en';
const snapshotFile = join(
    dirname(fileURLToPath(import.meta.url)),
    '..',
    'resources/openapi/newsman-v2.en.json',
);
const write = process.argv.includes('--write');

type Dict = Record<string, any>;

function fail(message: string): never {
    process.stderr.write(message + '\n');
    process.exit(2);
}

let live: string;
try {
    const response = await fetch(SPEC_URL, {
        headers: { 'User-Agent': 'newsman-sdk-nodejs spec check' },
        signal: AbortSignal.timeout(120_000),
    });
    if (response.status !== 200) {
        fail(`The live spec could not be downloaded (HTTP ${response.status}).`);
    }
    live = await response.text();
} catch (error) {
    fail(
        `The live spec could not be downloaded (${error instanceof Error ? error.message : String(error)}).`,
    );
}

const snapshot = readFileSync(snapshotFile, 'utf8');
let liveSpec: Dict;
let snapshotSpec: Dict;
try {
    liveSpec = JSON.parse(live);
    snapshotSpec = JSON.parse(snapshot);
} catch {
    fail('The live spec or the snapshot is not a readable OpenAPI document.');
}
if (typeof liveSpec.paths !== 'object' || liveSpec.paths === null) {
    fail('The live spec or the snapshot is not a readable OpenAPI document.');
}

/** A value with its object keys sorted, so two values can be compared as text. */
function stable(value: unknown): string {
    return JSON.stringify(value, (_key, inner: unknown) =>
        typeof inner === 'object' && inner !== null && !Array.isArray(inner)
            ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1)))
            : inner,
    );
}

/** operation id => what matters to the SDK */
function operationsOf(spec: Dict): Record<string, Dict> {
    const out: Record<string, Dict> = {};
    for (const item of Object.values(spec.paths as Record<string, Dict>)) {
        for (const op of Object.values(item)) {
            if (typeof op !== 'object' || op === null || op.operationId === undefined) {
                continue;
            }
            const params: Record<string, Dict> = {};
            for (const param of (op.parameters ?? []) as Dict[]) {
                params[String(param.name)] = {
                    required: Boolean(param.required),
                    schema: param.schema ?? param.content?.['application/json']?.schema ?? null,
                };
            }
            const body = (op.requestBody?.content?.['application/json']?.schema ?? {}) as Dict;
            for (const [name, schema] of Object.entries(
                (body.properties ?? {}) as Record<string, Dict>,
            )) {
                const { description: _description, ...rest } = schema;
                params[name] = {
                    required: ((body.required ?? []) as string[]).includes(name),
                    schema: rest,
                };
            }
            const errors = ((op['x-newsman-errors'] ?? []) as Dict[])
                .map((error) => `${error.code} ${error.message}`)
                .sort();

            out[String(op.operationId)] = {
                http: op['x-newsman-accepted-http'] ?? null,
                params,
                response: op.responses?.['200']?.content?.['application/json']?.schema ?? null,
                errors,
                rate: op['x-newsman-rate-limit'] ?? null,
                formats: op['x-newsman-output-formats'] ?? null,
                deprecated: Boolean(op.deprecated),
            };
        }
    }

    return out;
}

const before = operationsOf(snapshotSpec);
const after = operationsOf(liveSpec);
let differences = 0;

for (const id of Object.keys(after).sort()) {
    if (before[id] === undefined) {
        console.log(`ADDED    ${id}`);
        differences++;
    }
}
for (const id of Object.keys(before).sort()) {
    if (after[id] === undefined) {
        console.log(`REMOVED  ${id}`);
        differences++;
    }
}
for (const id of Object.keys(after).sort()) {
    const was = before[id];
    const now = after[id] as Dict;
    if (was === undefined) {
        continue;
    }
    for (const aspect of Object.keys(now)) {
        if (stable(now[aspect]) === stable(was[aspect])) {
            continue;
        }
        if (aspect === 'params') {
            const added = Object.keys(now.params).filter((name) => !(name in was.params));
            const removed = Object.keys(was.params).filter((name) => !(name in now.params));
            console.log(
                `CHANGED  ${id} params` +
                    added.map((name) => ` +${name}`).join('') +
                    removed.map((name) => ` -${name}`).join('') +
                    (added.length === 0 && removed.length === 0
                        ? ' (types or required flags)'
                        : ''),
            );
        } else {
            console.log(`CHANGED  ${id} ${aspect}`);
        }
        differences++;
    }
}

const textOnly = differences === 0 && live !== snapshot;
if (textOnly) {
    console.log('Only texts or examples changed (descriptions, code samples).');
}
if (differences === 0 && !textOnly) {
    console.log('The live spec and the snapshot are identical.');
    process.exit(0);
}
if (write) {
    writeFileSync(snapshotFile, live);
    console.log('Snapshot replaced. Run "npm run generate", then review the diff.');
    process.exit(0);
}
console.log(
    `${differences} difference(s). Run "node tools/spec-update.ts --write" and "npm run generate" to take them in.`,
);
process.exit(1);
