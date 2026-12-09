// Checks the tests by breaking the code: one small change at a time is made in a source file
// (a comparison turned around, an "and" made an "or", a true made false...), the unit suite is
// run, and the change is undone. A change the suite does not notice is a behaviour no test
// holds: it is listed at the end.
//
//     node tools/break-check.mjs                    every change, every hand-written file (long)
//     node tools/break-check.mjs --every 5          one change in five
//     node tools/break-check.mjs --files client.ts,email.ts
//     node tools/break-check.mjs --count            only count the changes
//     node tools/break-check.mjs --from 120         go on after the first 120 chosen changes
//
// It edits files under src/ while it runs and puts them back, also when stopped with Ctrl+C.
// Run it on a clean working copy (or on a copy of the repository) and do nothing else there
// until it ends.

import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const args = process.argv.slice(2);
const option = (name) => {
    const index = args.indexOf(`--${name}`);

    return index === -1 ? undefined : args[index + 1];
};
const every = Number(option('every') ?? 1);
const offset = Number(option('offset') ?? 0);
const from = Number(option('from') ?? 0);
const only = option('files')?.split(',');
const countOnly = args.includes('--count');

/** [what to find, what to put in its place]. One change per match. */
const CHANGES = [
    [/ === /g, ' !== '],
    [/ !== /g, ' === '],
    [/ <= /g, ' > '],
    [/ >= /g, ' < '],
    [/ < /g, ' >= '],
    [/ > /g, ' <= '],
    [/ && /g, ' || '],
    [/ \|\| /g, ' && '],
    [/\btrue\b/g, 'false'],
    [/\bfalse\b/g, 'true'],
    [/ \+ 1\b/g, ' - 1'],
    [/ - 1\b/g, ' + 1'],
    [/\?\? /g, '&& '],
];

function sources(folder) {
    const found = [];
    for (const name of readdirSync(folder).sort()) {
        const path = join(folder, name);
        if (statSync(path).isDirectory()) {
            // The generated methods are held by the tests of the generator.
            if (name !== 'generated') {
                found.push(...sources(path));
            }
        } else if (name.endsWith('.ts') && !name.endsWith('.d.ts')) {
            found.push(path);
        }
    }

    return found;
}

/** The lines that are code: not comments, not imports, not type-only declarations. */
function isCode(line, state) {
    const text = line.trim();
    if (state.inComment) {
        if (text.includes('*/')) {
            state.inComment = false;
        }

        return false;
    }
    if (text.startsWith('/*')) {
        state.inComment = !text.includes('*/');

        return false;
    }

    return !(
        text === '' ||
        text.startsWith('//') ||
        text.startsWith('*') ||
        text.startsWith('import ') ||
        text.startsWith('export type ') ||
        text.startsWith('export interface ') ||
        text.startsWith('interface ') ||
        text.startsWith('type ')
    );
}

function mutantsOf(path) {
    const lines = readFileSync(path, 'utf8').split('\n');
    const state = { inComment: false };
    const mutants = [];
    lines.forEach((line, index) => {
        if (!isCode(line, state)) {
            return;
        }
        // The part of the line after "//" is a comment; text inside quotes is left alone.
        const code = line.replace(/\s\/\/ .*$/, '');
        for (const [pattern, replacement] of CHANGES) {
            for (const match of code.matchAll(pattern)) {
                const before = code.slice(0, match.index);
                const quotes = (before.match(/'/g) ?? []).length;
                const ticks = (before.match(/`/g) ?? []).length;
                if (quotes % 2 === 1 || ticks % 2 === 1) {
                    continue;
                }
                const changed =
                    line.slice(0, match.index) +
                    replacement +
                    line.slice(match.index + match[0].length);
                mutants.push({
                    path,
                    line: index + 1,
                    from: line.trim(),
                    to: changed.trim(),
                    index,
                    changed,
                });
            }
        }
    });

    return mutants;
}

const files = sources(join(root, 'src')).filter(
    (path) => only === undefined || only.some((name) => path.endsWith(`/${name}`)),
);
const all = files.flatMap(mutantsOf);
const chosen = all.filter((_, index) => index % every === offset % every).slice(from);
console.log(`${all.length} possible changes in ${files.length} files; ${chosen.length} chosen.`);
if (countOnly) {
    process.exit(0);
}

let restore = null;
process.on('SIGINT', () => {
    restore?.();
    process.exit(130);
});

const survivors = [];
let caught = 0;
let timedOut = 0;
const started = Date.now();
for (const [number, mutant] of chosen.entries()) {
    const original = readFileSync(mutant.path, 'utf8');
    const lines = original.split('\n');
    lines[mutant.index] = mutant.changed;
    restore = () => writeFileSync(mutant.path, original);
    writeFileSync(mutant.path, lines.join('\n'));
    let result;
    try {
        // The test runner is started directly (not through npx), so that the time limit stops
        // the runner itself and leaves nothing running behind.
        result = spawnSync(
            process.execPath,
            [
                join(root, 'node_modules/vitest/vitest.mjs'),
                'run',
                '--bail',
                '1',
                '--reporter',
                'dot',
            ],
            {
                cwd: root,
                encoding: 'utf8',
                timeout: 90_000,
                killSignal: 'SIGKILL',
                env: { ...process.env, CI: '1' },
            },
        );
    } finally {
        restore();
        restore = null;
    }
    if (result.error?.code === 'ETIMEDOUT' || result.signal !== null) {
        timedOut++;
    } else if (result.status === 0) {
        survivors.push(mutant);
        console.log(
            `NOT NOTICED  ${relative(root, mutant.path)}:${mutant.line}\n    - ${mutant.from}\n    + ${mutant.to}`,
        );
    } else {
        caught++;
    }
    if ((number + 1) % 25 === 0) {
        const seconds = Math.round((Date.now() - started) / 1000);
        console.log(
            `... ${number + 1}/${chosen.length} done in ${seconds} s, ${survivors.length} not noticed`,
        );
    }
}

console.log(
    `\n${chosen.length} changes: ${caught} noticed by the tests, ${timedOut} made the suite hang (noticed), ${survivors.length} not noticed.`,
);
process.exit(survivors.length === 0 ? 0 : 1);
