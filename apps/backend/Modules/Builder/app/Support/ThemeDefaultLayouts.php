<?php

namespace Modules\Builder\Support;

use Modules\Builder\Schemas\BuilderThemeLayout\BuilderThemeLayoutSchema;
use Modules\Core\Contracts\Gateways\Layout\LayoutBlock;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use stdClass;

/**
 * The code-defined default compositions for a block theme's regions
 * (theme composition). The initializer seeds these once per region;
 * afterwards the composition is merchant-owned and never reseeded.
 * Mirrors the coded storefront: header = announcement + header, footer
 * = footer, home = carousel + the homepage section set.
 */
final class ThemeDefaultLayouts
{
    public static function document(string $region): LayoutDocument
    {
        return match ($region) {
            BuilderThemeLayoutSchema::REGION_HEADER => LayoutDocument::fromBlocks([
                new LayoutBlock(
                    id: 'announcement',
                    type: 'announcement-bar',
                    schemaVersion: 1,
                    props: self::props([
                        'text' => '<p>Free shipping on orders over $50 — shop the new season.</p>',
                    ]),
                ),
                new LayoutBlock(
                    id: 'header',
                    type: 'header',
                    schemaVersion: 1,
                    props: self::props([
                        'menu' => self::binding('navigation.menu', ['location' => 'header']),
                    ]),
                ),
            ]),
            BuilderThemeLayoutSchema::REGION_FOOTER => LayoutDocument::fromBlocks([
                new LayoutBlock(
                    id: 'footer',
                    type: 'footer',
                    schemaVersion: 1,
                    props: self::props([
                        'legalLinks' => [
                            ['label' => 'Privacy Policy', 'href' => '/pages/privacy-policy'],
                            ['label' => 'Terms of Service', 'href' => '/pages/terms-of-service'],
                        ],
                        'menu' => self::binding('navigation.menu', ['location' => 'footer']),
                    ]),
                ),
            ]),
            BuilderThemeLayoutSchema::REGION_HOME => LayoutDocument::fromBlocks([
                new LayoutBlock(
                    id: 'hero-carousel',
                    type: 'hero-carousel',
                    schemaVersion: 1,
                    props: self::props([
                        'slides' => self::binding('carousel.slides', ['slug' => 'home-hero']),
                    ]),
                ),
                new LayoutBlock(
                    id: 'categories',
                    type: 'category-showcase',
                    schemaVersion: 1,
                    props: self::props([
                        'categories' => self::binding('catalog.categories', ['featured' => true, 'limit' => 4]),
                    ]),
                ),
                new LayoutBlock(
                    id: 'brands',
                    type: 'brand-row',
                    schemaVersion: 1,
                    props: self::props([
                        'brands' => self::binding('catalog.brands', ['featured' => true, 'limit' => 8]),
                    ]),
                ),
                new LayoutBlock(
                    id: 'featured-products',
                    type: 'product-grid',
                    schemaVersion: 1,
                    props: self::props([
                        'products' => self::binding('catalog.products', [
                            'pick' => 'featured',
                            'category_id' => null,
                            'brand_id' => null,
                            'limit' => 4,
                        ]),
                    ]),
                ),
                new LayoutBlock(
                    id: 'featured-posts',
                    type: 'featured-posts',
                    schemaVersion: 1,
                    props: self::props([
                        'posts' => self::binding('content.posts', ['featured' => true, 'category_slug' => null, 'limit' => 3]),
                    ]),
                ),
                new LayoutBlock(
                    id: 'promo',
                    type: 'promo-banner',
                    schemaVersion: 1,
                    props: self::props([
                        'heading' => 'Become a member',
                        'subheading' => 'Save your cart, track orders and get early access to drops.',
                        'ctaLabel' => 'Create an account',
                        'ctaHref' => '/signup',
                    ]),
                ),
                new LayoutBlock(
                    id: 'newsletter',
                    type: 'newsletter',
                    schemaVersion: 1,
                    props: self::props([
                        'heading' => 'Join our newsletter',
                        'subheading' => 'New arrivals and offers, once a month.',
                    ]),
                ),
            ]),
            default => throw new \InvalidArgumentException("Unknown theme region [{$region}]."),
        };
    }

    /** @param array<string, mixed> $data */
    private static function props(array $data): stdClass
    {
        $encoded = json_encode($data, LayoutDocument::ENCODE_FLAGS);
        if ($encoded === false) {
            throw new \RuntimeException('Theme default props are not JSON-encodable.');
        }

        return json_decode($encoded, false, 512, JSON_THROW_ON_ERROR);
    }

    /** @param array<string, mixed> $query */
    private static function binding(string $provider, array $query): stdClass
    {
        return self::props(['provider' => $provider, 'query' => $query]);
    }
}
