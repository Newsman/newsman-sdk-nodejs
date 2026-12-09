/*
 * This file is generated from the NewsMAN OpenAPI spec by tools/generate.ts.
 * Do not edit it by hand: change the generator and run "npm run generate".
 */

import type { ImportStatus, MailingList, Newsletter, Segment, SendResult, Subscriber, SubscriberEvent, SubscriberSearchResult, TransactionalEvent } from '../types.ts';

/** Settings of one call. */
export interface RequestOptions {
    /** Stops the call when the signal is aborted. */
    signal?: AbortSignal;
    /** How long this call may take, in milliseconds, in place of the timeout of the client. */
    timeout?: number;
}

/** @internal What the generated classes need from the client. */
export interface ApiCaller {
    call(operation: string, params?: object, options?: RequestOptions): Promise<unknown>;
    callCsv(operation: string, params?: object, options?: RequestOptions): Promise<string>;
}

/** Parameters of abtest.createVariant. */
export interface AbtestCreateVariantParams {
    /**
     * The parent newsletter_id for which this variant is created
     */
    newsletter_id: number | string;
    /**
     * The html content of the variant. If false or empty, it will use the parent content.
     */
    html: string | boolean;
    /**
     * The text alternative of the variant. If false or empty, it will use the parent content.
     */
    text: string | boolean;
    /**
     * Hash array with variant props. Allowed keys are: - `encoding` - the default encoding of this
     * variant (default is utf-8). optional - `subject` - the variant subject, a string of 3 to 500
     * characters, counted after conversion to the variant's encoding. if missing it will use the
     * parent value. optional - `from_name` - the variant from name, a non-empty string. if missing
     * it will use the parent value. optional - `from_email` - the variant from email, a sender the
     * list may send from. if missing it will use the parent value. optional
     */
    props: unknown[] | Record<string, unknown>;
}

/** Parameters of abtest.deleteVariant. */
export interface AbtestDeleteVariantParams {
    /**
     * The parent newsletter_id
     */
    newsletter_id: number | string;
    /**
     * The variant id to be deleted
     */
    variant_id: number | string;
}

/** Parameters of abtest.getTestProps. */
export interface AbtestGetTestPropsParams {
    /**
     * The ID of the list for which to get the ips
     */
    newsletter_id: number | string;
}

/** Parameters of abtest.getVariant. */
export interface AbtestGetVariantParams {
    /**
     * The parent newsletter_id
     */
    newsletter_id: number | string;
    /**
     * The variant id
     */
    variant_id: number | string;
}

/** Parameters of abtest.getVariantsIds. */
export interface AbtestGetVariantsIdsParams {
    /**
     * The ID of the newsletter for which to get the variants ids
     */
    newsletter_id: number | string;
}

/** Parameters of abtest.setTestProps. */
export interface AbtestSetTestPropsParams {
    /**
     * The parent newsletter_id
     */
    newsletter_id: number | string;
    /**
     * Hash array with test properties. Allowed keys are: - `test_duration` - the duration which we
     * wait after the test was sent in order to pick a winner. value is specified in minutes.
     * required - `winner_method` - the winner detection method. Can be: open, click, manual. open
     * for open rate, click for click rate, manual for manual selection. required -
     * `test_group_size` - the size (percent) of the test group. required
     */
    props: unknown[] | Record<string, unknown>;
}

/** Parameters of abtest.setWinner. */
export interface AbtestSetWinnerParams {
    /**
     * The parent newsletter_id
     */
    newsletter_id: number | string;
    /**
     * The variant id of the winner
     */
    variant_id: number | string;
}

/** Parameters of automation.all. */
export interface AutomationAllParams {
    /**
     * The ID of the list for which to get the workflows
     */
    list_id: number | string;
    /**
     * The name of the workflow
     */
    name: string;
    /**
     * Type of workflow can be: - `all` - all workflows - `sub_date` - `newsletter_view` -
     * `newsletter_click` - `advanced` - `unsub` - `manual` - `ecommerce_cart_update` -
     * `ecommerce_order_completed` - `ecommerce_product_view` - `segment_add` - `segment_remove` -
     * `productalert_stock` - `productalert_price`
     */
    type: string;
    /**
     * Status of workflow can be: - `all` - all workflows - `0` - inactive - `1` - active
     */
    status: number | string | boolean;
    /**
     * Start of the period between which the workflow was updated
     */
    start_date: string | boolean;
    /**
     * End of the period between which the workflow was updated
     */
    stop_date: string | boolean;
}

/** Parameters of automation.getWorkflow. */
export interface AutomationGetWorkflowParams {
    /**
     * The ID of the workflow for which to get the data
     */
    workflow_id: string;
}

/** Parameters of automation.setWorkflowStatus. */
export interface AutomationSetWorkflowStatusParams {
    /**
     * The ID of the workflow for which to update the status
     */
    workflow_id: string;
    /**
     * The status of the workflow: 0 (inactive) or 1 (active)
     */
    status: number | string;
}

/** Parameters of automation.stats. */
export interface AutomationStatsParams {
    /**
     * The ID of the list for which to get the workflows
     */
    list_id: number | string;
    /**
     * Optional, ids to filter stats from certain workflows (array or string with comma-separated
     * ids). If missing stats will be fetched for all the workflows in the list.
     */
    workflow_ids?: string | boolean | unknown[];
    /**
     * Optional, the id of a specific workflow trigger for which to filter the stats; requires
     * workflow_ids (error 13006 otherwise)
     */
    trigger_id?: number | string | boolean;
    /**
     * Optional, Start of the period for which to fetch the stats
     */
    start_date?: string | boolean;
    /**
     * Optional, End of the period for which to fetch the stats
     */
    stop_date?: string | boolean;
    /**
     * Optional, searches for the last days specified by the value (eg: 90). Can be used as an
     * alternative for start_date and stop_date.
     */
    days?: number | string | boolean;
    /**
     * Optional, the period is defined by the month (eg: 5 or 2025-05). Can be used as an
     * alternative for start_date and stop_date
     */
    month?: number | string | boolean;
}

/** Parameters of coupons.addCoupon. */
export interface CouponsAddCouponParams {
    /**
     * The ID of the list to which the coupon will be added
     */
    list_id: number | string;
    /**
     * The name of the coupon which will be added
     */
    name: string;
    /**
     * The status of the coupon (1 for active, 0 for inactive)
     */
    status: number | string;
    /**
     * The type of the coupon. It can be import or api
     */
    type: string;
    /**
     * Array containing parameters related to the coupon type. If the type is import, the allowed
     * keys are: notify_drops_below (int, when the number of codes drops below this limit, a
     * notification will be sent), notify_drops_email (when there aren't enough codes available,
     * the notification will be sent to these emails. It can be array or string - comma separated
     * emails). If the type is api, the allowed keys are: api_url (the webhook url), api_prefix
     * (the prefix for the codes, may be empty), discount_type (percent, fixed or free_shipping),
     * discount_percent (the discount percentage value if the discount type is percent),
     * discount_fixed (the value of the fixed discount if the type is fixed),
     * minimum_purchase_amount (the minimum purchase amount for which the codes may be applied),
     * regen_min_count_below (when the number of codes drops below this limit, new codes will be
     * generated), regen_codes_count (the number of codes to be generated when there are not enough
     * available codes), regen_codes_batch_size (how many codes should be generated per call),
     * api_currency (RON or EUR or empty / null)
     */
    type_data: unknown[] | Record<string, unknown>;
    /**
     * When should the codes of this coupon expire (after import or API generate). You may send an
     * empty string, or null, or false for no expiration. If the codes should expire, send an array
     * with the following keys: expire_type (days, hours or date) and expire_value (int or string).
     * If expire_type is days or hours, expire_value should be the number of days or hours at which
     * the code expires after generation (int). If expire_type is date, expire_value should be a
     * date in YYYY-MM-DD format.
     */
    expire: string | boolean | unknown[] | Record<string, unknown>;
}

/** Parameters of coupons.clearCouponCodes. */
export interface CouponsClearCouponCodesParams {
    /**
     * The ID of the list to which the coupon belongs
     */
    list_id: number | string;
    /**
     * The ID of the coupon for which to clear codes
     */
    coupon_id: string;
}

/** Parameters of coupons.deleteCoupon. */
export interface CouponsDeleteCouponParams {
    /**
     * The ID of the list to which the coupon belongs
     */
    list_id: number | string;
    /**
     * The ID of the coupon which will de deleted
     */
    coupon_id: string;
}

/** Parameters of coupons.generateCouponCodes. */
export interface CouponsGenerateCouponCodesParams {
    /**
     * The ID of the list to which the coupon belongs
     */
    list_id: number | string;
    /**
     * The ID of the coupon for which to generate codes
     */
    coupon_id: string;
    /**
     * The number of codes to generate. You may set 0 or false to use the default settings of the
     * coupon.
     */
    total_to_generate: number | string | boolean;
}

/** Parameters of coupons.getByName. */
export interface CouponsGetByNameParams {
    /**
     * The ID of the list to which the coupon belongs
     */
    list_id: number | string;
    /**
     * The ID of the coupon for which to fetch the data by name
     */
    name: string;
}

/** Parameters of coupons.getCoupon. */
export interface CouponsGetCouponParams {
    /**
     * The ID of the list to which the coupon belongs
     */
    list_id: number | string;
    /**
     * The ID of the coupon for which to fetch the data
     */
    coupon_id: string;
}

/** Parameters of coupons.getCouponCodes. */
export interface CouponsGetCouponCodesParams {
    /**
     * The ID of the list to which the coupon belongs
     */
    list_id: number | string;
    /**
     * The ID of the coupon for which to return the codes
     */
    coupon_id: string;
    /**
     * Key / value array through which the codes can be filtered. The available keys are: code,
     * status (any, available, sent, expired), sent_to (string email). You may set this parameter
     * to false or an empty array if you do not wish to filter codes
     */
    filter: boolean | unknown[] | Record<string, unknown>;
    /**
     * The page number to start. Defaults to first page (start = 1).
     */
    start: number | string;
    /**
     * The number of results to return per page. Defaults to 100. Upper limit is 20000.
     */
    limit: number | string;
}

/** Parameters of coupons.getCoupons. */
export interface CouponsGetCouponsParams {
    /**
     * The ID of the list for which to get the coupons
     */
    list_id: number | string;
}

/** Parameters of coupons.importCouponCodes. */
export interface CouponsImportCouponCodesParams {
    /**
     * The ID of the list to which the coupon belongs
     */
    list_id: number | string;
    /**
     * The ID of the coupon for which to import codes
     */
    coupon_id: string;
    /**
     * The number of codes to generate. You may send up to 20000 codes per call.
     */
    codes: unknown[] | Record<string, unknown>;
}

/** Parameters of coupons.updateCoupon. */
export interface CouponsUpdateCouponParams {
    /**
     * The ID of the list to which the coupon belongs
     */
    list_id: number | string;
    /**
     * The ID of the coupon which is to be updated
     */
    coupon_id: string;
    /**
     * The status of the coupon (1 for active, 0 for inactive). You may send null or false to keep
     * the current status.
     */
    status: number | string;
    /**
     * Array containing parameters related to the coupon type. If the type is import, the allowed
     * keys are: notify_drops_below (int, when the number of codes drops below this limit, a
     * notification will be sent), notify_drops_email (when there aren't enough codes available,
     * the notification will be sent to these emails. It can be array or string - comma separated
     * emails). If the type is api, the allowed keys are: api_url (the webhook url), api_prefix
     * (the prefix for the codes, may be empty), discount_type (percent, fixed or free_shipping),
     * discount_percent (the discount percentage value if the discount type is percent),
     * discount_fixed (the value of the fixed discount if the type is fixed),
     * minimum_purchase_amount (the minimum purchase amount for which the codes may be applied),
     * regen_min_count_below (when the number of codes drops below this limit, new codes will be
     * generated), regen_codes_count (the number of codes to be generated when there are not enough
     * available codes), regen_codes_batch_size (how many codes should be generated per call),
     * api_currency (RON or EUR or empty / null). You may send null or false to keep the current
     * data.
     */
    type_data: boolean | unknown[] | Record<string, unknown>;
    /**
     * When should the codes of this coupon expire (after import or API generate). You may send an
     * empty string, or null, or false for no expiration. If the codes should expire, send an array
     * with the following keys: expire_type (days, hours or date) and expire_value (int or string).
     * If expire_type is days or hours, expire_value should be the number of days or hours at which
     * the code expires after generation (int). If expire_type is date, expire_value should be a
     * date in YYYY-MM-DD format. You may send null or false to keep the current data.
     */
    expire: string | boolean | unknown[] | Record<string, unknown>;
}

/** Parameters of download.bounced. */
export interface DownloadBouncedParams {
    /**
     * The ID of the list for which to get the bounced users
     */
    list_id: number | string;
}

/** Parameters of download.newsletterBounced. */
export interface DownloadNewsletterBouncedParams {
    /**
     * The ID of the list that contains the newsletter for which to get the users
     */
    list_id: number | string;
    /**
     * The ID of the newsletter for which to get the users; it must be a newsletter of `list_id`,
     * otherwise error 131 is returned
     */
    newsletter_id: number | string;
    /**
     * Only bounces on or after this date are listed, as YYYY-MM-DD
     */
    start_date: number | string;
    /**
     * Only bounces on or before this date are listed, as YYYY-MM-DD
     */
    stop_date: number | string;
}

/** Parameters of download.newsletterClicked. */
export interface DownloadNewsletterClickedParams {
    /**
     * The ID of the list that contains the newsletter for which to get the users
     */
    list_id: number | string;
    /**
     * The ID of the newsletter for which to get the users; it must be a newsletter of `list_id`,
     * otherwise error 131 is returned
     */
    newsletter_id: number | string;
    /**
     * Required but not used: the file lists every subscriber who clicked the newsletter, whatever
     * the date
     */
    start_date: number | string;
    /**
     * Required but not used, like `start_date`
     */
    stop_date: number | string;
}

/** Parameters of download.newsletterReportedSpam. */
export interface DownloadNewsletterReportedSpamParams {
    /**
     * The ID of the list that contains the newsletter for which to get the users
     */
    list_id: number | string;
    /**
     * The ID of the newsletter for which to get the users; it must be a newsletter of `list_id`,
     * otherwise error 131 is returned
     */
    newsletter_id: number | string;
    /**
     * Only spam reports on or after this date are listed, as YYYY-MM-DD
     */
    start_date: number | string;
    /**
     * Required but not used: the period has no end date
     */
    stop_date: number | string;
}

/** Parameters of download.newsletterSent. */
export interface DownloadNewsletterSentParams {
    /**
     * The ID of the list that contains the newsletter for which to get the users
     */
    list_id: number | string;
    /**
     * The ID of the newsletter for which to get the users; it must be a newsletter of `list_id`,
     * otherwise error 131 is returned
     */
    newsletter_id: number | string;
    /**
     * Required but not used: the file lists every subscriber who received the newsletter, whatever
     * the date
     */
    start_date: number | string;
    /**
     * Required but not used, like `start_date`
     */
    stop_date: number | string;
}

/** Parameters of download.newsletterUnsubscribes. */
export interface DownloadNewsletterUnsubscribesParams {
    /**
     * The ID of the list that contains the newsletter for which to get the users
     */
    list_id: number | string;
    /**
     * The ID of the newsletter for which to get the users; it must be a newsletter of `list_id`,
     * otherwise error 131 is returned
     */
    newsletter_id: number | string;
    /**
     * Only unsubscribes on or after this date are listed, as YYYY-MM-DD
     */
    start_date: number | string;
    /**
     * Required but not used: the period has no end date
     */
    stop_date: number | string;
}

/** Parameters of download.newsletterViewed. */
export interface DownloadNewsletterViewedParams {
    /**
     * The ID of the list that contains the newsletter for which to get the users
     */
    list_id: number | string;
    /**
     * The ID of the newsletter for which to get the users; it must be a newsletter of `list_id`,
     * otherwise error 131 is returned
     */
    newsletter_id: number | string;
    /**
     * Required but not used: the file lists every subscriber who viewed the newsletter, whatever
     * the date
     */
    start_date: number | string;
    /**
     * Required but not used, like `start_date`
     */
    stop_date: number | string;
}

/** Parameters of download.reported_spam. */
export interface DownloadReportedSpamParams {
    /**
     * The ID of the list for which to get the users of this list which reported newsletters as
     * spam
     */
    list_id: number | string;
}

/** Parameters of download.search. */
export interface DownloadSearchParams {
    /**
     * The ID of the list for which to get the users
     */
    list_id: number | string;
    /**
     * The status filters, a hash array with one or more of: - `subscribe_status`: 1 for
     * subscribed, 0 for unsubscribed, `"any"` for both; default: 1 - `bounce_status`: 1 for
     * bounced, 0 for not bounced, `"any"` for both; default: 0 - `active_status`: 1 for active, 0
     * for inactive (deactivated after delivery errors or by an administrator), `"any"` for both;
     * default: 1 A key left out takes its default, so an empty hash array returns the subscribed,
     * not bounced, active subscribers, as the subscriber listing does. Guests and anonymised
     * subscribers are never included.
     */
    criteria: Record<string, unknown>;
    /**
     * The link options, a hash array with one or more of: - `ips`: array (or comma separated
     * string) of the IPv4 or IPv6 addresses the link works from (an IPv6 address may be written in
     * any valid form); blank entries are skipped, and any other entry that is not a valid address
     * is refused with error 122; default, or when it holds no address: the calling IP -
     * `expire_seconds`: how many seconds the link works, at most 604800 (7 days); a value below
     * 600 is raised to 600; a negative value or text that is not a number is refused with error
     * 12; default, or when empty: 604800 Send an empty hash array for the defaults.
     */
    options: Record<string, unknown>;
}

/** Parameters of download.segment. */
export interface DownloadSegmentParams {
    /**
     * The ID of the segment for which to get the users
     */
    segment_id: number | string;
}

/** Parameters of download.subscribed. */
export interface DownloadSubscribedParams {
    /**
     * The ID of the list for which to get the subscribed users
     */
    list_id: number | string;
}

/** Parameters of download.unsubscribed. */
export interface DownloadUnsubscribedParams {
    /**
     * The ID of the list for which to get the unsubscribed users
     */
    list_id: number | string;
}

/** Parameters of download.unsubscribed_all. */
export interface DownloadUnsubscribedAllParams {
    /**
     * The ID of the list for which to get the unsubscribed users
     */
    list_id: number | string;
}

/** Parameters of draft.getDraftInfo. */
export interface DraftGetDraftInfoParams {
    /**
     * The ID of the draft for which to get the info
     */
    draft_id: string;
}

/** Parameters of draft.getParseDraftHTMLHandlebars. */
export interface DraftGetParseDraftHTMLHandlebarsParams {
    /**
     * The ID of the list in which the draft belongs
     */
    list_id: number | string;
    /**
     * The ID of the draft for which to parse the HTML code with Handlebars
     */
    draft_id: string;
    /**
     * The parameters for the Handlebars compilation of the HTML code, as an object of names and
     * values; an empty object is accepted and leaves every placeholder blank
     */
    compile_params: unknown[] | Record<string, unknown>;
}

/** Parameters of feeds.addFeedProducts. */
export interface FeedsAddFeedProductsParams {
    /**
     * The ID of the list to which the feed belongs
     */
    list_id: number | string;
    /**
     * The ID of the fixed type feed in which the products are to be added
     */
    feed_id: string;
    /**
     * Array containing the ids of the products to be added to the feed. The products must also
     * exist in a dymamic type feed. Fixed feeds are selections of products.
     */
    product_ids: unknown[] | Record<string, unknown>;
    /**
     * If you specify ids of products which do not exist in other feeds, an error will be returned.
     * Set the value 1 for this parameter to ignore missing products.
     */
    ignore_missing: number | string;
}

/** Parameters of feeds.addProductGroupToList. */
export interface FeedsAddProductGroupToListParams {
    /**
     * The ID of the list for which to add the product group
     */
    list_id: number | string;
    /**
     * The name of the product group
     */
    name: string;
    /**
     * The status of the product group. 1 for active, 0 for inactive
     */
    status: number | string;
    /**
     * Array containing the ids of the feeds from which the product group fetches data
     */
    feeds_ids: unknown[] | Record<string, unknown>;
    /**
     * The method by which the product group will sort the products (which products will be
     * displayed first), Allowed values are: - `newest` - the newest products in the feed -
     * `random` - in random order - `top_sell_value` - The most sold products from the website by
     * value - `top_sell_qty` - The most sold products from the website by quantity -
     * `top_viewed_site` - The most viewed products from the website - `most_viewed_user` - The
     * most viewed products for each specific user - `most_purchased_user` - The most purchased
     * products for each specific user
     */
    sort_by: string;
    /**
     * Hash array with filters that the product group can apply to products. Allowed keys are: -
     * `product` - filters related to the product attributes - hash / array with the following keys
     * allowed: name, url, price (array with keys start and stop), categories (array), in_stock
     * (true or false) - `e-commerce` - e-commerce related filters - hash / array with the
     * following keys allowed: no_purchases (hash / array with keys: start, stop), qty_purchased
     * (hash / array with keys: start, stop), value_purchased (hash / array with keys: start /
     * stop), action_date (the date that the action refers to - can either be an array with keys
     * start and stop (interval) or a string from the following values: today, yesterday,
     * last_7_days, current_month, last_month, last_30_days, last_3_months, last_6_months,
     * last_year, last_24_months, current_year, previous_year)
     */
    filters: unknown[] | Record<string, unknown>;
}

/** Parameters of feeds.deleteFeed. */
export interface FeedsDeleteFeedParams {
    /**
     * The ID of the list to which the feed belongs
     */
    list_id: number | string;
    /**
     * The ID of the feed which is to be deleted
     */
    feed_id: string;
}

/** Parameters of feeds.deleteProductGroup. */
export interface FeedsDeleteProductGroupParams {
    /**
     * The ID of the list to which the product group belongs
     */
    list_id: number | string;
    /**
     * The ID of the product group which is to be deleted
     */
    product_group_id: string;
}

/** Parameters of feeds.getFeed. */
export interface FeedsGetFeedParams {
    /**
     * The ID of the list to which the feed belongs
     */
    list_id: number | string;
    /**
     * The ID of the feed for which to fetch the data
     */
    feed_id: string;
}

/** Parameters of feeds.getFeedProducts. */
export interface FeedsGetFeedProductsParams {
    /**
     * The ID of the list to which the feed belongs
     */
    list_id: number | string;
    /**
     * The Feed from which to return the products
     */
    feed_id: string;
    /**
     * Options array, the following keys are allowed: fetch_description (0 or 1). For no options
     * send an empty array or null or empty string
     */
    options: number | string | unknown[] | Record<string, unknown>;
    /**
     * From where to start the pagination (0 for first product)
     */
    start: number | string;
    /**
     * The number of products to return (max 5000 at once)
     */
    limit: number | string;
}

/** Parameters of feeds.getFeeds. */
export interface FeedsGetFeedsParams {
    /**
     * The ID of the list for which to get the feeds
     */
    list_id: number | string;
}

/** Parameters of feeds.getProductGroup. */
export interface FeedsGetProductGroupParams {
    /**
     * The ID of the list to which the product group belongs
     */
    list_id: number | string;
    /**
     * The ID of the product group for which to fetch the data
     */
    product_group_id: string;
}

/** Parameters of feeds.getProductGroupProducts. */
export interface FeedsGetProductGroupProductsParams {
    /**
     * The ID of the list to which the feed belongs
     */
    list_id: number | string;
    /**
     * The product group from which to return the products
     */
    product_group_id: string;
    /**
     * Options array, the following keys are allowed: fetch_description (0 or 1). For no options
     * send an empty array or null or empty string
     */
    options: number | string | unknown[] | Record<string, unknown>;
}

/** Parameters of feeds.getProductGroups. */
export interface FeedsGetProductGroupsParams {
    /**
     * The ID of the list for which to get the product groups
     */
    list_id: number | string;
}

/** Parameters of feeds.initFeedRefresh. */
export interface FeedsInitFeedRefreshParams {
    /**
     * The ID of the list to which the feed belongs
     */
    list_id: number | string;
    /**
     * The ID of the feed for which to initiate the refresh process
     */
    feed_id: string;
}

/** Parameters of feeds.initProductGroupRefresh. */
export interface FeedsInitProductGroupRefreshParams {
    /**
     * The ID of the list to which the feed belongs
     */
    list_id: number | string;
    /**
     * The ID of the product group for which to initiate the refresh process
     */
    product_group_id: string;
}

/** Parameters of feeds.removeFeedProducts. */
export interface FeedsRemoveFeedProductsParams {
    /**
     * The ID of the list to which the feed belongs
     */
    list_id: number | string;
    /**
     * The ID of the fixed type feed from which the products are to be deleted
     */
    feed_id: string;
    /**
     * Array containing the ids of the products to be removed from the feed.
     */
    product_ids: unknown[] | Record<string, unknown>;
}

/** Parameters of feeds.replaceFeedProducts. */
export interface FeedsReplaceFeedProductsParams {
    /**
     * The ID of the list to which the feed belongs
     */
    list_id: number | string;
    /**
     * The ID of the fixed type feed in which all the products are to be replaced
     */
    feed_id: string;
    /**
     * Array containing the ids of the products which will replace those existing in the feed. The
     * products must also exist in a dymamic type feed. Fixed feeds are selections of products.
     */
    product_ids: unknown[] | Record<string, unknown>;
    /**
     * If you specify ids of products which do not exist in other feeds, an error will be returned.
     * Set the value 1 for this parameter to ignore missing products.
     */
    ignore_missing: number | string;
}

/** Parameters of feeds.setFeedOnList. */
export interface FeedsSetFeedOnListParams {
    /**
     * The ID of the list for which to add the feed
     */
    list_id: number | string;
    /**
     * The URL of the feed, which must be public and outside the NewsMAN domains. For the type
     * "fixed", send the name of the feed
     */
    url: string;
    /**
     * The website for which the feed is being set. Could also be set to auto for the list website.
     */
    website: string;
    /**
     * The type of the feed. The value can be one of: "SearchNode",,"Criteo","Google
     * Remarketing","Bizoo.ro","Club Afaceri","Facebook","Compari.ro","Price.ro","AdWords
     * Remarketing","2Performant","Shopmania.ro","Okazii.ro","Retargeting","Glami","TeamDeals","Google
     * Shopping Ads","Summercart","fixed"
     */
    type: string;
    /**
     * (Opțional) If is true an Array containing the key feed_id (the id of the feed) will be
     * returned
     */
    return_id?: number | string | boolean;
}

/** Parameters of feeds.updateFeed. */
export interface FeedsUpdateFeedParams {
    /**
     * The ID of the list to which the feed belongs
     */
    list_id: number | string;
    /**
     * The ID of the feed for which to update the props
     */
    feed_id: string;
    /**
     * Hash array with the updated properties. Allowed keys are: - `name` - the feed name - `type`
     * - the feed type - `site_url` - The website to which the feed refers - `add_products_vat` -
     * Whether to automatically apply VAT to product prices - `add_products_vat_percent` - The VAT
     * percent to be applied - `default_currency` - Whether to apply a default currency to product
     * prices - `refresh_interval_units` - Number of units for the refresh interval (eg: 1) -
     * `refresh_interval_type` - days or hours (eg: refresh_interval_units 6 and
     * refresh_interval_type hours will refresh the feed every 6 hours)
     */
    props: unknown[] | Record<string, unknown>;
}

/** Parameters of feeds.updateFeedStatus. */
export interface FeedsUpdateFeedStatusParams {
    /**
     * The ID of the list to which the feed belongs
     */
    list_id: number | string;
    /**
     * The ID of the feed for which to update the status
     */
    feed_id: string;
    /**
     * The new status of the feed: 0 for inactive, 1 for active
     */
    status: number | string;
}

