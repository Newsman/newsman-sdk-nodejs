import { InvalidArgumentError } from './errors.ts';
import type { ApiCaller, RequestOptions } from './generated/api.ts';
import { isPlainObject } from './util.ts';

/**
 * An order in the shape of one item of remarketing.saveOrders (order_no, email, firstname,
 * lastname, products, ...), or anything that turns into that shape with toJSON(), like the
 * Order builder of the SDK.
 */
export type OrderInput = Record<string, unknown> | { toJSON(): Record<string, unknown> };

/** What NewsMAN answered for one order of remarketing.saveOrders. */
export interface OrderSaveResult {
    saved: boolean;
    errors: string[];
    [key: string]: unknown;
}

export interface OrderSyncOptions {
    /** The most orders sent in one API call. Default 1000; NewsMAN accepts 5000. */
    ordersPerCall?: number;
}

/**
 * Sends any number of orders to NewsMAN remarketing, in calls of a bounded size.
 *
 *     const sync = new OrderSync(newsman);
 *     await sync.saveOrder(1000, order);                    // one order, now
 *     const results = await sync.saveOrders(1000, orders);  // an array, or anything "for await" reads
 *
 * NewsMAN accepts up to 5000 orders per call and saves them in the background.
 */
export class OrderSync {
    static readonly MAX_ORDERS_PER_CALL = 5000;

    readonly #client: ApiCaller;
    readonly #ordersPerCall: number;

    constructor(client: ApiCaller, options: OrderSyncOptions = {}) {
        const ordersPerCall = options.ordersPerCall ?? 1000;
        if (
            !Number.isInteger(ordersPerCall) ||
            ordersPerCall < 1 ||
            ordersPerCall > OrderSync.MAX_ORDERS_PER_CALL
        ) {
            throw new InvalidArgumentError(
                `Orders per call must be between 1 and ${OrderSync.MAX_ORDERS_PER_CALL}.`,
            );
        }
        this.#client = client;
        this.#ordersPerCall = ordersPerCall;
    }

    /**
     * Saves one order right away.
     *
     * @param listId The list linked to the website
     * @returns The NewsMAN id of the saved purchase; "already_saved" when the same order was
     *          received in the last hour; false when it could not be queued
     */
    async saveOrder(
        listId: number | string,
        order: OrderInput,
        options: RequestOptions = {},
    ): Promise<string | boolean> {
        const { products = [], ...details } = plain(order);
        const result = await this.#client.call(
            'remarketing.saveOrder',
            { list_id: listId, order_details: details, order_products: products },
            options,
        );

        return typeof result === 'string' ? result : Boolean(result);
    }

    /**
     * Saves any number of orders, in the background on NewsMAN's side.
     *
     * @param listId The list linked to the website
     * @returns order_no => { saved, errors }. NewsMAN leaves out an order whose order_no it
     *          does not accept. When a call fails, the orders of earlier calls are already queued.
     */
    async saveOrders(
        listId: number | string,
        orders: Iterable<OrderInput> | AsyncIterable<OrderInput>,
        options: RequestOptions = {},
    ): Promise<Record<string, OrderSaveResult>> {
        const results: Record<string, OrderSaveResult> = {};
        let batch: Record<string, unknown>[] = [];

        const flush = async (): Promise<void> => {
            const answer = await this.#client.call(
                'remarketing.saveOrders',
                { list_id: listId, orders: batch },
                options,
            );
            batch = [];
            if (typeof answer !== 'object' || answer === null) {
                return;
            }
            for (const [orderNo, result] of Object.entries(answer)) {
                results[orderNo] = isPlainObject(result)
                    ? ({ ...result } as OrderSaveResult)
                    : { saved: Boolean(result), errors: [] };
            }
        };

        for await (const order of orders) {
            batch.push(plain(order));
            if (batch.length >= this.#ordersPerCall) {
                await flush();
            }
        }
        if (batch.length > 0) {
            await flush();
        }

        return results;
    }
}

/** One product of an order. */
export interface OrderProduct {
    /** The product id of the shop. */
    id: number | string;
    /** The quantity ordered. */
    quantity: number;
    /** The sale price of one unit. */
    price: number | string;
    /** The variation ordered; left out when the product has none. */
    variation_code?: string;
}

