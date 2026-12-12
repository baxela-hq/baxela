"use client";

// Live-editing instrumentation (editor only, `ctx.isEditing`).
//
// The block renders inside a `data-block-id` wrapper and, after every
// commit, each `liveEdit` selector's first match inside the wrapper
// is stamped with `data-block-prop="<prop>"` for the canvas overlay
// and inline editor (builder `src/editor/live/`).
//
// Why a post-render DOM pass rather than element-tree cloning: the
// builder canvas renders block components through Puck, not through
// BlockRenderer, and both paths produce composite elements whose
// host output only exists after React renders them. Walking the
// pre-render element tree cannot see through composites without
// calling components as plain functions (a hooks hazard). The DOM
// pass sees the real output in both paths, re-stamps on every commit
// (Puck re-renders wipe unknown attributes only when it replaces the
// node, and the no-deps effect re-runs), and never runs at all when
// `isEditing` is false — storefront/preview output stays identical.
//
// This module is a client boundary on purpose: BlockRenderer is
// imported by React Server Components (the storefront), and hooks
// must not enter that module graph. BlockRenderer renders
// InstrumentedBlock only on the editing path.

import { useEffect, useRef, type ReactNode } from "react";
import type { BlockManifest } from "./document";

export function stampLiveEditProps(root: ParentNode, liveEdit: Record<string, string>): void {
  for (const el of root.querySelectorAll("[data-block-prop]")) {
    el.removeAttribute("data-block-prop");
  }
  for (const [prop, selector] of Object.entries(liveEdit)) {
    let target: Element | null = null;
    try {
      target = root.querySelector(selector);
    } catch {
      target = null;
    }
    target?.setAttribute("data-block-prop", prop);
  }
}

export function InstrumentedBlock({
  manifest,
  blockId,
  children,
}: {
  manifest: BlockManifest;
  blockId: string;
  children?: ReactNode;
}): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const liveEdit = manifest.liveEdit;
  useEffect(() => {
    if (ref.current && liveEdit) stampLiveEditProps(ref.current, liveEdit);
  });
  return (
    <div data-block-id={blockId} data-block-type={manifest.type} ref={ref}>
      {children}
    </div>
  );
}
