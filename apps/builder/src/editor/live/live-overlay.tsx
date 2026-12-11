"use client";

// Live overlay (2B): hover/selection chrome for the Puck canvas iframe,
// rendered in the editor host document — never inside the canvas React
// tree. A single updateOverlay() pass recomputes box geometry from
// getBoundingClientRect() of the canvas nodes (mapped through the
// iframe's scale factor); it is driven by pointer, scroll, resize and
// selection/document changes. The overlay root is pointer-events:none;
// only its toolbar buttons opt back in.
//
// Puck's descendants are hit-test inert (`[data-puck-component] *`),
// so pointer targets resolve to Puck's per-block wrapper
// ([data-puck-component="<id>"]); prop elements (data-block-prop, 2A)
// are located by rect containment for inline editing (2C).

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { newBlockId } from "../puck-adapter";
import { ROOT_ZONE, type PuckBridgeRef } from "./puck-bridge";

export interface LiveBlockInfo {
  id: string;
  type: string;
  label: string;
  category: string;
}

type DragSession =
  | { kind: "move"; blockId: string }
  | { kind: "insert"; componentType: string };

interface DragUi {
  ghost: { x: number; y: number; label: string };
  indicator: { x: number; y: number; w: number } | null;
  valid: boolean;
}

interface Box {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const toolbarButton: React.CSSProperties = {
  pointerEvents: "auto",
  border: "none",
  background: "transparent",
  color: "#fff",
  fontSize: 12,
  lineHeight: 1,
  padding: "5px 8px",
  cursor: "pointer",
  whiteSpace: "nowrap",
};

interface EditSession {
  blockId: string;
  prop: string;
  element: HTMLElement;
  original: string;
  rich: boolean;
}

export function LiveOverlay({
  containerRef,
  bridgeRef,
  selectedId,
  onSelect,
  blocks,
  fieldKindFor,
  typeInfoFor,
  rejectDrops,
  onReject,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  bridgeRef: PuckBridgeRef;
  selectedId: string | null;
  onSelect: (blockId: string | null) => void;
  blocks: LiveBlockInfo[];
  fieldKindFor: (blockType: string, prop: string) => string | undefined;
  typeInfoFor: (blockType: string) => { label: string; category: string };
  rejectDrops: boolean;
  onReject: (message: string) => void;
}) {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [boxes, setBoxes] = useState<{ hover: Box | null; selected: Box | null }>({
    hover: null,
    selected: null,
  });
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const sessionRef = useRef<EditSession | null>(null);
  const [editBox, setEditBox] = useState<Box | null>(null);
  // Set by the inline editor (2C) while a text edit session is active:
  // hover/selection handlers early-return inside the editing element.
  const editingRef = useRef(false);

  const blocksById = useRef(new Map<string, LiveBlockInfo>());
  blocksById.current = new Map(blocks.map((block) => [block.id, block]));

  const frame = useCallback((): {
    el: HTMLIFrameElement;
    doc: Document;
    scale: number;
    offsetX: number;
    offsetY: number;
    innerWidth: number;
    innerHeight: number;
  } | null => {
    const container = containerRef.current;
    const el = iframeRef.current;
    const doc = el?.contentDocument;
    if (!container || !el || !doc) return null;
    const containerRect = container.getBoundingClientRect();
    const iframeRect = el.getBoundingClientRect();
    const innerWidth = el.contentWindow?.innerWidth ?? iframeRect.width;
    if (innerWidth <= 0) return null;
    return {
      el,
      doc,
      scale: iframeRect.width / innerWidth,
      offsetX: iframeRect.left - containerRect.left,
      offsetY: iframeRect.top - containerRect.top,
      innerWidth,
      innerHeight: el.contentWindow?.innerHeight ?? 0,
    };
  }, [containerRef]);

  const measureElement = useCallback(
    (el: Element, id: string): Box | null => {
      const ctx = frame();
      if (!ctx) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return null;
      return {
        id,
        x: ctx.offsetX + rect.left * ctx.scale,
        y: ctx.offsetY + rect.top * ctx.scale,
        w: rect.width * ctx.scale,
        h: rect.height * ctx.scale,
      };
    },
    [frame],
  );

  const measureBox = useCallback(
    (blockId: string): Box | null => {
      const ctx = frame();
      if (!ctx) return null;
      const el =
        ctx.doc.querySelector(`[data-puck-component="${blockId}"]`) ??
        ctx.doc.querySelector(`[data-block-id="${blockId}"]`);
      return el ? measureElement(el, blockId) : null;
    },
    [frame, measureElement],
  );

  const updateOverlay = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const session = sessionRef.current;
      setBoxes({
        hover: hoverId && hoverId !== selectedId ? measureBox(hoverId) : null,
        selected: selectedId ? measureBox(selectedId) : null,
      });
      setEditBox(
        session ? measureElement(session.element, session.blockId) : null,
      );
    });
  }, [hoverId, measureBox, measureElement, selectedId]);

  const selectBlock = useCallback(
    (blockId: string | null) => {
      const api = bridgeRef.current;
      if (!api) return;
      if (blockId === null) {
        api.dispatch({ type: "setUi", ui: { itemSelector: null } });
        return;
      }
      const selector = api.getSelectorForId(blockId);
      if (selector) {
        api.dispatch({ type: "setUi", ui: { itemSelector: selector } });
      }
      onSelect(blockId);
    },
    [bridgeRef, onSelect],
  );

  // --- Inline text editing (2C) -------------------------------------
  // Plain text only this phase: richtext props commit their (sanitized
  // downstream) innerHTML, plain props commit normalized text. No
  // execCommand formatting toolbar — the floating chip only offers
  // Done (commit); blur and Escape commit too, per the handoff rules.

  const normalizePlain = (value: string): string =>
    value.replace(/ /g, " ").replace(/\s*\n\s*/g, " ").trim();

  const endSession = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    sessionRef.current = null;
    editingRef.current = false;
    session.element.removeAttribute("contenteditable");
    setEditBox(null);
  }, []);

  const commitSession = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    const api = bridgeRef.current;
    const raw = session.rich
      ? session.element.innerHTML
      : normalizePlain(session.element.innerText || session.element.textContent || "");
    const original = session.rich ? session.original : normalizePlain(session.original);
    endSession();
    if (!api || raw === original) return;
    const block = api.getBlock(session.blockId);
    const selector = api.getSelectorForId(session.blockId);
    if (!block || !selector) return;
    api.dispatch({
      type: "replace",
      destinationIndex: selector.index,
      destinationZone: ROOT_ZONE,
      data: {
        type: block.type,
        props: {
          ...block.props,
          id: String(block.props["id"] ?? session.blockId),
          [session.prop]: raw,
        },
      },
      recordHistory: true,
    });
  }, [bridgeRef, endSession]);

  const startSession = useCallback(
    (blockId: string, element: HTMLElement) => {
      const prop = element.getAttribute("data-block-prop");
      const type = blocksById.current.get(blockId)?.type;
      if (!prop || !type) return;
      const rich = fieldKindFor(type, prop) === "richtext";
      selectBlock(blockId);
      setHoverId(null);
      const doc = element.ownerDocument;
      // Puck inert-descendant CSS would swallow caret clicks; re-enable
      // hit-testing + text selection on the editing element only.
      if (!doc.getElementById("live-inline-edit")) {
        const style = doc.createElement("style");
        style.id = "live-inline-edit";
        style.textContent =
          '[data-block-prop][contenteditable="true"]{pointer-events:auto!important;user-select:text!important;outline:2px solid #4f46e5;outline-offset:2px}';
        doc.head.appendChild(style);
      }
      element.setAttribute("contenteditable", "true");
      sessionRef.current = {
        blockId,
        prop,
        element,
        original: rich ? element.innerHTML : element.innerText || element.textContent || "",
        rich,
      };
      editingRef.current = true;
      element.focus({ preventScroll: true });
      doc.defaultView?.getSelection()?.selectAllChildren(element);
      updateOverlay();
    },
    [fieldKindFor, selectBlock, updateOverlay],
  );

  // Selection/document changes move the boxes.
  useEffect(() => {
    updateOverlay();
  }, [blocks, selectedId, updateOverlay]);

  // Latest callbacks for iframe listeners: the attach effect runs once
  // per container, so handlers are read through a ref instead of
  // becoming effect dependencies (they change identity with hover and
  // selection state).
  const handlersRef = useRef({ selectBlock, startSession, commitSession, updateOverlay });
  handlersRef.current = { selectBlock, startSession, commitSession, updateOverlay };

  // Attach to the canvas iframe document (same-origin srcDoc). Puck
  // mounts the iframe asynchronously and may reload srcDoc on viewport
  // switches, so poll for the element and re-attach per document.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let attachedDoc: Document | null = null;
    let disposed = false;

    const resolveBlockId = (doc: Document, clientX: number, clientY: number): string | null => {
      const wrappers = doc.querySelectorAll("[data-puck-component]");
      for (const el of wrappers) {
        const rect = el.getBoundingClientRect();
        if (
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        ) {
          return el.getAttribute("data-puck-component");
        }
      }
      return null;
    };

    const cleanupRef: { current: (() => void) | null } = { current: null };

    const attach = () => {
      const el = container.querySelector("iframe");
      if (!(el instanceof HTMLIFrameElement)) return;
      iframeRef.current = el;
      const doc = el.contentDocument;
      // Attach only to Puck's srcDoc (it carries #frame-root), never to
      // the initial about:blank document; re-attach when the document
      // is replaced (viewport switches reload srcDoc).
      if (!doc || doc === attachedDoc || !doc.querySelector("#frame-root")) return;
      cleanupRef.current?.();
      attachedDoc = doc;

      const onMouseMove = (event: MouseEvent) => {
        if (editingRef.current) return;
        const id = resolveBlockId(doc, event.clientX, event.clientY);
        setHoverId((prev) => (prev === id ? prev : id));
      };
      const onClick = (event: MouseEvent) => {
        if (editingRef.current) return;
        const id = resolveBlockId(doc, event.clientX, event.clientY);
        const { selectBlock: select } = handlersRef.current;
        select(id);
      };
      const onLeave = () => setHoverId(null);
      const onScrollOrResize = () => handlersRef.current.updateOverlay();

      const onDoubleClick = (event: MouseEvent) => {
        if (editingRef.current) return;
        const id = resolveBlockId(doc, event.clientX, event.clientY);
        if (!id) return;
        const wrapper =
          doc.querySelector(`[data-puck-component="${id}"]`) ??
          doc.querySelector(`[data-block-id="${id}"]`);
        if (!wrapper) return;
        // Smallest stamped prop element containing the point.
        let best: HTMLElement | null = null;
        let bestArea = Infinity;
        for (const candidate of wrapper.querySelectorAll<HTMLElement>("[data-block-prop]")) {
          const rect = candidate.getBoundingClientRect();
          if (
            event.clientX >= rect.left &&
            event.clientX <= rect.right &&
            event.clientY >= rect.top &&
            event.clientY <= rect.bottom
          ) {
            const area = rect.width * rect.height;
            if (area < bestArea) {
              best = candidate;
              bestArea = area;
            }
          }
        }
        if (best) handlersRef.current.startSession(id, best);
      };

      // While inline editing: keep Puck's wrapper handlers and link
      // navigation out of the editing element (capture phase).
      const inEditingElement = (event: Event): boolean => {
        const session = sessionRef.current;
        if (!session) return false;
        const target = event.target as Node | null;
        return target === session.element || session.element.contains(target);
      };
      const onCaptureDown = (event: MouseEvent) => {
        if (inEditingElement(event)) event.stopPropagation();
      };
      const onCaptureClick = (event: MouseEvent) => {
        if (inEditingElement(event)) {
          event.preventDefault();
          event.stopPropagation();
        }
      };
      const onKeyDown = (event: KeyboardEvent) => {
        // Enter inserts a line break (default); only Escape commits.
        if (event.key === "Escape" && sessionRef.current) {
          event.preventDefault();
          event.stopPropagation();
          handlersRef.current.commitSession();
        }
      };
      const onFocusOut = (event: FocusEvent) => {
        const session = sessionRef.current;
        if (!session) return;
        const next = event.relatedTarget as Node | null;
        if (!next || !session.element.contains(next)) handlersRef.current.commitSession();
      };

      doc.addEventListener("mousemove", onMouseMove, { passive: true });
      doc.addEventListener("click", onClick);
      // Capture: Puck's wrapper handlers may stop dblclick propagation
      // before it bubbles to the document.
      doc.addEventListener("dblclick", onDoubleClick, true);
      doc.addEventListener("mousedown", onCaptureDown, true);
      doc.addEventListener("click", onCaptureClick, true);
      doc.addEventListener("keydown", onKeyDown, true);
      doc.addEventListener("focusout", onFocusOut, true);
      doc.addEventListener("mouseleave", onLeave);
      el.contentWindow?.addEventListener("scroll", onScrollOrResize, { passive: true });
      el.contentWindow?.addEventListener("resize", onScrollOrResize);

      // The 300ms poll below keeps running after attach (each tick
      // early-returns via the attachedDoc guard) so a replaced iframe
      // ELEMENT would also be caught; srcDoc reloads on the same
      // element surface via this load listener. Re-attach is
      // idempotent — the guard makes duplicate load listeners no-ops.
      el.addEventListener("load", () => {
        if (!disposed) attach();
      });
      cleanupRef.current = () => {
        doc.removeEventListener("mousemove", onMouseMove);
        doc.removeEventListener("click", onClick);
        doc.removeEventListener("dblclick", onDoubleClick, true);
        doc.removeEventListener("mousedown", onCaptureDown, true);
        doc.removeEventListener("click", onCaptureClick, true);
        doc.removeEventListener("keydown", onKeyDown, true);
        doc.removeEventListener("focusout", onFocusOut, true);
        doc.removeEventListener("mouseleave", onLeave);
        el.contentWindow?.removeEventListener("scroll", onScrollOrResize);
        el.contentWindow?.removeEventListener("resize", onScrollOrResize);
      };
      handlersRef.current.updateOverlay();
    };

    const timer = setInterval(attach, 300);
    attach();

    const onWindowResize = () => handlersRef.current.updateOverlay();
    window.addEventListener("resize", onWindowResize);
    const observer = new ResizeObserver(onWindowResize);
    observer.observe(container);

    return () => {
      disposed = true;
      clearInterval(timer);
      cleanupRef.current?.();
      window.removeEventListener("resize", onWindowResize);
      observer.disconnect();
    };
  }, [containerRef]);

  // Escape clears the selection (inline-edit cancel lives in 2C and
  // takes precedence there). Typing in fields is left alone.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || editingRef.current) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      if (selectedId) selectBlock(null);
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [selectBlock, selectedId]);

  const actOnSelected = useCallback(
    (action: "up" | "down" | "duplicate" | "delete" | "parent") => {
      const api = bridgeRef.current;
      if (!api || !selectedId) return;
      if (action === "parent") {
        // Flat documents: the parent of a root block is the document
        // root — selecting it shows the root fields panel.
        api.dispatch({ type: "setUi", ui: { itemSelector: null } });
        return;
      }
      const selector = api.getSelectorForId(selectedId);
      if (!selector) return;
      const index = selector.index;
      if (action === "up" && index > 0) {
        api.dispatch({
          type: "reorder",
          sourceIndex: index,
          destinationIndex: index - 1,
          destinationZone: ROOT_ZONE,
          recordHistory: true,
        });
      } else if (action === "down" && index < api.getContentLength() - 1) {
        api.dispatch({
          type: "reorder",
          sourceIndex: index,
          destinationIndex: index + 1,
          destinationZone: ROOT_ZONE,
          recordHistory: true,
        });
      } else if (action === "duplicate") {
        if (rejectDrops) {
          onReject("Labels documents always contain exactly one Page labels block — drop rejected.");
          return;
        }
        api.dispatch({
          type: "duplicate",
          sourceIndex: index,
          sourceZone: ROOT_ZONE,
          recordHistory: true,
        });
      } else if (action === "delete") {
        if (rejectDrops) {
          onReject("Labels documents always contain exactly one Page labels block — drop rejected.");
          return;
        }
        api.dispatch({ type: "remove", index, zone: ROOT_ZONE, recordHistory: true });
      }
    },
    [bridgeRef, onReject, rejectDrops, selectedId],
  );

  // --- Drag reorder + palette insertion (2D) -------------------------
  // One pointer session drives both: a ghost chip follows the cursor
  // and a midpoint indicator (horizontal center line of the vertical
  // root stack) marks the insertion index. Exactly one dispatch lands
  // on drop; aborts dispatch nothing.

  const dragRef = useRef<DragSession | null>(null);
  const [dragUi, setDragUi] = useState<DragUi | null>(null);

  const isChrome = useCallback(
    (type: string) => typeInfoFor(type).category === "chrome",
    [typeInfoFor],
  );

  const chromeResultValid = useCallback(
    (types: string[]): boolean => {
      for (let i = 0; i < types.length; i++) {
        if (!isChrome(types[i])) continue;
        const hasContentBefore = types.slice(0, i).some((t) => !isChrome(t));
        const hasContentAfter = types.slice(i + 1).some((t) => !isChrome(t));
        if (hasContentBefore && hasContentAfter) return false;
      }
      return true;
    },
    [isChrome],
  );

  const insertionAt = useCallback(
    (clientX: number, clientY: number): { index: number; inside: boolean } | null => {
      const ctx = frame();
      const container = containerRef.current;
      if (!ctx || !container) return null;
      const containerRect = container.getBoundingClientRect();
      const localX = (clientX - containerRect.left - ctx.offsetX) / ctx.scale;
      const localY = (clientY - containerRect.top - ctx.offsetY) / ctx.scale;
      const inside =
        localX >= 0 &&
        localY >= 0 &&
        localX <= ctx.innerWidth &&
        localY <= ctx.innerHeight;
      const wrappers = ctx.doc.querySelectorAll("[data-puck-component]");
      for (let i = 0; i < wrappers.length; i++) {
        const rect = wrappers[i].getBoundingClientRect();
        if (localY < rect.top + rect.height / 2) return { index: i, inside };
      }
      return { index: wrappers.length, inside };
    },
    [containerRef, frame],
  );

  const dragValidity = useCallback(
    (session: DragSession, insertionIndex: number): boolean => {
      const types = blocks.map((b) => b.type);
      if (session.kind === "move") {
        const from = types.findIndex((_, i) => blocks[i].id === session.blockId);
        if (from < 0) return false;
        types.splice(from, 1);
        const finalIndex = insertionIndex > from ? insertionIndex - 1 : insertionIndex;
        types.splice(finalIndex, 0, blocks[from].type);
      } else {
        types.splice(insertionIndex, 0, session.componentType);
      }
      return chromeResultValid(types);
    },
    [blocks, chromeResultValid],
  );

  const cancelDrag = useCallback(() => {
    dragRef.current = null;
    setDragUi(null);
  }, []);

  const updateDragUi = useCallback(
    (session: DragSession, clientX: number, clientY: number) => {
      const at = insertionAt(clientX, clientY);
      const label =
        session.kind === "move"
          ? (blocksById.current.get(session.blockId)?.label ?? session.blockId)
          : typeInfoFor(session.componentType).label;
      let indicator: DragUi["indicator"] = null;
      if (at) {
        const ctx = frame();
        const wrappers = ctx
          ? ctx.doc.querySelectorAll("[data-puck-component]")
          : [];
        const anchor =
          wrappers[Math.min(at.index, wrappers.length - 1)] ?? null;
        if (ctx && anchor) {
          const rect = anchor.getBoundingClientRect();
          const y =
            at.index >= wrappers.length
              ? rect.bottom
              : rect.top;
          indicator = {
            x: ctx.offsetX + rect.left * ctx.scale,
            y: ctx.offsetY + y * ctx.scale,
            w: rect.width * ctx.scale,
          };
        }
      }
      setDragUi({
        ghost: { x: clientX + 12, y: clientY + 12, label },
        indicator,
        valid: at ? dragValidity(session, at.index) : false,
      });
    },
    [dragValidity, frame, insertionAt, typeInfoFor],
  );

  const finishDrag = useCallback(
    (clientX: number, clientY: number) => {
      const session = dragRef.current;
      cancelDrag();
      if (!session) return;
      const at = insertionAt(clientX, clientY);
      if (!at || !at.inside) return; // dropped outside the canvas: abort
      if (rejectDrops) {
        onReject("Labels documents always contain exactly one Page labels block — drop rejected.");
        return;
      }
      if (!dragValidity(session, at.index)) {
        onReject("Chrome blocks (announcement bar, header, footer) must stay at the document edges.");
        return;
      }
      const api = bridgeRef.current;
      if (!api) return;
      if (session.kind === "move") {
        const selector = api.getSelectorForId(session.blockId);
        if (!selector) return;
        const finalIndex =
          at.index > selector.index ? at.index - 1 : at.index;
        if (finalIndex === selector.index) return;
        api.dispatch({
          type: "reorder",
          sourceIndex: selector.index,
          destinationIndex: finalIndex,
          destinationZone: ROOT_ZONE,
          recordHistory: true,
        });
      } else {
        const id = newBlockId();
        api.dispatch({
          type: "insert",
          componentType: session.componentType,
          destinationIndex: at.index,
          destinationZone: ROOT_ZONE,
          id,
          recordHistory: true,
        });
        api.dispatch({
          type: "setUi",
          ui: { itemSelector: { index: at.index, zone: ROOT_ZONE } },
        });
      }
    },
    [bridgeRef, cancelDrag, dragValidity, insertionAt, onReject, rejectDrops],
  );

  const beginDrag = useCallback(
    (session: DragSession, clientX: number, clientY: number) => {
      if (rejectDrops) {
        onReject("Labels documents always contain exactly one Page labels block — drop rejected.");
        return;
      }
      dragRef.current = session;
      setHoverId(null);
      const onMove = (event: PointerEvent) => {
        if (dragRef.current) updateDragUi(dragRef.current, event.clientX, event.clientY);
      };
      const onUp = (event: PointerEvent) => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("keydown", onEscape, true);
        finishDrag(event.clientX, event.clientY);
      };
      const onCancel = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onCancel);
        window.removeEventListener("keydown", onEscape, true);
        cancelDrag();
      };
      const onEscape = (event: KeyboardEvent) => {
        if (event.key === "Escape") onCancel();
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("keydown", onEscape, true);
      updateDragUi(session, clientX, clientY);
    },
    [cancelDrag, finishDrag, onReject, rejectDrops, updateDragUi],
  );

  // Palette drag handles (drawerItem override) and the selection
  // toolbar handle both start sessions; delegation on the container
  // keeps the palette itself stock.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onPointerDown = (event: PointerEvent) => {
      const handle = (event.target as HTMLElement).closest<HTMLElement>(
        "[data-live-drag-type]",
      );
      if (!handle) return;
      event.preventDefault();
      beginDrag(
        { kind: "insert", componentType: handle.dataset.liveDragType ?? "" },
        event.clientX,
        event.clientY,
      );
    };
    container.addEventListener("pointerdown", onPointerDown);
    return () => container.removeEventListener("pointerdown", onPointerDown);
  }, [beginDrag, containerRef]);

  const selectedInfo = selectedId ? blocksById.current.get(selectedId) : undefined;
  const hoverInfo = hoverId ? blocksById.current.get(hoverId) : undefined;
  const toolbarAbove = boxes.selected ? boxes.selected.y >= 40 : true;

  return (
    <div
      aria-hidden={false}
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        overflow: "hidden",
        zIndex: 30,
      }}
    >
      {boxes.hover && hoverInfo ? (
        <div
          style={{
            position: "absolute",
            left: boxes.hover.x,
            top: boxes.hover.y,
            width: boxes.hover.w,
            height: boxes.hover.h,
            outline: "1px dashed #6366f1",
            outlineOffset: -1,
          }}
        >
          <span
            style={{
              position: "absolute",
              top: -18,
              left: 0,
              background: "#6366f1",
              color: "#fff",
              fontSize: 11,
              lineHeight: 1,
              padding: "3px 6px",
              borderRadius: 4,
              whiteSpace: "nowrap",
            }}
          >
            {hoverInfo.label}
          </span>
        </div>
      ) : null}

      {boxes.selected ? (
        <>
          <div
            style={{
              position: "absolute",
              left: boxes.selected.x,
              top: boxes.selected.y,
              width: boxes.selected.w,
              height: boxes.selected.h,
              outline: "2px solid #4f46e5",
              outlineOffset: -2,
            }}
          />
          <div
            role="toolbar"
            aria-label={`Block actions${selectedInfo ? ` for ${selectedInfo.label}` : ""}`}
            style={{
              position: "absolute",
              left: boxes.selected.x,
              top: toolbarAbove ? boxes.selected.y - 36 : boxes.selected.y + boxes.selected.h + 6,
              display: "flex",
              alignItems: "center",
              gap: 2,
              background: "#312e81",
              borderRadius: 6,
              padding: 2,
              pointerEvents: "none",
              maxWidth: "100%",
            }}
          >
            <button
              type="button"
              aria-label="Drag block to reorder"
              title="Drag block to reorder"
              style={{ ...toolbarButton, cursor: "grab" }}
              onPointerDown={(event) => {
                event.preventDefault();
                if (selectedId) {
                  beginDrag(
                    { kind: "move", blockId: selectedId },
                    event.clientX,
                    event.clientY,
                  );
                }
              }}
            >
              ⠿
            </button>
            <button
              type="button"
              aria-label="Select parent (document root)"
              title="Select parent"
              style={toolbarButton}
              onClick={() => actOnSelected("parent")}
            >
              Parent
            </button>
            <button
              type="button"
              aria-label="Move block up"
              title="Move block up"
              style={toolbarButton}
              onClick={() => actOnSelected("up")}
            >
              ↑
            </button>
            <button
              type="button"
              aria-label="Move block down"
              title="Move block down"
              style={toolbarButton}
              onClick={() => actOnSelected("down")}
            >
              ↓
            </button>
            <button
              type="button"
              aria-label="Duplicate block"
              title="Duplicate block"
              style={toolbarButton}
              onClick={() => actOnSelected("duplicate")}
            >
              Duplicate
            </button>
            <button
              type="button"
              aria-label="Delete block"
              title="Delete block"
              style={{ ...toolbarButton, color: "#fca5a5" }}
              onClick={() => actOnSelected("delete")}
            >
              Delete
            </button>
          </div>
        </>
      ) : null}

      {dragUi?.indicator ? (
        <div
          style={{
            position: "absolute",
            left: dragUi.indicator.x,
            top: dragUi.indicator.y - 1,
            width: dragUi.indicator.w,
            height: 2,
            background: dragUi.valid ? "#4f46e5" : "#dc2626",
          }}
        />
      ) : null}

      {dragUi ? (
        <div
          style={{
            position: "fixed",
            left: dragUi.ghost.x,
            top: dragUi.ghost.y,
            background: "#312e81",
            color: "#fff",
            fontSize: 12,
            padding: "4px 8px",
            borderRadius: 6,
            pointerEvents: "none",
            zIndex: 50,
            whiteSpace: "nowrap",
          }}
        >
          {dragUi.ghost.label}
        </div>
      ) : null}

      {editBox && sessionRef.current ? (
        <div
          style={{
            position: "absolute",
            left: editBox.x,
            top: editBox.y + editBox.h + 6,
            background: "#312e81",
            borderRadius: 6,
            padding: 2,
            pointerEvents: "none",
          }}
        >
          <button
            type="button"
            aria-label="Done editing text"
            title="Done (or press Escape)"
            style={toolbarButton}
            onClick={() => commitSession()}
          >
            Done
          </button>
        </div>
      ) : null}
    </div>
  );
}
