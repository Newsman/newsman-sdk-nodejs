import { describe, expect, it } from 'vitest';
import { InvalidArgumentError, OrderSync } from '../../src/index.ts';
import { mockClient, thrownBy } from './helpers.ts';

const order = (number: number) => ({
    order_no: String(number),
    email: `buyer${number}@newsman.dev`,
    products: [{ id: 'p1', quantity: 1, price: 10 }],
});

describe('sending orders', () => {
    it('saves orders in chunks and merges the results', async () => {
        const { api, client } = mockClient();
        api.reply({
            1: { saved: true, errors: [] },
            2: { saved: false, errors: ['Invalid email'] },
        }).reply({ 3: true });

        const results = await new OrderSync(client, { ordersPerCall: 2 }).saveOrders(1000, [
            order(1),
            order(2),
            order(3),
        ]);

        expect(results).toEqual({
            1: { saved: true, errors: [] },
            2: { saved: false, errors: ['Invalid email'] },
            3: { saved: true, errors: [] },
        });
        expect(api.requests.map((request) => request.operation)).toEqual([
            'remarketing.saveOrders',
            'remarketing.saveOrders',
        ]);
        expect(api.requests.map((request) => (request.params.orders as unknown[]).length)).toEqual([
            2, 1,
        ]);
        expect(api.requests[0]?.params.list_id).toBe(1000);
    });

    it('accepts objects that turn themselves into an order, and async sources', async () => {
        const { api, client } = mockClient();
        api.reply({ 1: true, 2: true });
        async function* source() {
            yield { toJSON: () => order(1) };
            yield order(2);
        }

        await new OrderSync(client).saveOrders(1000, source());

        expect(api.lastRequest?.params.orders).toEqual([order(1), order(2)]);
    });

    it('sends nothing for no orders', async () => {
        const { api, client } = mockClient();

        expect(await new OrderSync(client).saveOrders(1000, [])).toEqual({});
        expect(api.requests).toHaveLength(0);
    });

    it('saves one order, splitting the details from the products', async () => {
        const { api, client } = mockClient();
        api.reply('65f0c0ffee').reply('already_saved').reply(false);
        const sync = new OrderSync(client);

        expect(await sync.saveOrder(1000, order(7))).toBe('65f0c0ffee');
        expect(api.lastRequest?.operation).toBe('remarketing.saveOrder');
        expect(api.lastRequest?.params).toEqual({
            list_id: 1000,
            order_details: { order_no: '7', email: 'buyer7@newsman.dev' },
            order_products: [{ id: 'p1', quantity: 1, price: 10 }],
        });
        expect(await sync.saveOrder(1000, order(7))).toBe('already_saved');
        expect(await sync.saveOrder(1000, { order_no: '8' })).toBe(false);
        expect(api.lastRequest?.params.order_products).toEqual([]);
    });

    it.each([0, 5001, 1.5])('refuses %d orders per call', (ordersPerCall) => {
        expect(() => new OrderSync(mockClient().client, { ordersPerCall })).toThrow(
            InvalidArgumentError,
        );
    });

    it('refuses an order that is not an object', async () => {
        const { api, client } = mockClient();

        expect(
            await thrownBy(() => new OrderSync(client).saveOrder(1000, 'x' as never)),
        ).toBeInstanceOf(InvalidArgumentError);
        expect(api.requests).toHaveLength(0);
    });
});
