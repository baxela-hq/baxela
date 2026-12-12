"use client";

// Edit-mode bridge (Phase 3B): mounted only with a valid edit
// session. The builder (different origin) cannot touch this document;
// everything it needs — block geometry, hover/select signals and
// inline-edit commits — crosses via postMessage to the parent. The
// protocol is deliberately small:
//
//   live:ready          → parent may start mapping geometry
//   live:geometry       → full block/label rect snapshot (rAF-throttled,
//                         on scroll/resize/mutation)
//   live:hover/select   → resolved block id under the pointer
//   live:inline-commit  → a dblclick edit finished in this document
//                         (builder owns the document mutation)
//
// Inline editing happens here (contenteditable acts on the real DOM
// node); the builder only receives the committed value. Messages go
// to the builder origin configured server-side; the builder verifies
// event.origin on receipt regardless.

import { useEffect, useRef } from "react";

export const LIVE_MESSAGE_SOURCE = "baxela-live";

interface RectSnapshot {
  x: number;
  y: number;
  w: number;
  h: number;
}

function rectOf(el: Element): RectSnapshot {
  const rect = el.getBoundingClientRect();
  return { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
}

export function EditModeBridge({ builderOrigin }: { builderOrigin: string }) {
  const editingRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const parent = window.parent;
    const post = (message: Record<string, unknown>) => {
      parent.postMessage({ source: LIVE_MESSAGE_SOURCE, ...message }, builderOrigin);
    };

    const postGeometry = () => {
      const blocks: unknown[] = [];
      for (const el of document.querySelectorAll("[data-block-id]")) {
        const pageType =
          el.closest("[data-edit-page-type]")?.getAttribute("data-edit-page-type") ?? undefined;
        const props = [...el.querySelectorAll("[data-block-prop]")].map((propEl) => ({
          prop: propEl.getAttribute("data-block-prop"),
          rect: rectOf(propEl),
        }));
        blocks.push({
          id: el.getAttribute("data-block-id"),
          type: el.getAttribute("data-block-type") ?? undefined,
          parentId:
            el.parentElement?.closest("[data-block-id]")?.getAttribute("data-block-id") ?? null,
          pageType,
          rect: rectOf(el),
          props,
        });
      }
      const labels: unknown[] = [];
      for (const el of document.querySelectorAll("[data-edit-label]")) {
        labels.push({
          key: el.getAttribute("data-edit-label"),
          rect: rectOf(el),
        });
      }
      post({
        type: "live:geometry",
        blocks,
        labels,
        viewport: { w: window.innerWidth, h: window.innerHeight },
      });
    };

    let raf = 0;
    const scheduleGeometry = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        postGeometry();
      });
    };

    const resolveTarget = (clientX: number, clientY: number) => {
      const hit = document.elementFromPoint(clientX, clientY);
      const labelEl = hit?.closest("[data-edit-label]");
      if (labelEl) {
        return { labelKey: labelEl.getAttribute("data-edit-label") };
      }
      const blockEl = hit?.closest("[data-block-id]");
      return { blockId: blockEl?.getAttribute("data-block-id") ?? null };
    };

    let lastHoverKey = "";
    const onMouseMove = (event: MouseEvent) => {
      if (editingRef.current) return;
      const target = resolveTarget(event.clientX, event.clientY);
      const key = target.labelKey ?? target.blockId ?? "";
      if (key === lastHoverKey) return;
      lastHoverKey = key;
      post({ type: "live:hover", ...target });
    };

    const onClick = (event: MouseEvent) => {
      if (editingRef.current) return;
      post({ type: "live:select", ...resolveTarget(event.clientX, event.clientY) });
    };

    const endInlineEdit = (commit: boolean) => {
      const el = editingRef.current;
      if (!el) return;
      editingRef.current = null;
      const value = { html: el.innerHTML, text: el.innerText || el.textContent || "" };
      el.removeAttribute("contenteditable");
      if (commit) {
        post({
          type: "live:inline-commit",
          pageType: el.getAttribute("data-edit-page-type") ?? undefined,
          blockId: el.getAttribute("data-live-block-id") ?? undefined,
          labelKey: el.getAttribute("data-edit-label") ?? undefined,
          prop: el.getAttribute("data-block-prop") ?? undefined,
          ...value,
        });
      }
      scheduleGeometry();
    };

    const startInlineEdit = (el: HTMLElement) => {
      const blockId = el.closest("[data-block-id]")?.getAttribute("data-block-id");
      if (blockId) el.setAttribute("data-live-block-id", blockId);
      const pageType = el
        .closest("[data-edit-page-type]")
        ?.getAttribute("data-edit-page-type");
      if (pageType) el.setAttribute("data-edit-page-type", pageType);
      if (!document.getElementById("live-inline-edit")) {
        const style = document.createElement("style");
        style.id = "live-inline-edit";
        style.textContent =
          '[contenteditable="true"]{outline:2px solid #4f46e5;outline-offset:2px}';
        document.head.appendChild(style);
      }
      editingRef.current = el;
      el.setAttribute("contenteditable", "true");
      el.focus({ preventScroll: true });
      window.getSelection()?.selectAllChildren(el);
    };

    const onDoubleClick = (event: MouseEvent) => {
      if (editingRef.current) return;
      const hit = document.elementFromPoint(event.clientX, event.clientY);
      const editable = hit?.closest<HTMLElement>("[data-block-prop], [data-edit-label]");
      if (editable) {
        event.preventDefault();
        startInlineEdit(editable);
      }
    };

    const onCaptureDown = (event: MouseEvent) => {
      const el = editingRef.current;
      if (el && (event.target === el || el.contains(event.target as Node))) {
        event.stopPropagation();
      }
    };
    const onCaptureClick = (event: MouseEvent) => {
      const el = editingRef.current;
      if (el && (event.target === el || el.contains(event.target as Node))) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && editingRef.current) {
        event.preventDefault();
        endInlineEdit(true);
      }
    };
    const onFocusOut = (event: FocusEvent) => {
      const el = editingRef.current;
      if (!el) return;
      const next = event.relatedTarget as Node | null;
      if (!next || !el.contains(next)) endInlineEdit(true);
    };

    const onRequestGeometry = (event: MessageEvent) => {
      if (event.origin !== builderOrigin) return;
      const data = event.data as { source?: unknown; type?: unknown } | null;
      if (data?.source === LIVE_MESSAGE_SOURCE && data.type === "live:request-geometry") {
        postGeometry();
      }
    };
    window.addEventListener("message", onRequestGeometry);

    const observer = new MutationObserver(scheduleGeometry);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["data-block-id", "data-block-prop", "data-edit-label"],
    });

    document.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("click", onClick);
    document.addEventListener("dblclick", onDoubleClick, true);
    document.addEventListener("mousedown", onCaptureDown, true);
    document.addEventListener("click", onCaptureClick, true);
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusout", onFocusOut, true);
    window.addEventListener("scroll", scheduleGeometry, { passive: true });
    window.addEventListener("resize", scheduleGeometry);
    window.addEventListener("load", scheduleGeometry);

    post({ type: "live:ready" });
    scheduleGeometry();

    return () => {
      window.removeEventListener("message", onRequestGeometry);
      observer.disconnect();
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("click", onClick);
      document.removeEventListener("dblclick", onDoubleClick, true);
      document.removeEventListener("mousedown", onCaptureDown, true);
      document.removeEventListener("click", onCaptureClick, true);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusout", onFocusOut, true);
      window.removeEventListener("scroll", scheduleGeometry);
      window.removeEventListener("resize", scheduleGeometry);
      window.removeEventListener("load", scheduleGeometry);
      if (editingRef.current) editingRef.current.removeAttribute("contenteditable");
      editingRef.current = null;
    };
  }, [builderOrigin]);

  return null;
}
