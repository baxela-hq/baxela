"use client";

// The header block's utility row (theme composition). On the storefront
// the host injects its interactive widgets (search overlay, cart
// preview, account/notifications menus, switchers) through the chrome
// capability; everywhere else — the editor canvas — inert placeholders
// sketch the row.

import { useBlockCapabilities } from "@baxela/block-kit";

function Placeholder({ label }: { label: string }) {
  return (
    <span
      aria-hidden="true"
      title={label}
      className="rounded-default p-2.5 text-foreground/40"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-5">
        <circle cx="11" cy="11" r="7" strokeLinecap="round" />
        <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function HeaderUtilityBar() {
  const { chrome } = useBlockCapabilities();

  if (chrome?.utilityBar !== undefined) {
    return <>{chrome.utilityBar}</>;
  }

  return (
    <div className="flex items-center gap-0.5 sm:gap-1" aria-label="Header widgets (preview)">
      <Placeholder label="Search" />
      <Placeholder label="Wishlist" />
      <Placeholder label="Cart" />
      <Placeholder label="Account" />
    </div>
  );
}
