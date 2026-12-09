/**
 * Keeps the examples of the documentation honest: every `js` / `ts` code block of README.md,
 * AGENTS.md and docs/guide is compiled against the source of the SDK. An example that calls a
 * method that is not there, passes a wrong parameter or imports a name that is not exported
 * fails here.
 *
 * - A block is checked on its own. It may use `newsman` (a client), `listId`, `segmentId` and
 *   `token` without declaring them: they are given when the block does not declare them itself.
 * - A block that is not meant to compile (a fragment of a class, another framework's file)
 *   opens with "```ts no-check" (or "```js no-check").
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const ROOT = new URL('../../', import.meta.url).pathname;

const ENTRIES: Record<string, string> = {
    '@newsman/newsman-sdk': 'src/index.ts',
    '@newsman/newsman-sdk/testing': 'src/testing.ts',
    '@newsman/newsman-sdk/node': 'src/node.ts',
    '@newsman/newsman-sdk/browser': 'src/browser.ts',
    '@newsman/newsman-sdk/reference': 'src/reference.ts',
    '@newsman/newsman-sdk/mcp': 'src/mcp/server.ts',
    '@newsman/newsman-sdk/cli': 'src/cli/index.ts',
};

/** Names an example may use without declaring them. */
const GIVEN: Record<string, string> = {
    newsman: "declare const newsman: import('@newsman/newsman-sdk').Newsman;",
    listId: 'declare const listId: number;',
    segmentId: 'declare const segmentId: number;',
    token: 'declare const token: string;',
};

interface Block {
    page: string;
    line: number;
    code: string;
}

function pages(): string[] {
    const guide = join(ROOT, 'docs/guide');
    const found = ['README.md', 'AGENTS.md'];
    if (existsSync(guide)) {
        for (const name of readdirSync(guide).sort()) {
            if (name.endsWith('.md')) {
                found.push(`docs/guide/${name}`);
            }
        }
    }

    return found;
}

function blocksOf(page: string): Block[] {
    const lines = readFileSync(join(ROOT, page), 'utf8').split('\n');
    const blocks: Block[] = [];
    let open: { line: number; code: string[]; checked: boolean } | null = null;
    lines.forEach((text, index) => {
        const fence = /^\s*```\s*(\S*)\s*(.*)$/.exec(text);
        if (fence === null) {
            open?.code.push(text);

            return;
        }
        if (open === null) {
            const language = (fence[1] ?? '').toLowerCase();
            open = {
                line: index + 2,
                code: [],
                checked:
                    ['js', 'ts', 'javascript', 'typescript', 'mjs'].includes(language) &&
                    !(fence[2] ?? '').includes('no-check'),
            };
        } else {
            if (open.checked) {
                blocks.push({ page, line: open.line, code: open.code.join('\n') });
            }
            open = null;
        }
    });

    return blocks;
}

function declares(code: string, name: string): boolean {
    return (
        new RegExp(`\\b(const|let|var|function|class)\\s+${name}\\b`).test(code) ||
        new RegExp(`\\b(const|let|var)\\s*[{[][^=]*\\b${name}\\b[^=]*[}\\]]\\s*=`).test(code) ||
        new RegExp(`import\\s[^;]*\\b${name}\\b[^;]*from`).test(code)
    );
}

/** The problems the compiler finds in the blocks of one page: "page:line message". */
function problemsOf(blocks: Block[]): string[] {
    const virtual = new Map<string, { block: Block; text: string; added: number }>();
    blocks.forEach((block, index) => {
        const given = Object.entries(GIVEN)
            .filter(
                ([name]) =>
                    new RegExp(`\\b${name}\\b`).test(block.code) && !declares(block.code, name),
            )
            .map(([, declaration]) => declaration);
        const prelude = [...given, 'export {};'];
        virtual.set(join(ROOT, `__doc_example_${index}.ts`), {
            block,
            text: `${prelude.join('\n')}\n${block.code}\n`,
            added: prelude.length,
        });
    });

    const options: ts.CompilerOptions = {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'],
        types: ['node'],
        strict: true,
        // Examples are written as plain JavaScript: a callback parameter has no type, and a
        // value that may be missing (an environment variable) is used as it is.
        noImplicitAny: false,
        strictNullChecks: false,
        allowImportingTsExtensions: true,
        skipLibCheck: true,
        noEmit: true,
        baseUrl: ROOT,
        paths: Object.fromEntries(Object.entries(ENTRIES).map(([name, file]) => [name, [file]])),
    };
    const host = ts.createCompilerHost(options);
    const original = {
        fileExists: host.fileExists.bind(host),
        readFile: host.readFile.bind(host),
        getSourceFile: host.getSourceFile.bind(host),
    };
    host.fileExists = (name) => virtual.has(name) || original.fileExists(name);
    host.readFile = (name) => virtual.get(name)?.text ?? original.readFile(name);
    host.getSourceFile = (name, languageVersion, ...rest) => {
        const example = virtual.get(name);

        return example === undefined
            ? original.getSourceFile(name, languageVersion, ...rest)
            : ts.createSourceFile(name, example.text, languageVersion, true);
    };

    const program = ts.createProgram([...virtual.keys()], options, host);
    const problems: string[] = [];
    for (const [name, example] of virtual) {
        const source = program.getSourceFile(name);
        if (source === undefined) {
            continue;
        }
        for (const diagnostic of [
            ...program.getSyntacticDiagnostics(source),
            ...program.getSemanticDiagnostics(source),
        ]) {
            const position = source.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
            const line = example.block.line + position.line - example.added;
            problems.push(
                `${example.block.page}:${line} ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`,
            );
        }
    }

    return problems;
}

describe('the examples of the documentation compile against the SDK', () => {
    for (const page of pages()) {
        it(page, { timeout: 60_000 }, () => {
            const blocks = blocksOf(page);

            expect(problemsOf(blocks)).toEqual([]);
        });
    }

    it('finds the examples it is meant to check', () => {
        expect(blocksOf('README.md').length).toBeGreaterThan(3);
        expect(blocksOf('AGENTS.md').length).toBeGreaterThan(2);
    });
});
