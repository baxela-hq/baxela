// Editor binding resolution mapping (plan §8.5, §9.2): collect the
// document's bound slots, ask the builder endpoint for live data, and
// hand each block its SlotResults. Shared by the canvas (isEditing)
// and the preview so both run the same steps.

import {
  bindingDeclarations,
  type LayoutDocumentData,
  type SlotResult,
} from "@baxela/block-kit";
import {
  resolveEditorBindings,
  type EditorBindingResult,
  type EditorBindingSource,
} from "../api/endpoints";

function sourceKey(source: EditorBindingSource): string {
  const entries = Object.entries(source.query).sort(([a], [b]) => (a < b ? -1 : 1));
  return `${source.provider}|${JSON.stringify(entries)}`;
}

export function bindingSources(document: LayoutDocumentData): EditorBindingSource[] {
  const seen = new Map<string, EditorBindingSource>();
  for (const declaration of bindingDeclarations(document)) {
    const source = {
      provider: declaration.provider,
      query: (declaration.query ?? {}) as Record<string, unknown>,
    };
    seen.set(sourceKey(source), source);
  }
  return [...seen.values()];
}

export function resolvedMapFromResults(
  document: LayoutDocumentData,
  results: EditorBindingResult[],
): Record<string, Record<string, SlotResult>> {
  const byKey = new Map<string, EditorBindingResult>();
  for (const result of results) {
    byKey.set(sourceKey(result.source), result);
  }
  const out: Record<string, Record<string, SlotResult>> = {};
  for (const declaration of bindingDeclarations(document)) {
    const key = sourceKey({
      provider: declaration.provider,
      query: (declaration.query ?? {}) as Record<string, unknown>,
    });
    const result = byKey.get(key);
    const slot: SlotResult = result
      ? {
          status: result.status,
          items: result.status === "ready" ? result.items : result.items ?? [],
          reason: result.reason ?? null,
        }
      : { status: "unavailable", items: [], reason: "provider_error" };
    (out[declaration.blockId] ??= {})[declaration.slot] = slot;
  }
  return out;
}

/** The §8.5 three steps' middle step: live data for a document. */
export async function resolveDocumentBindings(
  document: LayoutDocumentData,
  locale: string,
): Promise<Record<string, Record<string, SlotResult>>> {
  const sources = bindingSources(document);
  if (sources.length === 0) return {};
  const results = await resolveEditorBindings(sources, locale);
  return resolvedMapFromResults(document, results);
}
