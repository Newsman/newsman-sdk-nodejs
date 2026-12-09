/**
 * The catalogue of API operations, read from the registry generated from the NewsMAN spec.
 *
 * An operation id is "namespace.method", for example "subscriber.saveSubscribe".
 */

import { OPERATIONS, RATE_LIMITS, type HttpVerb } from './generated/registry.ts';

/** What kind of effect an operation has. */
export type OperationRisk = 'read' | 'write' | 'send' | 'delete' | 'unknown';

/** The rate limit a call counts against. Operations that share a limit have the same bucket. */
export interface OperationRateLimit {
    bucket: string;
    calls: number;
    seconds: number;
}

/** Operations whose name does not tell what they do. */
const RISK_BY_HAND: Readonly<Record<string, OperationRisk>> = {
    // Picking the winner sends it to the rest of the audience.
    'abtest.setWinner': 'send',
    // Switching a workflow on makes it send.
    'automation.setWorkflowStatus': 'send',
    // Replaces the webhook the list has.
    'webhook.setListWebhook': 'delete',
};

function entry(operation: string) {
    return Object.hasOwn(OPERATIONS, operation) ? OPERATIONS[operation] : undefined;
}

export const operations = {
    has(operation: string): boolean {
        return entry(operation) !== undefined;
    },

    /** Every operation id, sorted. */
    ids(): string[] {
        return Object.keys(OPERATIONS);
    },

    /** Every API namespace, sorted. */
    namespaces(): string[] {
        return [...new Set(Object.keys(OPERATIONS).map((id) => id.slice(0, id.indexOf('.'))))];
    },

    /** The HTTP verb the operation is documented with, or null for an unknown operation. */
    httpMethod(operation: string): HttpVerb | null {
        return entry(operation)?.[0] ?? null;
    },

    /** True when the operation only reads data (it is documented as GET). */
    isRead(operation: string): boolean {
        return entry(operation)?.[0] === 'GET';
    },

    /**
     * What kind of effect the operation has:
     * - "read": it only reads data;
     * - "write": it creates or changes data;
     * - "send": it makes NewsMAN send messages to people (email, SMS, WhatsApp);
     * - "delete": it removes data, unsubscribes or anonymises people, or cancels a send;
     * - "unknown": it is not in the registry.
     *
     * The command line tool and the MCP server use it to refuse writes in read-only mode and to
     * ask before an operation that sends or deletes. It is worked out from the documented HTTP
     * verb and from the name of the method, so treat it as a guide, not as a guarantee.
     */
    risk(operation: string): OperationRisk {
        const verb = entry(operation)?.[0];
        if (verb === undefined) {
            return 'unknown';
        }
        const byHand = Object.hasOwn(RISK_BY_HAND, operation) ? RISK_BY_HAND[operation] : undefined;
        if (byHand !== undefined) {
            return byHand;
        }

        const namespace = operation.slice(0, operation.indexOf('.'));
        const method = operation.slice(operation.indexOf('.') + 1);

        if (verb === 'GET' || method.startsWith('get')) {
            return 'read';
        }
        if (
            /^(delete|remove|clear|cancel|replace|mass|anonymi[sz]e)/.test(method) ||
            /(Delete|Remove|Unsubscribe|Anonymi[sz]e)/.test(method)
        ) {
            return 'delete';
        }
        if (
            namespace !== 'import' &&
            /^(send|messageSend|confirm|schedule|resume|restart|initSubscribe)/.test(method)
        ) {
            return 'send';
        }

        return 'write';
    },

    /** Parameter name => JSON types joined by "|", required parameters first. */
    paramTypes(operation: string): Readonly<Record<string, string>> {
        return entry(operation)?.[1] ?? {};
    },

    /** The names of the required parameters, in the order of the API. */
    requiredParams(operation: string): string[] {
        const found = entry(operation);

        return found === undefined ? [] : Object.keys(found[1]).slice(0, found[2]);
    },

    /**
     * The rate limit a call to the operation counts against, or null when it counts against
     * none. An operation without its own limit, known or not, counts against the account limit
     * (bucket "account").
     */
    rateLimit(operation: string): OperationRateLimit | null {
        if (RATE_LIMITS.exempt.includes(operation)) {
            return null;
        }
        const own = Object.hasOwn(RATE_LIMITS.methods, operation)
            ? RATE_LIMITS.methods[operation]
            : undefined;
        if (own !== undefined) {
            return { bucket: own[0], calls: own[1], seconds: own[2] };
        }

        return {
            bucket: 'account',
            calls: RATE_LIMITS.account[0],
            seconds: RATE_LIMITS.account[1],
        };
    },
};
