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
}

export type PuckBridgeRef = RefObject<PuckBridgeApi | null>;

export function PuckBridge({
  bridgeRef,
  onSelectionChange,
  children,
}: {
  bridgeRef: { current: PuckBridgeApi | null };
  onSelectionChange: (blockId: string | null) => void;
  children: ReactNode;
}) {
  const puck = usePuck();
  const selectedItem = puck.selectedItem;
  const selectedId =
    selectedItem && typeof selectedItem.props.id === "string" ? selectedItem.props.id : null;

  useEffect(() => {
    onSelectionChange(selectedId);
  }, [selectedId, onSelectionChange]);

  bridgeRef.current = {
    dispatch: puck.dispatch as (action: PuckAction) => void,
    getSelectorForId: (id) => puck.getSelectorForId(id),
    getBlock: (id) => {
      const item = puck.getItemById(id);
      return item
        ? { type: String(item.type), props: item.props as Record<string, unknown> }
        : undefined;
    },
    getContentLength: () => puck.appState.data.content.length,
  };

  return <>{children}</>;
}
