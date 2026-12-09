import { describe, expect, it } from 'vitest';
import { operations, paging } from '../../src/index.ts';
import { OPERATIONS } from '../../src/generated/registry.ts';
import { last, mockClient } from './helpers.ts';

function camel(name: string): string {
    return name.replace(/[_\-\s]+(.)/g, (_match, letter: string) => letter.toUpperCase());
}

const CSV_OPERATIONS = ['automation.stats', 'list.subscribersEvolution', 'newsletter.all'];

describe('the operation registry', () => {
    it('holds the 212 operations of the 17 namespaces', () => {
        expect(operations.ids()).toHaveLength(212);
        expect(operations.namespaces()).toEqual([
            'abtest',
            'automation',
            'coupons',
            'download',
            'draft',
            'feeds',
            'import',
            'integration',
            'list',
            'newsletter',
            'remarketing',
            'segment',
            'sms',
            'subscriber',
            'transactional',
            'webhook',
            'whatsapp',
        ]);
        expect(operations.ids()).toEqual([...operations.ids()].sort());
    });

    it('knows the verb of an operation', () => {
        expect(operations.httpMethod('list.all')).toBe('GET');
        expect(operations.httpMethod('subscriber.saveSubscribe')).toBe('POST');
        expect(operations.httpMethod('nope.nope')).toBeNull();
        expect(operations.httpMethod('constructor')).toBeNull();
        expect(operations.has('list.all')).toBe(true);
        expect(operations.has('toString')).toBe(false);
        expect(operations.isRead('list.all')).toBe(true);
        expect(operations.isRead('subscriber.saveSubscribe')).toBe(false);
    });

    it('lists the required parameters in the order of the API', () => {
        expect(operations.requiredParams('subscriber.saveSubscribe')).toEqual([
            'list_id',
            'email',
            'firstname',
            'lastname',
            'ip',
            'props',
        ]);
        expect(operations.requiredParams('nope.nope')).toEqual([]);
        expect(operations.paramTypes('subscriber.saveSubscribe').firstname).toBe('null|string');
    });

    it('has 118 POST and 94 GET operations', () => {
        const verbs = operations.ids().map((id) => operations.httpMethod(id));

        expect(verbs.filter((verb) => verb === 'POST')).toHaveLength(118);
        expect(verbs.filter((verb) => verb === 'GET')).toHaveLength(94);
    });
});

describe('the effect of an operation', () => {
    it.each([
        ['read', 95],
        ['send', 21],
        ['delete', 33],
        ['write', 63],
    ])('is "%s" for %i operations', (effect, expected) => {
        expect(operations.ids().filter((id) => operations.risk(id) === effect)).toHaveLength(
            expected,
        );
    });

    it.each([
        ['list.all', 'read'],
        ['draft.getParseDraftHTMLHandlebars', 'read'],
        ['subscriber.saveSubscribe', 'write'],
        ['import.schedulejsonl', 'write'],
        ['subscriber.initSubscribe', 'send'],
        ['newsletter.confirm', 'send'],
        ['sms.sendone', 'send'],
        ['abtest.setWinner', 'send'],
        ['subscriber.saveUnsubscribe', 'delete'],
        ['segment.massUnsubscribe', 'delete'],
        ['webhook.setListWebhook', 'delete'],
        ['nope.nope', 'unknown'],
    ])('of %s is "%s"', (operation, effect) => {
        expect(operations.risk(operation)).toBe(effect);
    });
});

describe('the generated methods', () => {
    it('cover every namespace', () => {
        const { client } = mockClient();
        for (const namespace of operations.namespaces()) {
            expect(typeof (client as unknown as Record<string, unknown>)[namespace]).toBe('object');
        }
    });

    it('are exactly one per operation, plus the CSV variants', () => {
        const { client } = mockClient();
        const found: string[] = [];
        for (const namespace of operations.namespaces()) {
            const api = (client as unknown as Record<string, object>)[namespace] as object;
            found.push(
                ...Object.getOwnPropertyNames(Object.getPrototypeOf(api))
                    .filter((name) => name !== 'constructor')
                    .map((name) => `${namespace}.${name}`),
            );
        }
        const expected = [
            ...operations
                .ids()
                .map((id) => `${id.split('.')[0]}.${camel(id.split('.')[1] as string)}`),
            ...CSV_OPERATIONS.map((id) => `${id}Csv`),
        ];

        expect(found.sort()).toEqual(expected.sort());
    });

    it.each(Object.keys(OPERATIONS))('%s sends what the registry describes', async (operation) => {
        const { api, client } = mockClient();
        api.reply({ ok: true });
        const [namespace, name] = operation.split('.') as [string, string];
        const types = operations.paramTypes(operation);

        const params: Record<string, unknown> = {};
        Object.keys(types).forEach((param, position) => {
            params[param] = `value-${position}`;
        });

        const method = (client as any)[namespace][camel(name)];
        const result = await method.call((client as any)[namespace], params);

        expect(result).toEqual({ ok: true });
        expect(api.requests).toHaveLength(1);
        const request = last(api);
        expect(request.method).toBe(operations.httpMethod(operation));
        expect(request.url.split('?')[0]).toBe(`https://api.newsman.app/v2/${namespace}/${name}`);
        expect(request.operation).toBe(operation);
        expect(request.params).toEqual(params);
    });

    it.each(CSV_OPERATIONS)('%s has a CSV variant that asks for CSV', async (operation) => {
        const { api, client } = mockClient();
        api.replyCsv('a,b\n');
        const [namespace, name] = operation.split('.') as [string, string];

        const params = Object.fromEntries(
            operations.requiredParams(operation).map((param) => [param, 'x']),
        );
        const text = await (client as any)[namespace][`${camel(name)}Csv`](params);

        expect(text).toBe('a,b\n');
        expect(last(api).url.split('?')[0]).toBe(
            `https://api.newsman.app/v2/${namespace}/${name}.csv`,
        );
    });
});

describe('the paging table', () => {
    it.each(paging.operations())('%s names parameters the registry has', (operation) => {
        const description = paging.describe(operation);
        const types = operations.paramTypes(operation);

        expect(operations.has(operation)).toBe(true);
        expect(types).toHaveProperty(description?.position_param as string);
        expect(types).toHaveProperty(description?.size_param as string);
    });

    it('has thirteen operations', () => {
        expect(paging.operations()).toHaveLength(13);
        expect(paging.supports('subscriber.search')).toBe(true);
        expect(paging.supports('list.all')).toBe(false);
        expect(paging.describe('list.all')).toBeNull();
    });
});
