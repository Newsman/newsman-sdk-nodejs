import { InvalidArgumentError } from './errors.ts';

export const DEFAULT_SCRIPT_HOST = 'https://t.newsmanapp.com';

type Product = Record<string, unknown> & { id: number | string };

/**
 * Renders the NewsMAN Remarketing JavaScript for a page made on the server: the loader and the
 * events of the page.
 *
 *     const script = TrackingScript.fromSettings(await newsman.remarketing.getSettings({ list_id: 1000 }))
 *         .currency('RON')
 *         .identify('john@example.org', 'John', 'Doe')
 *         .viewProduct({ id: 'S-003', name: 'Elkton Jacket', category: 'Jackets', price: '249' });
 *     html += script.render();         // a <script> element, to print before </body>
 *
 * Every value is encoded in a way that cannot close the script element or break out of a
 * string, so data coming from customers (names, search terms, product titles) is safe to pass.
 *
 * For pages that change in the browser without a reload (React, Vue), use the functions of
 * "@newsman/newsman-sdk/browser" instead.
 */
export class TrackingScript {
    readonly remarketingId: string;
    #scriptHost = DEFAULT_SCRIPT_HOST;
    #nonce: string | null = null;
    #currency: string | null = null;
    #sendPageview = true;
    #ecommerce = false;
    readonly #config: Record<string, unknown> = {};
    /** JavaScript statements, in order. */
    readonly #statements: string[] = [];

    /**
     * @param remarketingId The remarketing id of the list, "site-list-form-hash", from the
     *                      NewsMAN account (Settings > Remarketing)
     */
    constructor(remarketingId: string) {
        const id = typeof remarketingId === 'string' ? remarketingId.trim() : '';
        if (!/^[A-Za-z0-9]+(-[A-Za-z0-9]+){3}$/.test(id)) {
            throw new InvalidArgumentError(
                'The remarketing id must have four parts joined by dashes: site-list-form-hash.',
            );
        }
        this.remarketingId = id;
    }

    /** @param settings The answer of remarketing.getSettings */
    static fromSettings(settings: unknown): TrackingScript {
        const parts = ['site_id', 'list_id', 'form_id', 'control_list_hash'].map((key) => {
            const value: unknown =
                typeof settings === 'object' && settings !== null
                    ? (settings as Record<string, unknown>)[key]
                    : null;
            if ((typeof value !== 'string' && typeof value !== 'number') || String(value) === '') {
                throw new InvalidArgumentError(`The remarketing settings have no ${key}.`);
            }

            return String(value);
        });

        return new TrackingScript(parts.join('-'));
    }

    /** Sets the nonce of the page's Content Security Policy on the script element. */
    nonce(nonce: string | null): this {
        this.#nonce = nonce;

        return this;
    }

    /** Loads the tracking script from another host (a first-party proxy of t.newsmanapp.com). */
    scriptHost(url: string): this {
        if (!/^https:\/\/[A-Za-z0-9.-]+(:\d+)?(\/[A-Za-z0-9._~/-]*)?$/.test(url)) {
            throw new InvalidArgumentError(
                'The script host must be an https URL without a query string.',
            );
        }
        this.#scriptHost = url.replace(/\/+$/, '');

        return this;
    }

    /** Sets the currency of the prices on the page, for example "EUR". */
    currency(code: string): this {
        this.#currency = code;

        return this;
    }

    /** Sets one option of the tracker (_nzm_config), for example "no_tracking", 1. */
    config(name: string, value: unknown): this {
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
            throw new InvalidArgumentError('The option name is not valid.');
        }
        this.#config[name] = value;

