import {
  type BlockComponent,
  type ChromeNavItem,
  type HeaderProps,
  type NavigationMenuOutputItem,
  type SlotResult,
} from "@baxela/block-kit";
import { chromeHref, chromeTarget } from "./chrome-href";
import { HeaderMobileMenu } from "./header-mobile-menu";
import { HeaderNav } from "./header-nav";
import { HeaderUtilityBar } from "./header-utility-bar";

interface MenuLink {
  id: number;
  title: string | null;
  url: string;
  target: string;
  children?: MenuLink[];
}

function toNavItem(link: MenuLink, ctx: Parameters<BlockComponent>[0]["ctx"]): ChromeNavItem {
  return {
    id: link.id,
    title: link.title,
    href: chromeHref(link.url, ctx),
    target: chromeTarget(link.target),
    children: (link.children ?? []).map((child) => toNavItem(child, ctx)),
  };
}

export const Header: BlockComponent = ({ props, data, ctx }) => {
  const p = props as unknown as HeaderProps;
  const logo = p.logo as
    | { media_id: number; alt: string; url?: string | null }
    | null
    | undefined;

  const menuSlot = data["menu"] as SlotResult<NavigationMenuOutputItem> | null | undefined;
  // A degraded menu binding still renders the header — logo and the
  // utility row carry it (C14: per-slot failure isolation).
  const navItems: ChromeNavItem[] =
    menuSlot && (menuSlot.status === "ready" || menuSlot.status === "empty")
      ? menuSlot.items
          .flatMap((menu) => (menu.links ?? []) as MenuLink[])
          .filter((link) => link.title)
          .map((link) => toNavItem(link, ctx))
      : [];

  return (
    <header
      className={
        p.sticky
          ? "sticky top-0 z-40 border-b border-border-light bg-background"
          : "relative z-40 border-b border-border-light bg-background"
      }
    >
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6">
        <a
          href={ctx.href("/")}
          aria-label={ctx.storeName}
          className="flex items-center gap-2 text-2xl font-bold tracking-tight text-foreground rtl:normal-case rtl:tracking-normal"
        >
          {logo?.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo.url} alt={logo.alt ?? ""} className="h-9 w-auto" />
          ) : (
            ctx.storeName
          )}
        </a>
        <HeaderNav items={navItems} />
        <div className="flex items-center gap-0.5 sm:gap-1">
          <HeaderUtilityBar />
          <HeaderMobileMenu items={navItems} />
        </div>
      </div>
    </header>
  );
};
