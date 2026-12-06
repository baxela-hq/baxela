"use client";

// Blocked media origin banner (plan §8.6, F76): when the CSP blocks
// an image because its origin is not in img-src, the editor listens
// for securitypolicyviolation, shows the blocked origin with the
// remediation sentence, and reports media_origin_blocked (the
// diagnostics channel in this app is the console event below — no
// reporting endpoint exists yet).

import { useCallback, useEffect, useState } from "react";

/** Origin of a blocked URI, or null when it has none (data:/blob:). */
export function blockedOrigin(blockedURI: string): string | null {
  try {
    const url = new URL(blockedURI);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function useMediaOriginBanner() {
  const [blockedOrigins, setBlockedOrigins] = useState<string[]>([]);

  const onViolation = useCallback((event: SecurityPolicyViolationEvent) => {
    if (!event.violatedDirective.startsWith("img-src")) return;
    const origin = blockedOrigin(event.blockedURI);
    if (!origin) return;
    console.warn("[builder diagnostics] media_origin_blocked", {
      blockedOrigin: origin,
      blockedURI: event.blockedURI,
    });
    setBlockedOrigins((prev) => (prev.includes(origin) ? prev : [...prev, origin]));
  }, []);

  useEffect(() => {
    document.addEventListener("securitypolicyviolation", onViolation);
    return () => document.removeEventListener("securitypolicyviolation", onViolation);
  }, [onViolation]);

  const dismiss = useCallback((origin: string) => {
    setBlockedOrigins((prev) => prev.filter((o) => o !== origin));
  }, []);

  return { blockedOrigins, dismiss };
}

export function MediaOriginBanners({
  blockedOrigins,
  onDismiss,
}: {
  blockedOrigins: string[];
  onDismiss: (origin: string) => void;
}) {
  if (blockedOrigins.length === 0) return null;
  return (
    <div role="alert" style={{ display: "flex", flexDirection: "column" }}>
      {blockedOrigins.map((origin) => (
        <div
          key={origin}
          style={{
            display: "flex",
            gap: 12,
            alignItems: "center",
            padding: "8px 16px",
            background: "#fffbeb",
            color: "#92400e",
            borderBottom: "1px solid #fde68a",
          }}
        >
          <span>
            Images from <strong>{origin}</strong> are blocked by the editor&apos;s content
            security policy. Add it to <code>BUILDER_MEDIA_ORIGINS</code> and rebuild the
            builder.
          </span>
          <button type="button" onClick={() => onDismiss(origin)} aria-label="Dismiss">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
