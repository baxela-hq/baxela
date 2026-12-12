<?php

namespace Modules\Setting\Schemas\Setting;

enum SettingNameEnum: string
{
    case WEBSITE_TITLE = 'website_title';
    case WEBSITE_DESCRIPTION = 'website_description';
    case LANGUAGE_ID = 'language_id';

    case CURRENCY_ID = 'currency_id';

    case ANNOUNCEMENT_TEXT = 'announcement_text';
    case ANNOUNCEMENT_BAR_ENABLED = 'announcement_bar_enabled';

    case STOREFRONT_THEME = 'storefront_theme';

    /**
     * Global style kit (Phase 4C): language-independent JSON of
     * design-token overrides (colors + font family) the storefront
     * shell renders as CSS variables. `{}` = unset (defaults).
     */
    case STYLE_KIT = 'style_kit';

    case TIMEZONE = 'timezone';

    /**
     * Store-level pricing mode (gap-C1b D1): whether displayed product
     * prices contain tax. The merchant's pricing policy — jurisdiction
     * semantics live on the tax rates, this is the price-tag contract.
     */
    case PRICES_INCLUDE_TAX = 'prices_include_tax';

    /**
     * Store legal identity (gap-B1 Phase 2 / D4): the seller block frozen
     * onto invoices at issue time. Empty until the merchant fills them —
     * documents then fall back to the app name.
     */
    case STORE_LEGAL_NAME = 'store_legal_name';

    case STORE_LEGAL_ADDRESS = 'store_legal_address';

    case STORE_TAX_ID = 'store_tax_id';

    case STORE_CONTACT = 'store_contact';

    // Per-store document prefixes (multi-tenancy §6.9): the store's own
    // numbering cosmetics; absent rows fall back to the platform config
    // defaults (order.documents.prefixes).
    case DOCUMENT_PREFIX_INVOICE = 'document_prefix_invoice';
    case DOCUMENT_PREFIX_CREDIT_NOTE = 'document_prefix_credit_note';

    /*
    | FX rate auto-sync (launch-readiness Part E). Opt-in synchronization
    | of display exchange rates; manual rates remain default and editable.
    | fx_sync_status is MACHINE-MANAGED (written only by the sync engine
    | through FxSettingsResolverInterface) and must never be accepted
    | from the settings endpoint.
    */
    case FX_AUTO_SYNC_ENABLED = 'fx_auto_sync_enabled';

    case FX_PROVIDER = 'fx_provider';

    case FX_API_KEY = 'fx_api_key';

    case FX_SYNC_INTERVAL_HOURS = 'fx_sync_interval_hours';

    case FX_SYNC_STATUS = 'fx_sync_status';

    /** Installation identity (name + storefront URL), a platform row. */
    case PLATFORM_IDENTITY = 'platform_identity';
}
