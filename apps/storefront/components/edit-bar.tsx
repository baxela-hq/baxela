"use client";

// EditBar (Phase 3A/3D): the slim merchant bar mounted (server-side)
// only when a valid edit session cookie is present — absent cookie,
// absent bar, zero DOM change. "Open in builder" deep-links to the
// builder's /site editor for the current page (route → site-page
// catalog key; CMS pages by slug, resolved builder-side). The link
// needs no ticket — the builder session is its own.
//
// Strings are internal English literals on purpose (merchant-facing
// tooling, not storefront copy); if localization is ever wanted,
// resolve translations server-side and pass them as props, keeping
// this island translation-free.

import { usePathname } from "@/i18n/navigation";

export function EditBar({
  locale,
  builderOrigin,
  themeValue,
  themeType,
}: {
  locale: string;
  builderOrigin: string;
  themeValue: string;
  themeType: string;
}) {
  const pathname = usePathname();
  const rest = pathname.replace(new RegExp(`^/${locale}`), "") || "/";

  let target = "";
  if (rest === "/") {
    target = themeType === "block" ? `p=home&theme=${themeValue}` : "";
  } else if (rest === "/products") {
    target = "p=products.list&zone=top";
  } else if (rest.startsWith("/products/")) {
    target = "p=product";
  } else if (rest === "/blog" || rest.startsWith("/blog/cat/")) {
    target = "p=blog.list&zone=top";
  } else if (/^\/blog\/[^/]+$/.test(rest)) {
    target = "p=blog.post&zone=top";
  } else if (rest === "/brands") {
    target = "p=brands.list&zone=top";
  } else if (/^\/brands\/[^/]+$/.test(rest)) {
    target = "p=brands.detail&zone=top";
  } else if (rest.startsWith("/pages/")) {
    target = `p=page&slug=${encodeURIComponent(rest.slice("/pages/".length))}`;
  }

  const href = `${builderOrigin}/site?${target ? `${target}&` : ""}lang=${locale}`;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-indigo-950 px-4 py-1.5 text-xs text-white">
      <span className="font-semibold tracking-wide">Editing</span>
      <span className="opacity-80">{pathname}</span>
      <span className="opacity-80">{locale}</span>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="ms-auto font-medium underline underline-offset-2"
      >
        Open in builder
      </a>
    </div>
  );
}