/** Parameters of feeds.updateProductGroup. */
export interface FeedsUpdateProductGroupParams {
    /**
     * The ID of the list to which the product group belongs
     */
    list_id: number | string;
    /**
     * The ID of the product group for which to update the props
     */
    product_group_id: string;
    /**
     * Hash array with the updated properties. Allowed keys are: - `name` - name of the group -
     * `feeds_ids` - the ids of the feeds of the group - `sort_by` - The method through which the
     * group will sort the products(which products will be displayed first), Allowed values are:
     * newest - The newest products from the feeds, random - in a random order, top_sell_value -
     * Top sold by value, top_sell_qty - Top sold by quantity, top_viewed_site - Top viewed by
     * website, most_viewed_user - Top viewed by a specific user, most_purchased_user - Top
     * purchased by a specific user - `filters` - Hash array with filters that the product group
     * can apply to products. Allowed keys are: product - filters related to the product attributes
     * - hash / array with the following keys allowed: name, url, price (array with keys start and
     * stop), categories (array), in_stock (true or false), e-commerce - e-commerce related filters
     * - hash / array with the following keys allowed: no_purchases (hash / array with keys: start,
     * stop), qty_purchased (hash / array with keys: start, stop), value_purchased (hash / array
     * with keys: start / stop), action_date (the date that the action refers to - can either be an
     * array with keys start and stop (interval) or a string from the following values: today,
     * yesterday, last_7_days, current_month, last_month, last_30_days, last_3_months,
     * last_6_months, last_year, last_24_months, current_year, previous_year)
     */
    props: unknown[] | Record<string, unknown>;
}

/** Parameters of feeds.updateProductGroupStatus. */
export interface FeedsUpdateProductGroupStatusParams {
    /**
     * The ID of the list to which the product group belongs
     */
    list_id: number | string;
    /**
     * The ID of the product group for which to update the status
     */
    product_group_id: string;
    /**
     * The new status of the product group: 0 for inactive, 1 for active
     */
    status: number | string;
}

/** Parameters of import.csvfile. */
export interface ImportCsvfileParams {
    /**
     * The ID of the list for which to import the subscribers
     */
    list_id: number | string;
    /**
     * Array of segment ids where the users should be added to. You can also add tag names, by
     * using the prefix tag_, to set tags on subscribers, eg: tag_tag1
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    segments?: unknown[] | null;
    /**
     * The source of the CSV file (comma separated) - Must be UTF-8 encoded - CSV data should be
     * delimited by comma only (,) - CSV data can be enclosed in " - first ROW of CSV data is the
     * header of the file. Required header is: email. Optional suggeste headers:
     * firstname,lastname,ip. Any other header will be used to save the data to the subscriber.
     * Saved data can be used when building segments. Recommended: at most 10,000 rows and 5 MB per
     * call; split larger files into several imports, they finish sooner and fail smaller. Hard
     * limits, as the code measures them: 15 million characters (15,728,640, about 15 MB of plain
     * text; error 401) and 30,000 lines counted on newlines, header included (error 402). Header
     * columns: at most 50 recommended.
     */
    csv_data: string;
}

/** Parameters of import.jsonl. */
export interface ImportJsonlParams {
    /**
     * The ID of the list for which to import the subscribers
     */
    list_id: number | string;
    /**
     * Array of segment ids where the users should be added to. You can also add tag names, by
     * using the prefix tag_, to set tags on subscribers, eg: tag_tag1
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    segments?: unknown[] | null;
    /**
     * A string containing the users which are to be imported (lines separated by newline, each
     * line containing the subscriber information in valid JSON format). Each line must contain the
     * email field.
     */
    json_lines: string;
}

/** Parameters of import.schedulecsvfile. */
export interface ImportSchedulecsvfileParams {
    /**
     * The ID of the list for which to import the subscribers
     */
    list_id: number | string;
    /**
     * Array of segment ids where the users should be added to. You can also add tag names, by
     * using the prefix tag_, to set tags on subscribers, eg: tag_tag1
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    segments?: unknown[] | null;
    /**
     * The source of the CSV file (comma separated) - Must be UTF-8 encoded - CSV data should be
     * delimited by comma only (,) - CSV data can be enclosed in " - first ROW of CSV data is the
     * header of the file. Required header is: email. Optional suggeste headers:
     * firstname,lastname,ip. Any other header will be used to save the data to the subscriber.
     * Saved data can be used when building segments. Recommended: at most 10,000 rows and 5 MB per
     * call; split larger files into several imports, they finish sooner and fail smaller. Hard
     * limits, as the code measures them: 15 million characters (15,728,640, about 15 MB of plain
     * text; error 401) and 30,000 lines counted on newlines, header included (error 402). Header
     * columns: at most 50 recommended.
     */
    csv_data: string;
    /**
     * The delay in seconds after which the import will be scheduled
     */
    delay: number | string;
}

/** Parameters of import.schedulejsonl. */
export interface ImportSchedulejsonlParams {
    /**
     * The ID of the list for which to import the subscribers
     */
    list_id: number | string;
    /**
     * Array of segment ids where the users should be added to. You can also add tag names, by
     * using the prefix tag_, to set tags on subscribers, eg: tag_tag1
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    segments?: unknown[] | null;
    /**
     * A string containing the users which are to be imported (lines separated by newline, each
     * line containing the subscriber information in valid JSON format). Each line must contain the
     * email field.
     */
    json_lines: string;
    /**
     * If the imports should start after a period of time, a numerical value greater than 0 can be
     * set for delay (the number of seconds after which the imports should start)
     */
    delay: number | string;
}

/** Parameters of import.status. */
export interface ImportStatusParams {
    /**
     * The ID of the import for which to get the status
     */
    import_id: string;
}

/** Parameters of integration.getIntegrationMapping. */
export interface IntegrationGetIntegrationMappingParams {
    /**
     * The integration for which to fetch the mapping: `merchantpro`, `wordpress`, `magento`,
     * `opencart`, `prestashop`, `cscart`, `pynbooking` or `quicksell`
     */
    integration: string;
}

/** Parameters of integration.getListIntegrationSetup. */
export interface IntegrationGetListIntegrationSetupParams {
    /**
     * The ID of the list on which the integration was added
     */
    list_id: number | string;
    /**
     * The integration for which to fetch the settings: `merchantpro`, `wordpress`, `magento`,
     * `opencart`, `prestashop`, `cscart`, `pynbooking` or `quicksell`
     */
    integration: string;
}

/** Parameters of integration.saveListIntegrationSetup. */
export interface IntegrationSaveListIntegrationSetupParams {
    /**
     * The ID of the list on which the integration was added
     */
    list_id: number | string;
    /**
     * The name of the integration to update: `merchantpro`, `wordpress`, `magento`, `opencart`,
     * `prestashop`, `cscart`, `pynbooking` or `quicksell`
     */
    integration: string;
    /**
     * Key / value array with the list integration settings which are to be updated. `api_url`,
     * `api_key` and `plugin_version` are required on every call; an optional setting that is left
     * out keeps its saved value. Send keys and versions as text, in quotes: a long number sent
     * without quotes loses digits. getIntegrationMapping returns the settings of each integration.
     * Allowed keys are: - `api_url` - The URL at which NewsMAN can call the plugin API. It must be
     * a public https URL, and redirects are not followed. - `api_key` - the key required for API
     * access - `plugin_version` - the plugin version (eg: 2.0) - `platform_version` - the platform
     * version (eg: 6.9.1) - `platform_server_ip` - the server ip - `platform_language` - eg: PHP -
     * `platform_language_version` - eg: 8.0 - `platform_has_products` - whether the website has
     * products (only for `wordpress`): 1 or any other non-zero number, true, "yes" or "on" for
     * yes; 0, false, "no" or "off" for no. It is saved as 1 or 0 `pynbooking` and `quicksell`
     * accept only the three required settings.
     */
    payload: string | unknown[] | Record<string, unknown>;
}

/** list.all takes no parameters. */
export type ListAllParams = Record<string, never>;

/** Parameters of list.anonymiseSubscriber. */
export interface ListAnonymiseSubscriberParams {
    /**
     * The ID of the list from which to delete
     */
    list_id: number | string;
    /**
     * The ID of the subscriber
     */
    subscriber_id: number | string;
}

/** Parameters of list.count. */
export interface ListCountParams {
    /**
     * The ID of the list for which to get the subscriber count
     */
    list_id: number | string;
}

/** Parameters of list.getIps. */
export interface ListGetIpsParams {
    /**
     * The ID of the list for which to get the ips
     */
    list_id: number | string;
}

/** Parameters of list.getModerators. */
export interface ListGetModeratorsParams {
    /**
     * The ID of the list for which to get the moderators
     */
    list_id: number | string;
}

/** Parameters of list.getProp. */
export interface ListGetPropParams {
    /**
     * The ID of the list for which to get the property
     */
    list_id: number | string;
    /**
     * The property name to get; `branding` returns the list's brand, as described for
     * list.getProps
     */
    prop_name: string;
}

/** Parameters of list.getProps. */
export interface ListGetPropsParams {
    /**
     * The ID of the list for which to get the properties
     */
    list_id: number | string;
}

/** Parameters of list.getSubscriberVariables. */
export interface ListGetSubscriberVariablesParams {
    /**
     * The ID of the list for which to get the variables
     */
    list_id: number | string;
}

