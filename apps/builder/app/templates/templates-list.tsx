"use client";

// Templates (§8.4 route /templates; §8.2 endpoints): list, create,
// create-from-page, delete. Editing a template's layout happens in
// the same editor shell as pages.

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  createTemplate,
  createTemplateFromPage,
  deleteTemplate,
  listTemplates,
  type BuilderTemplate,
} from "../../src/api/endpoints";

const inputStyle = {
  display: "block",
  width: "100%",
  marginTop: 4,
  padding: 8,
  border: "1px solid #ccc",
  borderRadius: 6,
} as const;

export function TemplatesList() {
  const [templates, setTemplates] = useState<BuilderTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [status, setStatus] = useState("draft");
  const [thumbnailId, setThumbnailId] = useState("");

  const [fromPageName, setFromPageName] = useState("");
  const [fromPageId, setFromPageId] = useState("");
  const [fromPageLanguage, setFromPageLanguage] = useState("en");
  const [fromPageThumbnail, setFromPageThumbnail] = useState("");

  async function reload() {
    setTemplates(await listTemplates());
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const items = await listTemplates();
        if (!cancelled) setTemplates(items);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load templates.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await createTemplate({
        name,
        status,
        thumbnail_media_id: thumbnailId === "" ? null : Number(thumbnailId),
        revision: null,
        layout: { version: 1, blocks: [] },
      });
      setName("");
      setMessage("Template created.");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the template.");
    }
  }

  async function onFromPage(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await createTemplateFromPage({
        name: fromPageName,
        thumbnail_media_id: fromPageThumbnail === "" ? null : Number(fromPageThumbnail),
        page_id: Number(fromPageId),
        language: fromPageLanguage,
      });
      setFromPageName("");
      setMessage("Template created from page.");
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the template from the page.");
    }
  }

  async function onDelete(template: BuilderTemplate) {
    setError(null);
    try {
      await deleteTemplate(template.id);
      setMessage(`Template "${template.name}" deleted.`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the template.");
    }
  }

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <div style={{ display: "flex", gap: 16, alignItems: "baseline" }}>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>Templates</h1>
        <Link href="/pages">Pages</Link>
        <Link href="/themes">Themes</Link>
        <Link href="/site">Site</Link>
      </div>
      {error ? <p role="alert" style={{ color: "#b91c1c", marginTop: 16 }}>{error}</p> : null}
      {message ? <p role="status" style={{ marginTop: 16 }}>{message}</p> : null}

      {templates === null && !error ? <p style={{ marginTop: 16 }}>Loading templates…</p> : null}
      {templates !== null && templates.length === 0 ? (
        <p style={{ marginTop: 16 }}>No templates yet.</p>
      ) : null}
      <ul style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        {(templates ?? []).map((template) => (
          <li
            key={template.id}
            style={{ border: "1px solid #e5e5e5", borderRadius: 8, padding: 12, display: "flex", gap: 16, alignItems: "center" }}
          >
            {template.thumbnail?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={template.thumbnail.url} alt="" style={{ width: 72, height: 48, objectFit: "cover", borderRadius: 4 }} />
            ) : null}
            <span style={{ flex: 1 }}>
              <strong>{template.name}</strong> <span style={{ opacity: 0.7 }}>({template.status})</span>
            </span>
            <Link href={`/templates/${template.id}/edit`}>Edit layout</Link>
            <button type="button" onClick={() => void onDelete(template)}>
              Delete
            </button>
          </li>
        ))}
      </ul>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, marginTop: 32 }}>
        <form onSubmit={onCreate} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 style={{ fontWeight: 600 }}>New template</h2>
          <label>
            Name
            <input style={inputStyle} required value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Status
            <select style={inputStyle} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="draft">draft</option>
              <option value="published">published</option>
            </select>
          </label>
          <label>
            Thumbnail media id (optional)
            <input style={inputStyle} type="number" value={thumbnailId} onChange={(e) => setThumbnailId(e.target.value)} />
          </label>
          <button type="submit" style={{ padding: "8px 16px", border: "1px solid #111", borderRadius: 8 }}>
            Create template
          </button>
        </form>

        <form onSubmit={onFromPage} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <h2 style={{ fontWeight: 600 }}>Template from page</h2>
          <label>
            Name
            <input style={inputStyle} required value={fromPageName} onChange={(e) => setFromPageName(e.target.value)} />
          </label>
          <label>
            Page id
            <input style={inputStyle} required type="number" value={fromPageId} onChange={(e) => setFromPageId(e.target.value)} />
          </label>
          <label>
            Language
            <input style={inputStyle} required value={fromPageLanguage} onChange={(e) => setFromPageLanguage(e.target.value)} />
          </label>
          <label>
            Thumbnail media id (optional)
            <input style={inputStyle} type="number" value={fromPageThumbnail} onChange={(e) => setFromPageThumbnail(e.target.value)} />
          </label>
          <button type="submit" style={{ padding: "8px 16px", border: "1px solid #111", borderRadius: 8 }}>
            Create from page
          </button>
        </form>
      </div>
    </main>
  );
}
