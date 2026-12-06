"use client";

// Interactive leaf (§9.4): the only client component in the blocks
// package. All side effects go through the host capability
// (submitNewsletter) — inert in canvas/preview, live in the storefront.

import { useState, type FormEvent } from "react";
import { useBlockCapabilities } from "@baxela/block-kit";

export function NewsletterForm({ locale }: { locale: string }) {
  const caps = useBlockCapabilities();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await caps.submitNewsletter(email);
      setMessage(result.ok ? "subscribed" : (result.message ?? "failed"));
    } catch {
      setMessage("failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex max-w-md gap-2">
      <label className="sr-only" htmlFor="newsletter-email">Email</label>
      <input
        id="newsletter-email"
        type="email"
        required
        value={email}
        lang={locale}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        className="w-full rounded-md border px-3 py-2"
      />
      <button type="submit" disabled={busy} className="rounded-md bg-black px-4 py-2 text-white dark:bg-white dark:text-black">
        Subscribe
      </button>
      {message ? <span role="status">{message}</span> : null}
    </form>
  );
}
