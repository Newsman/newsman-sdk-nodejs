/** @internal Small helpers shared by the parts of the SDK. */

/** Waits; ends at once, with the caller's reason, when the signal fires. */
export function sleep(milliseconds: number, signal?: AbortSignal): Promise<void> {
    return new Promise<void>((resolve, reject) => {
        if (signal?.aborted === true) {
            reject(signal.reason as Error);

            return;
        }
        const onAbort = (): void => {
            clearTimeout(timer);
            reject(signal?.reason as Error);
        };
        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
        }, milliseconds);
        signal?.addEventListener('abort', onAbort, { once: true });
    });
}

/** The number of bytes of a text sent as UTF-8. */
export function byteLength(text: string): number {
    return new TextEncoder().encode(text).length;
}

/** True for an object written as {...}: not an array, not null, not a class instance like Date. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
    if (typeof value !== 'object' || value === null) {
        return false;
    }
    const prototype: unknown = Object.getPrototypeOf(value);

    return prototype === Object.prototype || prototype === null;
}

/** Compares two texts in a time that does not depend on where they differ. */
export function constantTimeEqual(expected: string, given: string): boolean {
    const a = new TextEncoder().encode(expected);
    const b = new TextEncoder().encode(given);
    let difference = a.length ^ b.length;
    for (let index = 0; index < a.length; index++) {
        difference |= (a[index] as number) ^ (b[index % Math.max(b.length, 1)] ?? 0);
    }

    return difference === 0;
}

/** How many single-character changes turn one text into the other. */
export function levenshtein(a: string, b: string): number {
    let previous = Array.from({ length: b.length + 1 }, (_unused, index) => index);
    for (let i = 1; i <= a.length; i++) {
        const current = [i];
        for (let j = 1; j <= b.length; j++) {
            current[j] = Math.min(
                (previous[j] as number) + 1,
                (current[j - 1] as number) + 1,
                (previous[j - 1] as number) + (a[i - 1] === b[j - 1] ? 0 : 1),
            );
        }
        previous = current;
    }

    return previous[b.length] as number;
}

/**
 * Milliseconds on a clock that only goes forward, for measuring how long something took. Not
 * the time of day: frameworks that prerender pages (Next.js) refuse a read of `Date.now()`
 * during a render, and allow this one.
 */
export function elapsedClock(): number {
    const clock = (globalThis as { performance?: { now?: () => number } }).performance;

    return typeof clock?.now === 'function' ? clock.now() : Date.now();
}
