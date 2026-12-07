"use client";

// LiveBlockCapabilitiesProvider (plan §3.7, §9.2): the ONLY place in
// the repository that knows the newsletter endpoint. The storefront
// page wraps its BlockRenderer in this provider; the builder canvas
// and preview use the inert provider from @baxela/block-kit instead.
// The existing storefront NewsletterForm keeps calling the endpoint
// directly as it does today (§9.5).
//
// Theme composition adds the chrome slots: when serializable chrome
// data arrives (nav links, popular categories, active languages — all
// fetched server-side), this CLIENT provider composes the storefront's
// real header widgets — the very components the coded header renders —
// into `chrome.utilityBar` and `chrome.mobileMenu`. The function-valued
// slot is constructed here, client-side, so nothing unserializable
// ever crosses a server→client boundary; without the data the header
// block falls back to its inert placeholders.

import { useMemo, type ReactNode } from "react";
import {
  BlockCapabilitiesContext,
  type BlockCapabilities,
} from "@baxela/block-kit";
import { ApiError, api } from "@/lib/api/client";
import type { ApiActiveLanguage } from "@/lib/api/types";
import type { NavItem } from "@/lib/menu";
import { HeartIcon } from "@/components/ui/icons";
import { SearchMenu } from "@/components/search-menu";
import { MobileMenu } from "@/components/mobile-menu";
import { AccountMenu } from "@/components/layout/account-menu";
import { CartMenu } from "@/components/layout/cart-menu";
import { CurrencySwitcher } from "@/components/layout/currency-switcher";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

/** Serializable chrome input — fetched server-side, composed here. */
export interface LiveBlockChromeData {
  links: NavItem[];
  categories: NavItem[];
  languages: ApiActiveLanguage[];
}

function ChromeUtilityBar({
  categories,
  languages,
}: LiveBlockChromeData) {
  const t = useTranslations("shared.layout");

  return (
    <>
      <SearchMenu categories={categories} />
      <Link
        href="/profile/wishlists"
        aria-label={t("header.actions.wishlist")}
        className="rounded-default p-2.5 text-foreground transition-colors hover:bg-muted"
      >
        <HeartIcon className="size-5" />
      </Link>
      <CartMenu />
      <NotificationsMenu />
      <AccountMenu />
      <ThemeToggle />
      <CurrencySwitcher />
      <LanguageSwitcher supported={languages} />
    </>
  );
}

export function LiveBlockCapabilitiesProvider({
  children,
  chrome: chromeData,
}: {
  children: ReactNode;
  chrome?: LiveBlockChromeData;
}) {
  const capabilities = useMemo<BlockCapabilities>(
    () => ({
      submitNewsletter: async (email: string) => {
        try {
          await api.post("contact/public/newsletter-subscribers", { email });
          return { ok: true, simulated: false };
        } catch (cause) {
          return {
            ok: false,
            simulated: false,
            message:
              cause instanceof ApiError
                ? cause.message
                : "Subscription failed. Please try again.",
          };
        }
      },
      chrome: chromeData
        ? {
            utilityBar: (
              <ChromeUtilityBar
                links={chromeData.links}
                categories={chromeData.categories}
                languages={chromeData.languages}
              />
            ),
            // The drawer derives from the same menu the header block's
            // binding resolves (both sides read the cached menu fetch).
            mobileMenu: () => (
              <MobileMenu links={chromeData.links} categories={chromeData.categories} />
            ),
          }
        : undefined,
    }),
    [chromeData],
  );

  return (
    <BlockCapabilitiesContext.Provider value={capabilities}>
      {children}
    </BlockCapabilitiesContext.Provider>
  );
}
