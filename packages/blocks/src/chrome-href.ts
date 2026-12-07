// Chrome link resolution: menu and carousel URLs are merchant-entered
// strings, so external http(s) links pass through untouched while
// everything else becomes a locale-prefixed storefront path through the
// block context (never javascript: or other schemes — anything that is
// not a safe absolute URL or a rooted path is treated as a bare path).

import type { BlockContext } from "@baxela/block-kit";

const ABSOLUTE_URL = /^https?:\/\//i;

export function chromeHref(url: string | null | undefined, ctx: BlockContext): string {
  if (url === null || url === undefined || url === "") return ctx.href("/");
  if (ABSOLUTE_URL.test(url)) return url;
  if (url.startsWith("/")) return ctx.href(url);
  if (url.startsWith("#")) return "#";
  return ctx.href(`/${url}`);
}

export function chromeTarget(target: string | null | undefined): "_self" | "_blank" {
  return target === "_blank" ? "_blank" : "_self";
}

export function externalProps(target: "_self" | "_blank") {
  return target === "_blank" ? { target: "_blank" as const, rel: "noopener noreferrer" } : {};
}
