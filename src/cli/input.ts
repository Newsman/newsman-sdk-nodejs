import { UsageError } from './exit-code.ts';

/** Options that never take a value. */
export const FLAGS: readonly string[] = [
    'help',
    'version',
    'json',
    'compact',
    'jsonl',
    'csv',
    'all',
    'yes',
    'read-only',
    'dry-run',
    'quiet',
    'force',
    'no-retry',
    'wait',
    'double-opt-in',
    'names',
    'read',
    'write',
    'allow-writes',
    'make-default',
];

const SHORT: Readonly<Record<string, string>> = {
    h: 'help',
    V: 'version',
    y: 'yes',
    q: 'quiet',
    p: 'param',
};
const SHORT_OPTION = /^-([A-Za-z])(=(.*))?$/s;

const isShort = (text: string): boolean => {
    const match = SHORT_OPTION.exec(text);

    return match !== null && Object.hasOwn(SHORT, match[1] as string);
};

/**
 * The parsed command line: the command, its arguments and its options.
 *
 * An option is "--name=value" or "--name value". The options listed in FLAGS take no value.
 * In option names "-" and "_" are the same, so "--list-id" and "--list_id" both work.
 */
export class Input {
    readonly #arguments: string[] = [];
    /** key (dashes), value (null for a flag), name as typed */
    readonly #options: [key: string, value: string | null, name: string][] = [];
    readonly #used = new Set<number>();

    /** @param argv The command line without the program name */
    constructor(argv: readonly string[]) {
        for (let i = 0; i < argv.length; i++) {
            const arg = argv[i] as string;
            if (arg === '--') {
                this.#arguments.push(...argv.slice(i + 1));
                break;
            }

            let name: string;
            let value: string | null = null;
            const short = SHORT_OPTION.exec(arg);
            if (arg.startsWith('--') && arg.length > 2) {
                name = arg.slice(2);
                const equals = name.indexOf('=');
                if (equals !== -1) {
                    value = name.slice(equals + 1);
                    name = name.slice(0, equals);
                }
            } else if (short !== null && Object.hasOwn(SHORT, short[1] as string)) {
                name = SHORT[short[1] as string] as string;
                value = short[2] === undefined ? null : (short[3] ?? '');
            } else {
                this.#arguments.push(arg);
                continue;
            }

            const key = name.replaceAll('_', '-');
            if (FLAGS.includes(key)) {
                if (value !== null && !['1', 'true', 'yes', 'on'].includes(value.toLowerCase())) {
                    if (['0', 'false', 'no', 'off', ''].includes(value.toLowerCase())) {
                        continue;
                    }
                    throw new UsageError(`The option --${name} takes no value.`);
                }
                this.#options.push([key, null, name]);
                continue;
            }

            if (value === null) {
                const next = argv[i + 1];
                if (next === undefined) {
                    throw new UsageError(`The option --${name} needs a value: --${name}=VALUE.`);
                }
                // "--firstname --dry-run": the value was forgotten. Taking the next option as the
                // value would drop a safety flag (--dry-run, --read-only) without a word.
                if (next.startsWith('--') || isShort(next)) {
                    throw new UsageError(
                        `The option --${name} needs a value, and "${next}" follows it. Write --${name}=VALUE (this form also takes a value that starts with a dash).`,
                    );
                }
                value = next;
                i++;
            }
            this.#options.push([key, value, name]);
        }
    }

    get command(): string | null {
        return this.#arguments[0] ?? null;
    }

    /** The argument at a position after the command: 0 is the first one. */
    argument(position: number): string | null {
        return this.#arguments[position + 1] ?? null;
    }

    get argumentCount(): number {
        return Math.max(0, this.#arguments.length - 1);
    }

    flag(name: string): boolean {
        let found = false;
        this.#options.forEach(([key, value], index) => {
            if (key === name && value === null) {
                this.#used.add(index);
                found = true;
            }
        });

        return found;
    }

    /** The value of an option; the last one when it was given several times. */
    value(name: string): string | null {
        return this.values(name).at(-1) ?? null;
    }

    /** Every value of an option that may be repeated. */
    values(name: string): string[] {
        const values: string[] = [];
        this.#options.forEach(([key, value], index) => {
            if (key === name && value !== null) {
                this.#used.add(index);
                values.push(value);
            }
        });

        return values;
    }

    /** The options no command asked about so far: name as typed, value. */
    remaining(): [name: string, value: string][] {
        return this.#options
            .filter((_option, index) => !this.#used.has(index))
            .map(([, value, name]) => [name, value ?? 'true']);
    }

    /** @throws UsageError When an option was given that the command does not know */
    rejectRemaining(): void {
        const rest = this.remaining();
        if (rest[0] !== undefined) {
            throw new UsageError(
                `Unknown option --${rest[0][0]}. Run "newsman help ${this.command ?? ''}".`,
            );
        }
    }
}
