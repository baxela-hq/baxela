// Response types for the Laravel backend API — mirrors the API resources
// (see api/bruno for the request collection). Prices arrive as decimal
// strings; format with next-intl's formatter at render time.

export interface PaginationMeta {
  current_page: number;
  from: number | null;
  last_page: number;
  path: string;
  per_page: number;
  to: number | null;
  total: number;
}

export interface Paginated<T> {
  data: T[];
  links: {
    first: string;
    last: string;
    prev: string | null;
    next: string | null;
  };
  meta: PaginationMeta;
}

/** One row of the user's notification feed; title/body arrive pre-localized. */
export interface ApiNotification {
  id: number;
  /** Dot-code, e.g. "order.order.created" — drives the row icon. */
  code: string;
  title: string;
  body: string;
  /** Deep-link hints; `order_code` points at the customer's order,
   * `ticket_id` at their support ticket thread, and `post_id` at the blog
   * post the approved comment lives on (the public post endpoint resolves
   * ids as well as slugs). */
  meta: {
    order_code?: string;
    ticket_id?: number;
    post_id?: number;
    reason?: string | null;
  } | null;
  read_at: string | null;
  created_at: string | null;
}

export interface ApiProduct {
  id: number;
  title: string | null;
  slug: string | null;
  description: string | null;
  price: string | null;
  compare_price: string | null;
  /** Present while an automatic promotion is applied to the product. */
  promotion?: ApiPromotion | null;
  /** The product's brand, when one is assigned. */
  brand?: ApiBrandRef | null;
  image_url: string | null;
  /** Denormalized review aggregate — null until an approved rated review exists. */
  rating_avg: string | null;
  rating_count: number;
  created_at: string;
  /** Variants of image_url's image (gap-C3); absent when none exist. */
  image_variants?: ApiImageVariants;
}

export interface ApiWishlistItem {
  id: number;
  product_id: number;
  /** Null when the product is no longer available (row survives for removal). */
  product: ApiProduct | null;
  created_at: string;
}

export interface ApiOptionValueRef {
  id: number;
  title: string | null;
}

/**
 * An automatic promotion currently applied to a product: while present,
 * price is the promoted price and compare_price the pre-sale base. Value
 * semantics follow the backend: percent 20.00 == 20%, fixed is a
 * major-unit amount per unit. Compute savings from the prices themselves
 * (compare_price − price) so clamped fixed discounts never mislead.
 */
export interface ApiPromotion {
  id: number;
  type: "percent" | "fixed";
  value: string;
  ends_at: string | null;
}

export interface ApiVariant {
  id: number;
  sku: string;
  price: string;
  compare_price: string | null;
  promotion?: ApiPromotion | null;
  is_default: boolean;
  option_values: ApiOptionValueRef[];
}

/**
 * A completed image variant (gap-C3): width is the variant's ACTUAL
 * intrinsic width (presets never upscale).
 */
export interface ApiImageVariant {
  url: string;
  width: number;
  height: number;
}

/** Preset-name keyed map (thumb/medium/large) — only completed entries. */
export interface ApiImageVariants {
  [preset: string]: ApiImageVariant;
}

export interface ApiImage {
  id: number;
  url: string;
  collection: string;
  position: number;
  variants?: ApiImageVariants;
}

export interface ApiCategoryRef {
  id: number;
  title: string | null;
  slug: string | null;
}

// Brand reference on a product — title/slug arrive localized via
// Accept-Language.
export interface ApiBrandRef {
  id: number;
  title: string | null;
  slug: string | null;
}

// Catalog brand — public endpoint shape; title/slug/description arrive
// localized via Accept-Language.
export interface ApiBrand {
  id: number;
  position: number | null;
  image_url: string | null;
  title: string | null;
  slug: string | null;
  description: string | null;
}

// Blog post category — public endpoint shape; title/slug arrive localized
// via Accept-Language.
export interface ApiPostCategory {
  id: number;
  parent_id: number | null;
  position: number | null;
  title: string | null;
  slug: string | null;
  description: string | null;
}