        return this;
    }

    /**
     * Leaves out the page view the script sends at its end. For a script that only reports an
     * action made on a page already tracked.
     */
    withoutPageview(): this {
        this.#sendPageview = false;

        return this;
    }

    /** Tells the tracker who the visitor is, after a login or once the email is known. */
    identify(email: string, firstname = '', lastname = ''): this {
        const person: Record<string, string> = { email };
        if (firstname !== '') {
            person.first_name = firstname;
        }
        if (lastname !== '') {
            person.last_name = lastname;
        }
        this.#statements.push(`_nzm.identify(${json(person)});`);

        return this;
    }

    /** A product page was viewed. The product: id, name, category, price, and optionally brand, variant. */
    viewProduct(product: Product): this {
        this.#ecommerce = true;
        this.run('ec:addProduct', checked(product));

        return this.run('ec:setAction', 'detail');
    }

    /** Products were shown in a list (category page, search results). Each: id, name, category, and optionally list, position. */
    viewList(products: readonly Product[]): this {
        this.#ecommerce = true;
        for (const product of products) {
            this.run('ec:addImpression', checked(product));
        }

        return this;
    }

    /** A product was added to the cart. The product: id, name, price, quantity, and optionally brand, category. */
    addToCart(product: Product): this {
        this.#ecommerce = true;
        this.run('ec:addProduct', checked(product));
        this.run('ec:setAction', 'add');

        return this.run('send', 'event', 'UX', 'click', 'add to cart');
    }

    /** A product was removed from the cart. The product: id and quantity. */
    removeFromCart(product: Product): this {
        this.#ecommerce = true;
        this.run('ec:addProduct', checked(product));
        this.run('ec:setAction', 'remove');

        return this.run('send', 'event', 'UX', 'click', 'remove from cart');
    }

    /**
     * An order was placed. Print it once, on the page shown right after the purchase.
     *
     * @param order    id and revenue, and optionally affiliation, tax, shipping
     * @param products Each with id, name, category, price, quantity
     */
    purchase(
        order: Record<string, unknown> & { id: number | string },
        products: readonly Product[],
    ): this {
        const id: unknown = order?.id;
        if ((typeof id !== 'string' && typeof id !== 'number') || String(id) === '') {
            throw new InvalidArgumentError('The purchase needs the order id.');
        }
        if (!Array.isArray(products) || products.length === 0) {
            throw new InvalidArgumentError('The purchase needs at least one product.');
        }
        this.#ecommerce = true;
        for (const product of products) {
            this.run('ec:addProduct', checked(product as Product));
        }

        return this.run('ec:setAction', 'purchase', order);
    }

    /** Reports a custom event with its properties. */
    track(event: string, properties: Record<string, unknown> = {}): this {
        this.#statements.push(`_nzm.track(${json(event)}, ${json(properties)});`);

        return this;
    }

    /** Adds any other tracker command: _nzm.run(...arguments). */
    run(...commandArguments: unknown[]): this {
        if (commandArguments.length === 0) {
            throw new InvalidArgumentError('A tracker command needs at least its name.');
        }
        this.#statements.push(`_nzm.run(${commandArguments.map(json).join(', ')});`);

        return this;
    }

    /**
     * The JavaScript alone, without the script element: for a page that prints scripts through
     * its own mechanism.
     */
    renderJs(): string {
        const lines = ['var _nzm = _nzm || []; var _nzm_config = _nzm_config || [];'];
        for (const [name, value] of Object.entries(this.#config)) {
            lines.push(`_nzm_config[${json(name)}] = ${json(value)};`);
        }
        lines.push(
            '(function(w, d, e, f, c, l, n) { ["identify", "track", "run"].map(function(m) { w[f][m] = function() { w[f].push([m].concat([].slice.call(arguments))); }; });' +
                ` l = d.createElement(e); l.async = 1; l.src = (w[c].js_prefix || ${json(this.#scriptHost)}) + "/jt/t.js";` +
                ` l.setAttribute("data-site-id", ${json(this.remarketingId)});` +
                ' n = d.getElementsByTagName(e)[0]; n.parentNode.insertBefore(l, n); })(window, document, "script", "_nzm", "_nzm_config");',
        );
        if (this.#ecommerce) {
            lines.push('_nzm.run("require", "ec");');
        }
        if (this.#currency !== null) {
            lines.push(`_nzm.run("set", "currencyCode", ${json(this.#currency)});`);
        }
        lines.push(...this.#statements);
        if (this.#sendPageview) {
            lines.push('_nzm.run("send", "pageview");');
        }

        return lines.join('\n');
    }

    /** The script element, ready to print before the closing body tag. */
    render(): string {
        const nonce =
            this.#nonce === null || this.#nonce === ''
                ? ''
                : ` nonce="${this.#nonce.replace(
                      /[&<>"']/g,
                      (char) =>
                          ({
                              '&': '&amp;',
                              '<': '&lt;',
                              '>': '&gt;',
                              '"': '&quot;',
                              "'": '&#039;',
                          })[char] as string,
                  )}"`;

        return `<script${nonce}>\n${this.renderJs()}\n</script>`;
    }

    toString(): string {
        return this.render();
    }
}

function checked(product: Product): Product {
    const id: unknown =
        typeof product === 'object' && product !== null && !Array.isArray(product)
            ? product.id
            : undefined;
    if ((typeof id !== 'string' && typeof id !== 'number') || String(id) === '') {
        throw new InvalidArgumentError('A product needs an id.');
    }

    return product;
}

/**
 * JSON that is safe inside a script element and plain ASCII: the characters that could close
 * the element or a string (< > & ' "), the line separators JavaScript treats as line breaks and
 * everything outside ASCII are written as \uXXXX.
 */
function json(value: unknown): string {
    let text: string | undefined;
    try {
        text = JSON.stringify(value);
    } catch (error) {
        throw new InvalidArgumentError(
            `A value of the tracking script cannot be encoded: ${error instanceof Error ? error.message : String(error)}.`,
            { cause: error },
        );
    }
    if (text === undefined) {
        throw new InvalidArgumentError(
            'A value of the tracking script cannot be encoded: it is not data.',
        );
    }

    return (
        text
            // Escape pairs are read left to right, so the quote that ends a string is never taken
            // for an escaped one.
            .replace(/\\(.)/gs, (pair, char: string) => (char === '"' ? '\\u0022' : pair))
            .replace(
                /[<>&']/g,
                (char) =>
                    ({ '<': '\\u003C', '>': '\\u003E', '&': '\\u0026', "'": '\\u0027' })[
                        char
                    ] as string,
            )
            .replace(
                /[\u0080-￿]/g,
                (char) => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'),
            )
    );
}
