import type { Metadata } from "next";
import { Geist, Geist_Mono, Vazirmatn } from "next/font/google";
import { hasLocale } from "next-intl";
import { NextIntlClientProvider } from "next-intl";
import { notFound } from "next/navigation";
import { styleKitCss } from "@baxela/block-kit";
import { AuthProvider } from "@/context/auth-context";
import { CartProvider } from "@/context/cart-context";
import { NotificationsProvider } from "@/context/notifications-context";
import { ThemeModeProvider } from "@/context/theme-mode-context";
import { CurrencyProvider } from "@/context/currency-context";
import { Toaster } from "@/components/ui/sonner";
import { ThemeModeInitScript } from "@/components/theme-mode-init-script";
import { fetchSettings } from "@/lib/api/site";
import { resolveDisplayCurrency, toDisplayCurrencyData } from "@/lib/display-currency";
import { getRequestOrigin } from "@/lib/site-url";
import { resolveSiteTheme } from "@/lib/theme";
import { routing } from "@/i18n/routing";
import { localeDirection } from "@/lib/i18n";

import "../globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Geist has no Arabic-script glyphs — Vazirmatn covers RTL locales (see
// globals.css: html[dir="rtl"] swaps the body font).
const vazirmatn = Vazirmatn({
  variable: "--font-vazirmatn",
  subsets: ["arabic", "latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const origin = await getRequestOrigin();
  return {
    // Resolves relative metadata URLs (canonicals, OG images) against the
    // storefront's per-request public origin.
    metadataBase: new URL(origin),
    title: "Baxela Storefront",
    description: "Baxela e-commerce storefront built from the Figma UI kit",
  };
}

// Settings-dependent markup (the site theme attribute, the announcement
// bar) is rendered in this layout. The data path calls headers() (the
// tenant host) and cookies (the currency), so every shop route renders
// per request — the Full Route Cache never stores this HTML, which is
// also what keeps tenants isolated when one storefront serves several
// store hosts. revalidate only governs static routes' fetch caches
// (Next 15+ fetches are uncached by default); it is kept as inert
// documentation of the eventual-consistency intent.
export const revalidate = 60;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const dir = localeDirection(locale);

  // Site theme from the admin-selected storefront_theme setting; unknown or
  // missing values (also when the backend is unreachable) fall back to the
  // default theme. fetchSettings is per-request cached, so this dedupes with
  // the SiteHeader announcement lookup. The resolved entry carries the
  // theme's type — "block" themes render builder-composed chrome in the
  // (shop) layout; the palette attribute below applies to both types.
  const settings = await fetchSettings();
  // Visitor's display currency (cookie, else the locale's first-visit
  // default, + active rates) — per-request cached, deduping with the
  // price-format resolution and the header switcher into one fetch.
  const display = await resolveDisplayCurrency(locale);
  const siteTheme = resolveSiteTheme(
    settings?.find((setting) => setting.name === "storefront_theme")?.value,
  );
  // Global style kit (Phase 4C): token overrides as a single <style>
  // ahead of everything else; absent/unset kit ⇒ no element at all.
  const styleKitCssText = styleKitCss(
    settings?.find((setting) => setting.name === "style_kit")?.value,
  );

  return (
    <html
      lang={locale}
      dir={dir}
      data-theme={siteTheme.value}
      data-mode="light"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${vazirmatn.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {styleKitCssText ? <style>{styleKitCssText}</style> : null}
        {/* Applies the theme-mode cookie to <html data-mode> before first
            paint — keep in sync with lib/theme.ts. Server-inserted into the
            <head> so the <script> never becomes a client-rendered React
            element (React 19.2 warns those are never executed). */}
        <ThemeModeInitScript />
        <NextIntlClientProvider>
          <AuthProvider>
            <CartProvider>
              <NotificationsProvider>
                <CurrencyProvider data={toDisplayCurrencyData(display)}>
                  <ThemeModeProvider>{children}</ThemeModeProvider>
                </CurrencyProvider>
              </NotificationsProvider>
            </CartProvider>
          </AuthProvider>
          <Toaster dir={dir} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
