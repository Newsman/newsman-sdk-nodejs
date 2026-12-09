/**
 * What an operation answers, where it is known from the real API (the API description gives only
 * "array" or "object" for most answers). Operation id => a TypeScript type; names starting with
 * a capital letter are imported from src/types.ts.
 *
 * Add an entry only for an answer that was checked against the real API.
 */
export const RESULT_TYPES: Record<string, string> = {
    'import.status': 'ImportStatus',
    'list.all': 'MailingList[]',
    'newsletter.all': 'Newsletter[]',
    'segment.all': 'Segment[]',
    'subscriber.get': 'Subscriber',
    'subscriber.getByEmail': 'Subscriber',
    'subscriber.getSubscribersBatch': 'Subscriber[]',
    'subscriber.history': 'SubscriberEvent[]',
    'subscriber.search': 'SubscriberSearchResult[]',
    'transactional.accountHistory': 'TransactionalEvent[]',
    'transactional.emailHistory': 'TransactionalEvent[]',
    'transactional.messageSend': 'SendResult[]',
    'transactional.messageSendRaw': 'SendResult[]',
    'transactional.messageSendTemplate': 'SendResult[]',
};
