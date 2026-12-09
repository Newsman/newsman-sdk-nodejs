/**
 * Writes to the test list only (NEWSMAN_TEST_LIST_ID), with test addresses only. Nothing is
 * sent to anyone: no newsletter, no transactional message, no SMS.
 */

import { describe, expect, it } from 'vitest';
import { SubscriberImporter } from '../../src/index.ts';
import { hasAccount, liveClient, smtpAccountId, testAddress, testListId } from './env.ts';

const canWrite = hasAccount && testListId !== '' && testAddress !== '';

describe.skipIf(!canWrite)('the real API, writes to the test list', () => {
    const newsman = liveClient();
    const save = () =>
        newsman.subscriber.saveSubscribe({
            list_id: testListId,
            email: testAddress,
            firstname: '12.50',
            lastname: '1e3',
            ip: '203.0.113.10',
            props: { sdk_check: 'yes' },
        });

    it('keeps values that look like numbers through a save and a read back', async () => {
        const id = await save();
        const subscriber = await newsman.subscriber.getByEmail({
            list_id: testListId,
            email: testAddress,
        });

        expect(subscriber.firstname).toBe('12.50');
        expect(subscriber.lastname).toBe('1e3');
        expect(String(subscriber.subscriber_id)).toBe(String(id));
        expect(subscriber.props.sdk_check).toBe('yes');
    });

    it('keeps values that look like other types through an update', async () => {
        const id = await save();
        const updated = await newsman.subscriber.update({
            subscriber_id: id,
            email: testAddress,
            firstname: 'true',
            lastname: '"quoted"',
        });
        const subscriber = await newsman.subscriber.get({ subscriber_id: id });

        expect(updated).toBe(true);
        expect(subscriber.firstname).toBe('true');
        expect(subscriber.lastname).toBe('"quoted"');
    });

    it('stores the same text without the protection as a number: the reason the protection exists', async () => {
        const unprotected = liveClient({ textProtection: false });
        const id = await save();
        await unprotected.subscriber.update({
            subscriber_id: id,
            email: testAddress,
            firstname: 'Sdk',
            lastname: '1e3',
        });
        const subscriber = await newsman.subscriber.get({ subscriber_id: id });

        expect(subscriber.lastname).not.toBe('1e3');
    });

    it('carries a JSON array in a GET request', async () => {
        await save();
        const batch = (await newsman.subscriber.getSubscribersBatch({
            list_id: testListId,
            subscribers: [testAddress],
        })) as Record<string, unknown>[];

        expect(batch).toHaveLength(1);
        expect(batch[0]?.email).toBe(testAddress);
    });

    it('imports two subscribers and finds their values and properties', async () => {
        const importer = new SubscriberImporter(newsman);
        const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);

        const importIds = await importer.import(testListId, [
            {
                email: 'sdk-import-1@newsman.dev',
                firstname: 'Sdk',
                lastname: 'Import 1',
                sdk_run: stamp,
            },
            { email: 'sdk-import-2@newsman.dev', firstname: 'Sdk', sdk_run: stamp },
        ]);
        const statuses = await importer.waitUntilDone(importIds, {
            timeout: 120_000,
            interval: 4000,
        });

        expect(importIds).toHaveLength(1);
        expect(SubscriberImporter.allFinished(statuses), JSON.stringify(statuses)).toBe(true);

        const imported = (await newsman.subscriber.getByEmail({
            list_id: testListId,
            email: 'sdk-import-1@newsman.dev',
        })) as { lastname: unknown; props: Record<string, unknown> };
        expect(imported.props.sdk_run).toBe(stamp);
        expect(imported.lastname).toBe('Import 1');
    }, 150_000);

    // Writes to the SMTP account, not to the list: one test template, removed again. No message
    // is sent.
    it.skipIf(smtpAccountId === '')(
        'saves, reads, renders and deletes a stored template',
        async () => {
            const where = { list_id: testListId, account_id: smtpAccountId };
            const id = 'sdk_nodejs_live_test_html';
            try {
                expect(
                    await newsman.transactional.templateSave({
                        ...where,
                        template_id: id,
                        type: 'html',
                        content: '<p>Hello {{name}}</p>',
                    }),
                ).toBe(true);

                const all = (await newsman.transactional.templateAll(where)) as Record<
                    string,
                    Record<string, unknown>
                >;
                expect(all[id]).toMatchObject({ content: '<p>Hello {{name}}</p>', type: 'html' });

                const one = await newsman.transactional.templateGet({
                    ...where,
                    template_id: id,
                });
                expect(one.content).toBe('<p>Hello {{name}}</p>');

                const rendered = await newsman.transactional.templateRender({
                    ...where,
                    template_id: id,
                    template_engine: 'handlebars',
                    params: { name: 'Ana & <b>' },
                });
                expect(rendered.content).toBe('<p>Hello Ana &amp; &lt;b&gt;</p>');
            } finally {
                expect(
                    await newsman.transactional.templateDelete({ ...where, template_id: id }),
                ).toBe(true);
            }

            const after = await newsman.transactional.templateAll(where);
            expect(after).not.toHaveProperty(id);
        },
    );
});
