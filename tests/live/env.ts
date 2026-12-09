import { existsSync, readFileSync } from 'node:fs';
import { Newsman, type NewsmanOptions } from '../../src/index.ts';

/**
 * The live suite reads .env.local (untracked):
 *
 *     NEWSMAN_API_TOKEN=<user_id>-<api_key>
 *     NEWSMAN_TEST_LIST_ID=<the list write tests may use: test addresses only>
 *
 * Without the file every live test is skipped.
 */
function load(): Record<string, string> {
    const file = new URL('../../.env.local', import.meta.url);
    const values: Record<string, string> = {};
    if (!existsSync(file)) {
        return values;
    }
    for (const line of readFileSync(file, 'utf8').split('\n')) {
        const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
        if (match !== null) {
            values[match[1] as string] = (match[2] as string).replace(/^(['"])(.*)\1$/, '$2');
        }
    }

    return values;
}

export const env = load();
export const hasAccount = (env.NEWSMAN_API_TOKEN ?? '') !== '';
export const testListId = env.NEWSMAN_TEST_LIST_ID ?? '';

export function liveClient(options: NewsmanOptions = {}): Newsman {
    return new Newsman({ token: env.NEWSMAN_API_TOKEN, userAgentSuffix: 'live-tests', ...options });
}

/** The fixed test address of the list (a new one on every run would fill the list). */
export const testAddress = env.NEWSMAN_TEST_EMAIL ?? '';
export const smtpAccountId = env.NEWSMAN_SMTP_ACCOUNT_ID ?? '';