// Related product attached to a post; comes from the Catalog gateway
// (published products only), shaped like a card-ready ApiProduct subset.
export interface ApiRelatedProduct {
  id: number;
  title: string | null;
  slug: string | null;
  price: string | null;
  compare_price: string | null;
  image_url: string | null;
  rating_avg: string | null;
  rating_count: number;
}

export interface ApiPost {
  id: number;
  title: string | null;
  slug: string | null;
  description: string | null;
  content: string | null;
  // null means the post went live immediately; future dates never reach
  // the public endpoints (scheduled publishing gates server-side).
  published_at: string | null;
  created_at: string;
  updated_at: string;
  image_url: string | null;
  /** Variants of image_url's image (gap-C3); absent when none exist. */
  image_variants?: ApiImageVariants;
  categories?: ApiPostCategory[] | null;
  products?: ApiRelatedProduct[] | null;
}

// Approved comments with approved replies (one level deep).
export interface ApiPostCommentUser {
  id: number;
  name: string | null;
}

export interface ApiPostComment {
  id: number;
  body: string;
  created_at: string;
  user: ApiPostCommentUser | null;
  replies: ApiPostComment[];
}

// Product attribute row (specifications) — title and select values arrive
// localized via Accept-Language; value is the raw scalar for text/number/
// boolean attributes.
export interface ApiProductAttribute {
  id: number;
  code: string | null;
  title: string | null;
  value: string | number | boolean | null;
}

export interface ApiProductDetail {
  id: number;
  title: string | null;
  slug: string | null;
  description: string | null;
  content: string | null;
  price: string | null;
  compare_price: string | null;
  promotion?: ApiPromotion | null;
  brand?: ApiBrandRef | null;
  variants: ApiVariant[];
  images: ApiImage[];
  categories: ApiCategoryRef[];
  attributes: ApiProductAttribute[];
  /** Denormalized review aggregate — null until an approved rated review exists. */
  rating_avg: string | null;
  rating_count: number;
  /**
   * Purchase availability (gap-B2): what a customer can actually buy —
   * "in_stock" | "out_of_stock"; untracked variants are purchasable.
   */
  availability?: "in_stock" | "out_of_stock";
  /** Every offered locale's slug for this product — hreflang map source. */
  slugs?: Record<string, string>;
  /** Absent on the detail resource; completed for binding contexts (E3). */
  created_at?: string | null;
}

export interface ApiPublicCategory {
  id: number;
  parent_id: number | null;
  position: number | null;
  image_url: string | null;
  title: string | null;
  slug: string | null;
}

// Variant option group (Size, Color, …) with its values — public options
// listing used by the products filters.
export interface ApiOptionGroup {
  id: number;
  title: string | null;
  values: { id: number; title: string | null }[];
}

export interface ApiUser {
  id: number;
  /** Store resolved for this session, used for the tenant-scoped Echo channel. */
  tenant_id: number | null;
  email: string;
  email_verified_at: string | null;
  is_active: boolean;
  is_admin: boolean;
  comment: string | null;
}

export interface ApiCartItem {
  id: number;
  variant_id: number;
  cart_id: number;
  price_snapshot: string;
  product_name_snapshot: string;
  // Option-value titles joined for display ("S / Black"), request language.
  variant_label: string | null;
  // The variant's parent product, for linking to the detail page.
  product_id: number | null;
  product_slug: string | null;
  // The product's current first image; null when it no longer resolves.
  image_url: string | null;
  quantity: number;
  created_at: string;
  updated_at: string;
}

export type ApiGender = "male" | "female" | "other";

export interface ApiProfile {
  full_name: string | null;
  display_name: string | null;
  bio: string | null;
  avatar: string | null;
  gender: ApiGender | null;
  date_of_birth: string | null;
}

export type ApiOrderStatus =
  | "pending"
  | "processing"
  | "shipped"
  | "completed"
  | "cancelled";

export type ApiOrderPaymentStatus =
  | "unpaid"
  | "paid"
  | "partially_refunded"
  | "refunded";

/**
 * Payment method slugs the backend can serve. Built-ins are listed for
 * autocomplete, but the backend driver registry — not a closed catalog —
 * is the source of truth: extension-registered methods arrive as
 * arbitrary slugs, so the type stays open.
 */
