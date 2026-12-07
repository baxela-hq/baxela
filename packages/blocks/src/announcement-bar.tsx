import {
  sanitizeRichText,
  type BlockComponent,
  type AnnouncementBarProps,
} from "@baxela/block-kit";
import { chromeHref } from "./chrome-href";

/** Unwraps anchors — a whole-bar link must not nest rich-text links (C30). */
function stripAnchors(html: string): string {
  return html.replace(/<a\b[^>]*>/gi, "").replace(/<\/a>/gi, "");
}

export const AnnouncementBar: BlockComponent = ({ props, ctx }) => {
  const p = props as unknown as AnnouncementBarProps;
  const html = p.href ? stripAnchors(sanitizeRichText(p.text)) : sanitizeRichText(p.text);

  const bar = (
    <div
      className="bg-primary py-2.5 text-center text-sm text-primary-foreground rtl:normal-case rtl:tracking-normal"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );

  if (p.href) {
    return (
      <a href={chromeHref(p.href, ctx)} className="block hover:no-underline">
        {bar}
      </a>
    );
  }

  return bar;
};
