import { randomBytes } from 'node:crypto';
import {
    chmodSync,
    existsSync,
    mkdirSync,
    readFileSync,
    renameSync,
    unlinkSync,
    writeFileSync,
} from 'node:fs';
import { dirname } from 'node:path';
import { ConfigurationError } from './exit-code.ts';

export interface Profile {
    token: string;
    endpoint: string;
    read_only: boolean;
}

interface Stored {
    default_profile: string;
    profiles: Record<string, Profile>;
}

export const DEFAULT_PROFILE = 'default';

/**
 * The named accounts ("profiles") the command line tool keeps on this computer, in one JSON
 * file only its owner can read. The PHP tool reads and writes the same file, in the same format.
 */
export class ProfileStore {
    readonly path: string;

    constructor(path: string) {
        this.path = path;
    }

    /**
     * Where the file is for this user: $NEWSMAN_CONFIG, or newsman/config.json under the
     * configuration directory of the user. Null when no home directory is known.
     */
    static defaultPath(env: Readonly<Record<string, string | undefined>>): string | null {
        const trimmed = (value: string): string => value.replace(/[/\\]+$/, '');
        if ((env.NEWSMAN_CONFIG ?? '') !== '') {
            return env.NEWSMAN_CONFIG as string;
        }
        if ((env.XDG_CONFIG_HOME ?? '') !== '') {
            return `${trimmed(env.XDG_CONFIG_HOME as string)}/newsman/config.json`;
        }
        if ((env.HOME ?? '') !== '') {
            return `${trimmed(env.HOME as string)}/.config/newsman/config.json`;
        }
        if ((env.APPDATA ?? '') !== '') {
            return `${trimmed(env.APPDATA as string)}/newsman/config.json`;
        }

        return null;
    }

    static isValidName(name: string): boolean {
        return /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(name);
    }

    all(): Record<string, Profile> {
        return this.#read().profiles;
    }

    get(name: string): Profile | null {
        const profiles = this.all();

        return Object.hasOwn(profiles, name) ? (profiles[name] as Profile) : null;
    }

    /** The profile used when none is named. */
    get defaultName(): string {
        return this.#read().default_profile;
    }

    set(name: string, token: string, endpoint = '', readOnly = false, makeDefault = false): void {
        const data = this.#read();
        data.profiles[name] = { token, endpoint, read_only: readOnly };
        if (makeDefault || Object.keys(data.profiles).length === 1) {
            data.default_profile = name;
        }
        this.#write(data);
    }

    /** @returns False when there was no such profile */
    remove(name: string): boolean {
        const data = this.#read();
        if (!Object.hasOwn(data.profiles, name)) {
            return false;
        }
        delete data.profiles[name];
        if (data.default_profile === name) {
            data.default_profile = Object.keys(data.profiles)[0] ?? DEFAULT_PROFILE;
        }
        this.#write(data);

        return true;
    }

    #read(): Stored {
        const data: Stored = {
            default_profile: DEFAULT_PROFILE,
            profiles: Object.create(null) as Record<string, Profile>,
        };
        if (!existsSync(this.path)) {
            return data;
        }
        let decoded: unknown = null;
        try {
            decoded = JSON.parse(readFileSync(this.path, 'utf8'));
        } catch {
            // Reported below.
        }
        if (typeof decoded !== 'object' || decoded === null) {
            throw new ConfigurationError(
                `The configuration file ${this.path} cannot be read as JSON.`,
            );
        }
        const stored = decoded as { profiles?: unknown; default_profile?: unknown };
        if (typeof stored.profiles === 'object' && stored.profiles !== null) {
            for (const [name, value] of Object.entries(stored.profiles)) {
                const profile = value as Partial<Record<keyof Profile, unknown>> | null;
                if (typeof profile?.token !== 'string' || profile.token === '') {
                    continue;
                }
                data.profiles[name] = {
                    token: profile.token,
                    endpoint: typeof profile.endpoint === 'string' ? profile.endpoint : '',
                    read_only: profile.read_only === true,
                };
            }
        }
        if (typeof stored.default_profile === 'string' && stored.default_profile !== '') {
            data.default_profile = stored.default_profile;
        }

        return data;
    }

    #write(data: Stored): void {
        const directory = dirname(this.path);
        try {
            mkdirSync(directory, { recursive: true, mode: 0o700 });
        } catch {
            throw new ConfigurationError(`The directory ${directory} cannot be created.`);
        }
        // Written under another name with the final permissions, then moved: the keys are never
        // in a file other users can read, and a failed write leaves the old file whole.
        const temporary = `${this.path}.${randomBytes(6).toString('hex')}.tmp`;
        try {
            writeFileSync(temporary, JSON.stringify(data, null, 4) + '\n', {
                mode: 0o600,
                flag: 'wx',
            });
            chmodSync(temporary, 0o600);
            renameSync(temporary, this.path);
        } catch {
            try {
                unlinkSync(temporary);
            } catch {
                // Nothing was left behind.
            }
            throw new ConfigurationError(`The configuration file ${this.path} cannot be written.`);
        }
    }
}
