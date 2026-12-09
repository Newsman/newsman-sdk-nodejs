/** Where the tool reads what is typed or piped to it. */
export interface TextSource {
    /** True when a person is at the keyboard (the input is a terminal). */
    readonly isTerminal: boolean;
    /** The next line, without its line end; null when the input has ended. */
    readLine(): Promise<string | null>;
    /** Everything that is left. */
    readAll(): Promise<string>;
    /** A line that is not shown while it is typed. Absent where the input cannot do that. */
    readSecret?(): Promise<string | null>;
}

/** The part of a Node stream the tool uses; `process.stdin` is one. */
export interface InputStream {
    isTTY?: boolean;
    setEncoding(encoding: 'utf8'): unknown;
    setRawMode?(raw: boolean): unknown;
    once(event: 'data', listener: (chunk: string) => void): unknown;
    once(event: 'end', listener: () => void): unknown;
    once(event: 'error', listener: (error: Error) => void): unknown;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the listener type of Node's own streams
    removeListener(event: string, listener: (...values: any[]) => void): unknown;
    resume(): unknown;
    pause(): unknown;
}

/**
 * Reads lines from a stream, a piece at a time: the stream is paused between two reads, so the
 * program can end while the input is still open.
 */
export class StreamSource implements TextSource {
    readonly #stream: InputStream;
    #buffer = '';
    #ended = false;

    constructor(stream: InputStream) {
        this.#stream = stream;
        stream.setEncoding('utf8');
    }

    get isTerminal(): boolean {
        return this.#stream.isTTY === true;
    }

    async readLine(): Promise<string | null> {
        for (;;) {
            const end = this.#buffer.indexOf('\n');
            if (end !== -1) {
                const line = this.#buffer.slice(0, end);
                this.#buffer = this.#buffer.slice(end + 1);

                return line.endsWith('\r') ? line.slice(0, -1) : line;
            }
            const piece = await this.#next();
            if (piece === null) {
                const rest = this.#buffer;
                this.#buffer = '';

                return rest === '' ? null : rest;
            }
            this.#buffer += piece;
        }
    }

    async readAll(): Promise<string> {
        for (;;) {
            const piece = await this.#next();
            if (piece === null) {
                const all = this.#buffer;
                this.#buffer = '';

                return all;
            }
            this.#buffer += piece;
        }
    }

    /**
     * On a terminal the keys are read one by one, so they are not shown; anywhere else this is
     * readLine().
     */
    async readSecret(): Promise<string | null> {
        const stream = this.#stream;
        if (stream.isTTY !== true || typeof stream.setRawMode !== 'function') {
            return this.readLine();
        }

        let typed = '';
        stream.setRawMode(true);
        try {
            for (;;) {
                const piece = this.#buffer !== '' ? this.#buffer : await this.#next();
                this.#buffer = '';
                if (piece === null) {
                    return typed === '' ? null : typed;
                }
                for (let index = 0; index < piece.length; index++) {
                    const key = piece[index] as string;
                    if (key === '\r' || key === '\n') {
                        this.#buffer = piece.slice(index + 1);

                        return typed;
                    }
                    if (key === '\u0003' || key === '\u0004') {
                        // Ctrl+C, Ctrl+D: nothing was given.
                        return null;
                    }
                    typed = key === '\u007f' || key === '\b' ? typed.slice(0, -1) : typed + key;
                }
            }
        } finally {
            stream.setRawMode(false);
        }
    }

    #next(): Promise<string | null> {
        if (this.#ended) {
            return Promise.resolve(null);
        }
        const stream = this.#stream;

        return new Promise((resolve, reject) => {
            const done = (): void => {
                stream.removeListener('data', onData);
                stream.removeListener('end', onEnd);
                stream.removeListener('error', onError);
                stream.pause();
            };
            const onData = (chunk: string): void => {
                done();
                resolve(String(chunk));
            };
            const onEnd = (): void => {
                done();
                this.#ended = true;
                resolve(null);
            };
            const onError = (error: Error): void => {
                done();
                reject(error);
            };
            stream.once('data', onData);
            stream.once('end', onEnd);
            stream.once('error', onError);
            stream.resume();
        });
    }
}

/** An input with a fixed text: for tests, and for a program that runs the tool itself. */
export function textSource(text = '', isTerminal = false): TextSource {
    let rest = text;

    return {
        isTerminal,
        readLine() {
            if (rest === '') {
                return Promise.resolve(null);
            }
            const end = rest.indexOf('\n');
            const line = end === -1 ? rest : rest.slice(0, end);
            rest = end === -1 ? '' : rest.slice(end + 1);

            return Promise.resolve(line.endsWith('\r') ? line.slice(0, -1) : line);
        },
        readAll() {
            const all = rest;
            rest = '';

            return Promise.resolve(all);
        },
    };
}