/** Parameters of list.getSubscribers. */
export interface ListGetSubscribersParams {
    /**
     * The ID of the list for which to get the subscribers
     */
    list_id: number | string;
    /**
     * Can be: subscribed, unsubscribed, bounced, spam, inactivated (lowercase)
     */
    status: string;
    /**
     * Date since joining the list (>=), UTC date, format: YYYY-MM-DD HH:mm:ss
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    since?: string | null;
    /**
     * Optional, for large lists. The page number to start. Defaults to first page (page = 0).
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    start_page?: number | null;
    /**
     * Optional, for large lists. The number of results to return per page. Defaults to 100. Upper
     * limit is 1000.
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    limit?: number | null;
}

/** Parameters of list.refreshSubscriberVariables. */
export interface ListRefreshSubscriberVariablesParams {
    /**
     * The ID of the list for which to update the variables
     */
    list_id: number | string;
}

/** Parameters of list.setModerators. */
export interface ListSetModeratorsParams {
    /**
     * The ID of the list for which to update the moderators
     */
    list_id: number | string;
    /**
     * Array with one email per array item
     */
    moderators: unknown[];
}

/** Parameters of list.subscribersEvolution. */
export interface ListSubscribersEvolutionParams {
    /**
     * The ID of the list for which to get the evolution of the subscribers
     */
    list_id: number | string;
    /**
     * Optional, the start date of the period for which to fetch results (>=), UTC date, format:
     * YYYY-MM-DD
     */
    start_date?: number | string | boolean;
    /**
     * Optional, the stop date of the period for which to fetch results (<=), UTC date, format:
     * YYYY-MM-DD
     */
    stop_date?: number | string | boolean;
    /**
     * Optional, searches for the last days specified by the value (eg: 90). Can be used as an
     * alternative for start_date and stop_date.
     */
    days?: number | string | boolean;
    /**
     * Optional, the period is defined by the month (eg: 5 or 2025-05). Can be used as an
     * alternative for start_date and stop_date
     */
    month?: number | string | boolean;
}

/** Parameters of list.subscribersHistory. */
export interface ListSubscribersHistoryParams {
    /**
     * The ID of the list for which to get the history
     */
    list_id: number | string;
    /**
     * number of entries to return. Use for pagination. Maximum value is 5000
     */
    count: number | string;
    /**
     * If greater than 0, only entries before this timestamp (microtime) will de returned. Use for
     * pagination. Example: 1503058928.0391
     */
    before_timestamp: string;
}

/** Parameters of list.updateName. */
export interface ListUpdateNameParams {
    /**
     * The ID of the list for which to update the name
     */
    list_id: number | string;
    /**
     * The new name of the list
     */
    list_name: string;
}

/** Parameters of list.updateProp. */
export interface ListUpdatePropParams {
    /**
     * The ID of the list for which to update the property
     */
    list_id: number | string;
    /**
     * The property name to be updated. Can be any of: from_email, from_name, replyto_email,
     * replyto_name, link_params_append, send_rate_text, after_unsubscribe_goto
     */
    prop_name: string;
    /**
     * The new value of the updated property
     */
    prop_value: string;
}

/** Parameters of list.updateProps. */
export interface ListUpdatePropsParams {
    /**
     * The ID of the list for which to update the properties
     */
    list_id: number | string;
    /**
     * Hash array with the updated properties of a list. Allowed keys are: from_email, from_name,
     * replyto_email, replyto_name, link_params_append, send_rate_text, after_unsubscribe_goto.
     * Other keys are skipped; a call with none of the allowed keys is refused
     */
    props: unknown[] | Record<string, unknown>;
}

/** list.userlistinfo takes no parameters. */
export type ListUserlistinfoParams = Record<string, never>;

/** Parameters of newsletter.all. */
export interface NewsletterAllParams {
    /**
     * The ID of the list for which to get the newsletters
     */
    list_id: number | string;
    /**
     * Start of the period between which the newsletter was created
     */
    start_date?: string | boolean;
    /**
     * End of the period between which the newsletter was created
     */
    stop_date?: string | boolean;
    /**
     * Status of newsletter can be: - `all` - all newsletters - `-1` - cancelled - `0` -
     * unconfirmed (new) - `1` - confirmed - `2` - sending - `3` - paused - `4` - resumed sending -
     * `5` - sent (finished) - a comma separated combination of previous statuses, eg: `1,5`
     */
    status?: number | string | boolean;
    /**
     * Optional, for large lists. The page number to start. Defaults to first page (page = 0).
     */
    start?: number | string;
    /**
     * Optional, for large lists. The number of results to return per page. Defaults to 100. Upper
     * limit is 1000.
     */
    limit?: number | string;
    /**
     * Optional, searches for the last days specified by the value (eg: 90). Can be used as an
     * alternative for start_date and stop_date.
     */
    days?: number | string | boolean;
}

/** Parameters of newsletter.cancel. */
export interface NewsletterCancelParams {
    /**
     * The ID of the newsletter to be cancelled
     */
    newsletter_id: number | string;
}

/** Parameters of newsletter.confirm. */
export interface NewsletterConfirmParams {
    /**
     * The ID of the newsletter to be confirmed
     */
    newsletter_id: number | string;
}

/** Parameters of newsletter.create. */
export interface NewsletterCreateParams {
    /**
     * The list_id in which the newsletter is created
     */
    list_id: number | string;
    /**
     * The html content or false if no html present
     */
    html: string | boolean;
    /**
     * The text alternative or false if no text present
     */
    text: string | boolean;
    /**
     * Hash array with newsletter props. Allowed keys are: - `subject` - the newsletter subject.
     * will be encoded using encoding. required - `encoding` - the default encoding of this
     * newsletter (default utf-8). optional - `txt_encoding` - the encoding of the text part
     * (default: encoding). optional - `html_encoding` - the encoding of the html part (default:
     * encoding). optional - `use_best_time` - Send to each subscriber at the time they are most
     * active (default false). optional - `resend_unopen_id` - Send to those which have received
     * the newsletter with this id and did not open it. optional - `preheader` - the preview text
     * shown after the subject in the inbox. optional - `from_email`, `from_name` - the sender
     * (default: the list sender); the from email must be on a validated domain. optional -
     * `replyto_email`, `replyto_name` - the reply-to address and name. optional - `campaign_name`
     * - the campaign name shown in the reports. optional - `link_params_append` - the parameters
     * appended to the tracked links (default: the list setting). optional Any other key is
     * ignored.
     */
    newsletter_props: unknown[] | Record<string, unknown>;
}

/** Parameters of newsletter.getExcludedSegments. */
export interface NewsletterGetExcludedSegmentsParams {
    /**
     * The ID of the newsletter for which to get the excluded segments
     */
    newsletter_id: number | string;
}

/** Parameters of newsletter.getProp. */
export interface NewsletterGetPropParams {
    /**
     * The ID of the newsletter for which to get the property
     */
    newsletter_id: number | string;
    /**
     * The property name. Allowed is any of: - `from_email` - From Email, ex:
     * newsletter@newsmanapp.com - `from_name` - From Name, ex: Newsman Newsletter -
     * `replyto_email` - Reply To Email - `replyto_name` - Reply To Name - `campaign_name` - The
     * campaign name (showed in the reports)
     */
    prop_name: string;
}

/** Parameters of newsletter.getProps. */
export interface NewsletterGetPropsParams {
    /**
     * The ID of the newsletter for which to get the properties
     */
    newsletter_id: number | string;
}

/** Parameters of newsletter.getSegments. */
export interface NewsletterGetSegmentsParams {
    /**
     * The ID of the newsletter for which to get the segments
     */
    newsletter_id: number | string;
}

/** Parameters of newsletter.linksClicked. */
export interface NewsletterLinksClickedParams {
    /**
     * The ID of the newsletter for which to get the clicked links
     */
    newsletter_id: number | string;
}

/** Parameters of newsletter.pause. */
export interface NewsletterPauseParams {
    /**
     * The ID of the newsletter to be paused
     */
    newsletter_id: number | string;
}

/** Parameters of newsletter.restart. */
export interface NewsletterRestartParams {
    /**
     * The ID of the newsletter to be restarted
     */
    newsletter_id: number | string;
}

/** Parameters of newsletter.resume. */
export interface NewsletterResumeParams {
    /**
     * The ID of the newsletter to be resumed
     */
    newsletter_id: number | string;
}

/** Parameters of newsletter.schedule. */
export interface NewsletterScheduleParams {
    /**
     * The ID of the newsletter for which to set the schedule
     */
    newsletter_id: number | string;
    /**
     * The schedule UNIVERSAL Time (UTC / GMT+0), format: YYYY-MM-DD HH:II:SS
     */
    schedule_time: string;
}

/** Parameters of newsletter.sendConfirm. */
export interface NewsletterSendConfirmParams {
    /**
     * The ID of the newsletter for which to send the confirmation
     */
    newsletter_id: number | string;
}

/** Parameters of newsletter.sendTest. */
export interface NewsletterSendTestParams {
    /**
     * The list_id for which the test is made
     */
    list_id: number | string;
    /**
     * The html content
     */
    html: string;
    /**
     * The text alternative
     */
    text: string;
    /**
     * Array with emails (recipients of the test)
     */
    emails: unknown[] | Record<string, unknown>;
    /**
     * The subject for the test
     */
    subject: string;
}

/** Parameters of newsletter.setAlternateContent. */
export interface NewsletterSetAlternateContentParams {
    /**
     * The ID of the newsletter for which to update the segments
     */
    newsletter_id: number | string;
    /**
     * The alternate key
     */
    akey: string;
    /**
     * The html content
     */
    content: string;
}

/** Parameters of newsletter.setExcludedSegments. */
export interface NewsletterSetExcludedSegmentsParams {
    /**
     * The ID of the newsletter for which to update the excluded segments
     */
    newsletter_id: number | string;
    /**
     * Array of excluded segment ids (one int per array item)
     */
    segment_ids: unknown[];
}

/** Parameters of newsletter.setSegments. */
export interface NewsletterSetSegmentsParams {
    /**
     * The ID of the newsletter for which to update the segments
     */
    newsletter_id: number | string;
    /**
     * Array of segment ids (one int per array item)
     */
    segment_ids: unknown[];
}

/** Parameters of newsletter.stats. */
export interface NewsletterStatsParams {
    /**
     * The ID of the newsletter for which to get the stats
     */
    newsletter_id: number | string;
}

/** Parameters of newsletter.statusactions. */
export interface NewsletterStatusactionsParams {
    /**
     * The ID of the newsletter for which to get the status
     */
    newsletter_id: number | string;
}

/** Parameters of newsletter.subscribersHistory. */
export interface NewsletterSubscribersHistoryParams {
    /**
     * The ID of the newsletter for which to get the history
     */
    newsletter_id: number | string;
    /**
     * number of entries to return. Use for pagination. Maximum value is 5000
     */
    count: number | string;
    /**
     * If greater than 0, only entries before this timestamp (microtime) will de returned. Use for
     * pagination. Example: 1503058928.0391
     */
    before_timestamp: string;
}

/** Parameters of newsletter.updateProp. */
export interface NewsletterUpdatePropParams {
    /**
     * The ID of the newsletter for which to update the property
     */
    newsletter_id: number | string;
    /**
     * The property name to be updated. Can be any of: - `from_email` - From Email, ex:
     * newsletter@newsmanapp.com - `from_name` - From Name, ex: Newsman Newsletter -
     * `replyto_email` - Reply To Email - `replyto_name` - Reply To Name - `campaign_name` - The
     * campaign name (showed in the reports)
     */
    prop_name: string;
    /**
     * The new value of the updated property
     */
    prop_value: string;
}

/** Parameters of newsletter.updateProps. */
export interface NewsletterUpdatePropsParams {
    /**
     * The ID of the newsletter for which to update the properties
     */
    newsletter_id: number | string;
    /**
     * Hash array with the updated properties of a list. Allowed keys are: - `from_email` - From
     * Email, ex: newsletter@newsmanapp.com - `from_name` - From Name, ex: Newsman Newsletter -
     * `replyto_email` - Reply To Email - `replyto_name` - Reply To Name - `campaign_name` - The
     * campaign name (showed in the reports)
     */
    props: unknown[] | Record<string, unknown>;
}

/** Parameters of remarketing.clearCart. */
export interface RemarketingClearCartParams {
    /**
     * The email address of the user for which is
     */
    email: string;
    /**
     * The ID of the list linked to the website for which to clear the shopping cart
     */
    list_id: number | string;
}

/** Parameters of remarketing.getSettings. */
export interface RemarketingGetSettingsParams {
    /**
     * The ID of the list for which to get the remarketing properties
     */
    list_id: number | string;
}

/** Parameters of remarketing.saveOrder. */
export interface RemarketingSaveOrderParams {
    /**
     * The ID of the list linked to the website for which to save the order
     */
    list_id: number | string;
    /**
     * Hash array with order details. Allowed keys are: - `order_no` - the order id from the
     * website. required - `lastname` - the buyer's last name. required - `firstname` - the buyer's
     * first name. required - `email` - the buyer's email address. required - `phone` - the buyer's
     * phone number. required - `status` - the status of the order. optional - `created_at` - the
     * date at which the order was created (YYYY-mm-dd HH:ii:ss). optional - `discount_code` - the
     * discount code used when placing the order, if any. optional - `discount` - the amount /
     * value by which the total amount was reduced, if any. optional - `shipping` - value / amount
     * paid for the shipping (shipping fee). If there is no shipping charge, send value 0. required
     * - `rebates` - value/amount paid for the rebates. optional - `fees` - value/amount paid for
     * the fees. If there is no fees charge, send value 0. required - `total` - amount / total
     * amount of payment for the order sent. Note that this the total amount the buyer actually
     * pays, the amount obtained after applying any discount and/or shipping fee. required -
     * `currency` - the currency in which the sales prices of products are denominated. required
     */
    order_details: unknown[] | Record<string, unknown>;
    /**
     * Indexed array with associative arrays containing ordered products' details. Allowed keys
     * are: - `id` - the product id from the website. required - `quantity` - the quantity ordered
     * for the product. required - `price` - the sale price of the product. required -
     * `variation_code` - variation code of the ordered product. If the product does not have
     * variation will send a empty string (no character string ""). required
     */
    order_products: unknown[] | Record<string, unknown>;
}

/** Parameters of remarketing.saveOrders. */
export interface RemarketingSaveOrdersParams {
    /**
     * The ID of the list linked to the website for which to save the orders
     */
    list_id: number | string;
    /**
     * Array containing the orders. Each element should be an array containing the order data.
     * Allowed keys are: - `order_no` - the order id from the website, a text or a whole number
     * above 0; 0, "0", negative or fractional numbers, true and false are not accepted. required -
     * `lastname` - the buyer's last name. required - `firstname` - the buyer's first name.
     * required - `email` - the buyer's email address. required - `phone` - the buyer's phone
     * number. required - `status` - the status of the order. optional - `created_at` - the date at
     * which the order was created (YYYY-mm-dd HH:ii:ss). optional - `discount_code` - the discount
     * code used when placing the order, if any. optional - `discount` - the amount / value by
     * which the total amount was reduced, if any. optional - `shipping` - value / amount paid for
     * the shipping (shipping fee). If there is no shipping charge, send value 0. required -
     * `rebates` - value/amount paid for the rebates. optional - `fees` - value/amount paid for the
     * fees. If there is no fees charge, send value 0. required - `total` - amount / total amount
     * of payment for the order sent. Note that this the total amount the buyer actually pays, the
     * amount obtained after applying any discount and/or shipping fee. required - `currency` - the
     * currency in which the sales prices of products are denominated. required - `products` -
     * Array containing the products of the order. Each element should be an associative array with
     * product props. Allowed keys for each product are: - `id` - the product id from the website.
     * required - `quantity` - the quantity ordered for the product. required - `price` - the sale
     * price of the product. required - `variation_code` - variation code of the ordered product.
     * If the product does not have variation will send a empty string (no character string "").
     * required
     */
    orders: unknown[];
}

/** Parameters of remarketing.saveOrdersFromXML. */
export interface RemarketingSaveOrdersFromXMLParams {
    /**
     * The ID of the list linked to the website for which to save the orders
     */
    list_id: number | string;
    /**
     * An XML-formatted string containing one or more customer orders to be imported in bulk. The
     * XML must contain a single root element `<orders>`, and each individual `<order>` element
     * must be a direct child of `<orders>`. Allowed nodes for each `<order>` are: - `order_no` or
     * `id_order` - the order id from the website; 0 is not accepted. required - `date_add` or
     * `created_at` - the date the order was placed in YYYY-MM-DD HH:MM:SS format. optional -
     * `lastname` - the buyer's last name. required - `firstname` - the buyer's first name.
     * required - `email` - the buyer's email address. required - `phone` - the buyer's phone
     * number. required - `status` - the status of the order. optional - `discount_code` - the
     * discount code used when placing the order, if any. optional - `discount` - the amount /
     * value by which the total amount was reduced, if any. optional - `shipping` - value / amount
     * paid for the shipping (shipping fee). If there is no shipping charge, send value 0. required
     * - `rebates` - value/amount paid for the rebates. optional - `fees` - value/amount paid for
     * the fees. If there is no fees charge, send value 0. required - `total` or `total_paid` -
     * amount / total amount of payment for the order sent. Note that this the total amount the
     * buyer actually pays, the amount obtained after applying any discount and/or shipping fee.
     * required - `currency` - the currency in which the sales prices of products are denominated.
     * required - `products` - All products should be under a `<product>` child node of
     * `<products>`. Allowed nodes for each product are: - `id` - the product id from the website.
     * required - `quantity` - the quantity ordered for the product. required - `price` - the sale
     * price of the product. required - `variation_code` - variation code of the ordered product.
     * If the product does not have variation will send a empty string (no character string "").
     * required
     */
    orders_xml: string;
}

/** Parameters of remarketing.setPurchaseStatus. */
export interface RemarketingSetPurchaseStatusParams {
    /**
     * The ID of the list that is linked to the website
     */
    list_id: number | string;
    /**
     * The ID of the order from the website
     */
    order_id: string;
    /**
     * The new status of the order from the website. Status is platform dependent: - Wordpress:
     * pending, processing, on-hold, completed, canceled, refunded, failed - Magento: processing,
     * fraud, pending_payment, payment_review, pending, holded, STATE_OPEN, complete, closed,
     * canceled - Prestashop: cheque, payment, preparation, shipped, order_canceled, refund,
     * payment_error
     */
    status: string;
    /**
     * Specify an email if you wish to clear the cart of the customer associated with the purchase
     * (optional)
     */
    email?: string;
}

/** Parameters of segment.addSubscriber. */
export interface SegmentAddSubscriberParams {
    /**
     * The ID of the segment for which to add the subscriber
     */
    segment_id: number | string;
    /**
     * The ID of the subscriber to be added
     */
    subscriber_id: number | string;
}

/** Parameters of segment.all. */
export interface SegmentAllParams {
    /**
     * The ID of the list for which to get the segments; a comma-separated list of IDs, or all for
     * every list this API key may access
     */
    list_id: number | string;
}

/** Parameters of segment.clear. */
export interface SegmentClearParams {
    /**
     * The ID of the segment from which to remove the subscribers
     */
    segment_id: number | string;
}

/** Parameters of segment.count. */
export interface SegmentCountParams {
    /**
     * The ID of the list for which to get the subscriber count
     */
    segment_id: number | string;
}

/** Parameters of segment.create. */
export interface SegmentCreateParams {
    /**
     * The ID of the list in which to create the segment
     */
    list_id: number | string;
    /**
     * The name of the segment
     */
    segment_name: string;
}

/** Parameters of segment.delete. */
export interface SegmentDeleteParams {
    /**
     * The ID of the segment to be deleted
     */
    segment_id: number | string;
}

/** Parameters of segment.getSubscribers. */
export interface SegmentGetSubscribersParams {
    /**
     * The ID of the segment for which to get the subscribers
     */
    segment_id: number | string;
    /**
     * Optional, for large lists. The page number to start. Defaults to first page (page = 0).
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    start?: number | null;
    /**
     * Optional, for large lists. The number of results to return per page. Defaults to 100. Upper
     * limit is 1000.
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    limit?: number | null;
}

/** Parameters of segment.massAnonymise. */
export interface SegmentMassAnonymiseParams {
    /**
     * The ID of the segment from which to anonymise the subscribers
     */
    segment_id: number | string;
}

/** Parameters of segment.massDeactivate. */
export interface SegmentMassDeactivateParams {
    /**
     * The ID of the segment from which to deactivate the subscribers
     */
    segment_id: number | string;
}

/** Parameters of segment.massUnsubscribe. */
export interface SegmentMassUnsubscribeParams {
    /**
     * The ID of the segment from which to unsubscribe the subscribers
     */
    segment_id: number | string;
}

/** Parameters of segment.refresh. */
export interface SegmentRefreshParams {
    /**
     * The ID of the segment to be refreshed
     */
    segment_id: number | string;
}

/** Parameters of segment.removeSubscriber. */
export interface SegmentRemoveSubscriberParams {
    /**
     * The ID of the segment from which to remove the subscriber
     */
    segment_id: number | string;
    /**
     * The ID of the subscriber to be removed
     */
    subscriber_id: number | string;
}

/** Parameters of segment.search. */
export interface SegmentSearchParams {
    /**
     * The ID of the list for which to get the segments
     */
    list_id: number | string;
    /**
     * The regex to search by
     */
    regex: string;
}

/** Parameters of segment.updateName. */
export interface SegmentUpdateNameParams {
    /**
     * The ID of the segment for which to update the name
     */
    segment_id: number | string;
    /**
     * The new name of the segment
     */
    segment_name: string;
}

/** Parameters of sms.allCampaigns. */
export interface SmsAllCampaignsParams {
    /**
     * The ID of the list for which to get the campaigns
     */
    list_id: number | string;
    /**
     * Start of the period between which the campaign was created
     */
    start_date: string | boolean;
    /**
     * End of the period between which the campaign was created
     */
    stop_date: string | boolean;
    /**
     * Status of newsletter can be: - `all` - all newsletters - `-1` - cancelled - `0` -
     * unconfirmed (new) - `1` - confirmed - `2` - sending - `3` - paused - `4` - resumed sending -
     * `5` - sent (finished) - a comma separated combination of previous statuses, eg: `1,5`
     */
    status: number | string | boolean;
    /**
     * Optional, for large lists. The page number to start. Defaults to first page (page = 0).
     */
    start?: number | string;
    /**
     * Optional, for large lists. The number of results to return per page. Defaults to 100. Upper
     * limit is 1000.
     */
    limit?: number | string;
}

/** Parameters of sms.campaignLinksClicked. */
export interface SmsCampaignLinksClickedParams {
    /**
     * The ID of the campaign for which to get the clicked links
     */
    campaign_id: number | string;
}

/** Parameters of sms.campaignStats. */
export interface SmsCampaignStatsParams {
    /**
     * The ID of the campaign for which to get the stats
     */
    campaign_id: number | string;
}

/** Parameters of sms.campaignStatusActions. */
export interface SmsCampaignStatusActionsParams {
    /**
     * The ID of the campaign for which to get the status
     */
    campaign_id: number | string;
}

/** Parameters of sms.campaignSubscribersHistory. */
export interface SmsCampaignSubscribersHistoryParams {
    /**
     * The ID of the campaign for which to get the history
     */
    campaign_id: number | string;
    /**
     * number of entries to return. Use for pagination. Maximum value is 5000
     */
    count: number | string;
    /**
     * If greater than 0, only entries before this timestamp (microtime) will de returned. Use for
     * pagination. Example: 1503058928.0391
     */
    before_timestamp: string;
}

/** Parameters of sms.cancelCampaign. */
export interface SmsCancelCampaignParams {
    /**
     * The ID of the campaign to be cancelled
     */
    campaign_id: number | string;
}

/** Parameters of sms.confirmCampaign. */
export interface SmsConfirmCampaignParams {
    /**
     * The ID of the campaign to be confirmed
     */
    campaign_id: number | string;
}

/** Parameters of sms.createCampaign. */
export interface SmsCreateCampaignParams {
    /**
     * The list_id in which the campaign is created
     */
    list_id: number | string;
    /**
     * The text content
     */
    text: string | boolean;
    /**
     * The view_online_html content or false if no view_online_html present. May be accessed by
     * introducing a view online link.
     */
    view_online_html: string | boolean;
    /**
     * Hash array with campaign props. Allowed keys are: - `subject` - the newsletter subject. will
     * be encoded using encoding. required - `encoding` - the default encoding of this campaign
     * (default utf-8). optional - `txt_encoding` - the encoding of the text part (default:
     * encoding). optional - `html_encoding` - the encoding of the view online html (default:
     * encoding). optional - `use_best_time` - Send to each subscriber at the time they are most
     * active (default false). optional - `preheader` - the preview text of the view online html.
     * optional - `campaign_name` - the campaign name shown in the reports. optional -
     * `link_params_append` - the parameters appended to the tracked links (default: the list
     * setting). optional Any other key is ignored.
     */
    campaign_props: unknown[] | Record<string, unknown>;
}

/** Parameters of sms.getByTelephone. */
export interface SmsGetByTelephoneParams {
    /**
     * The ID of the list in which to search the subscriber
     */
    list_id: number | string;
    /**
     * The telephone number of the subscriber
     */
    telephone: string;
}

/** Parameters of sms.getCampaignExcludedSegments. */
export interface SmsGetCampaignExcludedSegmentsParams {
    /**
     * The ID of the campaign for which to get the excluded segments
     */
    campaign_id: number | string;
}

/** Parameters of sms.getCampaignProp. */
export interface SmsGetCampaignPropParams {
    /**
     * The ID of the campaign for which to get the property
     */
    campaign_id: number | string;
    /**
     * The property name. Allowed is any of: - `from_email` - From Email, ex:
     * newsletter@newsmanapp.com - `from_name` - From Name, ex: Newsman Newsletter -
     * `replyto_email` - Reply To Email - `replyto_name` - Reply To Name - `campaign_name` - The
     * campaign name (showed in the reports)
     */
    prop_name: string;
}

/** Parameters of sms.getCampaignProps. */
export interface SmsGetCampaignPropsParams {
    /**
     * The ID of the campaign for which to get the properties
     */
    campaign_id: number | string;
}

/** Parameters of sms.getCampaignSegments. */
export interface SmsGetCampaignSegmentsParams {
    /**
     * The ID of the campaign for which to get the segments
     */
    campaign_id: number | string;
}

/** sms.getCurrentCreditsNumber takes no parameters. */
export type SmsGetCurrentCreditsNumberParams = Record<string, never>;

/** sms.lists takes no parameters. */
export type SmsListsParams = Record<string, never>;

/** Parameters of sms.pauseCampaign. */
export interface SmsPauseCampaignParams {
    /**
     * The ID of the campaign to be paused
     */
    campaign_id: number | string;
}

/** Parameters of sms.restartCampaign. */
export interface SmsRestartCampaignParams {
    /**
     * The ID of the campaign to be restarted
     */
    campaign_id: number | string;
}

/** Parameters of sms.resumeCampaign. */
export interface SmsResumeCampaignParams {
    /**
     * The ID of the campaign to be resumed
     */
    campaign_id: number | string;
}

/** Parameters of sms.saveSubscribe. */
export interface SmsSaveSubscribeParams {
    /**
     * The ID of the list in which to save the subscriber
     */
    list_id: number | string;
    /**
     * The telephone number of the subscriber
     */
    telephone: string;
    /**
     * The firstname of the subscriber, can be null.
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    firstname?: string | null;
    /**
     * The lastname of the subscriber, can be null.
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    lastname?: string | null;
    /**
     * The ip address of the subscriber
     */
    ip: string;
    /**
     * Hash array with props (can be later used to build segment criteria)
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    props?: Record<string, unknown> | null;
}

/** Parameters of sms.saveUnsubscribe. */
export interface SmsSaveUnsubscribeParams {
    /**
     * The ID of the list from which to unsubscribe
     */
    list_id: number | string;
    /**
     * The email of the subscriber
     */
    telephone: string;
    /**
     * The ip address of the action
     */
    ip: string;
}

/** Parameters of sms.scheduleCampaign. */
export interface SmsScheduleCampaignParams {
    /**
     * The ID of the campaign for which to set the schedule
     */
    campaign_id: number | string;
    /**
     * The schedule UNIVERSAL Time (UTC / GMT+0), format: YYYY-MM-DD HH:II:SS
     */
    schedule_time: string;
}

/** Parameters of sms.sendCampaignConfirm. */
export interface SmsSendCampaignConfirmParams {
    /**
     * The ID of the campaign for which to send the confirmation
     */
    campaign_id: number | string;
}

/** Parameters of sms.sendone. */
export interface SmsSendoneParams {
    /**
     * The ID of the SMS type list from which to send the message
     */
    list_id: number | string;
    /**
     * The text of the message to be sent
     */
    text: string;
    /**
     * The telephone number of the recipient
     */
    to: string;
}

/** Parameters of sms.setCampaignSegments. */
export interface SmsSetCampaignSegmentsParams {
    /**
     * The ID of the campaign for which to update the segments
     */
    campaign_id: number | string;
    /**
     * Array of segment ids (one int per array item)
     */
    segment_ids: unknown[];
}

/** Parameters of sms.setExcludedCampaignSegments. */
export interface SmsSetExcludedCampaignSegmentsParams {
    /**
     * The ID of the campaign for which to update the excluded segments
     */
    campaign_id: number | string;
    /**
     * Array of excluded segment ids (one int per array item)
     */
    segment_ids: unknown[];
}

/** Parameters of sms.updateCampaignProp. */
export interface SmsUpdateCampaignPropParams {
    /**
     * The ID of the campaign for which to update the property
     */
    campaign_id: number | string;
    /**
     * The property name to be updated. Can be any of: - `campaign_name` - The campaign name
     * (showed in the reports)
     */
    prop_name: string;
    /**
     * The new value of the updated property
     */
    prop_value: string;
}

/** Parameters of sms.updateCampaignProps. */
export interface SmsUpdateCampaignPropsParams {
    /**
     * The ID of the campaign for which to update the properties
     */
    campaign_id: number | string;
    /**
     * Hash array with the updated properties of a list. Allowed keys are: - `campaign_name` - The
     * campaign name (showed in the reports)
     */
    props: unknown[] | Record<string, unknown>;
}

/** Parameters of subscriber.addTag. */
export interface SubscriberAddTagParams {
    /**
     * The ID of the subscriber for which to set the tag
     */
    subscriber_id: number | string;
    /**
     * String representing the tag name.
     */
    tag: string;
}

/** Parameters of subscriber.addTags. */
export interface SubscriberAddTagsParams {
    /**
     * The ID of the subscriber for which to set the tags
     */
    subscriber_id: number | string;
    /**
     * Array with tags.
     */
    tags: unknown[];
}

/** Parameters of subscriber.addToSegment. */
export interface SubscriberAddToSegmentParams {
    /**
     * The ID of the subscriber to be added
     */
    subscriber_id: number | string;
    /**
     * The ID of the segment for which to add the subscriber
     */
    segment_id: number | string;
}

/** Parameters of subscriber.anonymiseEmail. */
export interface SubscriberAnonymiseEmailParams {
    /**
     * The ID of the list from which to anonymise
     */
    list_id: number | string;
    /**
     * The email of the subscriber
     */
    email: string;
}

/** Parameters of subscriber.anonymiseId. */
export interface SubscriberAnonymiseIdParams {
    /**
     * The ID of the list from which to anonymise
     */
    list_id: number | string;
    /**
     * The id of the subscriber
     */
    subscriber_id: string;
}

/** Parameters of subscriber.get. */
export interface SubscriberGetParams {
    /**
     * The ID of the subscriber for which to get the data
     */
    subscriber_id: number | string;
}

/** Parameters of subscriber.getByEmail. */
export interface SubscriberGetByEmailParams {
    /**
     * The ID of the list in which to search the subscriber
     */
    list_id: number | string;
    /**
     * The email address of the subscriber
     */
    email: string;
}

/** Parameters of subscriber.getProfilingAllowed. */
export interface SubscriberGetProfilingAllowedParams {
    /**
     * The ID of the subscriber for which to get the data
     */
    subscriber_id: number | string;
}

/** Parameters of subscriber.getSubscribersBatch. */
export interface SubscriberGetSubscribersBatchParams {
    /**
     * The ID of the list to which belong the subscribers whose props are to be updated
     */
    list_id: number | string;
    /**
     * Array containing emails or subscriber ids
     */
    subscribers: unknown[];
}

/** Parameters of subscriber.history. */
export interface SubscriberHistoryParams {
    /**
     * The ID of the subscriber for which to get the data
     */
    subscriber_id: number | string;
}

/** Parameters of subscriber.initSubscribe. */
export interface SubscriberInitSubscribeParams {
    /**
     * The ID of the list in which to save the subscription
     */
    list_id: number | string;
    /**
     * The email of the subscriber
     */
    email: string;
    /**
     * The firstname of the subscriber, can be null.
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    firstname?: string | null;
    /**
     * The lastname of the subscriber, can be null.
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    lastname?: string | null;
    /**
     * The ip address of the subscriber
     */
    ip: string;
    /**
     * Hash array with props (can be later used to build segment criteria)
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    props?: Record<string, unknown> | null;
    /**
     * Hash array with options for this init subscribe. Valid keys are: - `segments`: array with
     * segment ids where user will be added - `template_id`: string with the ID of the template
     * used for sending out the confirmation email. Templates are created through the template API.
     * - `form_id`: string with the ID of the form used for confirmation email and form settings.
     * Forms are created in the admin. - `check_already_subscribed`: Check if the subscriber is
     * already subscribed in the list.
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    options?: Record<string, unknown> | null;
}

/** Parameters of subscriber.initUnsubscribe. */
export interface SubscriberInitUnsubscribeParams {
    /**
     * The ID of the list from which to unsubscribe
     */
    list_id: number | string;
    /**
     * The email of the subscriber
     */
    email: string;
    /**
     * Hash array with options for this unsubscribe init request. Valid keys are: - `template_id`:
     * string|int with the specific template used for sending out the unsubscribe confirmation
     * email
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    options?: Record<string, unknown> | null;
}

/** Parameters of subscriber.removeFromSegment. */
export interface SubscriberRemoveFromSegmentParams {
    /**
     * The ID of the subscriber to be removed
     */
    subscriber_id: number | string;
    /**
     * The ID of the segment from which to remove the subscriber
     */
    segment_id: number | string;
}

/** Parameters of subscriber.removeTag. */
export interface SubscriberRemoveTagParams {
    /**
     * The ID of the subscriber for which to set the tags
     */
    subscriber_id: number | string;
    /**
     * The tag name.
     */
    tag: string;
}

/** Parameters of subscriber.removeTags. */
export interface SubscriberRemoveTagsParams {
    /**
     * The ID of the subscriber for which to set the tags
     */
    subscriber_id: number | string;
    /**
     * Array with tags.
     */
    tags: unknown[];
}

/** Parameters of subscriber.saveSubscribe. */
export interface SubscriberSaveSubscribeParams {
    /**
     * The ID of the list in which to save the subscriber
     */
    list_id: number | string;
    /**
     * The email of the subscriber
     */
    email: string;
    /**
     * The firstname of the subscriber, can be null.
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    firstname?: string | null;
    /**
     * The lastname of the subscriber, can be null.
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    lastname?: string | null;
    /**
     * The ip address of the subscriber
     */
    ip: string;
    /**
     * Hash array with props (can be later used to build segment criteria). Tags may be specified
     * by adding the tag_ prefix to the key of a prop, eg: tag_city
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    props?: Record<string, unknown> | null;
}

/** Parameters of subscriber.saveUnsubscribe. */
export interface SubscriberSaveUnsubscribeParams {
    /**
     * The ID of the list from which to unsubscribe
     */
    list_id: number | string;
    /**
     * The email of the subscriber
     */
    email: string;
    /**
     * The ip address of the action
     */
    ip: string;
}

/** Parameters of subscriber.saveUnsubscribeById. */
export interface SubscriberSaveUnsubscribeByIdParams {
    /**
     * The ID of the list from which to unsubscribe
     */
    list_id: number | string;
    /**
     * The ID of the subscriber
     */
    subscriber_id: number | string;
    /**
     * The ip address of the action
     */
    ip: string;
}

/** Parameters of subscriber.search. */
export interface SubscriberSearchParams {
    /**
     * The ID of the list for which to get the subscribers
     */
    list_id: number | string;
    /**
     * They keywords to search by
     */
    keywords: string;
    /**
     * Can be: subscribed, unsubscribed, bounced, spam, inactivated (lowercase)
     */
    status: string;
    /**
     * Date since joining the list (>=), UTC date, format: YYYY-MM-DD HH:mm:ss
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    since?: string | null;
    /**
     * Optional, for large lists. The page number to start. Defaults to first page (page = 0).
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    start?: number | null;
    /**
     * Optional, for large lists. The number of results to return per page. Defaults to 100. Upper
     * limit is 1000.
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    limit?: number | null;
}

/** Parameters of subscriber.setProfilingAllowed. */
export interface SubscriberSetProfilingAllowedParams {
    /**
     * The ID of the subscriber for which to update the profiling
     */
    subscriber_id: number | string;
    /**
     * The profiling status for the subscriber. Allowed values are 0 or 1
     */
    profiling_status: number | string;
}

/** Parameters of subscriber.update. */
export interface SubscriberUpdateParams {
    /**
     * The ID of the subscriber to be updated
     */
    subscriber_id: number | string;
    /**
     * The new email of the subscriber
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    email?: string | null;
    /**
     * The firstname
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    firstname?: string | null;
    /**
     * The lastname
     * NewsMAN requires it; the SDK sends null when it is left out.
     */
    lastname?: string | null;
}

/** Parameters of subscriber.updateProp. */
export interface SubscriberUpdatePropParams {
    /**
     * The ID of the subscriber for which to update the property
     */
    subscriber_id: number | string;
    /**
     * The property name to be updated.
     */
    prop_name: string;
    /**
     * The new value of the updated property
     */
    prop_value: string;
}

/** Parameters of subscriber.updateProps. */
export interface SubscriberUpdatePropsParams {
    /**
     * The ID of the subscriber for which to update the properties
     */
    subscriber_id: number | string;
    /**
     * Hash array with props (can be later used to build segment criteria).
     */
    props: Record<string, unknown>;
}

/** Parameters of subscriber.updatePropsBatch. */
export interface SubscriberUpdatePropsBatchParams {
    /**
     * The ID of the list to which belong the subscribers whose props are to be updated
     */
    list_id: number | string;
    /**
     * A key / value array with items, the key is the subscriber_id (numeric id or email) and the
     * value is an array with props to update. Each prop item is a key / value array (the key is
     * the prop name). A maximum of 200 subscribers are allowed, each having a maximum of 20 props.
     */
    subscribers: Record<string, unknown>;
}

/** Parameters of transactional.accountHistory. */
export interface TransactionalAccountHistoryParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * If date is present it must be in format YYYY-mm-dd in your local timezone and it limits the
     * results to that specific day (eg: usefull when listing by days). If not present
     * “before_timestamp” is used only. (optional)
     */
    date?: string;
    /**
     * Filter results to a specific action type. Can be send, view, click, unsub, bounce, spam,
     * reject (optional)
     */
    action_type?: string;
    /**
     * Limit the number of results (must be between 50 and 10000 inclusive), default: 50
     */
    count?: number | string;
    /**
     * Timestamp (seconds since epoch) used to navigate between the results. If not present current
     * time is used. (optional)
     */
    before_timestamp?: number | string;
    /**
     * Limit the search for this tag only (optional)
     */
    tag?: number | string;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch the history (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.accountStats. */
export interface TransactionalAccountStatsParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The start of the period for which to fetch the stats (date or datetime).
     */
    start_date: string;
    /**
     * The stop of the period for which to fetch the stats (date or datetime).
     */
    stop_date: string;
    /**
     * The group method. Can be either days or hours.
     */
    unit: string;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch the stats (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.accountTagCreate. */
export interface TransactionalAccountTagCreateParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The name of the tag to be added.
     */
    tag: string;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch the tags (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.accountTagDelete. */
export interface TransactionalAccountTagDeleteParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The name of the tag to be deleted.
     */
    tag: string;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch the tags (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.accountTagStats. */
export interface TransactionalAccountTagStatsParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The name of the tag for which to fetch stats.
     */
    tag: string;
    /**
     * The start of the period for which to fetch the stats (date or datetime).
     */
    start_date: string;
    /**
     * The stop of the period for which to fetch the stats (date or datetime).
     */
    stop_date: string;
    /**
     * The group method. Can be either days or hours.
     */
    unit: string;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch the stats (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.accountTags. */
export interface TransactionalAccountTagsParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch the tags (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.emailAddRejectStatusType. */
export interface TransactionalEmailAddRejectStatusTypeParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The email for which to add the reject status
     */
    email: string;
    /**
     * The reject status to be added. Can be one of: unsub, spam, bounce, hardbounce
     */
    reject_type: string;
    /**
     * The id of a specific SMTP ACCOUNT in which to add the email reject status (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.emailGetRejectStatus. */
export interface TransactionalEmailGetRejectStatusParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The email for which to fetch the reject status info
     */
    email: string;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch the email reject status info
     * (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.emailHistory. */
export interface TransactionalEmailHistoryParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The email for which to fetch the history
     */
    email: string;
    /**
     * Limit the number of results (must be between 50 and 10000 inclusive), default: 50
     */
    count?: number | string;
    /**
     * Timestamp (seconds since epoch) used to navigate between the results. If not present current
     * time is used. (optional)
     */
    before_timestamp?: number | string;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch the email history (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.emailRemoveRejectStatusTypes. */
export interface TransactionalEmailRemoveRejectStatusTypesParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The email for which to remove the reject status
     */
    email: string;
    /**
     * The reject status types to remove. Can be the string ALL (for all status types) or an array
     * containing one or more of: unsub, spam, bounce, hardbounce
     */
    reject_types: string | unknown[];
    /**
     * The id of a specific SMTP ACCOUNT in which to remove the email reject status (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.messageSend. */
export interface TransactionalMessageSendParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * Array containing the info of the message to be sent. The array must contain the following
     * keys: - `from_name` - `from_email` - `html` or `text` - `subject` Optional keys: - `headers`
     * - `template_engine` - `images` - `attachments`
     */
    message: unknown[] | Record<string, unknown>;
    /**
     * Array containing the message recipients. Each item must be an array with the following keys:
     * - `email` (required) - `name` (optional, may be empty string) - `params` (optional - key /
     * value array with props)
     */
    recipients: unknown[] | Record<string, unknown>;
    /**
     * Array containing global parameters for the template. May be null or false.
     */
    params: boolean | unknown[] | Record<string, unknown>;
    /**
     * The id of a specific SMTP ACCOUNT through which to send (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.messageSendRaw. */
export interface TransactionalMessageSendRawParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The mime encoded message
     */
    mime_message: string;
    /**
     * Array containing the message recipients. Each item must be an array with the following keys:
     * - `email` (required) - `name` (optional, may be empty string) - `params` (optional - key /
     * value array with props)
     */
    recipients: unknown[] | Record<string, unknown>;
    /**
     * The id of a specific SMTP ACCOUNT through which to send (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.messageSendTemplate. */
export interface TransactionalMessageSendTemplateParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * Array containing the info of the message to be sent. The array must contain the following
     * keys: - `from_name` - `from_email` - `template_id` or `html_template_id` or
     * `text_template_id` - `subject` Optional keys: - `headers` - `template_engine` - `images` -
     * `attachments`
     */
    message: unknown[] | Record<string, unknown>;
    /**
     * Array containing the message recipients. Each item must be an array with the following keys:
     * - `email` (required) - `name` (optional, may be empty string) - `params` (optional - key /
     * value array with props)
     */
    recipients: unknown[] | Record<string, unknown>;
    /**
     * Array containing global parameters for the template. May be null or false.
     */
    params: boolean | unknown[] | Record<string, unknown>;
    /**
     * The id of a specific SMTP ACCOUNT through which to send (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.templateAll. */
export interface TransactionalTemplateAllParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch the templates (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.templateDelete. */
export interface TransactionalTemplateDeleteParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The ID of the template which is to be deleted
     */
    template_id: string;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch the template (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.templateGet. */
export interface TransactionalTemplateGetParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The ID of the template which is to be fetched
     */
    template_id: string;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch the template (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.templateRender. */
export interface TransactionalTemplateRenderParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The ID of the template which is to be fetched and rendered
     */
    template_id: string;
    /**
     * The templateing engine. Currently can only be handlebars.
     */
    template_engine: string;
    /**
     * Array containing parameters for rendering the template.
     */
    params: unknown[] | Record<string, unknown>;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch and render the template (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of transactional.templateSave. */
export interface TransactionalTemplateSaveParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * The ID of the template which is to be saved
     */
    template_id: string;
    /**
     * The type of the content. Could be either text or html.
     */
    type: string;
    /**
     * The body of the template.
     */
    content: string;
    /**
     * The id of a specific SMTP ACCOUNT from which to fetch the template (optional).
     */
    account_id?: string | boolean;
}

/** Parameters of webhook.getListWebhook. */
export interface WebhookGetListWebhookParams {
    /**
     * The ID of the list for which to get the settings
     */
    list_id: number | string;
}

/** Parameters of webhook.removeListWebhook. */
export interface WebhookRemoveListWebhookParams {
    /**
     * The ID of the list for which to remove the webhook settings
     */
    list_id: number | string;
}

/** Parameters of webhook.setListWebhook. */
export interface WebhookSetListWebhookParams {
    /**
     * The ID of the list for which to activate webhook settings
     */
    list_id: number | string;
    /**
     * The URL of the webhook where data will be sent
     */
    webhook_url: string;
    /**
     * The events for which to send data. The value can be one of: "import", "subscribe",
     * "newsletter_status", "unsub", "spam", "bounce", "view", "click", "whatsapp"
     */
    events: unknown[] | Record<string, unknown>;
}

/** Parameters of whatsapp.deleteTemplateDraft. */
export interface WhatsappDeleteTemplateDraftParams {
    /**
     * The list ID
     */
    list_id: number | string;
    /**
     * WhatsApp template name
     */
    template_name: string;
}

/** Parameters of whatsapp.deleteTemplateMapping. */
export interface WhatsappDeleteTemplateMappingParams {
    /**
     * The list ID
     */
    list_id: number | string;
    /**
     * WhatsApp template name
     */
    template_name: string;
}

/** Parameters of whatsapp.getCatalogStatus. */
export interface WhatsappGetCatalogStatusParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
}

/** Parameters of whatsapp.getDefaultPhoneNumber. */
export interface WhatsappGetDefaultPhoneNumberParams {
    /**
     * The ID of the list for which to read the WhatsApp configuration
     */
    list_id: number | string;
}

/** Parameters of whatsapp.getMappingOptions. */
export interface WhatsappGetMappingOptionsParams {
    /**
     * The list ID
     */
    list_id: number | string;
}

/** Parameters of whatsapp.getTemplateDraft. */
export interface WhatsappGetTemplateDraftParams {
    /**
     * The list ID
     */
    list_id: number | string;
    /**
     * WhatsApp template name
     */
    template_name: string;
}

/** Parameters of whatsapp.getTemplateMapping. */
export interface WhatsappGetTemplateMappingParams {
    /**
     * The list ID
     */
    list_id: number | string;
    /**
     * WhatsApp template name
     */
    template_name: string;
}

/** Parameters of whatsapp.listCatalogProducts. */
export interface WhatsappListCatalogProductsParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * (Optional) Page size. Default: 50
     */
    limit?: number;
    /**
     * (Optional) Number of products to skip. Default: 0
     */
    offset?: number;
}

/** Parameters of whatsapp.sendMessage. */
export interface WhatsappSendMessageParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * Recipient phone number (digits only; non-digits are stripped)
     */
    to: string;
    /**
     * (Optional) Message type. Only "text" is supported; empty means text, anything else is
     * refused with code 21002
     */
    type?: string;
    /**
     * The text to send. Required in effect: an empty or blank body is refused with code 304
     */
    body?: string;
    /**
     * (Optional) Meta phone_number_id to send from. If missing, uses the list default or the first
     * available number
     */
    phone_number_id?: string;
}

/** Parameters of whatsapp.sendMpmTemplate. */
export interface WhatsappSendMpmTemplateParams {
    /**
     * The ID of the list from which to identify the SMTP account
     */
    list_id: number | string;
    /**
     * Recipient phone number (digits only; non-digits are stripped)
     */
    to: string;
    /**
     * WhatsApp template name
     */
    template_name: string;
    /**
     * (Optional) Template language code. Default: ro
     */
    template_language?: string;
    /**
     * Array of product retailer ids to show (NewsMAN product ids / Meta content ids). Required in
     * effect: empty is refused with code 304; ids unknown to the catalog cache are dropped, and at
     * most 30 are sent
     */
    product_retailer_ids?: unknown[] | Record<string, unknown>;
    /**
     * (Optional) Title of the product section
     */
    section_title?: string | null;
    /**
     * (Optional) Retailer id of the product shown as the message thumbnail
     */
    thumbnail_product_retailer_id?: string | null;
    /**
     * (Optional) Ordered array of body variable values ({{1}}, {{2}} or named). If empty and
     * abonat_id is set, values are resolved from the stored mapping
     */
    body_params?: unknown[] | Record<string, unknown>;
    /**
     * (Optional) Meta phone_number_id. If missing, uses the list default or the first available
     * number
     */
    phone_number_id?: string | null;
    /**
     * (Optional) Text for the header component (if the template allows it)
     */
    header_text?: string | null;
    /**
     * (Optional) Text for the footer component (if the template allows it)
     */
    footer_text?: string | null;
    /**
     * (Optional) Subscriber ID. If body_params is empty, values are resolved from the template
     * mapping
     */
    abonat_id?: number | null;
}

/** Parameters of whatsapp.sendTemplate. */
export interface WhatsappSendTemplateParams {
    /**
     * The ID of the list with WhatsApp configured
     */
    list_id: number | string;
    /**
     * Recipient phone number (digits only; non-digits are stripped)
     */
    to: string;
    /**
     * Name of the approved WhatsApp template in Meta
     */
    template_name: string;
    /**
     * (Optional) Template language code. Default: ro
     */
    template_language?: string;
    /**
     * (Optional) Ordered array of body variable values ({{1}}, {{2}} or named). If empty and
     * abonat_id is set, values are resolved from the stored mapping
     */
    body_params?: unknown[] | Record<string, unknown>;
    /**
     * (Optional) Meta phone_number_id. If missing, uses the list default or the first available
     * number
     */
    phone_number_id?: string;
    /**
     * (Optional) Text for the header component (if the template allows it)
     */
    header_text?: string;
    /**
     * (Optional) Text for the footer component (if the template allows it)
     */
    footer_text?: string;
    /**
     * (Optional) Subscriber ID. If body_params is empty, values are resolved from the template
     * mapping
     */
    abonat_id?: number | string;
}

/** Parameters of whatsapp.setDefaultPhoneNumber. */
export interface WhatsappSetDefaultPhoneNumberParams {
    /**
     * The ID of the list for which to set the default phone number
     */
    list_id: number | string;
    /**
     * Meta phone_number_id from the available numbers. Empty string clears the preference
     */
    phone_number_id: string;
}

/** Parameters of whatsapp.setTemplateMapping. */
export interface WhatsappSetTemplateMappingParams {
    /**
     * The list ID
     */
    list_id: number | string;
    /**
     * WhatsApp template name
     */
    template_name: string;
    /**
     * Ordered array of mapping keys for {{1}}, {{2}}, ... (e.g. firstname, coupon_code). See
     * getMappingOptions
     */
    body_params: unknown[] | Record<string, unknown>;
}

/** Parameters of whatsapp.template. */
export interface WhatsappTemplateParams {
    /**
     * The ID of the list with WhatsApp configured
     */
    list_id: number | string;
    /**
     * Exact Meta template name
     */
    template_name: string;
}

/** Parameters of whatsapp.templates. */
export interface WhatsappTemplatesParams {
    /**
     * The ID of the list with WhatsApp configured
     */
    list_id: number | string;
    /**
     * (Optional) Status filter (e.g. approved, pending, rejected). Default: all
     */
    status?: string;
}

/** Parameters of whatsapp.updateTemplateDraft. */
export interface WhatsappUpdateTemplateDraftParams {
    /**
     * The list ID
     */
    list_id: number | string;
    /**
     * WhatsApp template name
     */
    template_name: string;
    /**
     * Hash array with draft metadata. Allowed keys: header_type, header_asset_id, header_text,
     * body_params (array), footer_text, template_language, coupon_id, notes
     */
    draft: unknown[] | Record<string, unknown>;
}

/** Parameters of whatsapp.upsertTemplateDraft. */
export interface WhatsappUpsertTemplateDraftParams {
    /**
     * The list ID
     */
    list_id: number | string;
    /**
     * WhatsApp template name
     */
    template_name: string;
    /**
     * Hash array with draft metadata (same keys as updateTemplateDraft)
     */
    draft: unknown[] | Record<string, unknown>;
}

/** Every operation the SDK knows: its parameters and what it answers. */
export interface OperationMap {
    'abtest.createVariant': { params: AbtestCreateVariantParams; result: number };
    'abtest.deleteVariant': { params: AbtestDeleteVariantParams; result: boolean };
    'abtest.getTestProps': { params: AbtestGetTestPropsParams; result: unknown };
    'abtest.getVariant': { params: AbtestGetVariantParams; result: Record<string, unknown> };
    'abtest.getVariantsIds': { params: AbtestGetVariantsIdsParams; result: unknown[] };
    'abtest.setTestProps': { params: AbtestSetTestPropsParams; result: boolean };
    'abtest.setWinner': { params: AbtestSetWinnerParams; result: boolean };
    'automation.all': { params: AutomationAllParams; result: unknown[] };
    'automation.getWorkflow': { params: AutomationGetWorkflowParams; result: unknown[] | Record<string, unknown> };
    'automation.setWorkflowStatus': { params: AutomationSetWorkflowStatusParams; result: boolean };
    'automation.stats': { params: AutomationStatsParams; result: unknown[] };
    'coupons.addCoupon': { params: CouponsAddCouponParams; result: Record<string, unknown> };
    'coupons.clearCouponCodes': { params: CouponsClearCouponCodesParams; result: boolean };
    'coupons.deleteCoupon': { params: CouponsDeleteCouponParams; result: boolean };
    'coupons.generateCouponCodes': { params: CouponsGenerateCouponCodesParams; result: boolean };
    'coupons.getByName': { params: CouponsGetByNameParams; result: Record<string, unknown> };
    'coupons.getCoupon': { params: CouponsGetCouponParams; result: Record<string, unknown> };
    'coupons.getCouponCodes': { params: CouponsGetCouponCodesParams; result: unknown[] };
    'coupons.getCoupons': { params: CouponsGetCouponsParams; result: unknown[] };
    'coupons.importCouponCodes': { params: CouponsImportCouponCodesParams; result: boolean };
    'coupons.updateCoupon': { params: CouponsUpdateCouponParams; result: Record<string, unknown> };
    'download.bounced': { params: DownloadBouncedParams; result: string };
    'download.newsletterBounced': { params: DownloadNewsletterBouncedParams; result: string };
    'download.newsletterClicked': { params: DownloadNewsletterClickedParams; result: string };
    'download.newsletterReportedSpam': { params: DownloadNewsletterReportedSpamParams; result: string };
    'download.newsletterSent': { params: DownloadNewsletterSentParams; result: string };
    'download.newsletterUnsubscribes': { params: DownloadNewsletterUnsubscribesParams; result: string };
    'download.newsletterViewed': { params: DownloadNewsletterViewedParams; result: string };
    'download.reported_spam': { params: DownloadReportedSpamParams; result: string };
    'download.search': { params: DownloadSearchParams; result: string };
    'download.segment': { params: DownloadSegmentParams; result: string };
    'download.subscribed': { params: DownloadSubscribedParams; result: string };
    'download.unsubscribed': { params: DownloadUnsubscribedParams; result: string };
    'download.unsubscribed_all': { params: DownloadUnsubscribedAllParams; result: string };
    'draft.getDraftInfo': { params: DraftGetDraftInfoParams; result: Record<string, unknown> };
    'draft.getParseDraftHTMLHandlebars': { params: DraftGetParseDraftHTMLHandlebarsParams; result: Record<string, unknown> };
    'feeds.addFeedProducts': { params: FeedsAddFeedProductsParams; result: number };
    'feeds.addProductGroupToList': { params: FeedsAddProductGroupToListParams; result: string };
    'feeds.deleteFeed': { params: FeedsDeleteFeedParams; result: boolean };
    'feeds.deleteProductGroup': { params: FeedsDeleteProductGroupParams; result: boolean };
    'feeds.getFeed': { params: FeedsGetFeedParams; result: Record<string, unknown> };
    'feeds.getFeedProducts': { params: FeedsGetFeedProductsParams; result: unknown[] };
    'feeds.getFeeds': { params: FeedsGetFeedsParams; result: unknown[] };
    'feeds.getProductGroup': { params: FeedsGetProductGroupParams; result: Record<string, unknown> };
    'feeds.getProductGroupProducts': { params: FeedsGetProductGroupProductsParams; result: unknown[] };
    'feeds.getProductGroups': { params: FeedsGetProductGroupsParams; result: unknown[] };
    'feeds.initFeedRefresh': { params: FeedsInitFeedRefreshParams; result: boolean };
    'feeds.initProductGroupRefresh': { params: FeedsInitProductGroupRefreshParams; result: boolean };
    'feeds.removeFeedProducts': { params: FeedsRemoveFeedProductsParams; result: number };
    'feeds.replaceFeedProducts': { params: FeedsReplaceFeedProductsParams; result: number };
    'feeds.setFeedOnList': { params: FeedsSetFeedOnListParams; result: boolean | Record<string, unknown> };
    'feeds.updateFeed': { params: FeedsUpdateFeedParams; result: boolean };
    'feeds.updateFeedStatus': { params: FeedsUpdateFeedStatusParams; result: boolean };
    'feeds.updateProductGroup': { params: FeedsUpdateProductGroupParams; result: boolean };
    'feeds.updateProductGroupStatus': { params: FeedsUpdateProductGroupStatusParams; result: boolean };
    'import.csvfile': { params: ImportCsvfileParams; result: string };
    'import.jsonl': { params: ImportJsonlParams; result: unknown[] };
    'import.schedulecsvfile': { params: ImportSchedulecsvfileParams; result: string };
    'import.schedulejsonl': { params: ImportSchedulejsonlParams; result: unknown[] };
    'import.status': { params: ImportStatusParams; result: ImportStatus };
    'integration.getIntegrationMapping': { params: IntegrationGetIntegrationMappingParams; result: Record<string, unknown> };
    'integration.getListIntegrationSetup': { params: IntegrationGetListIntegrationSetupParams; result: unknown };
    'integration.saveListIntegrationSetup': { params: IntegrationSaveListIntegrationSetupParams; result: boolean };
    'list.all': { params: ListAllParams; result: MailingList[] };
    'list.anonymiseSubscriber': { params: ListAnonymiseSubscriberParams; result: boolean };
    'list.count': { params: ListCountParams; result: number };
    'list.getIps': { params: ListGetIpsParams; result: unknown[] };
    'list.getModerators': { params: ListGetModeratorsParams; result: unknown[] };
    'list.getProp': { params: ListGetPropParams; result: unknown };
    'list.getProps': { params: ListGetPropsParams; result: Record<string, unknown> };
    'list.getSubscriberVariables': { params: ListGetSubscriberVariablesParams; result: unknown[] };
    'list.getSubscribers': { params: ListGetSubscribersParams; result: unknown[] };
    'list.refreshSubscriberVariables': { params: ListRefreshSubscriberVariablesParams; result: boolean };
    'list.setModerators': { params: ListSetModeratorsParams; result: boolean };
    'list.subscribersEvolution': { params: ListSubscribersEvolutionParams; result: unknown[] };
    'list.subscribersHistory': { params: ListSubscribersHistoryParams; result: unknown[] };
    'list.updateName': { params: ListUpdateNameParams; result: boolean };
    'list.updateProp': { params: ListUpdatePropParams; result: boolean };
    'list.updateProps': { params: ListUpdatePropsParams; result: boolean };
    'list.userlistinfo': { params: ListUserlistinfoParams; result: Record<string, unknown> };
    'newsletter.all': { params: NewsletterAllParams; result: Newsletter[] };
    'newsletter.cancel': { params: NewsletterCancelParams; result: boolean };
    'newsletter.confirm': { params: NewsletterConfirmParams; result: boolean };
    'newsletter.create': { params: NewsletterCreateParams; result: number | string };
    'newsletter.getExcludedSegments': { params: NewsletterGetExcludedSegmentsParams; result: unknown[] };
    'newsletter.getProp': { params: NewsletterGetPropParams; result: unknown };
    'newsletter.getProps': { params: NewsletterGetPropsParams; result: Record<string, unknown> };
    'newsletter.getSegments': { params: NewsletterGetSegmentsParams; result: unknown[] };
    'newsletter.linksClicked': { params: NewsletterLinksClickedParams; result: unknown[] };
    'newsletter.pause': { params: NewsletterPauseParams; result: boolean };
    'newsletter.restart': { params: NewsletterRestartParams; result: boolean };
    'newsletter.resume': { params: NewsletterResumeParams; result: boolean };
    'newsletter.schedule': { params: NewsletterScheduleParams; result: boolean };
    'newsletter.sendConfirm': { params: NewsletterSendConfirmParams; result: boolean };
    'newsletter.sendTest': { params: NewsletterSendTestParams; result: boolean };
    'newsletter.setAlternateContent': { params: NewsletterSetAlternateContentParams; result: boolean };
    'newsletter.setExcludedSegments': { params: NewsletterSetExcludedSegmentsParams; result: boolean };
    'newsletter.setSegments': { params: NewsletterSetSegmentsParams; result: boolean };
    'newsletter.stats': { params: NewsletterStatsParams; result: Record<string, unknown> };
    'newsletter.statusactions': { params: NewsletterStatusactionsParams; result: Record<string, unknown> };
    'newsletter.subscribersHistory': { params: NewsletterSubscribersHistoryParams; result: unknown[] };
    'newsletter.updateProp': { params: NewsletterUpdatePropParams; result: boolean };
    'newsletter.updateProps': { params: NewsletterUpdatePropsParams; result: boolean };
    'remarketing.clearCart': { params: RemarketingClearCartParams; result: boolean };
    'remarketing.getSettings': { params: RemarketingGetSettingsParams; result: Record<string, unknown> };
    'remarketing.saveOrder': { params: RemarketingSaveOrderParams; result: string | boolean };
    'remarketing.saveOrders': { params: RemarketingSaveOrdersParams; result: Record<string, unknown> };
    'remarketing.saveOrdersFromXML': { params: RemarketingSaveOrdersFromXMLParams; result: Record<string, unknown> };
    'remarketing.setPurchaseStatus': { params: RemarketingSetPurchaseStatusParams; result: boolean };
    'segment.addSubscriber': { params: SegmentAddSubscriberParams; result: boolean };
    'segment.all': { params: SegmentAllParams; result: Segment[] };
    'segment.clear': { params: SegmentClearParams; result: boolean };
    'segment.count': { params: SegmentCountParams; result: number };
    'segment.create': { params: SegmentCreateParams; result: number };
    'segment.delete': { params: SegmentDeleteParams; result: boolean };
    'segment.getSubscribers': { params: SegmentGetSubscribersParams; result: unknown[] };
    'segment.massAnonymise': { params: SegmentMassAnonymiseParams; result: boolean };
    'segment.massDeactivate': { params: SegmentMassDeactivateParams; result: boolean };
    'segment.massUnsubscribe': { params: SegmentMassUnsubscribeParams; result: boolean };
    'segment.refresh': { params: SegmentRefreshParams; result: boolean };
    'segment.removeSubscriber': { params: SegmentRemoveSubscriberParams; result: boolean };
    'segment.search': { params: SegmentSearchParams; result: unknown[] };
    'segment.updateName': { params: SegmentUpdateNameParams; result: boolean };
    'sms.allCampaigns': { params: SmsAllCampaignsParams; result: unknown[] };
    'sms.campaignLinksClicked': { params: SmsCampaignLinksClickedParams; result: unknown[] };
    'sms.campaignStats': { params: SmsCampaignStatsParams; result: Record<string, unknown> };
    'sms.campaignStatusActions': { params: SmsCampaignStatusActionsParams; result: Record<string, unknown> };
    'sms.campaignSubscribersHistory': { params: SmsCampaignSubscribersHistoryParams; result: unknown[] };
    'sms.cancelCampaign': { params: SmsCancelCampaignParams; result: boolean };
    'sms.confirmCampaign': { params: SmsConfirmCampaignParams; result: boolean };
    'sms.createCampaign': { params: SmsCreateCampaignParams; result: number | string };
    'sms.getByTelephone': { params: SmsGetByTelephoneParams; result: Record<string, unknown> };
    'sms.getCampaignExcludedSegments': { params: SmsGetCampaignExcludedSegmentsParams; result: unknown[] };
    'sms.getCampaignProp': { params: SmsGetCampaignPropParams; result: unknown };
    'sms.getCampaignProps': { params: SmsGetCampaignPropsParams; result: Record<string, unknown> };
    'sms.getCampaignSegments': { params: SmsGetCampaignSegmentsParams; result: unknown[] };
    'sms.getCurrentCreditsNumber': { params: SmsGetCurrentCreditsNumberParams; result: number };
    'sms.lists': { params: SmsListsParams; result: unknown[] };
    'sms.pauseCampaign': { params: SmsPauseCampaignParams; result: boolean };
    'sms.restartCampaign': { params: SmsRestartCampaignParams; result: boolean };
    'sms.resumeCampaign': { params: SmsResumeCampaignParams; result: boolean };
    'sms.saveSubscribe': { params: SmsSaveSubscribeParams; result: number | string };
    'sms.saveUnsubscribe': { params: SmsSaveUnsubscribeParams; result: number | string };
    'sms.scheduleCampaign': { params: SmsScheduleCampaignParams; result: boolean };
    'sms.sendCampaignConfirm': { params: SmsSendCampaignConfirmParams; result: boolean };
    'sms.sendone': { params: SmsSendoneParams; result: Record<string, unknown> };
    'sms.setCampaignSegments': { params: SmsSetCampaignSegmentsParams; result: boolean };
    'sms.setExcludedCampaignSegments': { params: SmsSetExcludedCampaignSegmentsParams; result: boolean };
    'sms.updateCampaignProp': { params: SmsUpdateCampaignPropParams; result: boolean };
    'sms.updateCampaignProps': { params: SmsUpdateCampaignPropsParams; result: boolean };
    'subscriber.addTag': { params: SubscriberAddTagParams; result: boolean };
    'subscriber.addTags': { params: SubscriberAddTagsParams; result: boolean };
    'subscriber.addToSegment': { params: SubscriberAddToSegmentParams; result: boolean };
    'subscriber.anonymiseEmail': { params: SubscriberAnonymiseEmailParams; result: boolean };
    'subscriber.anonymiseId': { params: SubscriberAnonymiseIdParams; result: boolean };
    'subscriber.get': { params: SubscriberGetParams; result: Subscriber };
    'subscriber.getByEmail': { params: SubscriberGetByEmailParams; result: Subscriber };
    'subscriber.getProfilingAllowed': { params: SubscriberGetProfilingAllowedParams; result: boolean };
    'subscriber.getSubscribersBatch': { params: SubscriberGetSubscribersBatchParams; result: Subscriber[] };
    'subscriber.history': { params: SubscriberHistoryParams; result: SubscriberEvent[] };
    'subscriber.initSubscribe': { params: SubscriberInitSubscribeParams; result: number | string };
    'subscriber.initUnsubscribe': { params: SubscriberInitUnsubscribeParams; result: boolean };
    'subscriber.removeFromSegment': { params: SubscriberRemoveFromSegmentParams; result: boolean };
    'subscriber.removeTag': { params: SubscriberRemoveTagParams; result: boolean };
    'subscriber.removeTags': { params: SubscriberRemoveTagsParams; result: boolean };
    'subscriber.saveSubscribe': { params: SubscriberSaveSubscribeParams; result: number | string };
    'subscriber.saveUnsubscribe': { params: SubscriberSaveUnsubscribeParams; result: number | string };
    'subscriber.saveUnsubscribeById': { params: SubscriberSaveUnsubscribeByIdParams; result: number | string };
    'subscriber.search': { params: SubscriberSearchParams; result: SubscriberSearchResult[] };
    'subscriber.setProfilingAllowed': { params: SubscriberSetProfilingAllowedParams; result: boolean };
    'subscriber.update': { params: SubscriberUpdateParams; result: boolean };
    'subscriber.updateProp': { params: SubscriberUpdatePropParams; result: boolean };
    'subscriber.updateProps': { params: SubscriberUpdatePropsParams; result: boolean };
    'subscriber.updatePropsBatch': { params: SubscriberUpdatePropsBatchParams; result: boolean };
    'transactional.accountHistory': { params: TransactionalAccountHistoryParams; result: TransactionalEvent[] };
    'transactional.accountStats': { params: TransactionalAccountStatsParams; result: Record<string, unknown> };
    'transactional.accountTagCreate': { params: TransactionalAccountTagCreateParams; result: Record<string, unknown> };
    'transactional.accountTagDelete': { params: TransactionalAccountTagDeleteParams; result: Record<string, unknown> };
    'transactional.accountTagStats': { params: TransactionalAccountTagStatsParams; result: Record<string, unknown> };
    'transactional.accountTags': { params: TransactionalAccountTagsParams; result: unknown[] };
    'transactional.emailAddRejectStatusType': { params: TransactionalEmailAddRejectStatusTypeParams; result: number };
    'transactional.emailGetRejectStatus': { params: TransactionalEmailGetRejectStatusParams; result: Record<string, unknown> };
    'transactional.emailHistory': { params: TransactionalEmailHistoryParams; result: TransactionalEvent[] };
    'transactional.emailRemoveRejectStatusTypes': { params: TransactionalEmailRemoveRejectStatusTypesParams; result: Record<string, unknown> };
    'transactional.messageSend': { params: TransactionalMessageSendParams; result: SendResult[] };
    'transactional.messageSendRaw': { params: TransactionalMessageSendRawParams; result: SendResult[] };
    'transactional.messageSendTemplate': { params: TransactionalMessageSendTemplateParams; result: SendResult[] };
    'transactional.templateAll': { params: TransactionalTemplateAllParams; result: Record<string, unknown> };
    'transactional.templateDelete': { params: TransactionalTemplateDeleteParams; result: boolean };
    'transactional.templateGet': { params: TransactionalTemplateGetParams; result: Record<string, unknown> };
    'transactional.templateRender': { params: TransactionalTemplateRenderParams; result: Record<string, unknown> };
    'transactional.templateSave': { params: TransactionalTemplateSaveParams; result: boolean };
    'webhook.getListWebhook': { params: WebhookGetListWebhookParams; result: Record<string, unknown> };
    'webhook.removeListWebhook': { params: WebhookRemoveListWebhookParams; result: boolean };
    'webhook.setListWebhook': { params: WebhookSetListWebhookParams; result: boolean };
    'whatsapp.deleteTemplateDraft': { params: WhatsappDeleteTemplateDraftParams; result: boolean };
    'whatsapp.deleteTemplateMapping': { params: WhatsappDeleteTemplateMappingParams; result: boolean };
    'whatsapp.getCatalogStatus': { params: WhatsappGetCatalogStatusParams; result: unknown[] | Record<string, unknown> };
    'whatsapp.getDefaultPhoneNumber': { params: WhatsappGetDefaultPhoneNumberParams; result: unknown[] | Record<string, unknown> };
    'whatsapp.getMappingOptions': { params: WhatsappGetMappingOptionsParams; result: unknown[] | Record<string, unknown> };
    'whatsapp.getTemplateDraft': { params: WhatsappGetTemplateDraftParams; result: unknown[] | Record<string, unknown> | null };
    'whatsapp.getTemplateMapping': { params: WhatsappGetTemplateMappingParams; result: unknown[] | Record<string, unknown> | null };
    'whatsapp.listCatalogProducts': { params: WhatsappListCatalogProductsParams; result: unknown[] | Record<string, unknown> };
    'whatsapp.sendMessage': { params: WhatsappSendMessageParams; result: unknown[] | Record<string, unknown> };
    'whatsapp.sendMpmTemplate': { params: WhatsappSendMpmTemplateParams; result: unknown[] | Record<string, unknown> };
    'whatsapp.sendTemplate': { params: WhatsappSendTemplateParams; result: unknown[] | Record<string, unknown> };
    'whatsapp.setDefaultPhoneNumber': { params: WhatsappSetDefaultPhoneNumberParams; result: unknown[] | Record<string, unknown> };
    'whatsapp.setTemplateMapping': { params: WhatsappSetTemplateMappingParams; result: unknown[] | Record<string, unknown> };
    'whatsapp.template': { params: WhatsappTemplateParams; result: unknown[] | Record<string, unknown> };
    'whatsapp.templates': { params: WhatsappTemplatesParams; result: unknown[] };
    'whatsapp.updateTemplateDraft': { params: WhatsappUpdateTemplateDraftParams; result: unknown[] | Record<string, unknown> };
    'whatsapp.upsertTemplateDraft': { params: WhatsappUpsertTemplateDraftParams; result: unknown[] | Record<string, unknown> };
}

/** The id of an operation the SDK knows, for example "subscriber.saveSubscribe". */
export type OperationId = keyof OperationMap;

/**
 * The "abtest" namespace of the NewsMAN API: a/B test campaigns and variants.
 *
 * Reached through `newsman.abtest`.
 */
export class AbtestApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Creates a newsletter variant (part of AB Test).
     *
     * API operation: abtest.createVariant (POST)
     *
     * @returns The ID of the new variant, which is itself a newsletter ID
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 133: Subject length cannot exceed 500 characters. / Subject must have at least 3
     *           characters.
     *         - 205: Could not update newsletter prop for newsletter: %s.
     *         - 206: Prop encoding must be a string / Prop from_email must be a valid email address / Prop
     *           from_email uses a forbidden domain / ...
     *         - 501: Subject key present in props but value is empty
     *         - 502: This newsletter_id %s is already a variant of another newsletter.
     *         - 1314: Can only create variant on unconfirmed newsletter
     *         - 1317: Prop from email is not validated
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    createVariant(params: AbtestCreateVariantParams, options?: RequestOptions): Promise<number> {
        return this.#caller.call('abtest.createVariant', params, options) as Promise<number>;
    }

    /**
     * Deletes a test variant.
     *
     * API operation: abtest.deleteVariant (POST)
     *
     * @returns Always true; a failure is returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 502: This newsletter_id %s is already a variant of another newsletter.
     *         - 503: No variant with id %s found for newsletter %s.
     *         - 504: This variant is not editable.
     *         - 1314: Can only delete variant of unconfirmed newsletter
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    deleteVariant(params: AbtestDeleteVariantParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('abtest.deleteVariant', params, options) as Promise<boolean>;
    }

    /**
     * Returns the current Newsletter AB Test properties.
     *
     * API operation: abtest.getTestProps (GET)
     *
     * @returns The test properties that are set; each key appears only once it has been set, and an
     *          empty array comes back when none is set
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 502: This newsletter_id %s is already a variant of another newsletter.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getTestProps(params: AbtestGetTestPropsParams, options?: RequestOptions): Promise<unknown> {
        return this.#caller.call('abtest.getTestProps', params, options) as Promise<unknown>;
    }

    /**
     * Returns specific variant of this test.
     *
     * API operation: abtest.getVariant (GET)
     *
     * @returns The variant's content, with the subject and sender set on it
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 502: This newsletter_id %s is already a variant of another newsletter.
     *         - 503: No variant with id %s found for newsletter %s.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getVariant(params: AbtestGetVariantParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('abtest.getVariant', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns an array with the variants ids.
     *
     * API operation: abtest.getVariantsIds (GET)
     *
     * @returns The IDs of the test's variants, in ascending order
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 502: This newsletter_id %s is already a variant of another newsletter.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getVariantsIds(params: AbtestGetVariantsIdsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('abtest.getVariantsIds', params, options) as Promise<unknown[]>;
    }

    /**
     * Updates the AB Test properties.
     *
     * API operation: abtest.setTestProps (POST)
     *
     * @returns Always true; a failure is returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 206: test_duration must be a number and bigger than 0 / test_group_size must be between 0
     *           and 100% / winner_method must be one of: open, click or manual
     *         - 207: Missing required property: %s
     *         - 502: This newsletter_id %s is already a variant of another newsletter.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setTestProps(params: AbtestSetTestPropsParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('abtest.setTestProps', params, options) as Promise<boolean>;
    }

    /**
     * Sets a TEST winner.
     *
     * API operation: abtest.setWinner (POST)
     *
     * @returns Always true; a failure is returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 502: This newsletter_id %s is already a variant of another newsletter.
     *         - 503: No variant with id %s found for newsletter %s.
     *         - 505: This newsletter_id %s already has a winner.
     *         - 507: Cannot set winner for this newsletter.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setWinner(params: AbtestSetWinnerParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('abtest.setWinner', params, options) as Promise<boolean>;
    }
}

/**
 * The "automation" namespace of the NewsMAN API: automation workflows and their statistics.
 *
 * Reached through `newsman.automation`.
 */
export class AutomationApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Returns a list of workflows with name $name, type $type, status $status updated between
     * $start_date, $stop_date (inclusive).
     *
     * API operation: automation.all (GET)
     *
     * @returns Array with workflows. Each array item is a hash with keys: workflow_id, list_id, name,
     *          type, key, key_recurrent, recurrence, modified_at, status, version, stats,
     *          preview_link, preview_images, allow_reprocess, allow_import_process,
     *          workflow_frequency, workflow_frequency_days
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 13001: Invalid workflow type
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    all(params: AutomationAllParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('automation.all', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns data for the specified workflow.
     *
     * API operation: automation.getWorkflow (GET)
     *
     * @returns struct Key/Value Array containing the keys: workflow_id, list_id, name, type, key,
     *          key_recurrent, recurrence, modified_at, status, version, stats, preview_link,
     *          preview_images, allow_reprocess, allow_import_process, workflow_frequency,
     *          workflow_frequency_days
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 13003: Workflow not found
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getWorkflow(params: AutomationGetWorkflowParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('automation.getWorkflow', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }

    /**
     * Sets the status for a workflow.
     *
     * API operation: automation.setWorkflowStatus (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 13002: This workflow cannot be activated: %s
     *         - 13003: Workflow not found
     *         - 13005: Workflow is locked by an in-progress AI assistant apply operation, please retry
     *           shortly
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setWorkflowStatus(params: AutomationSetWorkflowStatusParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('automation.setWorkflowStatus', params, options) as Promise<boolean>;
    }

    /**
     * Returns stats, grouped by days, for workflows between $start_date, $stop_date (inclusive).
     *
     * Returns stats, grouped by days, for workflows between $start_date, $stop_date (inclusive)
     *
     * This method can also deliver its result as a CSV file: request `/v2/automation/stats.csv` - same
     * parameters, same data, returned as a file attachment instead of a JSON body. Errors still return
     * as JSON.
     *
     * API operation: automation.stats (GET)
     *
     * @returns Array with stats grouped by days. Each array item represents stats for a date and is a
     *          hash with keys: date, sends_unique, sends_total, opens_unique, opens_total,
     *          clicks_unique, clicks_total, purchase_count, purchases_value_ron, purchases_value_eur,
     *          purchase_count_ron, purchase_count_eur, bounce_total, unsub_total, spam_total,
     *          events_ok, events_failed, conditions_ok, conditions_failed, actions_ok,
     *          actions_failed, currency, formatted_revenue_ron, formatted_revenue_eur,
     *          purchases_value_aov_ron, formatted_value_aov_ron, purchases_value_aov_eur,
     *          formatted_value_aov_eur, opens_unique_percent, clicks_unique_percent
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 13003: workflow list mismatch
     *         - 13006: trigger_id requires workflow_ids
     *         - 14001: The period interval must be max 90 days
     *         - 14002: The period interval is invalid
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    stats(params: AutomationStatsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('automation.stats', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns stats, grouped by days, for workflows between $start_date, $stop_date (inclusive), as
     * CSV text.
     *
     * Returns stats, grouped by days, for workflows between $start_date, $stop_date (inclusive)
     *
     * This method can also deliver its result as a CSV file: request `/v2/automation/stats.csv` - same
     * parameters, same data, returned as a file attachment instead of a JSON body. Errors still return
     * as JSON.
     *
     * API operation: automation.stats (GET), CSV output
     *
     * @returns The CSV text
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 13003: workflow list mismatch
     *         - 13006: trigger_id requires workflow_ids
     *         - 14001: The period interval must be max 90 days
     *         - 14002: The period interval is invalid
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    statsCsv(params: AutomationStatsParams, options?: RequestOptions): Promise<string> {
        return this.#caller.callCsv('automation.stats', params, options);
    }
}

/**
 * The "coupons" namespace of the NewsMAN API: coupon sets and codes.
 *
 * Reached through `newsman.coupons`.
 */
export class CouponsApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Returns an array containing the data of the inserted coupon.
     *
     * API operation: coupons.addCoupon (POST)
     *
     * @returns struct Array containing the data of the inserted coupon
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such coupon with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 15007: free_shipping discount_type is not supported for gomag coupons / invalid api
     *           discount_type / invalid api_currency / ...
     *         - 15008: another coupon exists with this name
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    addCoupon(params: CouponsAddCouponParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('coupons.addCoupon', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Schedules the clearing of codes for a coupon.
     *
     * API operation: coupons.clearCouponCodes (POST)
     *
     * @returns boolean True if the codes clearing process was scheduled, False otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such coupon with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 15004: There is already an operation running for this coupon: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    clearCouponCodes(params: CouponsClearCouponCodesParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('coupons.clearCouponCodes', params, options) as Promise<boolean>;
    }

    /**
     * Schedules the deletion of a coupon.
     *
     * API operation: coupons.deleteCoupon (POST)
     *
     * @returns boolean True if the delete process was scheduled, False otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such coupon with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 15004: There is already an operation running for this coupon: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    deleteCoupon(params: CouponsDeleteCouponParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('coupons.deleteCoupon', params, options) as Promise<boolean>;
    }

    /**
     * Schedules the generation of codes for a coupon.
     *
     * API operation: coupons.generateCouponCodes (POST)
     *
     * @returns boolean True if the codes generation process was scheduled, False otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such coupon with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 15003: The coupon is not of type: %s
     *         - 15004: There is already an operation running for this coupon: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    generateCouponCodes(params: CouponsGenerateCouponCodesParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('coupons.generateCouponCodes', params, options) as Promise<boolean>;
    }

    /**
     * Returns an array containing the data of a coupon, by name, from the list.
     *
     * API operation: coupons.getByName (GET)
     *
     * @returns struct Array with data of a cupon, by name
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such coupon with name: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getByName(params: CouponsGetByNameParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('coupons.getByName', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns an array containing the data of a coupon from the list.
     *
     * API operation: coupons.getCoupon (GET)
     *
     * @returns struct Array with data of a cupon
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such coupon with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getCoupon(params: CouponsGetCouponParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('coupons.getCoupon', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns an Array containing the codes of the coupon.
     *
     * Returns an Array containing the codes of the coupon. Each array item is a hash with keys: code,
     * created_at, expires_at, sent, subscriber_id, email, newsletter_id, form_id
     *
     * API operation: coupons.getCouponCodes (GET)
     *
     * @returns Array containing the codes of the coupon. Each array item is a hash with keys: code,
     *          created_at, expires_at, sent, subscriber_id, email, newsletter_id, form_id
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such coupon with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 15001: start or limit param invalid
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getCouponCodes(params: CouponsGetCouponCodesParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('coupons.getCouponCodes', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns coupons for a list.
     *
     * API operation: coupons.getCoupons (GET)
     *
     * @returns array Array with coupons
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getCoupons(params: CouponsGetCouponsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('coupons.getCoupons', params, options) as Promise<unknown[]>;
    }

    /**
     * Schedules the import of codes for a coupon.
     *
     * API operation: coupons.importCouponCodes (POST)
     *
     * @returns boolean True if the codes import process was scheduled, False otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such coupon with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 15003: The coupon is not of type: %s
     *         - 15004: There is already an operation running for this coupon: %s
     *         - 15005: No codes were sent
     *         - 15006: At most 20000 codes can be sent per call
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    importCouponCodes(params: CouponsImportCouponCodesParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('coupons.importCouponCodes', params, options) as Promise<boolean>;
    }

    /**
     * Returns an array containing the data of the updated coupon.
     *
     * API operation: coupons.updateCoupon (POST)
     *
     * @returns struct Array containing the data of the updated coupon
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such coupon with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 15007: free_shipping discount_type is not supported for gomag coupons / invalid api
     *           discount_type / invalid api_currency / ...
     *         - 15008: another coupon exists with this name
     *         - 15002: this coupon is no longer available
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateCoupon(params: CouponsUpdateCouponParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('coupons.updateCoupon', params, options) as Promise<Record<string, unknown>>;
    }
}

/**
 * The "download" namespace of the NewsMAN API: exports and downloadable reports.
 *
 * Reached through `newsman.download`.
 */
export class DownloadApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Returns a download link to a CSV file, valid for 1h, from your current IP with all the bounced
     * users of this list, subscribed or not.
     *
     * API operation: download.bounced (GET)
     *
     * @returns The download link of the CSV file. It works only from the IP that called the API, for
     *          1 hour and at most 100 downloads; after that it answers 404. The file is built when
     *          the link is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    bounced(params: DownloadBouncedParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.bounced', params, options) as Promise<string>;
    }

    /**
     * Returns a download link to a CSV file, valid for 1h, from your current IP with the users which
     * bounced from this newsletter.
     *
     * API operation: download.newsletterBounced (GET)
     *
     * @returns The download link of the CSV file. It works only from the IP that called the API, for
     *          1 hour and at most 100 downloads; after that it answers 404. The file is built when
     *          the link is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 131: No such newsletter with ID: %s.
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    newsletterBounced(params: DownloadNewsletterBouncedParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.newsletterBounced', params, options) as Promise<string>;
    }

    /**
     * Returns a download link to a CSV file, valid for 1h, from your current IP with the users which
     * clicked this newsletter.
     *
     * API operation: download.newsletterClicked (GET)
     *
     * @returns The download link of the CSV file. It works only from the IP that called the API, for
     *          1 hour and at most 100 downloads; after that it answers 404. The file is built when
     *          the link is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 131: No such newsletter with ID: %s.
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    newsletterClicked(params: DownloadNewsletterClickedParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.newsletterClicked', params, options) as Promise<string>;
    }

    /**
     * Returns a download link to a CSV file, valid for 1h, from your current IP with the users which
     * reported spam from this newsletter.
     *
     * API operation: download.newsletterReportedSpam (GET)
     *
     * @returns The download link of the CSV file. It works only from the IP that called the API, for
     *          1 hour and at most 100 downloads; after that it answers 404. The file is built when
     *          the link is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 131: No such newsletter with ID: %s.
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    newsletterReportedSpam(params: DownloadNewsletterReportedSpamParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.newsletterReportedSpam', params, options) as Promise<string>;
    }

    /**
     * Returns a download link to a CSV file, valid for 1h, from your current IP with the users which
     * received this newsletter.
     *
     * API operation: download.newsletterSent (GET)
     *
     * @returns The download link of the CSV file. It works only from the IP that called the API, for
     *          1 hour and at most 100 downloads; after that it answers 404. The file is built when
     *          the link is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 131: No such newsletter with ID: %s.
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    newsletterSent(params: DownloadNewsletterSentParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.newsletterSent', params, options) as Promise<string>;
    }

    /**
     * Returns a download link to a CSV file, valid for 1h, from your current IP with the users which
     * unsubscribed from this newsletter.
     *
     * API operation: download.newsletterUnsubscribes (GET)
     *
     * @returns The download link of the CSV file. It works only from the IP that called the API, for
     *          1 hour and at most 100 downloads; after that it answers 404. The file is built when
     *          the link is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 131: No such newsletter with ID: %s.
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    newsletterUnsubscribes(params: DownloadNewsletterUnsubscribesParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.newsletterUnsubscribes', params, options) as Promise<string>;
    }

    /**
     * Returns a download link to a CSV file, valid for 1h, from your current IP with the users which
     * viewed this newsletter.
     *
     * API operation: download.newsletterViewed (GET)
     *
     * @returns The download link of the CSV file. It works only from the IP that called the API, for
     *          1 hour and at most 100 downloads; after that it answers 404. The file is built when
     *          the link is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 131: No such newsletter with ID: %s.
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    newsletterViewed(params: DownloadNewsletterViewedParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.newsletterViewed', params, options) as Promise<string>;
    }

    /**
     * Returns a download link to a CSV file, valid for 1h, from your current IP with the users of this
     * list which reported newsletters as spam.
     *
     * API operation: download.reported_spam (GET)
     *
     * @returns The download link of the CSV file. It works only from the IP that called the API, for
     *          1 hour and at most 100 downloads; after that it answers 404. The file is built when
     *          the link is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    reportedSpam(params: DownloadReportedSpamParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.reported_spam', params, options) as Promise<string>;
    }

    /**
     * Returns a download link to a CSV file with the users of this list matching your search criteria.
     *
     * API operation: download.search (GET)
     *
     * @returns The download link of the CSV file. It works only from the IPs in `options.ips` (the
     *          calling IP when none is given), for `options.expire_seconds` (7 days when not sent)
     *          and at most 100 downloads; after that it answers 404. The file is built when the link
     *          is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 12: expire_seconds cannot be negative / expire_seconds must be a number of seconds
     *         - 122: Invalid IP received %s
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    search(params: DownloadSearchParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.search', params, options) as Promise<string>;
    }

    /**
     * Returns a download link to a CSV file, valid for 1h, from your current IP with the subscribed
     * users of this list segment (active and not bounced).
     *
     * API operation: download.segment (GET)
     *
     * @returns The download link of the CSV file. It works only from the IP that called the API, for
     *          1 hour and at most 100 downloads; after that it answers 404. The file is built when
     *          the link is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    segment(params: DownloadSegmentParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.segment', params, options) as Promise<string>;
    }

    /**
     * Returns a download link to a CSV file, valid for 1h, from your current IP with the subscribed
     * users of this list (active and not bounced).
     *
     * API operation: download.subscribed (GET)
     *
     * @returns The download link of the CSV file. It works only from the IP that called the API, for
     *          1 hour and at most 100 downloads; after that it answers 404. The file is built when
     *          the link is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    subscribed(params: DownloadSubscribedParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.subscribed', params, options) as Promise<string>;
    }

    /**
     * Returns a download link to a CSV file, valid for 1h, from your current IP with the users who
     * unsubcribed from newsletters unsubscribe links.
     *
     * API operation: download.unsubscribed (GET)
     *
     * @returns The download link of the CSV file. It works only from the IP that called the API, for
     *          1 hour and at most 100 downloads; after that it answers 404. The file is built when
     *          the link is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    unsubscribed(params: DownloadUnsubscribedParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.unsubscribed', params, options) as Promise<string>;
    }

    /**
     * Returns a download link to a CSV file, valid for 1h, from your current IP with all the
     * unsubscribers users in this list, regardless of unsubscribe method.
     *
     * API operation: download.unsubscribed_all (GET)
     *
     * @returns The download link of the CSV file. It works only from the IP that called the API, for
     *          1 hour and at most 100 downloads; after that it answers 404. The file is built when
     *          the link is opened.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 701: Download not allowed for this account
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    unsubscribedAll(params: DownloadUnsubscribedAllParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('download.unsubscribed_all', params, options) as Promise<string>;
    }
}

/**
 * The "draft" namespace of the NewsMAN API: draft campaigns.
 *
 * Reached through `newsman.draft`.
 */
export class DraftApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Returns a hash array with the info of a draft.
     *
     * API operation: draft.getDraftInfo (GET)
     *
     * @returns struct key = value array
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such draft with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getDraftInfo(params: DraftGetDraftInfoParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('draft.getDraftInfo', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Parses the HTML code of a draft through Handlebars and returns the HTML code and the compile
     * parameters.
     *
     * API operation: draft.getParseDraftHTMLHandlebars (POST)
     *
     * @returns struct array with the parsed html and the compile params
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such draft with ID: %s.
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 12001: Could not find the DRAFT HTML code / Could not parse the HTML with Handlebars: %s /
     *           Invalid compile params
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getParseDraftHTMLHandlebars(params: DraftGetParseDraftHTMLHandlebarsParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('draft.getParseDraftHTMLHandlebars', params, options) as Promise<Record<string, unknown>>;
    }
}

/**
 * The "feeds" namespace of the NewsMAN API: product feeds and product groups.
 *
 * Reached through `newsman.feeds`.
 */
export class FeedsApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Adds products to a fixed type feed.
     *
     * API operation: feeds.addFeedProducts (POST)
     *
     * @returns int The new count of products in the feed
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1808: No such feed with ID: %s
     *         - 1810: The feed is not of the type fixed
     *         - 1811: No valid product ids were sent
     *         - 1812: Please send max 5000 products at once
     *         - 1815: Could not add products: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    addFeedProducts(params: FeedsAddFeedProductsParams, options?: RequestOptions): Promise<number> {
        return this.#caller.call('feeds.addFeedProducts', params, options) as Promise<number>;
    }

    /**
     * Adds a product group to a list.
     *
     * API operation: feeds.addProductGroupToList (POST)
     *
     * @returns string The id of the newly added group
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1819: Invalid product group sort_by value: %s
     *         - 1820: Another product group with this name already exists
     *         - 1821: Could not save product group
     *         - 1830: Invalid value for param name / Missing feeds
     *         - 1831: One of the specified feeds was not found or is not active / One of the specified
     *           feeds was not found or is not active: %s / Please choose feeds belonging to a single
     *           website
     *         - 1832: May not add an active status product group in an inactive list
     *         - 1833: If specifying a price filter, both (start and stop) values must be sent / If using
     *           an action_date interval, please send both dates / If using an action_date interval, please
     *           send valid YYYY-MM-DD dates / ...
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    addProductGroupToList(params: FeedsAddProductGroupToListParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('feeds.addProductGroupToList', params, options) as Promise<string>;
    }

    /**
     * Deletes a feed from a list.
     *
     * API operation: feeds.deleteFeed (POST)
     *
     * @returns boolean True if deleting was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1808: No such feed with ID: %s
     *         - 1817: Could not delete feed
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    deleteFeed(params: FeedsDeleteFeedParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('feeds.deleteFeed', params, options) as Promise<boolean>;
    }

    /**
     * Deletes a product group from a list.
     *
     * API operation: feeds.deleteProductGroup (POST)
     *
     * @returns boolean True if deleting was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1823: No such group with ID: %s
     *         - 1828: Could not delete product group
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    deleteProductGroup(params: FeedsDeleteProductGroupParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('feeds.deleteProductGroup', params, options) as Promise<boolean>;
    }

    /**
     * Returns an array containing the data of a feed from the list.
     *
     * API operation: feeds.getFeed (GET)
     *
     * @returns struct Array with data of a feed
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1808: No such feed with ID: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getFeed(params: FeedsGetFeedParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('feeds.getFeed', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns the products of a feed (max 5000 at once).
     *
     * API operation: feeds.getFeedProducts (GET)
     *
     * @returns array Array with products of a feed (max 5000 at once)
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1801: Invalid start or limit param / Limit must be between 1 and 5000
     *         - 1808: No such feed with ID: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getFeedProducts(params: FeedsGetFeedProductsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('feeds.getFeedProducts', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns feeds for a list.
     *
     * API operation: feeds.getFeeds (GET)
     *
     * @returns array Array with feeds
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getFeeds(params: FeedsGetFeedsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('feeds.getFeeds', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns an array containing the data of a product group from the list.
     *
     * API operation: feeds.getProductGroup (GET)
     *
     * @returns struct Array with data of a product group
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1823: No such product group with ID: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getProductGroup(params: FeedsGetProductGroupParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('feeds.getProductGroup', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns the products of a product group (a product group may contain a maximum of 100 products).
     *
     * API operation: feeds.getProductGroupProducts (GET)
     *
     * @returns array Array with products of a product group (a product group may contain a maximum of
     *          100 products)
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1823: No such group with ID: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getProductGroupProducts(params: FeedsGetProductGroupProductsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('feeds.getProductGroupProducts', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns product groups for a list.
     *
     * API operation: feeds.getProductGroups (GET)
     *
     * @returns array Array with product groups
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getProductGroups(params: FeedsGetProductGroupsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('feeds.getProductGroups', params, options) as Promise<unknown[]>;
    }

    /**
     * Initiates a refresh process for a feed from a list.
     *
     * API operation: feeds.initFeedRefresh (POST)
     *
     * @returns boolean True if the refresh init succeeded, False otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1808: No such feed with ID: %s
     *         - 1809: Feed is not active
     *         - 1810: The refresh process may not be initiated on fixed type feeds
     *         - 1813: Could not start feed refresh
     *         - 1814: A refresh process is already running for this feed
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    initFeedRefresh(params: FeedsInitFeedRefreshParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('feeds.initFeedRefresh', params, options) as Promise<boolean>;
    }

    /**
     * Initiates a refresh process for a product group from a list.
     *
     * API operation: feeds.initProductGroupRefresh (POST)
     *
     * @returns boolean True if the refresh init succeeded, False otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1819: The refresh process may not be initiated on user sortby productgroups
     *         - 1823: No such group with ID: %s
     *         - 1824: Product group is not active
     *         - 1825: Could not start product group refresh
     *         - 1827: A refresh process is already running for this product group
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    initProductGroupRefresh(params: FeedsInitProductGroupRefreshParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('feeds.initProductGroupRefresh', params, options) as Promise<boolean>;
    }

    /**
     * Removes products from a fixed type feed.
     *
     * API operation: feeds.removeFeedProducts (POST)
     *
     * @returns int The new count of products in the feed
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1808: No such feed with ID: %s
     *         - 1810: The feed is not of the type fixed
     *         - 1811: No valid product ids were sent
     *         - 1812: Please send max 5000 products at once
     *         - 1815: Could not remove products: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    removeFeedProducts(params: FeedsRemoveFeedProductsParams, options?: RequestOptions): Promise<number> {
        return this.#caller.call('feeds.removeFeedProducts', params, options) as Promise<number>;
    }

    /**
     * Replaces products in a fixed type feed.
     *
     * API operation: feeds.replaceFeedProducts (POST)
     *
     * @returns int The new count of products in the feed
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1808: No such feed with ID: %s
     *         - 1810: The feed is not of the type fixed
     *         - 1811: No valid product ids were sent
     *         - 1812: Please send max 5000 products at once
     *         - 1815: Could not replace products: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    replaceFeedProducts(params: FeedsReplaceFeedProductsParams, options?: RequestOptions): Promise<number> {
        return this.#caller.call('feeds.replaceFeedProducts', params, options) as Promise<number>;
    }

    /**
     * Sets a feed on a list.
     *
     * API operation: feeds.setFeedOnList (POST)
     *
     * @returns True when the feed was set; with return_id true, an object with the key feed_id (the
     *          id of the feed)
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1801: Missing feed website, url, or type
     *         - 1802: Invalid feed type
     *         - 1803: Invalid feed url
     *         - 1804: Invalid feed website / Website not allowed for feeds in this list
     *         - 1806: Could not save feed
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setFeedOnList(params: FeedsSetFeedOnListParams, options?: RequestOptions): Promise<boolean | Record<string, unknown>> {
        return this.#caller.call('feeds.setFeedOnList', params, options) as Promise<boolean | Record<string, unknown>>;
    }

    /**
     * Updates the properties of a feed.
     *
     * API operation: feeds.updateFeed (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1805: Another feed already exists with this name
     *         - 1806: Could not update feed
     *         - 1808: No such feed with ID: %s
     *         - 1818: %s is not a valid URL / Can not set type %s to this feed / Invalid feed type %s /
     *           ...
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateFeed(params: FeedsUpdateFeedParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('feeds.updateFeed', params, options) as Promise<boolean>;
    }

    /**
     * Updates the status of a feed from a list.
     *
     * API operation: feeds.updateFeedStatus (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1806: Could not update feed status
     *         - 1808: No such feed with ID: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateFeedStatus(params: FeedsUpdateFeedStatusParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('feeds.updateFeedStatus', params, options) as Promise<boolean>;
    }

    /**
     * Updates the properties of a product group.
     *
     * API operation: feeds.updateProductGroup (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1819: Invalid product group sort_by value: %s
     *         - 1820: Another product group with this name already exists
     *         - 1821: Could not save product group
     *         - 1823: No such group with ID: %s
     *         - 1829: No update properties were sent / Property is not in list of allowed keys: %s
     *         - 1830: For a user type subfeed, cannot change to a website type subfeed / For a website
     *           type subfeed, cannot change to a user type subfeed
     *         - 1831: One of the specified feeds was not found or is not active / One of the specified
     *           feeds was not found or is not active: %s / Please choose feeds belonging to a single
     *           website
     *         - 1833: If specifying a price filter, both (start and stop) values must be sent / If
     *           specifying a price filter, numeric values must be sent / If using an action_date interval,
     *           please send both dates / ...
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateProductGroup(params: FeedsUpdateProductGroupParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('feeds.updateProductGroup', params, options) as Promise<boolean>;
    }

    /**
     * Updates the status of a product group from a list.
     *
     * API operation: feeds.updateProductGroupStatus (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1821: Could not update product group status
     *         - 1823: No such group with ID: %s
     *         - 1831: Group does not have feeds / One of the feeds of the group is no longer active
     *         - 1832: Cannot activate product group in inactive list
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateProductGroupStatus(params: FeedsUpdateProductGroupStatusParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('feeds.updateProductGroupStatus', params, options) as Promise<boolean>;
    }
}

/**
 * The "import" namespace of the NewsMAN API: bulk subscriber imports.
 *
 * Reached through `newsman.import`.
 */
export class ImportApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Creates a task to import users from csv file (data in $csv_data) into the database.
     *
     * Creates a task to import users from csv file (data in $csv_data) into the database. Import will
     * run in background. This method was previously published as import.csv; the old name remains
     * callable.
     *
     * **Rate limit:** 30 calls per hour, counted together with `import.csv`, `import.jsonl`,
     * `import.schedulecsv`, `import.schedulecsvfile`, `import.schedulejsonl`.
     *
     * API operation: import.csvfile (POST)
     * Rate limit: 30 calls per hour, shared with import.csv, import.jsonl, import.schedulecsv, import.schedulecsvfile, import.schedulejsonl.
     *
     * @returns The ID of the queued import, to pass to import.status. The same list, content and
     *          segments sent again within 3 hours return the earlier import's ID instead of a new
     *          import (rarely, while that import is still being registered, the text duplicated).
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s / Cannot import in
     *           deactivated list
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 127: Subscriber limit for this account has been reached
     *         - 144: Cannot import to segment %s / Cannot import to this segment
     *         - 401: Max size for csv data is 15 MB
     *         - 402: Max rows for csv exceeded lines %s
     *         - 403: No headers provided in csv data
     *         - 404: No email header provided in csv data
     *         - 405: The only delimiter allowed is comma (,)
     *         - 408: Import could not be made
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    csvfile(params: ImportCsvfileParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('import.csvfile', params, options) as Promise<string>;
    }

    /**
     * Imports users (specified in the json_lines parameter in JSONL format) immediately.
     *
     * Imports users (specified in the json_lines parameter in JSONL format) immediately. A task will
     * be created for every 20000 users. You may send a maximum of 100000 lines and 20 MB of data per
     * call. The imports will run in the background. This is the JSONL equivalent of import.csvfile;
     * use import.schedulejsonl for a scheduled run.
     *
     * **Rate limit:** 30 calls per hour, counted together with `import.csv`, `import.csvfile`,
     * `import.schedulecsv`, `import.schedulecsvfile`, `import.schedulejsonl`.
     *
     * API operation: import.jsonl (POST)
     * Rate limit: 30 calls per hour, shared with import.csv, import.csvfile, import.schedulecsv, import.schedulecsvfile, import.schedulejsonl.
     *
     * @returns The IDs of the queued imports, one per 20,000 accepted lines. A line that is not a
     *          JSON object, or has no email, is skipped; the list is empty when no line is accepted.
     *          A batch identical to one sent for the same list and segments within the last 3 hours
     *          returns the earlier import's ID.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s / Cannot import in
     *           deactivated list
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 144: Cannot import to segment %s / Cannot import to this segment
     *         - 408: Import could not be made
     *         - 409: Could not parse JSON lines / Max size for json lines is 20 MB / Please send at most
     *           100000 lines
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    jsonl(params: ImportJsonlParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('import.jsonl', params, options) as Promise<unknown[]>;
    }

    /**
     * Creates a task to import users from csv file (data in $csv_data) into the database, after the
     * specified delay Import will run in background.
     *
     * Creates a task to import users from csv file (data in $csv_data) into the database, after the
     * specified delay Import will run in background. This method was previously published as
     * import.schedulecsv; the old name remains callable.
     *
     * **Rate limit:** 30 calls per hour, counted together with `import.csv`, `import.csvfile`,
     * `import.jsonl`, `import.schedulecsv`, `import.schedulejsonl`.
     *
     * API operation: import.schedulecsvfile (POST)
     * Rate limit: 30 calls per hour, shared with import.csv, import.csvfile, import.jsonl, import.schedulecsv, import.schedulejsonl.
     *
     * @returns The ID of the scheduled import, to pass to import.status. The same list, content and
     *          segments sent again within 3 hours return the earlier import's ID instead of a new
     *          import, whatever the delay (rarely, while that import is still being registered, the
     *          text duplicated).
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s / Cannot import in
     *           deactivated list
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 127: Subscriber limit for this account has been reached
     *         - 144: Cannot import to segment %s / Cannot import to this segment
     *         - 401: Max size for csv data is 15 MB
     *         - 402: Max rows for csv exceeded lines %s
     *         - 403: No headers provided in csv data
     *         - 404: No email header provided in csv data
     *         - 405: The only delimiter allowed is comma (,)
     *         - 408: Import could not be made / Delay is not valid
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    schedulecsvfile(params: ImportSchedulecsvfileParams, options?: RequestOptions): Promise<string> {
        return this.#caller.call('import.schedulecsvfile', params, options) as Promise<string>;
    }

    /**
     * Creates a task to import users (specified in the json_lines parameter in JSONL format).
     *
     * Creates a task to import users (specified in the json_lines parameter in JSONL format). A task
     * will be created for every 20000 users. You may send a maximum of 100000 lines and 20 MB of data
     * per call. The imports will run in the background.
     *
     * **Rate limit:** 30 calls per hour, counted together with `import.csv`, `import.csvfile`,
     * `import.jsonl`, `import.schedulecsv`, `import.schedulecsvfile`.
     *
     * API operation: import.schedulejsonl (POST)
     * Rate limit: 30 calls per hour, shared with import.csv, import.csvfile, import.jsonl, import.schedulecsv, import.schedulecsvfile.
     *
     * @returns The IDs of the scheduled imports, one per 20,000 accepted lines. A line that is not a
     *          JSON object, or has no email, is skipped; the list is empty when no line is accepted.
     *          A batch identical to one sent for the same list and segments within the last 3 hours
     *          returns the earlier import's ID.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s / Cannot import in
     *           deactivated list
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 144: Cannot import to segment %s / Cannot import to this segment
     *         - 408: Import could not be made
     *         - 409: Could not parse JSON lines / Max size for json lines is 20 MB / Please send at most
     *           100000 lines
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    schedulejsonl(params: ImportSchedulejsonlParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('import.schedulejsonl', params, options) as Promise<unknown[]>;
    }

    /**
     * Retrieves the status of import by ID.
     *
     * API operation: import.status (GET)
     *
     * @returns The state and the counters of the import
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 406: NO SUCH import found
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    status(params: ImportStatusParams, options?: RequestOptions): Promise<ImportStatus> {
        return this.#caller.call('import.status', params, options) as Promise<ImportStatus>;
    }
}

/**
 * The "integration" namespace of the NewsMAN API: third-party integrations.
 *
 * Reached through `newsman.integration`.
 */
export class IntegrationApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Returns the mapping (allowed settings) for an integration.
     *
     * API operation: integration.getIntegrationMapping (GET)
     *
     * @returns The allowed settings of the integration
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 18001: Integration mapping not found
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getIntegrationMapping(params: IntegrationGetIntegrationMappingParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('integration.getIntegrationMapping', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns a key / value array with the integration settings.
     *
     * API operation: integration.getListIntegrationSetup (GET)
     *
     * @returns The saved settings, keyed by setting name; an empty list when nothing is saved. The
     *          possible keys are the settings that getIntegrationMapping returns for the integration,
     *          and a setting that was never saved is left out. The values are returned as they were
     *          saved (an optional setting saved as null is null); older ones may be numbers where
     *          text was sent.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 18001: Invalid integration
     *         - 18005: Could not fetch integration settings.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getListIntegrationSetup(params: IntegrationGetListIntegrationSetupParams, options?: RequestOptions): Promise<unknown> {
        return this.#caller.call('integration.getListIntegrationSetup', params, options) as Promise<unknown>;
    }

    /**
     * Updates settings of a list integration.
     *
     * API operation: integration.saveListIntegrationSetup (POST)
     *
     * @returns Always true; a call that fails returns an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 18001: Invalid integration
     *         - 18002: Unknown integration setting %s
     *         - 18003: Invalid integration setting value %s for %s
     *         - 18004: Could not save integration settings
     *         - 18006: Invalid payload
     *         - 18007: Missing required setting %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    saveListIntegrationSetup(params: IntegrationSaveListIntegrationSetupParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('integration.saveListIntegrationSetup', params, options) as Promise<boolean>;
    }
}

/**
 * The "list" namespace of the NewsMAN API: subscriber lists - creation, properties and removal.
 *
 * Reached through `newsman.list`.
 */
export class ListApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Returns a hash array with all available lists.
     *
     * API operation: list.all (GET)
     *
     * @returns An array of lists. Each list has 3 entries: list_name, list_id and list_type (keys)
     * @throws {ApiError} When NewsMAN refuses the call
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    all(params: ListAllParams = {}, options?: RequestOptions): Promise<MailingList[]> {
        return this.#caller.call('list.all', params, options) as Promise<MailingList[]>;
    }

    /**
     * Deletes a subscriber from a list.
     *
     * API operation: list.anonymiseSubscriber (POST)
     *
     * @returns boolean True if delete was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    anonymiseSubscriber(params: ListAnonymiseSubscriberParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('list.anonymiseSubscriber', params, options) as Promise<boolean>;
    }

    /**
     * Returns the number of active subscribers from a list.
     *
     * API operation: list.count (GET)
     *
     * @returns int
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    count(params: ListCountParams, options?: RequestOptions): Promise<number> {
        return this.#caller.call('list.count', params, options) as Promise<number>;
    }

    /**
     * Returns a list with the assigned IPs (one IP address per array item).
     *
     * API operation: list.getIps (GET)
     *
     * @returns array List of ips
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / List not found
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getIps(params: ListGetIpsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('list.getIps', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns an array with the moderator emails of this list (one email per array item).
     *
     * API operation: list.getModerators (GET)
     *
     * @returns array list of emails
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / List not found
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getModerators(params: ListGetModeratorsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('list.getModerators', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns the property specified of a list.
     *
     * API operation: list.getProp (GET)
     *
     * @returns The value of the property, as stored (usually a string); for `branding`, a hash array
     *          with the list's brand
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 105: No such list prop
     *         - 801: Database error
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getProp(params: ListGetPropParams, options?: RequestOptions): Promise<unknown> {
        return this.#caller.call('list.getProp', params, options) as Promise<unknown>;
    }

    /**
     * Returns a hash array with the properties of a list.
     *
     * API operation: list.getProps (GET)
     *
     * @returns struct
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 801: Database error
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getProps(params: ListGetPropsParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('list.getProps', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns the custom variables for the subscribers of a list.
     *
     * API operation: list.getSubscriberVariables (GET)
     *
     * @returns array Hash array
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getSubscriberVariables(params: ListGetSubscriberVariablesParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('list.getSubscriberVariables', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns the subscribers matching status and since (optional) for a list.
     *
     * API operation: list.getSubscribers (GET)
     *
     * @returns array Hash array, each array item has: subscriber_id, email, date (refering to status,
     *          can be: subscribed, unsubscribed, bounced, spam, inactivated (lowercase)).
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 137: Invalid date/time
     *         - 801: Database error / Please start from the first page and traverse pages consecutively.
     *           The first page is 0
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getSubscribers(params: ListGetSubscribersParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('list.getSubscribers', params, options) as Promise<unknown[]>;
    }

    /**
     * Refreshes the custom variables for the subscribers of a list.
     *
     * API operation: list.refreshSubscriberVariables (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    refreshSubscriberVariables(params: ListRefreshSubscriberVariablesParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('list.refreshSubscriberVariables', params, options) as Promise<boolean>;
    }

    /**
     * Replaces the moderators of a list with new moderators.
     *
     * API operation: list.setModerators (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 12: Moderators must be an array / Moderators must contain at least 1 valid email
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setModerators(params: ListSetModeratorsParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('list.setModerators', params, options) as Promise<boolean>;
    }

    /**
     * Returns, for a list, the evolution of the subscribers during a certain period (grouped by days:
     * no.
     *
     * Returns, for a list, the evolution of the subscribers during a certain period (grouped by days:
     * no. total subscribers, no. eligible subscribers, no. unsubscribes, no. spam reports, no.
     * hardbounces)
     *
     * This method can also deliver its result as a CSV file: request
     * `/v2/list/subscribersEvolution.csv` - same parameters, same data, returned as a file attachment
     * instead of a JSON body. Errors still return as JSON.
     *
     * API operation: list.subscribersEvolution (GET)
     *
     * @returns An array with one item per day in the period. Each item has: list_id,
     *          total_subscribers_count, eligible_subscribers_count, date, unsubscribes_count,
     *          spam_reports_count, hardbounces_count
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 14001: The period interval must be max 90 days
     *         - 14002: The period interval is invalid
     *         - 14003: There was an error retrieving the data
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    subscribersEvolution(params: ListSubscribersEvolutionParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('list.subscribersEvolution', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns, for a list, the evolution of the subscribers during a certain period (grouped by days:
     * no, as CSV text.
     *
     * Returns, for a list, the evolution of the subscribers during a certain period (grouped by days:
     * no. total subscribers, no. eligible subscribers, no. unsubscribes, no. spam reports, no.
     * hardbounces)
     *
     * This method can also deliver its result as a CSV file: request
     * `/v2/list/subscribersEvolution.csv` - same parameters, same data, returned as a file attachment
     * instead of a JSON body. Errors still return as JSON.
     *
     * API operation: list.subscribersEvolution (GET), CSV output
     *
     * @returns The CSV text
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 14001: The period interval must be max 90 days
     *         - 14002: The period interval is invalid
     *         - 14003: There was an error retrieving the data
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    subscribersEvolutionCsv(params: ListSubscribersEvolutionParams, options?: RequestOptions): Promise<string> {
        return this.#caller.callCsv('list.subscribersEvolution', params, options);
    }

    /**
     * Returns an array with the history entries for the subscribers of a list.
     *
     * API operation: list.subscribersHistory (GET)
     *
     * @returns array Hash array, each history item contains the following fields: subscriber_id - the
     *          subscriber id, email - the subscriber email, newsletter_id - the id the newsletter on
     *          which the action was made, url - the URL of the link on which the action was made,
     *          newsletter_subject - the subject the newsletter on which the action was made, date -
     *          the date of the action (YYYY-mm-dd HH:ii:ss), action - the type of the action (send,
     *          view, click, bounce, spam, unsubscribe), timestamp - the date of the action in
     *          microtime timestamp format, should be used for pagination
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 12: Count cannot be higher than 5000
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    subscribersHistory(params: ListSubscribersHistoryParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('list.subscribersHistory', params, options) as Promise<unknown[]>;
    }

    /**
     * Updates a list name.
     *
     * API operation: list.updateName (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 142: List name cannot be empty
     *         - 143: There is already another list with this name
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateName(params: ListUpdateNameParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('list.updateName', params, options) as Promise<boolean>;
    }

    /**
     * Updates one property of a list.
     *
     * API operation: list.updateProp (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 105: No such list prop
     *         - 107: Prop not allowed to update
     *         - 1317: Prop from email is not validated
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateProp(params: ListUpdatePropParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('list.updateProp', params, options) as Promise<boolean>;
    }

    /**
     * Updates the properties of a list.
     *
     * API operation: list.updateProps (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 105: Missing props
     *         - 107: No prop allowed to update was sent / Prop %s may not be empty
     *         - 1317: Prop from email is not validated
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateProps(params: ListUpdatePropsParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('list.updateProps', params, options) as Promise<boolean>;
    }

    /**
     * Returns a hash array with all available lists.
     *
     * API operation: list.userlistinfo (GET)
     *
     * @returns The account's details and its lists. Each list has 4 entries: list_id, list_name,
     *          site_url and list_type (keys)
     * @throws {ApiError} When NewsMAN refuses the call
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    userlistinfo(params: ListUserlistinfoParams = {}, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('list.userlistinfo', params, options) as Promise<Record<string, unknown>>;
    }
}

/**
 * The "newsletter" namespace of the NewsMAN API: campaigns and their delivery statistics.
 *
 * Reached through `newsman.newsletter`.
 */
export class NewsletterApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Returns a list of newsletters with status $status between $start_date, $stop_date (inclusive).
     *
     * Returns a list of newsletters with status $status between $start_date, $stop_date (inclusive).
     * The method can also return results in CSV format by using the CSV output format:
     * newsletter.all.csv
     *
     * This method can also deliver its result as a CSV file: request `/v2/newsletter/all.csv` - same
     * parameters, same data, returned as a file attachment instead of a JSON body. Errors still return
     * as JSON.
     *
     * API operation: newsletter.all (GET)
     *
     * @returns Array with newsletters. Each array item is an hash with keys: newsletter_id, subject,
     *          segments, skip_segments, status, create_date, send_date, stats, view_online_link,
     *          visual_report_link, preview.
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    all(params: NewsletterAllParams, options?: RequestOptions): Promise<Newsletter[]> {
        return this.#caller.call('newsletter.all', params, options) as Promise<Newsletter[]>;
    }

    /**
     * Returns a list of newsletters with status $status between $start_date, $stop_date (inclusive),
     * as CSV text.
     *
     * Returns a list of newsletters with status $status between $start_date, $stop_date (inclusive).
     * The method can also return results in CSV format by using the CSV output format:
     * newsletter.all.csv
     *
     * This method can also deliver its result as a CSV file: request `/v2/newsletter/all.csv` - same
     * parameters, same data, returned as a file attachment instead of a JSON body. Errors still return
     * as JSON.
     *
     * API operation: newsletter.all (GET), CSV output
     *
     * @returns The CSV text
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    allCsv(params: NewsletterAllParams, options?: RequestOptions): Promise<string> {
        return this.#caller.callCsv('newsletter.all', params, options);
    }

    /**
     * Cancels a newsletter.
     *
     * API operation: newsletter.cancel (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 1312: Newsletter %s can't cancel
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    cancel(params: NewsletterCancelParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.cancel', params, options) as Promise<boolean>;
    }

    /**
     * Confirms a newsletter via API.
     *
     * API operation: newsletter.confirm (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 108: Cannot confirm newsletter on deactivated list
     *         - 1312: Newsletter %s can't confirm
     *         - 1316: Newsletter confirmation not allowed for this account - account locked / Newsletter
     *           confirmation not allowed for this account - maximum free credits limit has been reached /
     *           Newsletter confirmation not allowed for this account - not enough SMS credits / ...
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    confirm(params: NewsletterConfirmParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.confirm', params, options) as Promise<boolean>;
    }

    /**
     * Creates a new newsletter in this list.
     *
     * API operation: newsletter.create (POST)
     *
     * @returns string|int the newsletter id
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s / Cannot create newsletter on
     *           deactivated list
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 132: Campaign content validation errors: %s / Campaign content validation errors: %s
     *           product groups are missing. Are you importing content from another list ? There should be
     *           product groups with the same name in this list / Missing both html and txt content.
     *         - 133: Missing subject param. / Subject length cannot exceed 500 characters.
     *         - 1311: Invalid resend to unopen newsletter id.
     *         - 1317: List from email is not validated
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    create(params: NewsletterCreateParams, options?: RequestOptions): Promise<number | string> {
        return this.#caller.call('newsletter.create', params, options) as Promise<number | string>;
    }

    /**
     * Returns a hash array with the excluded segments of a newsletter.
     *
     * API operation: newsletter.getExcludedSegments (GET)
     *
     * @returns array containing the excluded segments ids
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getExcludedSegments(params: NewsletterGetExcludedSegmentsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('newsletter.getExcludedSegments', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns the specified property of a newsletter.
     *
     * API operation: newsletter.getProp (GET)
     *
     * @returns The value of the property, as stored (usually a string)
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s. / No such newsletter with ID: %s
     *         - 1311: No such prop: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getProp(params: NewsletterGetPropParams, options?: RequestOptions): Promise<unknown> {
        return this.#caller.call('newsletter.getProp', params, options) as Promise<unknown>;
    }

    /**
     * Returns a hash array with the properties of a newsletter.
     *
     * API operation: newsletter.getProps (GET)
     *
     * @returns struct key = value array
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s. / No such newsletter with ID: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getProps(params: NewsletterGetPropsParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('newsletter.getProps', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns a hash array with the segments of a newsletter.
     *
     * API operation: newsletter.getSegments (GET)
     *
     * @returns array containing the segments ids
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getSegments(params: NewsletterGetSegmentsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('newsletter.getSegments', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns links clicked for the specified newsletter.
     *
     * API operation: newsletter.linksClicked (GET)
     *
     * @returns array Array with stats (link, number of clicks, last click time)
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 18: Database error
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    linksClicked(params: NewsletterLinksClickedParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('newsletter.linksClicked', params, options) as Promise<unknown[]>;
    }

    /**
     * Pauses a sending newsletter.
     *
     * API operation: newsletter.pause (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 1312: Newsletter %s can't pause
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    pause(params: NewsletterPauseParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.pause', params, options) as Promise<boolean>;
    }

    /**
     * Restarts a cancelled / sent newsletter.
     *
     * API operation: newsletter.restart (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 1312: Newsletter %s can't restart. Only sent newsletters may be restarted
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    restart(params: NewsletterRestartParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.restart', params, options) as Promise<boolean>;
    }

    /**
     * Resumes a paused newsletter.
     *
     * API operation: newsletter.resume (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 1312: Newsletter %s can't resume
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    resume(params: NewsletterResumeParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.resume', params, options) as Promise<boolean>;
    }

    /**
     * Schedules a newsletter to be sent in the future.
     *
     * API operation: newsletter.schedule (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 136: Invalid schedule date/time
     *         - 137: Invalid schedule date/time
     *         - 138: Invalid schedule date/time
     *         - 1312: Newsletter %s can't schedule
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    schedule(params: NewsletterScheduleParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.schedule', params, options) as Promise<boolean>;
    }

    /**
     * Sends a newsletter confirmation mail.
     *
     * API operation: newsletter.sendConfirm (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 1312: Newsletter %s can't confirm
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    sendConfirm(params: NewsletterSendConfirmParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.sendConfirm', params, options) as Promise<boolean>;
    }

    /**
     * Sends a test to the specified emails.
     *
     * API operation: newsletter.sendTest (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1315: A maximum of 5 emails is allowed / An email is not valid / Either html or text must
     *           not be empty / ...
     *         - 1317: List from email is not validated
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    sendTest(params: NewsletterSendTestParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.sendTest', params, options) as Promise<boolean>;
    }

    /**
     * Sets the alternate content for a newsletter (viewable online at
     * ##NEWSMAN:view_online##?akey=<akey>).
     *
     * Sets the alternate content for a newsletter (viewable online at
     * ##NEWSMAN:view_online##?akey=<akey>). Only an unconfirmed newsletter can have its alternate
     * content set
     *
     * API operation: newsletter.setAlternateContent (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 139: No content for newsletter ID: %s.
     *         - 1312: Newsletter %s can't set content
     *         - 1314: The newsletter is not unconfirmed.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setAlternateContent(params: NewsletterSetAlternateContentParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.setAlternateContent', params, options) as Promise<boolean>;
    }

    /**
     * Updates the excluded segments of a newsletter.
     *
     * Updates the excluded segments of a newsletter. Only an unconfirmed newsletter can have its
     * segments changed
     *
     * API operation: newsletter.setExcludedSegments (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 1312: Newsletter %s can't set segments
     *         - 1314: The newsletter is not unconfirmed.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setExcludedSegments(params: NewsletterSetExcludedSegmentsParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.setExcludedSegments', params, options) as Promise<boolean>;
    }

    /**
     * Updates the segments of a newsletter.
     *
     * Updates the segments of a newsletter. Only an unconfirmed newsletter can have its segments
     * changed
     *
     * API operation: newsletter.setSegments (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 1312: Newsletter %s can't set segments
     *         - 1314: The newsletter is not unconfirmed.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setSegments(params: NewsletterSetSegmentsParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.setSegments', params, options) as Promise<boolean>;
    }

    /**
     * Returns stats for the specified newsletter.
     *
     * API operation: newsletter.stats (GET)
     *
     * @returns struct Array with stats (send count, send speed, views, clicks, unsubscribes, bounces,
     *          spam reports, report links)
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s. / No such newsletter with ID: %s
     *         - 18: Database error
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    stats(params: NewsletterStatsParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('newsletter.stats', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns info about the newsletter status and actions which may be taken.
     *
     * API operation: newsletter.statusactions (GET)
     *
     * @returns The newsletter's status and the actions available for it
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    statusactions(params: NewsletterStatusactionsParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('newsletter.statusactions', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns an array with the history entries for the subscribers of a newsletter.
     *
     * API operation: newsletter.subscribersHistory (GET)
     *
     * @returns array Hash array, each history item contains the following fields: subscriber_id - the
     *          subscriber id, email - the subscriber email, newsletter_id - the id the newsletter on
     *          which the action was made, url - the URL of the link on which the action was made,
     *          newsletter_subject - the subject the newsletter on which the action was made, date -
     *          the date of the action (YYYY-mm-dd HH:ii:ss), action - the type of the action (send,
     *          view, click, bounce, spam, unsubscribe), timestamp - the date of the action in
     *          microtime timestamp format, should be used for pagination
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s. / No such newsletter with ID: %s
     *         - 12: Count cannot be higher than 5000
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    subscribersHistory(params: NewsletterSubscribersHistoryParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('newsletter.subscribersHistory', params, options) as Promise<unknown[]>;
    }

    /**
     * Updates one property of a newsletter.
     *
     * API operation: newsletter.updateProp (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 206: Prop %s must be a non-empty string / Prop %s must be a valid email address / Prop
     *           campaign_name must be a string / ...
     *         - 1317: Prop from email is not validated
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateProp(params: NewsletterUpdatePropParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.updateProp', params, options) as Promise<boolean>;
    }

    /**
     * Updates the properties of a newsletter.
     *
     * API operation: newsletter.updateProps (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 206: Prop %s must be a non-empty string / Prop %s must be a valid email address / Prop
     *           campaign_name must be a string / ...
     *         - 1317: Prop from email is not validated
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateProps(params: NewsletterUpdatePropsParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('newsletter.updateProps', params, options) as Promise<boolean>;
    }
}

/**
 * The "remarketing" namespace of the NewsMAN API: remarketing sites, events and orders.
 *
 * Reached through `newsman.remarketing`.
 */
export class RemarketingApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Clears the cart for the list that is linked to the website and the user with the email address.
     *
     * Clears the cart for the list that is linked to the website and the user with the email address.
     * Returns false on any failure, including a list_id the account cannot access; no error is raised
     *
     * **Rate limit:** calls to this method are not counted against any limit.
     *
     * API operation: remarketing.clearCart (POST)
     * Rate limit: not counted against the account limit.
     *
     * @returns True when the cart was cleared; false when the list is not accessible to this API key
     *          or the clearing failed (no error is returned)
     * @throws {ApiError} When NewsMAN refuses the call
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    clearCart(params: RemarketingClearCartParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('remarketing.clearCart', params, options) as Promise<boolean>;
    }

    /**
     * Returns a hash array with the remarketing properties of a list.
     *
     * Returns a hash array with the remarketing properties of a list
     *
     * **Rate limit:** calls to this method are not counted against any limit.
     *
     * API operation: remarketing.getSettings (GET)
     * Rate limit: not counted against the account limit.
     *
     * @returns The remarketing settings and the integration code of the list
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1701: List deleted
     *         - 1702: Could not fetch remarketing code
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getSettings(params: RemarketingGetSettingsParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('remarketing.getSettings', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Saves an order for the list that is linked to the website.
     *
     * Saves an order for the list that is linked to the website
     *
     * **Rate limit:** calls to this method are not counted against any limit.
     *
     * API operation: remarketing.saveOrder (POST)
     * Rate limit: not counted against the account limit.
     *
     * @returns The NewsMAN id of the saved purchase, or of the existing order when it was saved
     *          before; "already_saved" when the same order was received in the last hour; false when
     *          the purchase could not be queued
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1503: Invalid order details email / Missing order details param %s / Missing order details
     *           param list_id
     *         - 1504: Missing order product param %s for product number [%s]
     *         - 1506: Could not save order: %s
     *         - 1508: List does not have remarketing enabled
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    saveOrder(params: RemarketingSaveOrderParams, options?: RequestOptions): Promise<string | boolean> {
        return this.#caller.call('remarketing.saveOrder', params, options) as Promise<string | boolean>;
    }

    /**
     * Schedules the saving of multiple orders (up to 5000) for the list that are linked to the
     * website.
     *
     * Schedules the saving of multiple orders (up to 5000) for the list that are linked to the
     * website. Only purchases with validated data will be saved. Saving the purchases will be done in
     * the background.
     *
     * **Rate limit:** calls to this method are not counted against any limit.
     *
     * API operation: remarketing.saveOrders (POST)
     * Rate limit: not counted against the account limit.
     *
     * @returns One result per order, keyed by order_no. An invalid order without an order_no, or with
     *          an order_no that is not accepted (0, "0", a negative or fractional number, true or
     *          false), is left out
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1507: No valid purchases sent
     *         - 1508: List does not have remarketing enabled
     *         - 1509: Please send a maximum of 5000 purchases at a time
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    saveOrders(params: RemarketingSaveOrdersParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('remarketing.saveOrders', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Schedules the saving, from the XML-formatted string, of multiple orders (up to 5000) for the
     * list that are linked to the website.
     *
     * Schedules the saving, from the XML-formatted string, of multiple orders (up to 5000) for the
     * list that are linked to the website. Only purchases with validated data will be saved. Saving
     * the purchases will be done in the background.
     *
     * **Rate limit:** calls to this method are not counted against any limit.
     *
     * API operation: remarketing.saveOrdersFromXML (POST)
     * Rate limit: not counted against the account limit.
     *
     * @returns One result per order, keyed by its order number (order_no or id_order). An invalid
     *          order without an order number, or with order number 0, is left out
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1507: No valid purchases sent
     *         - 1508: List does not have remarketing enabled
     *         - 1509: Please send a maximum of 5000 purchases at a time
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    saveOrdersFromXML(params: RemarketingSaveOrdersFromXMLParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('remarketing.saveOrdersFromXML', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Saves a new status for one order, from a list of predefined statuses.
     *
     * Saves a new status for one order, from a list of predefined statuses
     *
     * **Rate limit:** calls to this method are not counted against any limit.
     *
     * API operation: remarketing.setPurchaseStatus (POST)
     * Rate limit: not counted against the account limit.
     *
     * @returns Always true; a failure is returned as an error. When the order is not found yet,
     *          setting its status is retried in the background
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1502: Empty status not allowed for purchase.
     *         - 1505: No site_id for list_id: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setPurchaseStatus(params: RemarketingSetPurchaseStatusParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('remarketing.setPurchaseStatus', params, options) as Promise<boolean>;
    }
}

/**
 * The "segment" namespace of the NewsMAN API: subscriber segments within a list.
 *
 * Reached through `newsman.segment`.
 */
export class SegmentApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Adds a subscriber to the segment.
     *
     * API operation: segment.addSubscriber (POST)
     *
     * @returns Always true; a failure is returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 144: Cannot add subscriber to this segment / Subscriber and segment do not match
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    addSubscriber(params: SegmentAddSubscriberParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('segment.addSubscriber', params, options) as Promise<boolean>;
    }

    /**
     * Returns a hash array with all available segments for a list.
     *
     * Returns a hash array with all available segments for a list
     *
     * **Rate limit:** 20 calls per minute.
     *
     * API operation: segment.all (GET)
     * Rate limit: 20 calls per minute.
     *
     * @returns The segments of the list, or of every list list_id names, newest first
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / List not found
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    all(params: SegmentAllParams, options?: RequestOptions): Promise<Segment[]> {
        return this.#caller.call('segment.all', params, options) as Promise<Segment[]>;
    }

    /**
     * Removes all subscribers from this segment.
     *
     * API operation: segment.clear (POST)
     *
     * @returns Always true; a failure is returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 144: Cannot clear this segment
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    clear(params: SegmentClearParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('segment.clear', params, options) as Promise<boolean>;
    }

    /**
     * Returns the number of active subscribers from a segment.
     *
     * API operation: segment.count (GET)
     *
     * @returns The number of active subscribers in the segment, as last counted; 0 when it has not
     *          been counted
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    count(params: SegmentCountParams, options?: RequestOptions): Promise<number> {
        return this.#caller.call('segment.count', params, options) as Promise<number>;
    }

    /**
     * Creates a new segment for a list.
     *
     * API operation: segment.create (POST)
     *
     * @returns The ID of the new segment
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 142: Segment name cannot be empty
     *         - 143: There is already another segment with this name
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    create(params: SegmentCreateParams, options?: RequestOptions): Promise<number> {
        return this.#caller.call('segment.create', params, options) as Promise<number>;
    }

    /**
     * Removes a segment from the database.
     *
     * API operation: segment.delete (POST)
     *
     * @returns Always true; a failure is returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 144: Cannot delete this segment
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    delete(params: SegmentDeleteParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('segment.delete', params, options) as Promise<boolean>;
    }

    /**
     * Returns the subscribers for a segment.
     *
     * API operation: segment.getSubscribers (GET)
     *
     * @returns One page of the segment's subscribers that are subscribed, active and not bounced,
     *          ordered by subscriber ID
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 11: No user found for list: %s
     *         - 101: List not found for segment: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getSubscribers(params: SegmentGetSubscribersParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('segment.getSubscribers', params, options) as Promise<unknown[]>;
    }

    /**
     * Anonymises all subscribers in a segment.
     *
     * API operation: segment.massAnonymise (POST)
     *
     * @returns Always true: the anonymisation is queued and runs in the background; a failure is
     *          returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted. / No such segment
     *         - 144: Cannot anonymise from this segment
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    massAnonymise(params: SegmentMassAnonymiseParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('segment.massAnonymise', params, options) as Promise<boolean>;
    }

    /**
     * Deactivates all subscribers in a segment.
     *
     * API operation: segment.massDeactivate (POST)
     *
     * @returns Always true: the deactivation is queued and runs in the background; a failure is
     *          returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted. / No such segment
     *         - 144: Cannot deactivate from this segment
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    massDeactivate(params: SegmentMassDeactivateParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('segment.massDeactivate', params, options) as Promise<boolean>;
    }

    /**
     * Unsubscribes all subscribers in a segment.
     *
     * API operation: segment.massUnsubscribe (POST)
     *
     * @returns Always true: the unsubscription is queued and runs in the background; a failure is
     *          returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted. / No such segment
     *         - 144: Cannot unsubscribe from this segment
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    massUnsubscribe(params: SegmentMassUnsubscribeParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('segment.massUnsubscribe', params, options) as Promise<boolean>;
    }

    /**
     * Triggers a refresh of the segment.
     *
     * API operation: segment.refresh (POST)
     *
     * @returns Always true: the refresh is queued and runs in the background; a failure is returned
     *          as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 144: Already running segment %s / Cannot refresh this segment / There are no conditions
     *           defined in the segment / ...
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    refresh(params: SegmentRefreshParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('segment.refresh', params, options) as Promise<boolean>;
    }

    /**
     * Removes a subscriber from the segment.
     *
     * API operation: segment.removeSubscriber (POST)
     *
     * @returns Always true; a failure is returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 144: Cannot remove subscriber from this segment / Subscriber and segment do not match
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    removeSubscriber(params: SegmentRemoveSubscriberParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('segment.removeSubscriber', params, options) as Promise<boolean>;
    }

    /**
     * Returns a hash array with all available segments for a list found for the search regex.
     *
     * API operation: segment.search (GET)
     *
     * @returns The segments of the list whose name matches regex (all of them when regex is empty),
     *          newest first
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    search(params: SegmentSearchParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('segment.search', params, options) as Promise<unknown[]>;
    }

    /**
     * Updates a segment name.
     *
     * API operation: segment.updateName (POST)
     *
     * @returns Always true; a failure is returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 142: Segment name cannot be empty
     *         - 143: There is already another segment with this name
     *         - 144: Cannot change name of this segment
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateName(params: SegmentUpdateNameParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('segment.updateName', params, options) as Promise<boolean>;
    }
}

/**
 * The "sms" namespace of the NewsMAN API: sMS campaigns and credits.
 *
 * Reached through `newsman.sms`.
 */
export class SmsApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Returns a list of campaigns with status $status between $start_date, $stop_date (inclusive).
     *
     * API operation: sms.allCampaigns (GET)
     *
     * @returns Array with campaigns. Each array item is an hash with keys: campaign_id, subject,
     *          status, create_date, stats, view_online_link, visual_report_link, segments
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    allCampaigns(params: SmsAllCampaignsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('sms.allCampaigns', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns links clicked for the specified campaign.
     *
     * API operation: sms.campaignLinksClicked (GET)
     *
     * @returns array Array with stats (link, number of clicks, last click time)
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 18: Database error
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    campaignLinksClicked(params: SmsCampaignLinksClickedParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('sms.campaignLinksClicked', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns stats for the specified campaign.
     *
     * API operation: sms.campaignStats (GET)
     *
     * @returns struct Array with stats (send count, send speed, views, clicks, unsubscribes, bounces,
     *          spam reports, report links)
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s. / No such campaign with ID: %s
     *         - 18: Database error
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    campaignStats(params: SmsCampaignStatsParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('sms.campaignStats', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns info about the campaign status and actions which may be taken.
     *
     * API operation: sms.campaignStatusActions (GET)
     *
     * @returns The campaign's status and the actions available for it
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    campaignStatusActions(params: SmsCampaignStatusActionsParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('sms.campaignStatusActions', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns an array with the history entries for the subscribers of a campaign.
     *
     * API operation: sms.campaignSubscribersHistory (GET)
     *
     * @returns array Hash array, each history item contains the following fields: subscriber_id - the
     *          subscriber id, email - the subscriber email, newsletter_id - the id the newsletter on
     *          which the action was made, url - the URL of the link on which the action was made,
     *          newsletter_subject - the subject the newsletter on which the action was made, date -
     *          the date of the action (YYYY-mm-dd HH:ii:ss), action - the type of the action (send,
     *          view, click, bounce, spam, unsubscribe), timestamp - the date of the action in
     *          microtime timestamp format, should be used for pagination
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s. / No such campaign with ID: %s
     *         - 12: Count cannot be higher than 5000
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    campaignSubscribersHistory(params: SmsCampaignSubscribersHistoryParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('sms.campaignSubscribersHistory', params, options) as Promise<unknown[]>;
    }

    /**
     * Cancels a campaign.
     *
     * API operation: sms.cancelCampaign (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 1312: Campaign %s can't cancel
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    cancelCampaign(params: SmsCancelCampaignParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('sms.cancelCampaign', params, options) as Promise<boolean>;
    }

    /**
     * Confirms a campaign via API.
     *
     * API operation: sms.confirmCampaign (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 108: Cannot confirm campaign on deactivated list
     *         - 1312: Campaign %s can't confirm
     *         - 1316: Campaign confirmation not allowed for this account - account locked / Campaign
     *           confirmation not allowed for this account - maximum free credits limit has been reached /
     *           Campaign confirmation not allowed for this account - not enough SMS credits / ...
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    confirmCampaign(params: SmsConfirmCampaignParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('sms.confirmCampaign', params, options) as Promise<boolean>;
    }

    /**
     * Creates a new campaign in this list.
     *
     * API operation: sms.createCampaign (POST)
     *
     * @returns string|int the campaign id
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s / Cannot create campaign on
     *           deactivated list
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 132: Campaign content validation errors: %s / Missing txt content.
     *         - 133: Missing subject param.
     *         - 11004: List is not configured to send SMS messages
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    createCampaign(params: SmsCreateCampaignParams, options?: RequestOptions): Promise<number | string> {
        return this.#caller.call('sms.createCampaign', params, options) as Promise<number | string>;
    }

    /**
     * Returns subscriber data as hash (struct) array.
     *
     * API operation: sms.getByTelephone (GET)
     *
     * @returns struct Hash array with subscriber details: - `subscriber_id` - `telephone` - `status`:
     *          any of subscribed, unsubscribed, bounced, spam, inactivated - `subscribe_date`:
     *          present if subscribed - `unsubscribe_date`: present if unsubscribed - `bounce_date`:
     *          present if bounced - `spam_date`: present if spam complaint received - `firstname` -
     *          `lastname` - `ip` - `props`: hash array with props stored for this subscriber
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 121: Could not load subscriber
     *         - 123: Cannot use SMS methods on this list / Invalid telephone number '%s'.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getByTelephone(params: SmsGetByTelephoneParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('sms.getByTelephone', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns a hash array with the excluded segments of a campaign.
     *
     * API operation: sms.getCampaignExcludedSegments (GET)
     *
     * @returns array containing the excluded segments ids
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getCampaignExcludedSegments(params: SmsGetCampaignExcludedSegmentsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('sms.getCampaignExcludedSegments', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns the specified property of a campaign.
     *
     * API operation: sms.getCampaignProp (GET)
     *
     * @returns The value of the property, as stored (usually a string)
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s. / No such campaign with ID: %s
     *         - 1311: No such prop: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getCampaignProp(params: SmsGetCampaignPropParams, options?: RequestOptions): Promise<unknown> {
        return this.#caller.call('sms.getCampaignProp', params, options) as Promise<unknown>;
    }

    /**
     * Returns a hash array with the properties of a campaign.
     *
     * API operation: sms.getCampaignProps (GET)
     *
     * @returns struct key = value array
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s. / No such campaign with ID: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getCampaignProps(params: SmsGetCampaignPropsParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('sms.getCampaignProps', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns a hash array with the segments of a campaign.
     *
     * API operation: sms.getCampaignSegments (GET)
     *
     * @returns array containing the segments ids
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getCampaignSegments(params: SmsGetCampaignSegmentsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('sms.getCampaignSegments', params, options) as Promise<unknown[]>;
    }

    /**
     * Returns the number of currently available SMS credits.
     *
     * API operation: sms.getCurrentCreditsNumber (GET)
     *
     * @returns int The number of currently available SMS credits
     * @throws {ApiError} When NewsMAN refuses the call
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getCurrentCreditsNumber(params: SmsGetCurrentCreditsNumberParams = {}, options?: RequestOptions): Promise<number> {
        return this.#caller.call('sms.getCurrentCreditsNumber', params, options) as Promise<number>;
    }

    /**
     * Returns a hash array with all available lists of type SMS.
     *
     * API operation: sms.lists (GET)
     *
     * @returns An array of lists of type SMS. Each list has 3 entries: list_name, list_id and
     *          list_type (keys)
     * @throws {ApiError} When NewsMAN refuses the call
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    lists(params: SmsListsParams = {}, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('sms.lists', params, options) as Promise<unknown[]>;
    }

    /**
     * Pauses a sending campaign.
     *
     * API operation: sms.pauseCampaign (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 1312: Campaign %s can't pause
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    pauseCampaign(params: SmsPauseCampaignParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('sms.pauseCampaign', params, options) as Promise<boolean>;
    }

    /**
     * Restarts a cancelled / sent campaign.
     *
     * API operation: sms.restartCampaign (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 1312: Campaign %s can't restart. Only sent campaigns may be restarted
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    restartCampaign(params: SmsRestartCampaignParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('sms.restartCampaign', params, options) as Promise<boolean>;
    }

    /**
     * Resumes a paused campaign.
     *
     * API operation: sms.resumeCampaign (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 1312: Campaign %s can't resume
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    resumeCampaign(params: SmsResumeCampaignParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('sms.resumeCampaign', params, options) as Promise<boolean>;
    }

    /**
     * Saves / subscribes a subscriber to the list.
     *
     * API operation: sms.saveSubscribe (POST)
     *
     * @returns string|int The subscriber_id
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list %s / We are sorry, subscriptions are no
     *           longer allowed for this list
     *         - 108: List %s has been deleted / Not allowed for list_id = %s / Cannot subscribe to
     *           deactivated list
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 122: Invalid IP received %s
     *         - 123: Cannot use SMS methods on this list / Invalid telephone '%s'.
     *         - 126: Optout telephone received %s
     *         - 127: Subscriber limit for this account has been reached
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    saveSubscribe(params: SmsSaveSubscribeParams, options?: RequestOptions): Promise<number | string> {
        return this.#caller.call('sms.saveSubscribe', params, options) as Promise<number | string>;
    }

    /**
     * Unsubscribes a telephone from a list.
     *
     * API operation: sms.saveUnsubscribe (POST)
     *
     * @returns string|int The subscriber id
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 121: No such subscriber for telephone %s and list_id %s
     *         - 123: Cannot use SMS methods on this list / Invalid telephone '%s'.
     *         - 203: Internal ERROR.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    saveUnsubscribe(params: SmsSaveUnsubscribeParams, options?: RequestOptions): Promise<number | string> {
        return this.#caller.call('sms.saveUnsubscribe', params, options) as Promise<number | string>;
    }

    /**
     * Schedules a campaign to be sent in the future.
     *
     * API operation: sms.scheduleCampaign (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 136: Invalid schedule date/time
     *         - 137: Invalid schedule date/time
     *         - 138: Invalid schedule date/time
     *         - 1312: Campaign %s can't schedule
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    scheduleCampaign(params: SmsScheduleCampaignParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('sms.scheduleCampaign', params, options) as Promise<boolean>;
    }

    /**
     * Sends a newsletter confirmation mail.
     *
     * API operation: sms.sendCampaignConfirm (POST)
     *
     * @returns boolean True if the operation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 1312: Campaign %s can't confirm
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    sendCampaignConfirm(params: SmsSendCampaignConfirmParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('sms.sendCampaignConfirm', params, options) as Promise<boolean>;
    }

    /**
     * Send one text SMS message to a recipient.
     *
     * Send one text SMS message to a recipient
     *
     * **Rate limit:** calls to this method are not counted against any limit.
     *
     * API operation: sms.sendone (POST)
     * Rate limit: not counted against the account limit.
     *
     * @returns struct Key-value object containing send_id and status
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / Invalid list
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 11001: Invalid Message text
     *         - 11002: Invalid Message Recipient Number
     *         - 11004: List is not configured to send SMS messages
     *         - 11005: Not enough remaining SMS credits
     *         - 11006: Invalid user SMS sending settings
     *         - 11007: Could not send message / Could not send message | reason: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    sendone(params: SmsSendoneParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('sms.sendone', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Updates the segments of a campaign.
     *
     * Updates the segments of a campaign. Only an unconfirmed campaign can have its segments changed
     *
     * API operation: sms.setCampaignSegments (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 1312: Campaign %s can't set segments
     *         - 1314: The campaign is not unconfirmed.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setCampaignSegments(params: SmsSetCampaignSegmentsParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('sms.setCampaignSegments', params, options) as Promise<boolean>;
    }

    /**
     * Updates the excluded segments of a campaign.
     *
     * Updates the excluded segments of a campaign. Only an unconfirmed campaign can have its segments
     * changed
     *
     * API operation: sms.setExcludedCampaignSegments (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 1312: Campaign %s can't set segments
     *         - 1314: The campaign is not unconfirmed.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setExcludedCampaignSegments(params: SmsSetExcludedCampaignSegmentsParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('sms.setExcludedCampaignSegments', params, options) as Promise<boolean>;
    }

    /**
     * Updates one property of a campaign.
     *
     * API operation: sms.updateCampaignProp (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateCampaignProp(params: SmsUpdateCampaignPropParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('sms.updateCampaignProp', params, options) as Promise<boolean>;
    }

    /**
     * Updates the properties of a campaign.
     *
     * API operation: sms.updateCampaignProps (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 131: No such newsletter with ID: %s.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateCampaignProps(params: SmsUpdateCampaignPropsParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('sms.updateCampaignProps', params, options) as Promise<boolean>;
    }
}

/**
 * The "subscriber" namespace of the NewsMAN API: individual subscribers within a list.
 *
 * Reached through `newsman.subscriber`.
 */
export class SubscriberApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Adds a tag to a subscriber.
     *
     * API operation: subscriber.addTag (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 121: Could not load subscriber
     *         - 124: INTERNAL ERROR / Could not update props / No tag specified
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    addTag(params: SubscriberAddTagParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.addTag', params, options) as Promise<boolean>;
    }

    /**
     * Adds tags to a subscriber.
     *
     * API operation: subscriber.addTags (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 121: Could not load subscriber
     *         - 124: INTERNAL ERROR / Could not update props / No tags specified
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    addTags(params: SubscriberAddTagsParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.addTags', params, options) as Promise<boolean>;
    }

    /**
     * Adds a subscriber to the segment.
     *
     * API operation: subscriber.addToSegment (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 121: Could not load subscriber
     *         - 125: Subscriber and segment do not match
     *         - 144: Could not add the subscriber to the segment
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    addToSegment(params: SubscriberAddToSegmentParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.addToSegment', params, options) as Promise<boolean>;
    }

    /**
     * Anonymises a subscriber (by email) from a list.
     *
     * API operation: subscriber.anonymiseEmail (POST)
     *
     * @returns boolean True if anonymisation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 121: No such subscriber for email %s and list_id %s
     *         - 123: Invalid email address '%s'.
     *         - 203: Could not anonymise subscriber: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    anonymiseEmail(params: SubscriberAnonymiseEmailParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.anonymiseEmail', params, options) as Promise<boolean>;
    }

    /**
     * Anonymises a subscriber (by id) from a list.
     *
     * API operation: subscriber.anonymiseId (POST)
     *
     * @returns boolean True if anonymisation was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 121: No such subscriber for subscriber_id %s and list_id %s
     *         - 203: Could not anonymise subscriber: %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    anonymiseId(params: SubscriberAnonymiseIdParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.anonymiseId', params, options) as Promise<boolean>;
    }

    /**
     * Returns subscriber data as hash (struct) array.
     *
     * API operation: subscriber.get (GET)
     *
     * @returns struct Hash array with subscriber details: - `subscriber_id` - `email` - `status`: any
     *          of subscribed, unsubscribed, bounced, spam, inactivated - `subscribe_date`: present if
     *          subscribed - `unsubscribe_date`: present if unsubscribed - `bounce_date`: present if
     *          bounced - `spam_date`: present if spam complaint received - `firstname` - `lastname` -
     *          `ip` - `props`: hash array with props stored for this subscriber
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 121: Could not load subscriber
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    get(params: SubscriberGetParams, options?: RequestOptions): Promise<Subscriber> {
        return this.#caller.call('subscriber.get', params, options) as Promise<Subscriber>;
    }

    /**
     * Returns subscriber data as hash (struct) array.
     *
     * API operation: subscriber.getByEmail (GET)
     *
     * @returns struct Hash array with subscriber details: - `subscriber_id` - `email` - `status`: any
     *          of subscribed, unsubscribed, bounced, spam, inactivated - `subscribe_date`: present if
     *          subscribed - `unsubscribe_date`: present if unsubscribed - `bounce_date`: present if
     *          bounced - `spam_date`: present if spam complaint received - `firstname` - `lastname` -
     *          `ip` - `props`: hash array with props stored for this subscriber
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 121: Could not load subscriber
     *         - 123: Invalid email address '%s'.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getByEmail(params: SubscriberGetByEmailParams, options?: RequestOptions): Promise<Subscriber> {
        return this.#caller.call('subscriber.getByEmail', params, options) as Promise<Subscriber>;
    }

    /**
     * Returns Gets if profiling is allowed or not for a subscriber.
     *
     * API operation: subscriber.getProfilingAllowed (GET)
     *
     * @returns boolean The profiling_status
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 121: Could not load subscriber
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getProfilingAllowed(params: SubscriberGetProfilingAllowedParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.getProfilingAllowed', params, options) as Promise<boolean>;
    }

    /**
     * Retrieves multiple subscribers by email or subscriber_id.
     *
     * API operation: subscriber.getSubscribersBatch (GET)
     *
     * @returns array containing data for the found subscribers
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 121: Invalid subscribers array / No subscribers found / The maximum subscriber count is
     *           400
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getSubscribersBatch(params: SubscriberGetSubscribersBatchParams, options?: RequestOptions): Promise<Subscriber[]> {
        return this.#caller.call('subscriber.getSubscribersBatch', params, options) as Promise<Subscriber[]>;
    }

    /**
     * Returns subscriber action history (last 100 actions) as struct (array with history entries).
     *
     * API operation: subscriber.history (GET)
     *
     * @returns array The history list for this subscriber. Each history item is a struct made of: -
     *          `action`: bounce, click, view, subscribe, spam, send, unsubscribe - `date`: action
     *          date - `meta`: metadata regarding this action (ex: newsletter subject or id, link,
     *          etc.).
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 121: Could not load subscriber
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    history(params: SubscriberHistoryParams, options?: RequestOptions): Promise<SubscriberEvent[]> {
        return this.#caller.call('subscriber.history', params, options) as Promise<SubscriberEvent[]>;
    }

    /**
     * Inits a confirmed opt in subscribe.
     *
     * Inits a confirmed opt in subscribe. Email is sent first to the subscriber with an unique link
     * which has to be clicked.
     *
     * **Rate limit:** 100 calls per hour.
     *
     * API operation: subscriber.initSubscribe (POST)
     * Rate limit: 100 calls per hour.
     *
     * @returns string|int The action id
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 10001: No such form found with ID: %s / No such template found with ID: %s / Cannot use
     *           both template_id and form_id
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s / Cannot subscribe to
     *           deactivated list
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 122: Invalid IP received %s
     *         - 123: Invalid email address '%s'. / The subscription request seems to have been submitted
     *           by a bot or spam
     *         - 128: Too many recent requests for this subscriber / Too many requests for this subscriber.
     *           Can only send once per 10 minutes
     *         - 130: Subscriber is already subscribed
     *         - 144: Cannot subscribe to this segment
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    initSubscribe(params: SubscriberInitSubscribeParams, options?: RequestOptions): Promise<number | string> {
        return this.#caller.call('subscriber.initSubscribe', params, options) as Promise<number | string>;
    }

    /**
     * Inits an unsubscribe request.
     *
     * Inits an unsubscribe request. An email with an unsubscribe confirmation link is sent to the
     * subscriber
     *
     * API operation: subscriber.initUnsubscribe (POST)
     *
     * @returns Always true; a failure is returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 10001: No such template found with ID: %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 121: No such email found
     *         - 126: This email is not active
     *         - 203: Internal error.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    initUnsubscribe(params: SubscriberInitUnsubscribeParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.initUnsubscribe', params, options) as Promise<boolean>;
    }

    /**
     * Removes a subscriber from a segment.
     *
     * API operation: subscriber.removeFromSegment (POST)
     *
     * @returns boolean True if the removal was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 141: No such segment with ID: %s. / Segment %s has been deleted.
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 121: Could not load subscriber
     *         - 125: Subscriber and segment do not match
     *         - 144: Could not remove the subscriber from the segment
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    removeFromSegment(params: SubscriberRemoveFromSegmentParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.removeFromSegment', params, options) as Promise<boolean>;
    }

    /**
     * Removes a tag from a subscriber.
     *
     * API operation: subscriber.removeTag (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 124: No tag specified / No tags specified
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    removeTag(params: SubscriberRemoveTagParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.removeTag', params, options) as Promise<boolean>;
    }

    /**
     * Removes tags from a subscriber.
     *
     * API operation: subscriber.removeTags (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 124: No tags specified
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    removeTags(params: SubscriberRemoveTagsParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.removeTags', params, options) as Promise<boolean>;
    }

    /**
     * Saves / subscribes a subscriber to the list.
     *
     * API operation: subscriber.saveSubscribe (POST)
     *
     * @returns string|int The subscriber_id
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list %s / We are sorry, subscriptions are no
     *           longer allowed for this list
     *         - 108: List %s has been deleted / Not allowed for list_id = %s / Cannot subscribe to
     *           deactivated list
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 122: Invalid IP received %s
     *         - 123: Invalid email address %s / Invalid email address '%s'. / The subscription request
     *           seems to have been submitted by a bot or spam
     *         - 126: Optout email received %s
     *         - 127: Subscriber limit for this account has been reached
     *         - 128: Too many requests for this subscriber. Can only send once per 10 minutes
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    saveSubscribe(params: SubscriberSaveSubscribeParams, options?: RequestOptions): Promise<number | string> {
        return this.#caller.call('subscriber.saveSubscribe', params, options) as Promise<number | string>;
    }

    /**
     * Unsubscribes an email from a list.
     *
     * API operation: subscriber.saveUnsubscribe (POST)
     *
     * @returns string|int The subscriber id
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 121: No such subscriber for email %s and list_id %s
     *         - 122: Invalid IP received %s
     *         - 203: Internal ERROR.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    saveUnsubscribe(params: SubscriberSaveUnsubscribeParams, options?: RequestOptions): Promise<number | string> {
        return this.#caller.call('subscriber.saveUnsubscribe', params, options) as Promise<number | string>;
    }

    /**
     * Unsubscribes an abonat from a list.
     *
     * API operation: subscriber.saveUnsubscribeById (POST)
     *
     * @returns string|int The subscriber id
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 121: No such subscriber for email %s and list_id %s / No such subscriber for id %s and
     *           list_id %s
     *         - 122: Invalid IP received %s
     *         - 203: Internal ERROR.
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    saveUnsubscribeById(params: SubscriberSaveUnsubscribeByIdParams, options?: RequestOptions): Promise<number | string> {
        return this.#caller.call('subscriber.saveUnsubscribeById', params, options) as Promise<number | string>;
    }

    /**
     * Returns the subscribers matching keywords, status and since (optional) for a list.
     *
     * API operation: subscriber.search (GET)
     *
     * @returns array Hash array, each array item has: subscriber_id, email, date (refering to status,
     *          can be: subscribe, unsubscribe, bounce, spam and some times inactivated date).
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 137: Invalid date/time
     *         - 801: Database error / Please start from the first page and traverse pages consecutively.
     *           The first page is 0
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    search(params: SubscriberSearchParams, options?: RequestOptions): Promise<SubscriberSearchResult[]> {
        return this.#caller.call('subscriber.search', params, options) as Promise<SubscriberSearchResult[]>;
    }

    /**
     * Sets if profiling is allowed or not for a subscriber.
     *
     * API operation: subscriber.setProfilingAllowed (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 121: Could not load subscriber
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setProfilingAllowed(params: SubscriberSetProfilingAllowedParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.setProfilingAllowed', params, options) as Promise<boolean>;
    }

    /**
     * Updates email, firstname or lastname for a subscriber.
     *
     * API operation: subscriber.update (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 201: Internal ERROR. / Internal Database Error.
     *         - 121: Could not load subscriber
     *         - 123: Invalid email address '%s'. / There is already another subscriber with the same email
     *           address
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    update(params: SubscriberUpdateParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.update', params, options) as Promise<boolean>;
    }

    /**
     * Updates one property of a subscriber.
     *
     * API operation: subscriber.updateProp (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 121: Could not load subscriber
     *         - 124: INTERNAL ERROR / Could not update props
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateProp(params: SubscriberUpdatePropParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.updateProp', params, options) as Promise<boolean>;
    }

    /**
     * Updates the properties of a subscriber.
     *
     * API operation: subscriber.updateProps (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 129: Not allowed for subscriber with ID: %s
     *         - 121: Could not load subscriber
     *         - 124: INTERNAL ERROR / Could not update props
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateProps(params: SubscriberUpdatePropsParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.updateProps', params, options) as Promise<boolean>;
    }

    /**
     * Updates the properties of an array of subscribers.
     *
     * API operation: subscriber.updatePropsBatch (POST)
     *
     * @returns boolean True if update was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 121: Invalid subscribers array / No subscribers for update / The maximum subscriber count
     *           is 400
     *         - 124: %s / Could not update prop: %s / Invalid props for subscriber %s / The maximum prop
     *           count for a subscriber is 20
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updatePropsBatch(params: SubscriberUpdatePropsBatchParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('subscriber.updatePropsBatch', params, options) as Promise<boolean>;
    }
}

/**
 * The "transactional" namespace of the NewsMAN API: transactional email sending and its account.
 *
 * Reached through `newsman.transactional`.
 */
export class TransactionalApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Returns an array of actions, sorted in descending order, for a SMTP account.
     *
     * API operation: transactional.accountHistory (GET)
     *
     * @returns Array containing actions, sorted in descending order, for a SMTP account
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17016: The account history could not be fetched: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    accountHistory(params: TransactionalAccountHistoryParams, options?: RequestOptions): Promise<TransactionalEvent[]> {
        return this.#caller.call('transactional.accountHistory', params, options) as Promise<TransactionalEvent[]>;
    }

    /**
     * Returns stats for a SMTP account in a given period, grouped by unit.
     *
     * API operation: transactional.accountStats (GET)
     *
     * @returns Struct containing the stats for a SMTP account between “start_date” and “stop_date”
     *          grouped by “unit”
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17015: The account stats could not be fetched: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    accountStats(params: TransactionalAccountStatsParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('transactional.accountStats', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns an array containing the info of the added tag.
     *
     * API operation: transactional.accountTagCreate (POST)
     *
     * @returns struct Key-value object containing the info of the added tag
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17011: The tag could not be added: [error_reason]
     *         - 17012: Invalid tag
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    accountTagCreate(params: TransactionalAccountTagCreateParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('transactional.accountTagCreate', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns an array containing the info of the deleted tag.
     *
     * API operation: transactional.accountTagDelete (POST)
     *
     * @returns struct Key-value object containing the info of the deleted tag
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17012: Invalid tag
     *         - 17013: The tag could not be deleted: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    accountTagDelete(params: TransactionalAccountTagDeleteParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('transactional.accountTagDelete', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns stats for a tag in a given period, grouped by unit.
     *
     * API operation: transactional.accountTagStats (GET)
     *
     * @returns Struct containing the stats for a tag between “start_date” and “stop_date” grouped by
     *          “unit”
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17012: Invalid tag
     *         - 17014: The tag stats could not be fetched: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    accountTagStats(params: TransactionalAccountTagStatsParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('transactional.accountTagStats', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns an array containing the account tags.
     *
     * API operation: transactional.accountTags (GET)
     *
     * @returns Array containing the tags of the account
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17010: The tags could not be fetched: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    accountTags(params: TransactionalAccountTagsParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('transactional.accountTags', params, options) as Promise<unknown[]>;
    }

    /**
     * Adds a reject status type for an email.
     *
     * Adds a reject status type for an email. A message will be rejected if an email has a count of at
     * least 1 for the status types spam, unsub, hardbounce. It will also be rejected if the status
     * bounce (softbounce eg: out of storage space) exceeds 10. The response is an int with the new
     * value of the status.
     *
     * API operation: transactional.emailAddRejectStatusType (POST)
     *
     * @returns INT containing the new reject status value
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17019: The email reject status could not be added: [error_reason]
     *         - 17020: Invalid reject type
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    emailAddRejectStatusType(params: TransactionalEmailAddRejectStatusTypeParams, options?: RequestOptions): Promise<number> {
        return this.#caller.call('transactional.emailAddRejectStatusType', params, options) as Promise<number>;
    }

    /**
     * Returns info about the reject status of an email.
     *
     * Returns info about the reject status of an email. The response is a dict with the keys: unsub,
     * hardbounce, spam, bounce. A message will be rejected if an email has a count of at least 1 for
     * the status types spam, unsub, hardbounce. It will also be rejected if the status bounce
     * (softbounce eg: out of storage space) exceeds 10.
     *
     * API operation: transactional.emailGetRejectStatus (GET)
     *
     * @returns Dict containing the following keys: unsub, hardbounce, spam, bounce
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17018: The email reject status could not be fetched: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    emailGetRejectStatus(params: TransactionalEmailGetRejectStatusParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('transactional.emailGetRejectStatus', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns an array of actions, sorted in descending order, for an email address.
     *
     * API operation: transactional.emailHistory (GET)
     *
     * @returns Array containing actions, sorted in descending order, for an email address
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17017: The email history could not be fetched: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    emailHistory(params: TransactionalEmailHistoryParams, options?: RequestOptions): Promise<TransactionalEvent[]> {
        return this.#caller.call('transactional.emailHistory', params, options) as Promise<TransactionalEvent[]>;
    }

    /**
     * Removes reject status types for an email.
     *
     * Removes reject status types for an email. A message will be rejected if an email has a count of
     * at least 1 for the status types spam, unsub, hardbounce. It will also be rejected if the status
     * bounce (softbounce eg: out of storage space) exceeds 10. The response is the string OK.
     *
     * API operation: transactional.emailRemoveRejectStatusTypes (POST)
     *
     * @returns Struct A dict containing the keys: user_id (string), removed (boolean), accounts
     *          (array), email (string)
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17020: Invalid reject type
     *         - 17021: The email reject status could not be removed: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    emailRemoveRejectStatusTypes(params: TransactionalEmailRemoveRejectStatusTypesParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('transactional.emailRemoveRejectStatusTypes', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Sends a mail message over http API.
     *
     * Sends a mail message over http API. The SMTP account will be chosen based on the from address of
     * the list or a specific account may be sent.
     *
     * API operation: transactional.messageSend (POST)
     *
     * @returns Array containing a list of dict items (email, status, reason, send_id) for each
     *          recipient
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17001: Message may not be empty
     *         - 17002: Recipients may not be empty
     *         - 17005: Could not send message: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    messageSend(params: TransactionalMessageSendParams, options?: RequestOptions): Promise<SendResult[]> {
        return this.#caller.call('transactional.messageSend', params, options) as Promise<SendResult[]>;
    }

    /**
     * Sends a mail message over http API.
     *
     * Sends a mail message over http API. The SMTP account will be chosen based on the from address of
     * the list or a specific account may be sent.
     *
     * API operation: transactional.messageSendRaw (POST)
     *
     * @returns Array containing a list of dict items (email, status, reason, send_id) for each
     *          recipient
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17001: Message may not be empty
     *         - 17002: Recipients may not be empty
     *         - 17005: Could not send message: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    messageSendRaw(params: TransactionalMessageSendRawParams, options?: RequestOptions): Promise<SendResult[]> {
        return this.#caller.call('transactional.messageSendRaw', params, options) as Promise<SendResult[]>;
    }

    /**
     * Sends a mail message over http API using a stored template.
     *
     * Sends a mail message over http API using a stored template. The SMTP account will be chosen
     * based on the from address of the list or a specific account may be sent.
     *
     * API operation: transactional.messageSendTemplate (POST)
     *
     * @returns Array containing a list of dict items (email, status, reason, send_id) for each
     *          recipient
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17001: Message may not be empty
     *         - 17002: Recipients may not be empty
     *         - 17005: Could not send message: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    messageSendTemplate(params: TransactionalMessageSendTemplateParams, options?: RequestOptions): Promise<SendResult[]> {
        return this.#caller.call('transactional.messageSendTemplate', params, options) as Promise<SendResult[]>;
    }

    /**
     * Returns a dict with the templates for this account (keys are template ids).
     *
     * API operation: transactional.templateAll (GET)
     *
     * @returns Dict containing a list with the templates for this account
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17006: The templates could not be fetched: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    templateAll(params: TransactionalTemplateAllParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('transactional.templateAll', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Deletes a template from an account.
     *
     * API operation: transactional.templateDelete (POST)
     *
     * @returns boolean True if the deletion was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17007: The template could not be deleted: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    templateDelete(params: TransactionalTemplateDeleteParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('transactional.templateDelete', params, options) as Promise<boolean>;
    }

    /**
     * Returns a dict containing the template data: type, content.
     *
     * API operation: transactional.templateGet (GET)
     *
     * @returns Dict containing the template data: type, content
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17006: The template could not be fetched: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    templateGet(params: TransactionalTemplateGetParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('transactional.templateGet', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Returns a dict with the rendered HTML code in the key: content.
     *
     * API operation: transactional.templateRender (GET)
     *
     * @returns Dict with the rendered HTML code in the key: content
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17006: The template could not be fetched: [error_reason]
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    templateRender(params: TransactionalTemplateRenderParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('transactional.templateRender', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Saves a template to an account.
     *
     * API operation: transactional.templateSave (POST)
     *
     * @returns boolean True if the deletion was ok, false otherwise
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 17003: Could not find the SMTP account
     *         - 17004: The SMTP account is inactive
     *         - 17008: The template could not be saved: [error_reason]
     *         - 17009: Content may not be empty / Type must be either text or html
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    templateSave(params: TransactionalTemplateSaveParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('transactional.templateSave', params, options) as Promise<boolean>;
    }
}

/**
 * The "webhook" namespace of the NewsMAN API: list webhooks (NewsMAN to your endpoint).
 *
 * Reached through `newsman.webhook`.
 */
export class WebhookApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Returns a hash array with the webhook settings of a list.
     *
     * API operation: webhook.getListWebhook (GET)
     *
     * @returns The list's webhook settings
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getListWebhook(params: WebhookGetListWebhookParams, options?: RequestOptions): Promise<Record<string, unknown>> {
        return this.#caller.call('webhook.getListWebhook', params, options) as Promise<Record<string, unknown>>;
    }

    /**
     * Removes webhook settings from a list.
     *
     * API operation: webhook.removeListWebhook (POST)
     *
     * @returns Always true; a failure is returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    removeListWebhook(params: WebhookRemoveListWebhookParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('webhook.removeListWebhook', params, options) as Promise<boolean>;
    }

    /**
     * Sets webhook settings on a list.
     *
     * API operation: webhook.setListWebhook (POST)
     *
     * @returns Always true; a failure is returned as an error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 1901: Missing webhook url or events
     *         - 1902: Invalid webhook url
     *         - 1903: Invalid webhook event
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setListWebhook(params: WebhookSetListWebhookParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('webhook.setListWebhook', params, options) as Promise<boolean>;
    }
}

/**
 * The "whatsapp" namespace of the NewsMAN API: whatsApp template messaging.
 *
 * Reached through `newsman.whatsapp`.
 */
export class WhatsappApi {
    readonly #caller: ApiCaller;

    /** @internal */
    constructor(caller: ApiCaller) {
        this.#caller = caller;
    }

    /**
     * Deletes local draft metadata for a WhatsApp template.
     *
     * API operation: whatsapp.deleteTemplateDraft (POST)
     *
     * @returns boolean True if the delete succeeded
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 304: Missing template_name
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    deleteTemplateDraft(params: WhatsappDeleteTemplateDraftParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('whatsapp.deleteTemplateDraft', params, options) as Promise<boolean>;
    }

    /**
     * Deletes the variable mapping for a WhatsApp template.
     *
     * API operation: whatsapp.deleteTemplateMapping (POST)
     *
     * @returns boolean True if the delete succeeded
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 304: Missing template_name / WhatsApp not configured for this list (missing business_id)
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    deleteTemplateMapping(params: WhatsappDeleteTemplateMappingParams, options?: RequestOptions): Promise<boolean> {
        return this.#caller.call('whatsapp.deleteTemplateMapping', params, options) as Promise<boolean>;
    }

    /**
     * Returns the sync status of the list's Meta product catalog that NewsMAN keeps from a product
     * feed: whether a catalog and a feed are linked, whether sync is enabled, its last state, time and
     * product count.
     *
     * Returns the sync status of the list's Meta product catalog that NewsMAN keeps from a product
     * feed: whether a catalog and a feed are linked, whether sync is enabled, its last state, time and
     * product count. Read-only.
     *
     * API operation: whatsapp.getCatalogStatus (GET)
     *
     * @returns struct|array Object with has_catalog, has_feed, catalog_id, catalog_name, feed_id,
     *          feed_name, sync_enabled, sync_status, synced_at, product_count and sync_error
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getCatalogStatus(params: WhatsappGetCatalogStatusParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('whatsapp.getCatalogStatus', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }

    /**
     * Returns the default WhatsApp phone number for a list and the available phone numbers.
     *
     * API operation: whatsapp.getDefaultPhoneNumber (GET)
     *
     * @returns struct|array An object with default_phone_number_id and available_phone_numbers
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getDefaultPhoneNumber(params: WhatsappGetDefaultPhoneNumberParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('whatsapp.getDefaultPhoneNumber', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }

    /**
     * Returns allowed mapping keys for a list (built-ins + custom list fields).
     *
     * API operation: whatsapp.getMappingOptions (GET)
     *
     * @returns struct|array Object {key: label}
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getMappingOptions(params: WhatsappGetMappingOptionsParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('whatsapp.getMappingOptions', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }

    /**
     * Reads local draft metadata for a WhatsApp template.
     *
     * Reads local draft metadata for a WhatsApp template. Returns null if none exists.
     *
     * API operation: whatsapp.getTemplateDraft (GET)
     *
     * @returns struct|array|null Draft document or null
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 304: Missing template_name
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getTemplateDraft(params: WhatsappGetTemplateDraftParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown> | null> {
        return this.#caller.call('whatsapp.getTemplateDraft', params, options) as Promise<unknown[] | Record<string, unknown> | null>;
    }

    /**
     * Reads the stored variable mapping for a WhatsApp template.
     *
     * Reads the stored variable mapping for a WhatsApp template. Returns null if none exists.
     *
     * API operation: whatsapp.getTemplateMapping (GET)
     *
     * @returns struct|array|null Mapping document or null
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 304: Missing template_name / WhatsApp not configured for this list (missing business_id)
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    getTemplateMapping(params: WhatsappGetTemplateMappingParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown> | null> {
        return this.#caller.call('whatsapp.getTemplateMapping', params, options) as Promise<unknown[] | Record<string, unknown> | null>;
    }

    /**
     * Lists the products NewsMAN has cached from the list's Meta catalog - the retailer_ids accepted
     * by sendMpmTemplate - with title and availability, paged by limit and offset.
     *
     * Lists the products NewsMAN has cached from the list's Meta catalog - the retailer_ids accepted
     * by sendMpmTemplate - with title and availability, paged by limit and offset. Read-only.
     *
     * API operation: whatsapp.listCatalogProducts (GET)
     *
     * @returns struct|array Object with total and records; each record has retailer_id, title,
     *          availability and catalog_id
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    listCatalogProducts(params: WhatsappListCatalogProductsParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('whatsapp.listCatalogProducts', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }

    /**
     * Sends a WhatsApp session (free-form text) message through Meta Cloud API.
     *
     * Sends a WhatsApp session (free-form text) message through Meta Cloud API. Allowed only inside
     * the 24-hour customer-care window that opens with the customer's last message; outside it Meta
     * refuses with error 131047, returned here as code 21001 - send an approved template instead. Only
     * type text is supported. Does not trigger automations.
     *
     * API operation: whatsapp.sendMessage (POST)
     *
     * @returns struct|array Object with success, message_id, phone_number_id and response
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 203: Invalid response from WhatsApp send API
     *         - 206: Invalid phone_number_id for this list WhatsApp business
     *         - 304: Missing message body / Missing recipient phone number / WhatsApp not configured for
     *           this list (missing access token) / ...
     *         - 21001: WhatsApp 24-hour customer care window is closed; send an approved template instead
     *         - 21002: Unsupported WhatsApp message type: %s (only text is supported)
     *         - 21003: Failed to send WhatsApp message
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    sendMessage(params: WhatsappSendMessageParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('whatsapp.sendMessage', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }

    /**
     * Sends a WhatsApp multi-product (MPM) template message through Meta Cloud API with the given
     * product_retailer_ids (NewsMAN product ids / Meta content ids).
     *
     * Sends a WhatsApp multi-product (MPM) template message through Meta Cloud API with the given
     * product_retailer_ids (NewsMAN product ids / Meta content ids). Unknown ids are dropped against
     * the catalog cache; nothing left after the filter is an error. Does not read cart data and does
     * not trigger automations.
     *
     * API operation: whatsapp.sendMpmTemplate (POST)
     *
     * @returns struct|array Object with message_id, phone_number_id, product_retailer_ids (the ids
     *          actually sent, after the catalog filter) and response
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 12: product_retailer_ids must be an array
     *         - 121: No such subscriber with ID: %s
     *         - 203: Failed to send WhatsApp MPM template message
     *         - 206: Invalid phone_number_id for this list WhatsApp business
     *         - 304: Missing product_retailer_ids / Missing recipient phone number / Missing template_name
     *           / ...
     *         - 21004: WhatsApp marketing messages stopped for this recipient
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    sendMpmTemplate(params: WhatsappSendMpmTemplateParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('whatsapp.sendMpmTemplate', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }

    /**
     * Sends a WhatsApp template message through Meta Cloud API.
     *
     * Sends a WhatsApp template message through Meta Cloud API. Does not trigger automations.
     *
     * API operation: whatsapp.sendTemplate (POST)
     *
     * @returns struct|array Object with success, message_id, phone_number_id and response
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 12: body_params entries must be scalar values / body_params must be an array
     *         - 121: No such subscriber with ID: %s
     *         - 203: Failed to send WhatsApp template message: %s / Invalid response from WhatsApp send
     *           API
     *         - 206: Invalid phone_number_id for this list WhatsApp business
     *         - 304: Missing recipient phone number / Missing template_name / WhatsApp not configured for
     *           this list (missing access token) / ...
     *         - 21004: WhatsApp marketing messages stopped for this recipient
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    sendTemplate(params: WhatsappSendTemplateParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('whatsapp.sendTemplate', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }

    /**
     * Sets the default WhatsApp phone number for a list.
     *
     * Sets the default WhatsApp phone number for a list. Send an empty phone_number_id to clear the
     * preference.
     *
     * API operation: whatsapp.setDefaultPhoneNumber (POST)
     *
     * @returns struct|array The updated configuration (same shape as getDefaultPhoneNumber)
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 206: Invalid phone_number_id for this list WhatsApp business
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setDefaultPhoneNumber(params: WhatsappSetDefaultPhoneNumberParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('whatsapp.setDefaultPhoneNumber', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }

    /**
     * Creates or updates the variable mapping for a WhatsApp template.
     *
     * API operation: whatsapp.setTemplateMapping (POST)
     *
     * @returns struct|array The saved mapping document
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 12: body_params entries must be scalar values / body_params must be an array
     *         - 304: Missing template_name / WhatsApp not configured for this list (missing business_id)
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    setTemplateMapping(params: WhatsappSetTemplateMappingParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('whatsapp.setTemplateMapping', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }

    /**
     * Returns one WhatsApp template by name.
     *
     * API operation: whatsapp.template (GET)
     *
     * @returns struct|array The template object
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 203: WhatsApp template API error: %s
     *         - 202: No such WhatsApp template: %s
     *         - 304: Missing template_name / WhatsApp not configured for this list (missing access token)
     *           / WhatsApp not configured for this list (missing business_id)
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    template(params: WhatsappTemplateParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('whatsapp.template', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }

    /**
     * Returns WhatsApp templates from Meta for a list.
     *
     * API operation: whatsapp.templates (GET)
     *
     * @returns An array of templates
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 203: WhatsApp template API error: %s
     *         - 304: WhatsApp not configured for this list (missing access token) / WhatsApp not
     *           configured for this list (missing business_id)
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    templates(params: WhatsappTemplatesParams, options?: RequestOptions): Promise<unknown[]> {
        return this.#caller.call('whatsapp.templates', params, options) as Promise<unknown[]>;
    }

    /**
     * Creates or updates local draft metadata for a WhatsApp template.
     *
     * API operation: whatsapp.updateTemplateDraft (POST)
     *
     * @returns struct|array The saved draft document
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 12: body_params entries must be scalar values / body_params must be an array / draft must
     *           be an array
     *         - 304: Missing template_name
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    updateTemplateDraft(params: WhatsappUpdateTemplateDraftParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('whatsapp.updateTemplateDraft', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }

    /**
     * Compatibility alias for updateTemplateDraft.
     *
     * Compatibility alias for updateTemplateDraft. Creates/updates local draft metadata for a WhatsApp
     * template
     *
     * API operation: whatsapp.upsertTemplateDraft (POST)
     *
     * @returns struct|array The saved draft document
     * @throws {ApiError} When NewsMAN refuses the call. Codes of this operation:
     *         - 101: Not allowed for list_id = %s / No such list with ID: %s
     *         - 108: List %s has been deleted / Not allowed for list_id = %s
     *         - 12: body_params entries must be scalar values / body_params must be an array / draft must
     *           be an array
     *         - 304: Missing template_name
     * @throws {NewsmanError} For every other failure (network, unexpected response, bad input)
     */
    upsertTemplateDraft(params: WhatsappUpsertTemplateDraftParams, options?: RequestOptions): Promise<unknown[] | Record<string, unknown>> {
        return this.#caller.call('whatsapp.upsertTemplateDraft', params, options) as Promise<unknown[] | Record<string, unknown>>;
    }
}

/** One object per API namespace. The client carries them all. */
export interface Apis {
    /**
     * A/B test campaigns and variants.
     */
    readonly abtest: AbtestApi;
    /**
     * Automation workflows and their statistics.
     */
    readonly automation: AutomationApi;
    /**
     * Coupon sets and codes.
     */
    readonly coupons: CouponsApi;
    /**
     * Exports and downloadable reports.
     */
    readonly download: DownloadApi;
    /**
     * Draft campaigns.
     */
    readonly draft: DraftApi;
    /**
     * Product feeds and product groups.
     */
    readonly feeds: FeedsApi;
    /**
     * Bulk subscriber imports.
     */
    readonly import: ImportApi;
    /**
     * Third-party integrations.
     */
    readonly integration: IntegrationApi;
    /**
     * Subscriber lists - creation, properties and removal.
     */
    readonly list: ListApi;
    /**
     * Campaigns and their delivery statistics.
     */
    readonly newsletter: NewsletterApi;
    /**
     * Remarketing sites, events and orders.
     */
    readonly remarketing: RemarketingApi;
    /**
     * Subscriber segments within a list.
     */
    readonly segment: SegmentApi;
    /**
     * SMS campaigns and credits.
     */
    readonly sms: SmsApi;
    /**
     * Individual subscribers within a list.
     */
    readonly subscriber: SubscriberApi;
    /**
     * Transactional email sending and its account.
     */
    readonly transactional: TransactionalApi;
    /**
     * List webhooks (NewsMAN to your endpoint).
     */
    readonly webhook: WebhookApi;
    /**
     * WhatsApp template messaging.
     */
    readonly whatsapp: WhatsappApi;
}

/** @internal */
export function createApis(caller: ApiCaller): Apis {
    return {
        abtest: new AbtestApi(caller),
        automation: new AutomationApi(caller),
        coupons: new CouponsApi(caller),
        download: new DownloadApi(caller),
        draft: new DraftApi(caller),
        feeds: new FeedsApi(caller),
        import: new ImportApi(caller),
        integration: new IntegrationApi(caller),
        list: new ListApi(caller),
        newsletter: new NewsletterApi(caller),
        remarketing: new RemarketingApi(caller),
        segment: new SegmentApi(caller),
        sms: new SmsApi(caller),
        subscriber: new SubscriberApi(caller),
        transactional: new TransactionalApi(caller),
        webhook: new WebhookApi(caller),
        whatsapp: new WhatsappApi(caller),
    };
}
