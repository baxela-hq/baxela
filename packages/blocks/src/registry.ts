import { blockManifests, type BlockComponent, type BlockManifest, type BlockRegistry } from "@baxela/block-kit";
import { Hero } from "./hero";
import { RichText } from "./rich-text";
import { ProductGrid } from "./product-grid";
import { ProductDetail } from "./product-detail";
import { CategoryShowcase } from "./category-showcase";
import { BrandRow } from "./brand-row";
import { FeaturedPosts } from "./featured-posts";
import { PromoBanner } from "./promo-banner";
import { Faq } from "./faq";
import { Newsletter } from "./newsletter";
import { AnnouncementBar } from "./announcement-bar";
import { Header } from "./header";
import { Footer } from "./footer";
import { HeroCarousel } from "./hero-carousel";
import { PageLabels } from "./page-labels";
import { Section } from "./section";

function entry(type: string, component: BlockComponent): BlockRegistry[string] {
  const manifest = (blockManifests as unknown as Record<string, BlockManifest>)[type];
  if (!manifest) throw new Error(`missing manifest for block type ${type}`);
  return { component, manifest };
}

/** The first-party blocks (plan §9.4; product-detail joined with E3, the chrome set with theme composition), one implementation each. */
export const blockRegistry: BlockRegistry = {
  hero: entry("hero", Hero),
  "product-grid": entry("product-grid", ProductGrid),
  "product-detail": entry("product-detail", ProductDetail),
  newsletter: entry("newsletter", Newsletter),
  "rich-text": entry("rich-text", RichText),
  "category-showcase": entry("category-showcase", CategoryShowcase),
  "brand-row": entry("brand-row", BrandRow),
  "featured-posts": entry("featured-posts", FeaturedPosts),
  "promo-banner": entry("promo-banner", PromoBanner),
  faq: entry("faq", Faq),
  "announcement-bar": entry("announcement-bar", AnnouncementBar),
  header: entry("header", Header),
  footer: entry("footer", Footer),
  "hero-carousel": entry("hero-carousel", HeroCarousel),
  "page-labels": entry("page-labels", PageLabels),
  section: entry("section", Section),
};

export { Hero } from "./hero";
export { RichText } from "./rich-text";
export { ProductGrid } from "./product-grid";
export { ProductDetail } from "./product-detail";
export { CategoryShowcase } from "./category-showcase";
export { BrandRow } from "./brand-row";
export { FeaturedPosts } from "./featured-posts";
export { PromoBanner } from "./promo-banner";
export { Faq } from "./faq";
export { Newsletter } from "./newsletter";
export { NewsletterForm } from "./newsletter-form";
export { AnnouncementBar } from "./announcement-bar";
export { Header } from "./header";
export { Footer } from "./footer";
export { HeroCarousel } from "./hero-carousel";
export { PageLabels } from "./page-labels";
export { Section } from "./section";
export { HeroCarouselView } from "./hero-carousel-view";
export { HeaderNav } from "./header-nav";
export { HeaderUtilityBar } from "./header-utility-bar";
export { HeaderMobileMenu } from "./header-mobile-menu";
