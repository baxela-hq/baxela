"use client";

// Puck bridge (live editing 2B): `usePuck()` only works inside the
// <Puck> tree, so EditorShell mounts this component through the
// `headerActions` override and it publishes Puck's dispatch/selectors
// into a shell-owned ref. The live overlay (host DOM, outside the
// canvas iframe) drives selection and document actions through this
// ref; selection changes flow back the other way via onSelectionChange.

import { useEffect, type ReactNode, type RefObject } from "react";
import { usePuck, type PuckAction } from "@puckeditor/core";

export const ROOT_ZONE = "root:default-zone";

export interface PuckBridgeApi {
  dispatch: (action: PuckAction) => void;
  getSelectorForId: (id: string) => { index: number; zone: string } | undefined;
  getBlock: (id: string) => { type: string; props: Record<string, unknown> } | undefined;
  getContentLength: () => number;
  /** Items in a zone (root, or a section's slot children — Phase 4A). */
  getZoneLength: (zone: string) => number;
}

export type PuckBridgeRef = RefObject<PuckBridgeApi | null>;

export function PuckBridge({
  bridgeRef,
  onSelectionChange,
  onViewportWidth,
  children,
}: {
  bridgeRef: { current: PuckBridgeApi | null };
  onSelectionChange: (blockId: string | null) => void;
  onViewportWidth?: (width: number | "100%") => void;
  children: ReactNode;
}) {
  const puck = usePuck();
  const selectedItem = puck.selectedItem;
  const selectedId =
    selectedItem && typeof selectedItem.props.id === "string" ? selectedItem.props.id : null;
  const viewportWidth = puck.appState.ui.viewports.current.width;

  useEffect(() => {
    onSelectionChange(selectedId);
  }, [selectedId, onSelectionChange]);

  useEffect(() => {
    onViewportWidth?.(viewportWidth);
  }, [onViewportWidth, viewportWidth]);

  bridgeRef.current = {
    dispatch: puck.dispatch as (action: PuckAction) => void,
    getSelectorForId: (id) => puck.getSelectorForId(id),
    getBlock: (id) => {
      const item = puck.getItemById(id);
      if (item) {
        return { type: String(item.type), props: item.props as Record<string, unknown> };
      }
      // Slot children (Phase 4A sections) are not in Puck's item index:
      // walk the content tree through slot props to find them.
      const find = (
        items: Array<{ type: string; props: Record<string, unknown> }>,
      ): { type: string; props: Record<string, unknown> } | undefined => {
        for (const candidate of items) {
          if (String(candidate.props["id"] ?? "") === id) return candidate;
          const children = candidate.props["children"];
          if (Array.isArray(children)) {
            const hit = find(children as Array<{ type: string; props: Record<string, unknown> }>);
            if (hit) return hit;
          }
        }
        return undefined;
      };
      const nested = find(puck.appState.data.content);
      return nested
        ? { type: String(nested.type), props: nested.props as Record<string, unknown> }
        : undefined;
    },
    getContentLength: () => puck.appState.data.content.length,
    getZoneLength: (zone) => {
      if (zone === ROOT_ZONE) return puck.appState.data.content.length;
      const parentId = zone.slice(0, zone.lastIndexOf(":"));
      const parent = puck.getItemById(parentId);
      const children = parent?.props?.["children"];
      return Array.isArray(children) ? children.length : 0;
    },
  };

  return <>{children}</>;
}
