"use client";

// Canvas data + navigation guard (plan §9.2, §3.7): the editor shell
// feeds resolved binding data per block id; the adapter's canvas
// wrapper reads it through useCanvasBlockData(id). The navigation
// guard wraps the canvas tree once and cancels clicks on links, so
// nothing navigates away from the editor — ctx.href returns the path
// unchanged in the canvas (§3.7 capability table).

import {
  createContext,
  useContext,
  type MouseEvent,
  type ReactNode,
} from "react";
import type { SlotResult } from "@baxela/block-kit";

export type CanvasBlockData = Record<string, SlotResult | null | undefined>;

const CanvasDataContext = createContext<Record<string, CanvasBlockData>>({});

export function CanvasDataProvider({
  data,
  children,
}: {
  data: Record<string, CanvasBlockData>;
  children: ReactNode;
}) {
  return <CanvasDataContext.Provider value={data}>{children}</CanvasDataContext.Provider>;
}

/** The resolved slots for one canvas block (§9.2 useCanvasBlockData). */
export function useCanvasBlockData(blockId: string): CanvasBlockData {
  const all = useContext(CanvasDataContext);
  return all[blockId] ?? {};
}

export function NavigationGuard({ children }: { children: ReactNode }) {
  function onClickCapture(event: MouseEvent<HTMLElement>) {
    const target = event.target as HTMLElement | null;
    const anchor = target?.closest?.("a[href]");
    if (anchor) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  return <div onClickCapture={onClickCapture}>{children}</div>;
}
