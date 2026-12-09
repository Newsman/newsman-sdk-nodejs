export { Newsman, MAX_QUERY_STRING_LENGTH } from './client.ts';
export {
    Config,
    DEFAULT_ENDPOINT,
    DEFAULT_MAX_RETRIES,
    DEFAULT_RETRY_DELAY,
    DEFAULT_TIMEOUT,
    type FetchLike,
    type Logger,
    type LogLevel,
    type NewsmanOptions,
} from './config.ts';
export {
    AccessDeniedError,
    ApiError,
    ApiErrorCode,
    AuthenticationError,
    ImportInterruptedError,
    InvalidArgumentError,
    InvalidResponseError,
    MissingParameterError,
    NewsmanError,
    OAuthError,
    OAuthErrorCode,
    RateLimitError,
    ServerError,
    TransportError,
    UnknownOperationError,
    isNewsmanError,
    type NewsmanErrorName,
} from './errors.ts';
export {
    SendState,
    SendStatus,
    TransactionalMailer,
    buildEmail,
    MAX_CC,
    toAndCc,
    type BuiltEmail,
    type EmailAddress,
    type EmailAttachment,
    type EmailImage,
    type EmailMessage,
    type EmailRecipient,
    type SendStateName,
    type TransactionalMailerOptions,
} from './email.ts';
export { readCsvRows, type DownloadOptions } from './download.ts';
export {
    SubscriberImporter,
    type ImportOptions,
    type ImportSubscriber,
    type SubscriberImporterOptions,
    type WaitOptions,
} from './import.ts';
export {
    DEFAULT_OAUTH_BASE_URL,
    OAuthClient,
    OAuthToken,
    type OAuthClientOptions,
    type OAuthList,
} from './oauth.ts';
export { operations, type OperationRateLimit, type OperationRisk } from './operations.ts';
export {
    OrderSync,
    createOrder,
    type Order,
    type OrderData,
    type OrderInput,
    type OrderProduct,
    type OrderSaveResult,
    type OrderSyncOptions,
} from './orders.ts';
export {
    paging,
    type PaginateOptions,
    type PagingDescription,
    type PagingStyle,
} from './pagination.ts';
export {
    InMemoryRateLimiter,
    type InMemoryRateLimiterOptions,
    type RateLimiter,
} from './rate-limit.ts';
export {
    ImportState,
    ListType,
    NewsletterStatus,
    SubscriberStatus,
    TransactionalAction,
    normalizeSubscriber,
    type ImportStatus,
    type MailingList,
    type Newsletter,
    type NormalizedSubscriber,
    type Segment,
    type SendResult,
    type Subscriber,
    type SubscriberEvent,
    type SubscriberSearchResult,
    type TransactionalEvent,
} from './types.ts';
export { DEFAULT_SCRIPT_HOST, TrackingScript } from './tracking.ts';
export { VERSION } from './version.ts';
export {
    LIST_WEBHOOK_EVENTS,
    WEBHOOK_FIELD,
    WebhookEvent,
    WebhookEventType,
    isWebhookSecretValid,
    parseWebhookEvents,
    webhookEventsFromForm,
    webhookEventsFromRequest,
} from './webhook.ts';
export type * from './generated/api.ts';
