/**
 * How each paged operation of the API pages, and the loop that walks its pages.
 *
 * NewsMAN pages in four ways: by page number (starting at 0 or at 1), by offset, and by a
 * "before this time" cursor. The table below is kept by hand from the parameter descriptions
 * of the spec and from how the real API behaves.
 */

import { InvalidArgumentError } from './errors.ts';
import type { ApiCaller, RequestOptions } from './generated/api.ts';
import { operations } from './operations.ts';

/**
 * - "page": the position parameter is a page number;
 * - "offset": it is the number of items to skip;
 * - "before": it is the time of the oldest item already seen.
 */
export type PagingStyle = 'page' | 'offset' | 'before';

/** How one operation pages. */
export interface PagingDescription {
    style: PagingStyle;
    position_param: string;
    size_param: string;
    /** The first position. */
    first: number;
    default_size: number;
    min_size: number;
    max_size: number;
    /** The key of the items in the answer, or null when the answer is the list itself. */
    items_key: string | null;
}

export interface PaginateOptions extends RequestOptions {
    /** Items fetched per call. Default: the SDK's choice for the operation. */
    pageSize?: number;
}

type Entry = readonly [
    style: PagingStyle,
    positionParam: string,
    sizeParam: string,
    first: number,
    defaultSize: number,
    maxSize: number,
    itemsKey: string | null,
];

const PAGED: Readonly<Record<string, Entry>> = {
    'coupons.getCouponCodes': ['page', 'start', 'limit', 1, 1000, 20000, null],
    'feeds.getFeedProducts': ['offset', 'start', 'limit', 0, 1000, 5000, null],
    'list.getSubscribers': ['page', 'start_page', 'limit', 0, 1000, 1000, null],
    'list.subscribersHistory': ['before', 'before_timestamp', 'count', 0, 1000, 5000, null],
    'newsletter.all': ['page', 'start', 'limit', 0, 100, 1000, null],
    'newsletter.subscribersHistory': ['before', 'before_timestamp', 'count', 0, 1000, 5000, null],
    'segment.getSubscribers': ['page', 'start', 'limit', 0, 1000, 1000, null],
    'sms.allCampaigns': ['page', 'start', 'limit', 0, 100, 1000, null],
    'sms.campaignSubscribersHistory': ['before', 'before_timestamp', 'count', 0, 1000, 5000, null],
    'subscriber.search': ['page', 'start', 'limit', 0, 1000, 1000, null],
    'transactional.accountHistory': ['before', 'before_timestamp', 'count', 0, 1000, 10000, null],
    'transactional.emailHistory': ['before', 'before_timestamp', 'count', 0, 1000, 10000, null],
    'whatsapp.listCatalogProducts': ['offset', 'offset', 'limit', 0, 50, 1000, 'records'],
};

/**
 * The smallest page size an operation takes, where it is not 1 (the API answers
 * "count must be between 50 and 10000").
 */
const MIN_SIZES: Readonly<Record<string, number>> = {
    'transactional.accountHistory': 50,
    'transactional.emailHistory': 50,
};

function entryOf(operation: string): Entry | undefined {
    return Object.hasOwn(PAGED, operation) ? PAGED[operation] : undefined;
}

export const paging = {
    /** The ids of the paged operations. */
    operations(): string[] {
        return Object.keys(PAGED);
    },

    supports(operation: string): boolean {
        return entryOf(operation) !== undefined;
    },

    /** How one operation pages, or null when it does not. */
    describe(operation: string): PagingDescription | null {
        const entry = entryOf(operation);
        if (entry === undefined) {
            return null;
        }

        return {
            style: entry[0],
            position_param: entry[1],
            size_param: entry[2],
            first: entry[3],
            default_size: entry[4],
            min_size: MIN_SIZES[operation] ?? 1,
            max_size: entry[5],
            items_key: entry[6],
        };
    },
};

