import { describe, expect, it } from 'vitest';
import { InvalidArgumentError, OrderSync, createOrder, type OrderData } from '../../src/index.ts';
import { mockClient } from './helpers.ts';

const data: OrderData = {
    order_no: 1042,
    email: ' john@example.org ',
    firstname: 'John',
    lastname: 'Doe',
    phone: '0723123456',
    products: [
        { id: 23, quantity: 3, price: 24.99, variation_code: 'ZX-90' },
        { id: 'sku-7', quantity: 1, price: '5.00' },
    ],
    shipping: 15,
    total: 89.97,
    currency: 'EUR',
};

describe('an order', () => {
    it('becomes one item of remarketing.saveOrders', () => {
        expect(createOrder(data)).toEqual({
            order_no: 1042,
            email: 'john@example.org',
            firstname: 'John',
            lastname: 'Doe',
            phone: '0723123456',
            shipping: 15,
            fees: 0,
            total: 89.97,
            currency: 'EUR',
            products: [
                { id: 23, quantity: 3, price: 24.99, variation_code: 'ZX-90' },
                { id: 'sku-7', quantity: 1, price: '5.00', variation_code: '' },
            ],
        });
    });

    it('carries the optional fields only when they are given', () => {
        const order = createOrder({
            ...data,
            order_no: 'A-1',
            firstname: undefined,
            phone: undefined,
            status: 'processing',
            created_at: new Date(2026, 11, 5, 9, 7, 3),
            discount: 10,
            discount_code: 'WELCOME',
            rebates: 2,
            fees: 1.5,
        });

        expect(order).toMatchObject({
            order_no: 'A-1',
            firstname: '',
            phone: '',
            status: 'processing',
            created_at: '2026-12-05 09:07:03',
            discount: 10,
            discount_code: 'WELCOME',
            rebates: 2,
            fees: 1.5,
        });
        expect(createOrder({ ...data, created_at: '2026-12-05 21:59:45' }).created_at).toBe(
            '2026-12-05 21:59:45',
        );
        expect(Object.keys(createOrder(data))).not.toContain('status');
    });

    it.each<[string, Partial<Record<keyof OrderData, unknown>>, RegExp]>([
        ['an empty order number', { order_no: ' ' }, /order number must be/],
        ['the order number 0', { order_no: 0 }, /order number must be/],
        ['the order number "0"', { order_no: '0' }, /order number must be/],
        ['a fractional order number', { order_no: 1.5 }, /order number must be/],
        [
            'no customer',
            { email: '' },
            /Order 1042 is missing the email of the customer \(email\)\./,
        ],
        ['no total', { total: undefined }, /missing the total and the currency/],
        ['no currency', { currency: '' }, /missing the total and the currency/],
        ['no products', { products: [] }, /missing at least one product/],
        ['a date that is not one', { created_at: new Date('nope') }, /not a valid date/],
    ])('is refused with %s', (_name, change, message) => {
        expect(() => createOrder({ ...data, ...change } as OrderData)).toThrow(
            InvalidArgumentError,
        );
        expect(() => createOrder({ ...data, ...change } as OrderData)).toThrow(message);
    });

    it('names everything that is missing at once', () => {
        expect(() => createOrder({ order_no: 7 } as OrderData)).toThrow(
            'Order 7 is missing the email of the customer (email), the total and the currency (total, currency), at least one product (products).',
        );
    });

    it('is sent by OrderSync with the details split from the products', async () => {
        const { api, client } = mockClient();
        api.reply('65f0c0ffee');
        await new OrderSync(client).saveOrder(1000, createOrder(data));

        expect(api.lastRequest?.params.order_details).toMatchObject({
            order_no: 1042,
            total: 89.97,
            currency: 'EUR',
        });
        expect(api.lastRequest?.params.order_details).not.toHaveProperty('products');
        expect(api.lastRequest?.params.order_products).toHaveLength(2);
    });
});
