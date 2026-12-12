"use client";

// EditBar (Phase 3A): the slim merchant bar mounted (server-side)
// only when a valid edit session cookie is present — absent cookie,
// absent bar, zero DOM change. The "Open in builder" link is wired
// to the builder's /site deep link in Phase 3D.
//
// Strings are internal English literals on purpose (merchant-facing
// tooling, not storefront copy); if localization is ever wanted,
// resolve translations server-side and pass them as props, keeping
// this island translation-free.

import { usePathname } from "@/i18n/navigation";

export function EditBar({ locale }: { locale: string }) {
  const pathname = usePathname();

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-indigo-950 px-4 py-1.5 text-xs text-white">
      <span className="font-semibold tracking-wide">Editing</span>
      <span className="opacity-80">{pathname}</span>
      <span className="opacity-80">{locale}</span>
      <a
        href="#"
        onClick={(event) => event.preventDefault()}
        className="ms-auto font-medium underline underline-offset-2"
      >
        Open in builder
      </a>
    </div>
  );
}
