"use client";

// The editor's media picker (§3.7 capability table): opened by the
// image field adapter, backed by the existing admin media endpoints
// (media.admin.media.list / .create). Blocks never see this — the
// host injects the picker capability into the adapter.

import { useEffect, useRef, useState } from "react";
import { listMedia, uploadMedia, type AdminMediaItem } from "../api/endpoints";
import type { MediaPickResult } from "./puck-adapter";

export interface MediaPickerModalProps {
  open: boolean;
  initialAlt?: string;
  onClose: () => void;
  onPick: (item: MediaPickResult) => void;
}

export function MediaPickerModal({ open, initialAlt = "", onClose, onPick }: MediaPickerModalProps) {
  const [items, setItems] = useState<AdminMediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [alt, setAlt] = useState(initialAlt);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Resetting state when the dialog (re)opens uses the render-phase
  // adjustment pattern; the fetch itself runs in the effect.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setAlt(initialAlt);
      setLoading(true);
      setError(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    listMedia()
      .then((items) => {
        if (!cancelled) setItems(items);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load media.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const created = await uploadMedia(file);
      setItems((prev) => [created, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  function pick(item: AdminMediaItem) {
    onPick({
      media_id: item.id,
      alt,
      url: item.url ?? null,
      variants: item.variants ?? {},
    });
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose media"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#fff",
          color: "#111",
          borderRadius: 12,
          padding: 20,
          width: "min(720px, 92vw)",
          maxHeight: "84vh",
          overflow: "auto",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>Choose image</h2>
          <button type="button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <label style={{ display: "block", marginTop: 12 }}>
          Alt text
          <input
            type="text"
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            style={{ display: "block", width: "100%", marginTop: 4, padding: 8, border: "1px solid #ccc", borderRadius: 6 }}
          />
        </label>

        <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center" }}>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => void handleUpload(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            style={{ padding: "6px 12px", border: "1px solid #111", borderRadius: 6 }}
          >
            {uploading ? "Uploading…" : "Upload image"}
          </button>
        </div>

        {error ? <p style={{ color: "#b91c1c", marginTop: 12 }}>{error}</p> : null}
        {loading ? <p style={{ marginTop: 12 }}>Loading media…</p> : null}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
            gap: 12,
            marginTop: 16,
          }}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => pick(item)}
              style={{ border: "1px solid #ddd", borderRadius: 8, padding: 8, textAlign: "left" }}
            >
              {item.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.url} alt={alt} style={{ width: "100%", height: 90, objectFit: "cover", borderRadius: 4 }} />
              ) : (
                <span style={{ display: "block", height: 90, background: "#eee", borderRadius: 4 }} />
              )}
              <span style={{ display: "block", marginTop: 6, fontSize: 12 }}>
                {item.name ?? item.filename ?? `Media ${item.id}`}
              </span>
            </button>
          ))}
        </div>
        {!loading && items.length === 0 && !error ? (
          <p style={{ marginTop: 16 }}>No media yet. Upload the first image.</p>
        ) : null}
      </div>
    </div>
  );
}
