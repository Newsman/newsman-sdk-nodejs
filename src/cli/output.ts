/** Where the tool writes: anything with a write() that takes text (process.stdout is one). */
export interface TextSink {
    write(text: string): unknown;
}

/** Writes the results to the standard output and the messages to the standard error. */
export class Output {
    readonly stdout: TextSink;
    readonly #stderr: TextSink;
    quiet = false;

    constructor(stdout: TextSink, stderr: TextSink) {
        this.stdout = stdout;
        this.#stderr = stderr;
    }

    /** Writes a result. */
    write(text: string): void {
        this.stdout.write(text);
    }

    line(text = ''): void {
        this.stdout.write(text + '\n');
    }

    /** Writes a note for the person at the keyboard. Left out with --quiet. */
    note(text: string): void {
        if (!this.quiet) {
            this.#stderr.write(text + '\n');
        }
    }

    error(text: string): void {
        this.#stderr.write(text + '\n');
    }

    json(value: unknown, compact = false): void {
        this.line(encode(value, compact));
    }

    /** Writes rows as an aligned table. */
    table(headers: readonly string[], rows: readonly (readonly string[])[]): void {
        const all = [headers, ...rows];
        const widths: number[] = [];
        for (const row of all) {
            row.forEach((value, column) => {
                widths[column] = Math.max(widths[column] ?? 0, width(value));
            });
        }
        const last = headers.length - 1;
        for (const row of all) {
            const line = row
                .map((value, column) =>
                    column === last
                        ? value
                        : value + ' '.repeat((widths[column] ?? 0) - width(value) + 2),
                )
                .join('');
            this.line(line.trimEnd());
        }
    }
}

export function encode(value: unknown, compact = false): string {
    return (compact ? JSON.stringify(value) : JSON.stringify(value, null, 4)) ?? 'null';
}

/** Makes a value of an API answer safe to print on a terminal, on one line. */
export function cell(value: unknown): string {
    if (typeof value === 'boolean') {
        return value ? 'true' : 'false';
    }
    if (value === null || value === undefined) {
        return '';
    }
    const text =
        typeof value === 'string' || typeof value === 'number'
            ? String(value)
            : encode(value, true);

    // eslint-disable-next-line no-control-regex
    return text.replace(/[\x00-\x1F\x7F]+/g, ' ');
}

/** Breaks a text into lines of about 100 characters, each starting with the indent. */
export function wrap(text: string, indent: string): string {
    const limit = Math.max(40, 100 - indent.length);

    return text
        .trim()
        .split(/\r\n|\r|\n/)
        .map((paragraph) => {
            const lines: string[] = [];
            let current = '';
            for (const word of cell(paragraph).split(' ')) {
                if (current !== '' && current.length + 1 + word.length > limit) {
                    lines.push(current);
                    current = word;
                } else {
                    current = current === '' ? word : `${current} ${word}`;
                }
            }
            lines.push(current);

            return indent + lines.join('\n' + indent);
        })
        .join('\n');
}

export function shellQuote(value: string): string {
    return /^[A-Za-z0-9_@%+=:,./-]+$/.test(value) ? value : `'${value.replaceAll("'", "'\\''")}'`;
}

function width(text: string): number {
    return [...text].length;
}
