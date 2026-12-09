import { EventEmitter } from 'node:events';
import { describe, expect, it } from 'vitest';
import { StreamSource, textSource } from '../../../src/cli/index.ts';

/** Stands in for process.stdin: hands out the queued pieces one per resume(), then ends. */
class FakeStream extends EventEmitter {
    isTTY: boolean;
    raw: boolean[] = [];
    paused = true;
    readonly #pieces: string[];

    constructor(pieces: string[], isTTY = false) {
        super();
        this.#pieces = [...pieces];
        this.isTTY = isTTY;
    }

    setEncoding(): this {
        return this;
    }

    setRawMode(raw: boolean): this {
        this.raw.push(raw);

        return this;
    }

    resume(): this {
        this.paused = false;
        queueMicrotask(() => {
            const piece = this.#pieces.shift();
            if (piece === undefined) {
                this.emit('end');
            } else {
                this.emit('data', piece);
            }
        });

        return this;
    }

    pause(): this {
        this.paused = true;

        return this;
    }
}

describe('StreamSource', () => {
    it('reads lines whatever way the pieces arrive, and null at the end', async () => {
        const source = new StreamSource(new FakeStream(['first\nsec', 'ond\r\n', 'last']));

        expect(await source.readLine()).toBe('first');
        expect(await source.readLine()).toBe('second');
        expect(await source.readLine()).toBe('last');
        expect(await source.readLine()).toBeNull();
        expect(await source.readLine()).toBeNull();
    });

    it('pauses the stream between two reads, so the program can end', async () => {
        const stream = new FakeStream(['a\n', 'b\n']);
        const source = new StreamSource(stream);
        await source.readLine();

        expect(stream.paused).toBe(true);
        expect(
            stream.listenerCount('data') +
                stream.listenerCount('end') +
                stream.listenerCount('error'),
        ).toBe(0);
    });

    it('reads everything that is left', async () => {
        const source = new StreamSource(new FakeStream(['one\ntwo', '\nthree']));
        await source.readLine();

        expect(await source.readAll()).toBe('two\nthree');
    });

    it('says whether a person is at the keyboard', () => {
        expect(new StreamSource(new FakeStream([], true)).isTerminal).toBe(true);
        expect(new StreamSource(new FakeStream([])).isTerminal).toBe(false);
    });

    it('reads a secret key by key on a terminal, and puts the terminal back as it was', async () => {
        const stream = new FakeStream(['1', '2', 'x', '\u007f', '3-ab', 'c\rnext\n'], true);
        const source = new StreamSource(stream);

        expect(await source.readSecret()).toBe('123-abc');
        expect(stream.raw).toEqual([true, false]);
        expect(await source.readLine()).toBe('next');
    });

    it('gives nothing for a secret that was given up with Ctrl+C, and still puts the terminal back', async () => {
        const stream = new FakeStream(['12', '\u0003'], true);

        expect(await new StreamSource(stream).readSecret()).toBeNull();
        expect(stream.raw).toEqual([true, false]);
    });

    it('reads a piped secret as a plain line', async () => {
        const stream = new FakeStream(['123-abc\n']);

        expect(await new StreamSource(stream).readSecret()).toBe('123-abc');
        expect(stream.raw).toEqual([]);
    });

    it('passes on a failure of the stream', async () => {
        const stream = new FakeStream([]);
        stream.resume = function (this: FakeStream) {
            queueMicrotask(() => this.emit('error', new Error('broken pipe')));

            return this;
        };

        await expect(new StreamSource(stream).readLine()).rejects.toThrow('broken pipe');
    });
    it('gives what was typed when the input ends in the middle of a secret, and null when nothing was', async () => {
        const typed = new FakeStream(['12', '3'], true);
        expect(await new StreamSource(typed).readSecret()).toBe('123');
        expect(typed.raw).toEqual([true, false]);

        const nothing = new FakeStream([], true);
        expect(await new StreamSource(nothing).readSecret()).toBeNull();
        expect(nothing.raw).toEqual([true, false]);
    });

    it('answers null at once to every read after the end, without waiting on the stream', async () => {
        const stream = new FakeStream(['only\n']);
        const source = new StreamSource(stream);
        expect(await source.readLine()).toBe('only');
        expect(await source.readLine()).toBeNull();

        stream.resume = () => {
            throw new Error('The stream is read again after its end.');
        };
        expect(await source.readLine()).toBeNull();
        expect(await source.readAll()).toBe('');
    });
});

describe('textSource', () => {
    it('hands out a fixed text line by line', async () => {
        const source = textSource('a\r\nb\nc');

        expect(source.isTerminal).toBe(false);
        expect(await source.readLine()).toBe('a');
        expect(await source.readAll()).toBe('b\nc');
        expect(await source.readLine()).toBeNull();
    });
});
