import {
  type BlockComponent,
  type FooterProps,
  type NavigationMenuOutputItem,
  type SlotResult,
} from "@baxela/block-kit";
import { chromeHref, externalProps } from "./chrome-href";

interface MenuLink {
  id: number;
  title: string | null;
  url: string;
  children?: MenuLink[];
}

export const Footer: BlockComponent = ({ props, data, ctx }) => {
  const p = props as unknown as FooterProps;

  const menuSlot = data["menu"] as SlotResult<NavigationMenuOutputItem> | null | undefined;
  const columns: MenuLink[] =
    menuSlot && (menuSlot.status === "ready" || menuSlot.status === "empty")
      ? menuSlot.items
          .flatMap((menu) => (menu.links ?? []) as MenuLink[])
          .filter((link) => link.title)
      : [];

  const copyright =
    p.copyrightText && p.copyrightText.trim() !== ""
      ? p.copyrightText
      : `© ${new Date().getFullYear()} ${ctx.storeName}`;

  const legalLinks = (p.legalLinks ?? []).filter((link) => link && link.label && link.href);

  return (
    <footer className="border-t border-border-light bg-background">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-4">
        <div>
          <a
            href={ctx.href("/")}
            aria-label={ctx.storeName}
            className="text-2xl font-bold tracking-tight text-foreground rtl:normal-case rtl:tracking-normal"
          >
            {ctx.storeName}
          </a>
          {p.tagline ? (
            <p className="mt-4 max-w-xs text-sm text-secondary-text rtl:normal-case rtl:tracking-normal">
              {p.tagline}
            </p>
          ) : null}
        </div>
        {columns.map((column) => (
          <div key={column.id}>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-foreground rtl:normal-case rtl:tracking-normal">
              {column.title}
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-secondary-text">
              {(column.children ?? []).map((child) => (
                <li key={child.id}>
                  <a
                    href={chromeHref(child.url, ctx)}
                    className="transition-colors hover:text-foreground"
                  >
                    {child.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {legalLinks.length > 0 && (
        <div className="border-t border-border-light">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-6 py-6 text-sm text-secondary-text md:flex-row rtl:normal-case rtl:tracking-normal">
            <p>{copyright}</p>
            <div className="flex gap-6">
              {legalLinks.map((link) => (
                <a
                  key={link.href}
                  href={chromeHref(link.href, ctx)}
                  className="transition-colors hover:text-foreground"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
};
