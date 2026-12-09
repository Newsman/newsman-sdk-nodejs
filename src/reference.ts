/**
 * Everything known about an operation, as data: what "newsman describe" prints and what the AI
 * tools read. It carries the texts of the whole API (about half a megabyte), so it is a separate
 * entry of the package: "@newsman/newsman-sdk/reference".
 */

import { OPERATION_DOCS } from './generated/docs.ts';
import { OPERATION_NOTES } from './operation-notes.ts';
import { type OperationRateLimit, type OperationRisk, operations } from './operations.ts';
import { type PagingDescription, paging } from './pagination.ts';

export interface OperationParamDescription {
    /** The types the API accepts, joined by "|": "integer|string", "null|string". */
    types: string;
    required: boolean;
    description: string;
    example?: unknown;
}

export interface OperationDescription {
    id: string;
    http: 'GET' | 'POST';
    /** What the operation does: read, write, send (makes NewsMAN send messages) or delete. */
    effect: OperationRisk;
    summary: string;
    description: string;
    /** How the API behaves, where NewsMAN's reference does not say. */
    notes: string[];
    params: Record<string, OperationParamDescription>;
    returns: { types: string; description: string; example?: unknown };
    errors: { code: number; message: string; description: string }[];
    /** Null for an operation that has no limit. */
    rate_limit: OperationRateLimit | null;
    paging: PagingDescription | null;
    csv: boolean;
    deprecated: boolean;
}

/** Null for an operation this version does not know. */
export function describeOperation(operation: string): OperationDescription | null {
    const http = operations.httpMethod(operation);
    if (http === null) {
        return null;
    }
    const doc = OPERATION_DOCS[operation];
    const required = operations.requiredParams(operation);

    const params: Record<string, OperationParamDescription> = {};
    for (const [name, types] of Object.entries(operations.paramTypes(operation))) {
        const paramDoc = doc?.params[name];
        const param: OperationParamDescription = {
            types,
            required: required.includes(name),
            description: paramDoc?.description ?? '',
        };
        if (paramDoc !== undefined && 'example' in paramDoc) {
            param.example = paramDoc.example;
        }
        params[name] = param;
    }

    return {
        id: operation,
        http,
        effect: operations.risk(operation),
        summary: doc?.summary ?? '',
        description: doc?.description ?? '',
        notes: [...(OPERATION_NOTES[operation] ?? [])],
        params,
        returns: doc?.returns ?? { types: 'unknown', description: '' },
        errors: doc?.errors ?? [],
        rate_limit: operations.rateLimit(operation),
        paging: paging.describe(operation),
        csv: doc?.csv === true,
        deprecated: doc?.deprecated === true,
    };
}

export { OPERATION_NOTES } from './operation-notes.ts';
export type { OperationRateLimit, OperationRisk } from './operations.ts';
export type { PagingDescription } from './pagination.ts';
