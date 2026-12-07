"use client";

// The header block's desktop navigation (theme composition). Each
// top-level item with children is a stateful dropdown: the trigger is a
// real link, aria-expanded reflects the open state, ArrowDown opens and
// moves focus into the panel, Escape closes and restores focus to the
// trigger, and focus leaving the item closes it. Hover also opens — the
// pointer user's affordance — while keyboard users drive it entirely
// from the trigger.

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import type { ChromeNavItem } from "@baxela/block-kit";

const LINK_CLASS = "text-sm font-medium text-foreground transition-colors hover:text-accent";

export function HeaderNav({ items }: { items: ChromeNavItem[] }) {
  return (
    <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
      {items.map((item) =>
        item.children.length > 0 ? (
          <NavDropdown key={item.id} item={item} />
        ) : (
          <NavLeafLink key={item.id} item={item} />
        ),
      )}
    </nav>
  );
}

function navItemProps(item: ChromeNavItem) {
  return item.target === "_blank"
    ? { href: item.href, target: "_blank" as const, rel: "noopener noreferrer" }
    : { href: item.href };
}

function NavLeafLink({ item }: { item: ChromeNavItem }) {
  return (
    <a {...navItemProps(item)} className={LINK_CLASS}>
      {item.title}
    </a>
  );
}

function NavDropdown({ item }: { item: ChromeNavItem }) {
  const [open, setOpen] = useState(false);
  // Hover opens the panel without stealing focus; only a keyboard open
  // (ArrowDown) moves focus into it.
  const [focusPanelOnOpen, setFocusPanelOnOpen] = useState(false);
  const panelId = useId();
  const triggerRef = useRef<HTMLAnchorElement>(null);
  const itemRef = useRef<HTMLDivElement>(null);
  const firstPanelLinkRef = useRef<HTMLAnchorElement>(null);

  // The panel is display:none until the open render commits, so the
  // focus move has to wait for that commit (C29).
  useLayoutEffect(() => {
    if (open && focusPanelOnOpen) {
      setFocusPanelOnOpen(false);
      firstPanelLinkRef.current?.focus();
    }
  }, [open, focusPanelOnOpen]);

  const closeWithFocus = () => {
    setOpen(false);
    // Escape and focus-out restore the trigger (C29).
    if (document.activeElement !== triggerRef.current) {
      triggerRef.current?.focus();
    }
  };

  const onTriggerKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setFocusPanelOnOpen(true);
      setOpen(true);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  };

  const onPanelKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeWithFocus();
    }
  };

  return (
    <div
      ref={itemRef}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={(event) => {
        if (!itemRef.current?.contains(event.relatedTarget)) setOpen(true);
      }}
      onBlur={(event) => {
        if (!itemRef.current?.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <a
        ref={triggerRef}
        {...navItemProps(item)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={panelId}
        onKeyDown={onTriggerKeyDown}
        className={LINK_CLASS}
      >
        {item.title}
      </a>
      <ul
        id={panelId}
        onKeyDown={onPanelKeyDown}
        className={
          open
            ? "absolute top-full z-50 mt-1 min-w-44 rounded-default border border-border-light bg-background py-2 shadow-lg"
            : "hidden"
        }
      >
        {item.children.map((child, index) => (
          <li key={child.id}>
            <a
              ref={index === 0 ? firstPanelLinkRef : undefined}
              {...navItemProps(child)}
              className="block px-4 py-2 text-sm text-foreground transition-colors hover:text-accent"
            >
              {child.title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