/** @internal Use `newsman.paginate()`. */
export function paginate<Item>(
    caller: ApiCaller,
    operation: string,
    input: object,
    options: PaginateOptions,
): AsyncGenerator<Item, void, undefined> {
    const description = paging.describe(operation);
    if (description === null) {
        throw new InvalidArgumentError(
            `${operation} is not a paged operation. The paged operations are: ${Object.keys(PAGED).join(', ')}.`,
        );
    }

    const { pageSize: requested, ...requestOptions } = options;
    const pageSize = requested ?? description.default_size;
    if (
        !Number.isInteger(pageSize) ||
        pageSize < description.min_size ||
        pageSize > description.max_size
    ) {
        throw new InvalidArgumentError(
            `The page size of ${operation} must be between ${description.min_size} and ${description.max_size}.`,
        );
    }

    const params: Record<string, unknown> = { ...input };
    const walker =
        description.style === 'before'
            ? walkBefore(caller, operation, params, pageSize, description, requestOptions)
            : walk(caller, operation, params, pageSize, description, requestOptions);

    return walker as AsyncGenerator<Item, void, undefined>;
}

function isNumeric(value: unknown): value is number | string {
    if (typeof value === 'number') {
        return Number.isFinite(value);
    }

    return typeof value === 'string' && /^\s*[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?\s*$/i.test(value);
}

async function* walk(
    caller: ApiCaller,
    operation: string,
    params: Record<string, unknown>,
    pageSize: number,
    description: PagingDescription,
    options: RequestOptions,
): AsyncGenerator<unknown, void, undefined> {
    // A caller may start further on by passing the position parameter.
    const start = params[description.position_param];
    let position = isNumeric(start) ? Number(start) : description.first;
    params[description.size_param] = pageSize;

    for (;;) {
        params[description.position_param] = position;
        let page = await caller.call(operation, params, options);
        if (description.items_key !== null) {
            page =
                typeof page === 'object' && page !== null
                    ? ((page as Record<string, unknown>)[description.items_key] ?? [])
                    : [];
        }

        const items = toList(page);
        if (items.length === 0) {
            return;
        }
        yield* items;
        if (items.length < pageSize) {
            return;
        }

        position =
            description.style === 'page'
                ? Math.trunc(position) + 1
                : Math.trunc(position) + items.length;
    }
}

/**
 * Pages newest first with "give me what is before this timestamp".
 *
 * Several entries can carry the timestamp a page ends on (a campaign writes many in the same
 * instant, and NewsMAN may compare with more digits than it returns). Asking for "before the
 * last timestamp" would then skip the ones that did not fit the page. So the next page is asked
 * from just after the last timestamp, and the entries already handed over are left out. Should
 * NewsMAN include the timestamp itself in "before", the same page comes back; the walk notices
 * and asks from the last timestamp from then on.
 *
 * More entries with one timestamp than a page holds cannot be told apart by any cursor: the walk
 * moves on past them. Use a larger page size where that can happen. (With a microtime the walk
 * does that itself: it asks for twice as many, up to the largest page, before it moves on.)
 *
 * The histories of a list, a newsletter and an SMS campaign carry a microtime (four decimals).
 * Such a cursor behaves in its own way on the API, and the walk follows it:
 * - a page holds one entry less than the count asked for, so only a page two short ends the walk;
 * - a whole number other than 0 is answered with nothing;
 * - the decimals are read as a number of 1/10000 s, so "5.777" is taken as 5.0777: a cursor
 *   whose fourth decimal is 0 cannot be said, and the walk never sends one;
 * - the cut is about 1/10000 s earlier than the cursor: "before T + 0.0001" gives the entry at T
 *   only some of the time, "before T + 0.0002" always. So the walk asks from 0.0002 after the
 *   last entry.
 */
async function* walkBefore(
    caller: ApiCaller,
    operation: string,
    params: Record<string, unknown>,
    pageSize: number,
    description: PagingDescription,
    options: RequestOptions,
): AsyncGenerator<unknown, void, undefined> {
    const positionParam = description.position_param;
    params[description.size_param] = pageSize;

    const start = params[positionParam];
    if (isNumeric(start)) {
        params[positionParam] = Number(start);
    } else if (operations.requiredParams(operation).includes(positionParam)) {
        params[positionParam] = description.first;
    } else {
        // Optional: left out, NewsMAN starts from now. A zero might be read as a real moment.
        delete params[positionParam];
    }

    /** Timestamp and fingerprint of the entries handed over around the cursor. */
    let window: [timestamp: number, fingerprint: string][] = [];
    let inclusive = false;
    let steppedPast = false;
    let index = 0;
    /** True once an entry carried a microtime: the cursor is then a microtime too. */
    let fractional = false;
    /** In microtime mode: the timestamp the last page ended on. */
    let anchor: number | null = null;
    /** In microtime mode: how many of MICRO_STEPS were tried while the pages ended on one timestamp. */
    let rung = 0;
    /** The count asked for: larger than the page size while the pages end on one timestamp. */
    let count = pageSize;

    for (;;) {
        const page = toList(await caller.call(operation, params, options));
        if (page.length === 0) {
            return;
        }

        // An entry newer than the cursor means the cursor was not honoured: going on would hand
        // the same entries over again, without end.
        const cursor = params[positionParam] ?? 0;
        const newest = timestampOf(page[0]);
        if (
            index > 0 &&
            isNumeric(cursor) &&
            Number(cursor) > 0 &&
            isNumeric(newest) &&
            Number(newest) > Number(cursor) + 0.00001
        ) {
            return;
        }

        const seen = new Map<string, number>();
        for (const [, fingerprint] of window) {
            seen.set(fingerprint, (seen.get(fingerprint) ?? 0) + 1);
        }

        let fresh = 0;
        let last: unknown = null;
        for (const item of page) {
            last = item;
            const fingerprint = JSON.stringify(item) ?? '';
            const left = seen.get(fingerprint) ?? 0;
            if (left > 0) {
                seen.set(fingerprint, left - 1);
                continue;
            }
            const timestamp = timestampOf(item);
            if (isNumeric(timestamp)) {
                window.push([Number(timestamp), fingerprint]);
                fractional ||= String(timestamp).includes('.');
            }
            fresh++;
            index++;
            yield item;
        }

        // A full page can come one entry short (see above), so only a page two short is the end.
        if (page.length < count - 1) {
            return;
        }
        const lastTimestamp = timestampOf(last);
        if (!isNumeric(lastTimestamp)) {
            return;
        }
        const value = Number(lastTimestamp);

        if (fractional || String(lastTimestamp).includes('.')) {
            fractional = true;
            if (value !== anchor) {
                // The walk moved on.
                anchor = value;
                rung = 0;
                count = pageSize;
            } else if (count < description.max_size) {
                // The entries around one moment fill the page: ask for more of them at once.
                count = Math.min(description.max_size, count * 2);
            } else {
                // More of them than the largest page holds: go past, a step at a time.
                rung++;
            }
            const cursor = microCursor(value, rung);
            if (cursor === null) {
                return;
            }
            params[positionParam] = cursor;
            params[description.size_param] = count;
            window = window.filter(
                ([timestamp]) => timestamp >= value - 0.00025 && timestamp <= value + 0.00045,
            );
            continue;
        }

        // Whole seconds: "before" leaves out the entries of the second itself.
        if (fresh > 0) {
            steppedPast = false;
            params[positionParam] = inclusive ? value : value + 1;
        } else if (!inclusive) {
            // The page came back as it was: "before" includes the moment itself.
            inclusive = true;
            params[positionParam] = value;
        } else if (!steppedPast) {
            // A page full of entries with one timestamp, all handed over: go past that moment.
            steppedPast = true;
            params[positionParam] = value - 1;
        } else {
            return;
        }

        const from = value - 0.00001;
        const to = value + 1.00001;
        window = window.filter(([timestamp]) => timestamp >= from && timestamp <= to);
    }
}

/**
 * How far from the last entry a microtime cursor is put, tried in this order: the first is the
 * normal one, each next one is used when a page brought nothing new.
 */
const MICRO_STEPS = [2, 1, 0, -1] as const;

/**
 * The cursor for the entries around and before a microtime, or null when every step was tried.
 * A cursor whose fourth decimal is 0 is never given (NewsMAN would read "5.777" as 5.0777).
 */
function microCursor(last: number, rung: number): number | null {
    const units = Math.round(last * 1e4);
    let used = -1;
    for (const offset of MICRO_STEPS) {
        // The normal step moves one further when it would end in a zero; the others are left out.
        const candidates = offset === 2 ? [units + 2, units + 3] : [units + offset];
        const cursor = candidates.find((candidate) => candidate % 10 !== 0);
        if (cursor === undefined) {
            continue;
        }
        used++;
        if (used === rung) {
            return cursor / 1e4;
        }
    }

    return null;
}

function timestampOf(item: unknown): unknown {
    return typeof item === 'object' && item !== null
        ? (item as Record<string, unknown>).timestamp
        : null;
}

/** A list as it is; an object keyed by anything, as the list of its values; the rest, empty. */
function toList(value: unknown): unknown[] {
    if (Array.isArray(value)) {
        return value;
    }
    if (typeof value === 'object' && value !== null) {
        return Object.values(value);
    }

    return [];
}
