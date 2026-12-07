// Canonical gateway DI tokens (one symbol per Core gateway interface).
// E step 6 / R3-02: modules NEVER bind providers under these symbols —
// they register implementations through the GatewayRegistry; consumers
// resolve via the registry. Fail-closed defaults live in the registry.
export const GATEWAY_TOKENS = {
    CORE: Symbol('CoreGateway'),
    TENANT: Symbol('TenantGateway'),
    STORE_RUNTIME: Symbol('StoreRuntime'),
    STORE_SELECTION: Symbol('StoreSelectionGateway'),
    AUTH_ACCESS: Symbol('AccessGateway'),
    USER: Symbol('UserGateway'),
    CATALOG: Symbol('CatalogGateway'),
    CATALOG_PRODUCT: Symbol('ProductGateway'),
    CONTENT: Symbol('ContentGateway'),
    MEDIA: Symbol('MediaGateway'),
    MEDIA_REFERENCE_LOCK: Symbol('MediaReferenceLock'),
    DISCOUNT: Symbol('DiscountGateway'),
    DISCOUNT_PROMOTION: Symbol('PromotionGateway'),
    TAX: Symbol('TaxGateway'),
    SHIPPING: Symbol('ShippingGateway'),
    INVENTORY: Symbol('InventoryGateway'),
    ORDER: Symbol('OrderGateway'),
    ORDER_DOCUMENT_RENDERER: Symbol('DocumentRenderer'),
    PAYMENT_DRIVER: Symbol('PaymentDriver'),
    PAYMENT_CREDENTIAL_RESOLVER: Symbol('PaymentCredentialResolver'),
    PAYMENT_CONFIGURATION_RESOLVER: Symbol('PaymentConfigurationResolver'),
    SETTING_PRICING_MODE: Symbol('PricingModeResolver'),
    SETTING_PLATFORM: Symbol('PlatformSettings'),
    SETTING_FX_RESOLVER: Symbol('FxSettingsResolver'),
    FX_PROVIDER: Symbol('FxProvider'),
    TRANSFER_MODULE: Symbol('ModuleTransfer'),
    TRANSFER_REMAP: Symbol('TransferRemap'),
    // Builder/Bindings family (Phase AI):
    BUILDER_TEMPLATE: Symbol('TemplateGateway'),
    BUILDER_LAYOUT: Symbol('LayoutGateway'),
    BINDING_CAROUSEL: Symbol('CarouselBindingGateway'),
    BINDING_CATALOG: Symbol('CatalogBindingGateway'),
    BINDING_CONTENT: Symbol('ContentBindingGateway'),
    BINDING_MENU: Symbol('MenuBindingGateway'),
} as const;

export type GatewayToken = (typeof GATEWAY_TOKENS)[keyof typeof GATEWAY_TOKENS];
