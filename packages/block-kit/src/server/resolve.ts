import "server-only";

// Storefront binding resolution pipeline (plan §3.4, server side):
// collect → group identical sources → resolve each once (≤6 in flight,
// 2,000 ms per request, 3,000 ms per document, signals forwarded to the
// fetcher) → hand each block its results by slot. Wrapped in React
// cache() so one request resolves a document at most once.

import { cache } from "react";
import {
  buildBindingRequest,
  defaultBindingManifests,
  validateBindingOutput,
  validateBindingQuery,
  type BindingManifestSet,
} from "../bindings";
import {
  bindingDeclarations,
  defaultManifests,
  type LayoutDocumentData,
  type ManifestSet,
} from "../document";
import type { SlotResult } from "../render";

export interface BindingSourceRef {
  blockId: string;
  slot: string;
  provider: string;
  query: Record<string, unknown>;
}

export type BindingFetcher = (
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) => Promise<unknown>;

export interface ResolveBindingsArgs {
  document: LayoutDocumentData;
  fetcher: BindingFetcher;
  locale: string;
  tenantHost?: string;
  manifests?: ManifestSet;
  bindingManifests?: BindingManifestSet;
  /**
   * E3 context providers (plan §3.4's fetcher path, host-owned): values
   * for providers declared without an endpoint — the storefront hands
   * over the page's own data (the product being viewed, the category's
   * products) instead of the resolver fetching over HTTP. Providers
   * whose manifest has no endpoint but no context value resolve
   * `unavailable` (the editor preview's honest fallback).
   */
  contextSources?: Record<string, unknown[]>;
  perRequestMs?: number;
  documentMs?: number;
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a < b ? -1 : 1,
    );
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** Every (block, slot, source) triple a document binds. */
export function collectBindings(
  document: LayoutDocumentData,
  manifests: ManifestSet = defaultManifests,
): BindingSourceRef[] {
  return bindingDeclarations(document, manifests).map((d) => ({
    blockId: d.blockId,
    slot: d.slot,
    provider: d.provider,
    query: (d.query ?? {}) as Record<string, unknown>,
  }));
}

type SourceOutcome =
  | { status: "ready"; items: unknown[] }
  | { status: "empty"; items: unknown[] }
  | { status: "unavailable"; reason: string }
  | { status: "invalid"; reason: string };

async function resolveOne(
  provider: string,
  query: Record<string, unknown>,
  args: ResolveBindingsArgs,
  docSignal: AbortSignal,
): Promise<SourceOutcome> {
  const bindingManifests = args.bindingManifests;
  const queryCodes = validateBindingQuery(query, provider, bindingManifests);
  if (queryCodes.length > 0) {
    return { status: "invalid", reason: queryCodes[0] };
  }

  // Context providers (E3): resolved from the host's page data, never
  // fetched. Output validation still applies — the same contract as a
  // network source.
  const contextItems = args.contextSources?.[provider];
  const manifest = (bindingManifests ?? defaultBindingManifests)[provider];
  if (manifest !== undefined && manifest.endpoint === undefined) {
    if (contextItems === undefined) {
      return { status: "unavailable", reason: "no_context" };
    }
    for (const item of contextItems) {
      const codes = validateBindingOutput(item, provider, bindingManifests);
      if (codes.length > 0) {
        return { status: "invalid", reason: codes[0] };
      }
    }
    return contextItems.length === 0
      ? { status: "empty", items: [] }
      : { status: "ready", items: contextItems };
  }

  const { path, url } = buildBindingRequest(provider, query, bindingManifests);
  void path;
  const headers: Record<string, string> = { "Accept-Language": args.locale };
  if (args.tenantHost) headers["X-Tenant-Host"] = args.tenantHost;

  const perRequest = new AbortController();
  const timer = setTimeout(() => perRequest.abort(), args.perRequestMs ?? 2000);
  const signal =
    typeof AbortSignal.any === "function"
      ? AbortSignal.any([docSignal, perRequest.signal])
      : docSignal.aborted
        ? docSignal
        : perRequest.signal;

  try {
    const body = await args.fetcher(url, { headers, signal });
    const items =
      body !== null && typeof body === "object" && Array.isArray((body as { data?: unknown }).data)
        ? ((body as { data: unknown[] }).data)
        : null;
    if (items === null) {
      return { status: "invalid", reason: "output.type" };
    }
    for (const item of items) {
      const codes = validateBindingOutput(item, provider, bindingManifests);
      if (codes.length > 0) {
        return { status: "invalid", reason: codes[0] };
      }
    }
    return items.length === 0 ? { status: "empty", items: [] } : { status: "ready", items };
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    if (aborted || signal.aborted || docSignal.aborted || perRequest.signal.aborted) {
      return {
        status: "unavailable",
        reason: docSignal.aborted && !perRequest.signal.aborted ? "deadline_exceeded" : "provider_timeout",
      };
    }
    return { status: "unavailable", reason: "provider_error" };
  } finally {
    clearTimeout(timer);
  }
}

export const resolveBindings = cache(
  async (
    args: ResolveBindingsArgs,
  ): Promise<Record<string, Record<string, SlotResult>>> => {
    const refs = collectBindings(args.document, args.manifests);

    // Group identical sources: one provider call per distinct source.
    const groups = new Map<string, { provider: string; query: Record<string, unknown>; refs: BindingSourceRef[] }>();
    for (const ref of refs) {
      const key = `${ref.provider}|${stableStringify(ref.query)}`;
      const group = groups.get(key) ?? { provider: ref.provider, query: ref.query, refs: [] };
      group.refs.push(ref);
      groups.set(key, group);
    }

    const docController = new AbortController();
    const docTimer = setTimeout(() => docController.abort(), args.documentMs ?? 3000);

    const outcomes = new Map<string, SourceOutcome>();
    const tasks = [...groups.entries()];
    let next = 0;
    const workers = Array.from({ length: Math.min(6, tasks.length) }, async () => {
      while (next < tasks.length) {
        const index = next++;
        const [key, group] = tasks[index];
        outcomes.set(
          key,
          await resolveOne(group.provider, group.query, args, docController.signal),
        );
      }
    });

    try {
      await Promise.all(workers);
    } finally {
      clearTimeout(docTimer);
    }

    const results: Record<string, Record<string, SlotResult>> = {};
    for (const [key, group] of groups) {
      const outcome = outcomes.get(key) ?? { status: "unavailable" as const, reason: "deadline_exceeded" };
      for (const ref of group.refs) {
        let slotResult: SlotResult;
        if (outcome.status === "ready" || outcome.status === "empty") {
          slotResult = { status: outcome.status, items: outcome.items };
        } else if (outcome.status === "invalid") {
          slotResult = { status: "invalid", items: [], reason: outcome.reason };
        } else {
          slotResult = { status: "unavailable", items: [], reason: outcome.reason };
        }
        (results[ref.blockId] ??= {})[ref.slot] = slotResult;
      }
    }
    return results;
  },
);
