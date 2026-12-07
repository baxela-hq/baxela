"use client";

// The header block's mobile navigation (theme composition). The
// storefront injects its real drawer through the chrome capability;
// everywhere else a <details> list of plain links stands in — usable
// without any host JavaScript.

import { useBlockCapabilities, type ChromeNavItem } from "@baxela/block-kit";

export function HeaderMobileMenu({ items }: { items: ChromeNavItem[] }) {
  const { chrome } = useBlockCapabilities();

  if (chrome?.mobileMenu !== undefined) {
    return <>{chrome.mobileMenu(items)}</>;
  }

  return (
    <details className="group relative md:hidden">
      <summary
        aria-label="Menu"
        className="flex cursor-default list-none rounded-default p-2.5 text-foreground transition-colors hover:bg-muted [&::-webkit-details-marker]:hidden"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-5">
          <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
        </svg>
      </summary>
      <div className="absolute end-0 top-full z-50 mt-1 max-h-[70vh] w-64 overflow-y-auto rounded-default border border-border-light bg-background py-2 shadow-lg">
        <nav aria-label="Mobile navigation">
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                <a
                  href={item.href}
                  {...(item.target === "_blank"
                    ? { target: "_blank" as const, rel: "noopener noreferrer" }
                    : {})}
                  className="block px-4 py-2 text-sm font-medium text-foreground transition-colors hover:text-accent"
                >
                  {item.title}
                </a>
                {item.children.length > 0 && (
                  <ul className="ps-4">
                    {item.children.map((child) => (
                      <li key={child.id}>
                        <a
                          href={child.href}
                          {...(child.target === "_blank"
                            ? { target: "_blank" as const, rel: "noopener noreferrer" }
                            : {})}
                          className="block px-4 py-2 text-sm text-secondary-text transition-colors hover:text-foreground"
                        >
                          {child.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </details>
  );
}