export type ApiPaymentMethod =
  | "manual"
  | "stripe"
  | "paypal"
  | "adyen"
  | "nowpayments"
  | "mercadopago"
  | "checkoutcom"
  | "razorpay"
  | (string & {});

/** Entry of GET /payment/user/methods — only registered drivers are listed. */
export interface ApiPaymentMethodInfo {
  method: ApiPaymentMethod;
}

/** POST /payment/user/process response; null payment_url = no hosted checkout. */
export interface ApiCreatePaymentResponse {
  payment_id: string;
  payment_url: string | null;
}

/** Advisory checkout tax figure (GET /cart/user/cart/tax-preview). */
export interface ApiTaxPreview {
  /** Decimal strings — the exact amounts the order would persist. */
  tax_amount: string;
  shipping_tax_included: boolean;
  shipping_tax_amount: string;
  currency_id: number | null;
  /** Store pricing mode (gap-C1b): the "incl. VAT" marker key. */
  prices_contain_tax: boolean;
  lines: {
    variant_id: number;
    tax_amount: string;
    rate: string;
    tax_class_id: number | null;
  }[];
}

/** Coupon applied to the cart (GET/POST /cart/user/cart/coupon). */
export interface ApiAppliedCoupon {
  /** null when no coupon is applied — the backend self-heals stale codes. */
  coupon: {
    code: string;
    type: "percent" | "fixed";
  } | null;
  discount_amount: string;
}

export interface ApiOrder {
  /** Opaque customer-facing code; the numeric order id is never exposed. */
  order_code: string;
  /** Fulfillment track — independent from the payment track below. */
  status: ApiOrderStatus;
  payment_status: ApiOrderPaymentStatus;
  total_amount: string;
  shipping_method_name: string | null;
  shipping_cost: string | null;
  /** Coupon snapshot captured at purchase time (null = no coupon). */
  coupon_code: string | null;
  discount_amount: string;
  /** Tax snapshot — tax_amount includes the shipping-tax portion. */
  tax_amount: string;
  shipping_tax_amount: string;
  /** Σ successful ledger refunds across all the order's payments. */
  refunded_amount: string;
  /** What the customer saw at checkout; null = displayed in the base currency. */
  display_currency_code: string | null;
  display_fx_rate: string | null;
  /** Order placement timestamp. */
  created_at: string | null;
  /** Line items with name snapshots; only endpoints that load them return it. */
  items?: ApiOrderItem[];
  addresses: ApiOrderAddress[];
}

export interface ApiOrderItem {
  variant_id: number;
  product_name_snapshot: string;
  // Product slug captured at purchase time; links the item to the product
  // page (null on legacy rows without it).
  product_slug_snapshot: string | null;
  price_snapshot: string;
  quantity: number;
  // The product's current first image; null when it no longer resolves.
  image_url: string | null;
}

export interface ApiOrderAddress {
  type: string;
  full_name: string;
  phone: string;
  address_line: string;
  city: string;
  postal_code: string | null;
  country_code: string;
}

