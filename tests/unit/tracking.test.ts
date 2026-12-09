import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { InvalidArgumentError, TrackingScript } from '../../src/index.ts';

const ID = '12345-1234-000000000000000000000000-0123456789abcdef0123456789abcdef';

interface TrackingCase {
    id: string;
    steps: [string, ...unknown[]][];
    js: string;
    html: string;
}

const contract = JSON.parse(
    readFileSync(new URL('../contract/php-sdk.json', import.meta.url), 'utf8'),
) as {
    from: string;
    tracking: TrackingCase[];
};

describe('the tracking script', () => {
    it.each(
        contract.tracking.map(
            (entry, index) =>
                [
                    index,
                    entry.steps.map(([method]) => method).join(', ') || 'nothing',
                    entry,
                ] as const,
        ),
    )(`is rendered as by ${contract.from}: case %i (%s)`, (_index, _name, expected) => {
        const script = new TrackingScript(expected.id);
        for (const [method, ...values] of expected.steps) {
            (script as unknown as Record<string, (...given: unknown[]) => unknown>)[method]?.(
                ...values,
            );
        }

        expect(script.renderJs()).toBe(expected.js);
        expect(script.render()).toBe(expected.html);
        expect(String(script)).toBe(expected.html);
    });

    it('cannot be closed or broken out of by a value', () => {
        const js = new TrackingScript(ID)
            .identify('a@example.org', '</script><script>alert(1)</script>', '"; alert(2); //')
            .track("it's", { html: '<!-- <b>&amp;</b> -->', line: 'a b c' })
            .renderJs();

        expect(js).not.toMatch(/<\/script|<!--|-->/i);
        expect(js).not.toContain("'");
        expect(js).not.toMatch(/[^\x20-\x7e\n]/);
        // Still the same data once the browser reads it.
        const calls: unknown[][] = [];
        const _nzm = {
            identify: (...values: unknown[]) => calls.push(values),
            track: (...values: unknown[]) => calls.push(values),
            run: () => {},
        };
        // The rendered script is run, as a browser would, to see the data arrive whole.
        // eslint-disable-next-line @typescript-eslint/no-implied-eval
        new Function(
            '_nzm',
            js
                .split('\n')
                .filter((line) => line.startsWith('_nzm.'))
                .join('\n'),
        )(_nzm);
        expect(calls).toEqual([
            [
                {
                    email: 'a@example.org',
                    first_name: '</script><script>alert(1)</script>',
                    last_name: '"; alert(2); //',
                },
            ],
            ["it's", { html: '<!-- <b>&amp;</b> -->', line: 'a b c' }],
        ]);
    });

    it('is built from the remarketing settings of the API', () => {
        const script = TrackingScript.fromSettings({
            site_id: 12345,
            list_id: '1234',
            form_id: 'abc',
            control_list_hash: 'def',
        });

        expect(script.remarketingId).toBe('12345-1234-abc-def');
        expect(() => TrackingScript.fromSettings({ site_id: 1, list_id: 2, form_id: 3 })).toThrow(
            'The remarketing settings have no control_list_hash.',
        );
        expect(() => TrackingScript.fromSettings(null)).toThrow(InvalidArgumentError);
    });

    it.each<[string, (script: TrackingScript) => unknown, RegExp]>([
        [
            'a script host that is not https',
            (s) => s.scriptHost('http://t.example'),
            /script host must be/,
        ],
        [
            'a script host with a query',
            (s) => s.scriptHost('https://t.example/?a=1'),
            /script host must be/,
        ],
        [
            'an option name that is not a name',
            (s) => s.config('a]; alert(1); [', 1),
            /option name is not valid/,
        ],
        [
            'a product without an id',
            (s) => s.viewProduct({ name: 'x' } as never),
            /product needs an id/,
        ],
        [
            'a purchase without an order id',
            (s) => s.purchase({ revenue: 1 } as never, [{ id: 1 }]),
            /needs the order id/,
        ],
        ['a purchase without products', (s) => s.purchase({ id: 1 }, []), /at least one product/],
        ['a command without a name', (s) => s.run(), /at least its name/],
        ['a value that is not data', (s) => s.run('set', 'x', 10n), /cannot be encoded/],
        ['a function as a value', (s) => s.run('set', () => 1), /cannot be encoded/],
    ])('refuses %s', (_name, build, message) => {
        expect(() => build(new TrackingScript(ID))).toThrow(InvalidArgumentError);
        expect(() => build(new TrackingScript(ID))).toThrow(message);
    });

    it.each(['', 'abc', 'a-b-c', 'a-b-c-d-e', 'a-b-c-d"'])(
        'refuses the remarketing id %j',
        (id) => {
            expect(() => new TrackingScript(id)).toThrow(InvalidArgumentError);
        },
    );
});
