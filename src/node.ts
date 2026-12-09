/**
 * The parts of the SDK that need Node.js itself (files on disk). Bun and Deno have them too.
 *
 *     import { saveCsvFile } from '@newsman/newsman-sdk/node';
 */

import { randomBytes } from 'node:crypto';
import { open, readFile, rename, unlink } from 'node:fs/promises';
import { basename } from 'node:path';
import { type DownloadOptions, assertDownloadUrl, openDownload } from './download.ts';
import type { EmailAttachment } from './email.ts';
import { InvalidArgumentError } from './errors.ts';
import { type WebhookEvent, webhookEventsFromForm, webhookEventsFromRequest } from './webhook.ts';

/**
 * Saves the file behind a download link, streamed to disk. A file already at the path is
 * replaced only when the download succeeded.
 *
 *     const link = await newsman.download.subscribed({ list_id: 1000 });
 *     const bytes = await saveCsvFile(link, '/path/subscribed.csv');
 *
 * @returns The size of the saved file, in bytes
 *
 * @throws InvalidArgumentError When the link is not an https URL or the path cannot be written
 * @throws TransportError       When the download fails on the network
 * @throws InvalidResponseError When the link answers anything but the file (404 once it expired)
 */
export async function saveCsvFile(
    url: string,
    path: string,
    options: DownloadOptions = {},
): Promise<number> {
    assertDownloadUrl(url);

    // Downloaded next to the target and moved over it only when complete: a link that expired
    // or a network failure must not cost the file that was already there.
    const partial = `${path}.${randomBytes(4).toString('hex')}.part`;
    const cannotWrite = (cause: unknown): InvalidArgumentError =>
        new InvalidArgumentError(`The file ${path} cannot be written.`, { cause });

    let file;
    try {
        file = await open(partial, 'wx');
    } catch (error) {
        throw cannotWrite(error);
    }

    let size = 0;
    try {
        for await (const chunk of openDownload(url, options)) {
            await file.write(chunk);
            size += chunk.length;
        }
        await file.close();
    } catch (error) {
        await file.close().catch(() => undefined);
        await unlink(partial).catch(() => undefined);
        throw error;
    }

    try {
        await rename(partial, path);
    } catch (error) {
        await unlink(partial).catch(() => undefined);
        throw cannotWrite(error);
    }

    return size;
}

/**
 * An attachment of a transactional email, read from a file on disk.
 *
 *     await mailer.send({ ..., attachments: [await attachmentFromFile('/path/invoice.pdf', { contentType: 'application/pdf' })] });
 *
 * @throws InvalidArgumentError When the file cannot be read
 */
export async function attachmentFromFile(
    path: string,
    options: { name?: string; contentType?: string } = {},
): Promise<EmailAttachment> {
    let content: Uint8Array;
    try {
        content = await readFile(path);
    } catch (error) {
        throw new InvalidArgumentError(`The file ${path} cannot be read.`, { cause: error });
    }

    return {
        name: options.name ?? basename(path),
        content,
        contentType: options.contentType ?? 'application/octet-stream',
    };
}

/** What webhookEventsFromNodeRequest() needs of a Node.js request (http.IncomingMessage, Express, Fastify's raw). */
export interface NodeRequestLike extends AsyncIterable<unknown> {
    headers: Record<string, string | string[] | undefined>;
    /** Set when a body parser ran before (Express with express.urlencoded()). */
    body?: unknown;
}

/**
 * Reads the events of a NewsMAN webhook call from a Node.js request: a plain http server,
 * Express (with or without a body parser), Fastify (`request.raw`).
 *
 *     app.post('/newsman/webhook', async (req, res) => {
 *         if (!isWebhookSecretValid(process.env.WEBHOOK_SECRET, req.query.secret)) return res.sendStatus(403);
 *         for (const event of await webhookEventsFromNodeRequest(req)) { ... }
 *         res.sendStatus(200);
 *     });
 *
 * @param maxBytes The largest body read, in bytes. Default 5 MB.
 * @returns Empty when the request is not a NewsMAN webhook call
 *
 * @throws InvalidArgumentError When the body is larger than maxBytes, or does not hold a list of events
 */
export async function webhookEventsFromNodeRequest(
    request: NodeRequestLike,
    options: { maxBytes?: number } = {},
): Promise<WebhookEvent[]> {
    if (
        typeof request.body === 'object' &&
        request.body !== null &&
        !Buffer.isBuffer(request.body)
    ) {
        return webhookEventsFromForm(request.body);
    }
    const maxBytes = options.maxBytes ?? 5_000_000;
    const header = (name: string): string | null => {
        const value = request.headers[name];

        return value === undefined ? null : Array.isArray(value) ? (value[0] ?? null) : value;
    };

    let body: Buffer;
    if (typeof request.body === 'string' || Buffer.isBuffer(request.body)) {
        body = Buffer.from(request.body);
    } else {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of request) {
            const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
            size += bytes.length;
            if (size > maxBytes) {
                throw new InvalidArgumentError(
                    'The webhook request is larger than the accepted size.',
                );
            }
            chunks.push(bytes);
        }
        body = Buffer.concat(chunks);
    }

    return webhookEventsFromRequest(
        { text: () => Promise.resolve(body.toString('utf8')), headers: { get: header } },
        { maxBytes },
    );
}

export type { DownloadOptions } from './download.ts';