export interface ApiAddress {
  id: number;
  type: string;
  full_name: string;
  phone: string;
  address_line: string;
  city: string;
  postal_code: string | null;
  // Nullable in the database: rows created before the column existed.
  country_code: string | null;
  /** ISO 3166-2 region ('US-CA') — the regional-tax jurisdiction (gap-C1a). */
  region_code: string | null;
  /** Business VAT identifier (gap-C1c) — offline format-validated only. */
  vat_id: string | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

/** A seeded ISO 3166-2 subdivision, from /core/public/regions. */
export interface ApiRegion {
  code: string;
  name: string;
}

export interface ApiShippingMethod {
  id: number;
  name: string;
  price: number;
}

export interface ApiCountry {
  id: number;
  name: string;
  code: string;
}

export interface ApiProductCommentUser {
  id: number;
  name: string | null;
}

export interface ApiProductComment {
  id: number;
  body: string;
  /** 1–5 stars on top-level reviews; null on replies and legacy rows. */
  rating: number | null;
  likes_count: number;
  dislikes_count: number;
  created_at: string;
  user: ApiProductCommentUser | null;
  replies: ApiProductComment[];
}

/** Result of toggling a like/dislike on a comment. */
export interface ApiCommentReactionResult {
  reaction: "like" | "dislike" | null;
  likes_count: number;
  dislikes_count: number;
}

/** One row of the authenticated user's reactions on a product's thread. */
export interface ApiMyCommentReaction {
  comment_id: number;
  reaction: "like" | "dislike";
}

// CMS page (Content module) — plain-text copy localizing by Accept-Language.
export interface ApiPage {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  content: string | null;
  /** Saved Template Builder layout (§7.2/§8.1), or null for legacy rendering. */
  layout: import("@baxela/block-kit").LayoutDocumentData | null;
  /** Media id -> { url, variants } for every image the layout references. */
  media: Record<
    string,
    { url: string; variants?: Record<string, { url: string; width: number; height: number }> }
  > | null;
  created_at: string;
  updated_at: string;
}

// Public site menus (Menu module). Titles are localized; recursive child
// links are nested under top-level links, ordered by position.
export interface ApiMenuLink {
  id: number;
  parent_id: number | null;
  position: number | null;
  url: string;
  target: string;
  title: string | null;
  children: ApiMenuLink[];
}

export interface ApiMenu {
  id: number;
  location: string;
  is_active: boolean;
  title: string | null;
  links: ApiMenuLink[];
}

// Public site settings (Setting module). Translatable settings (e.g.
// announcement_text) resolve their value by Accept-Language on the backend;
// non-translatable ones (e.g. announcement_bar_enabled) expose the raw
// stored value.
export interface ApiSetting {
  group: string | null;
  type: string | null;
  name: string;
  value: string | null;
}

// Store's default currency (Core module, /core/public/currency). Drives all
// storefront price formatting; the storefront falls back to USD when the
// backend is unreachable.
export interface ApiCurrency {
  code: string;
  name: string;
  native_name: string | null;
  symbol: string | null;
  is_default: boolean;
  is_symbol_right: boolean;
  decimal_places: number;
}

/**
 * A row of GET /core/public/currencies — the switcher's payload. The base
 * (default) currency always carries the rate it was priced in: 1.
 */
// A language the store offers (admin-controlled active set)
export interface ApiActiveLanguage {
  code: string;
  name: string;
  native_name: string | null;
  is_rtl: boolean;
  /** The store's default language — the theme-layout fallback locale. */
  is_default: boolean;
}

export interface ApiActiveCurrency extends ApiCurrency {
  /** Decimal string with up to 8 fraction digits ("600000.00000000"). */
  exchange_rate: string;
}

// Support tickets (Support module). A ticket is a customer-owned
// conversation: the first message plus any replies, with staff answers
// marked by the "answered" status.
export type ApiTicketStatus = "open" | "answered" | "closed";

export type ApiTicketSender = "customer" | "admin";

export interface ApiTicketMessage {
  id: number;
  sender: ApiTicketSender;
  body: string;
  created_at: string | null;
}

export interface ApiTicket {
  id: number;
  subject: string;
  status: ApiTicketStatus;
  /** Optional reference to one of the customer's orders. */
  order_code: string | null;
  last_message_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  /** Present on the show endpoint; absent from list rows. */
  messages?: ApiTicketMessage[];
}

export type ApiOrderReturnStatus =
  | "requested"
  | "approved"
  | "rejected"
  | "shipped"
  | "received"
  | "completed"
  | "cancelled";

export type ApiOrderReturnReason =
  | "damaged"
  | "wrong_item"
  | "not_as_described"
  | "other";

export interface ApiOrderReturn {
  id: number;
  order_id: number;
  order_code?: string | null;
  status: ApiOrderReturnStatus;
  reason: ApiOrderReturnReason;
  note: string | null;
  tracking_number: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface ApiCarouselSlide {
  id: number;
  position: number | null;
  /** Host-independent storage key — resolve with mediaUrl(). */
  image_url: string;
  url: string | null;
  target: string | null;
  title: string | null;
  description: string | null;
  button_text: string | null;
  alt_text: string | null;
}

/** Carousel public show endpoint; list rows carry no `slides`. */
export interface ApiCarousel {
  id: number;
  slug: string;
  is_active: boolean;
  title: string | null;
  slides?: ApiCarouselSlide[];
}