/** What createOrder() takes: the fields of remarketing.saveOrders, the optional ones optional. */
export interface OrderData {
    /** The order id of the shop: a text, or a whole number above 0. */
    order_no: number | string;
    email: string;
    firstname?: string;
    lastname?: string;
    phone?: string;
    /** The status of the order, in the words of the shop platform (for example "processing"). */
    status?: string;
    /**
     * When the order was placed: a text "YYYY-MM-DD HH:MM:SS", sent as it is, or a Date, sent
     * in the time zone of the running process.
     */
    created_at?: string | Date;
    /** The amount the total was reduced by. */
    discount?: number | string;
    /** The discount code used, when there was one. */
    discount_code?: string;
    rebates?: number | string;
    /** The shipping fee; 0 when left out. */
    shipping?: number | string;
    /** The fees; 0 when left out. */
    fees?: number | string;
    /** What the buyer pays in the end, after discounts and with shipping. */
    total: number | string;
    /** The currency of the prices, for example "EUR". */
    currency: string;
    products: readonly OrderProduct[];
}

/** A checked order, in the shape of one item of remarketing.saveOrders. */
export type Order = Record<string, unknown> & {
    order_no: number | string;
    email: string;
    products: Required<OrderProduct>[];
};

/**
 * Checks an order before it is sent and fills in what NewsMAN expects to be there (phone,
 * shipping, fees, the variation code of every product).
 *
 *     const order = createOrder({
 *         order_no: 1042,
 *         email: 'john@example.org', firstname: 'John', lastname: 'Doe',
 *         products: [{ id: 23, quantity: 3, price: 24.99, variation_code: 'ZX-90' }],
 *         shipping: 15,
 *         total: 89.97, currency: 'EUR',
 *     });
 *     await new OrderSync(newsman).saveOrder(1000, order);
 *
 * @throws InvalidArgumentError When the order number, the customer, the total or the products are missing
 */
export function createOrder(data: OrderData): Order {
    if (!isPlainObject(data)) {
        throw new InvalidArgumentError('The order must be an object.');
    }
    const orderNo: unknown = data.order_no;
    const validNumber =
        (typeof orderNo === 'string' && orderNo.trim() !== '' && orderNo.trim() !== '0') ||
        (typeof orderNo === 'number' && Number.isInteger(orderNo) && orderNo >= 1);
    if (!validNumber) {
        throw new InvalidArgumentError(
            'The order number must be a text, or a whole number above 0.',
        );
    }

    const email = typeof data.email === 'string' ? data.email.trim() : '';
    const missing: string[] = [];
    if (email === '') {
        missing.push('the email of the customer (email)');
    }
    if (
        data.total === undefined ||
        data.total === null ||
        typeof data.currency !== 'string' ||
        data.currency === ''
    ) {
        missing.push('the total and the currency (total, currency)');
    }
    if (!Array.isArray(data.products) || data.products.length === 0) {
        missing.push('at least one product (products)');
    }
    if (missing.length > 0) {
        throw new InvalidArgumentError(
            `Order ${String(orderNo)} is missing ${missing.join(', ')}.`,
        );
    }

    const order: Record<string, unknown> = {
        order_no: orderNo,
        email,
        firstname: data.firstname ?? '',
        lastname: data.lastname ?? '',
        phone: data.phone ?? '',
    };
    if (data.status !== undefined) {
        order.status = data.status;
    }
    if (data.created_at !== undefined) {
        order.created_at =
            data.created_at instanceof Date
                ? localDateTime(data.created_at)
                : String(data.created_at);
    }
    if (data.discount !== undefined) {
        order.discount = data.discount;
    }
    if (data.discount_code !== undefined) {
        order.discount_code = data.discount_code;
    }
    if (data.rebates !== undefined) {
        order.rebates = data.rebates;
    }
    order.shipping = data.shipping ?? 0;
    order.fees = data.fees ?? 0;
    order.total = data.total;
    order.currency = data.currency;
    order.products = data.products.map((product) => ({
        id: product.id,
        quantity: product.quantity,
        price: product.price,
        variation_code: product.variation_code ?? '',
    }));

    return order as Order;
}

/** "YYYY-MM-DD HH:MM:SS" in the time zone of the running process. */
function localDateTime(date: Date): string {
    if (Number.isNaN(date.getTime())) {
        throw new InvalidArgumentError('The date of the order is not a valid date.');
    }
    const two = (value: number): string => String(value).padStart(2, '0');

    return (
        `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ` +
        `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`
    );
}

function plain(order: unknown): Record<string, unknown> {
    const data: unknown =
        typeof order === 'object' &&
        order !== null &&
        typeof (order as { toJSON?: unknown }).toJSON === 'function'
            ? (order as { toJSON(): unknown }).toJSON()
            : order;
    if (!isPlainObject(data)) {
        throw new InvalidArgumentError('The order must be an Order or an object.');
    }

    return data;
}
