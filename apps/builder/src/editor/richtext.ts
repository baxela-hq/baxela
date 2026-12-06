// Rich-text shape conversion for the Puck adapter (Step 0 spike 1):
// the canonical document stores an HTML string, Puck's canvas/render
// props carry a Tiptap JSON object, and Puck's publish payload carries
// the HTML string again. These helpers convert JSON→HTML with the
// same extension set Puck ships, and pass strings through untouched.

import { generateHTML } from "@tiptap/html";
import Blockquote from "@tiptap/extension-blockquote";
import Bold from "@tiptap/extension-bold";
import Code from "@tiptap/extension-code";
import CodeBlock from "@tiptap/extension-code-block";
import Document from "@tiptap/extension-document";
import HardBreak from "@tiptap/extension-hard-break";
import Heading from "@tiptap/extension-heading";
import HorizontalRule from "@tiptap/extension-horizontal-rule";
import Italic from "@tiptap/extension-italic";
import Link from "@tiptap/extension-link";
import { BulletList, ListItem, OrderedList } from "@tiptap/extension-list";
import Paragraph from "@tiptap/extension-paragraph";
import Strike from "@tiptap/extension-strike";
import Text from "@tiptap/extension-text";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import type { Extensions } from "@tiptap/core";

export const richTextExtensions: Extensions = [
  Document,
  Paragraph,
  Text,
  Bold,
  Italic,
  Underline,
  Strike,
  Code,
  CodeBlock,
  Heading,
  Blockquote,
  BulletList,
  OrderedList,
  ListItem,
  HardBreak,
  HorizontalRule,
  Link,
  TextAlign.configure({ types: ["heading", "paragraph"] }),
];

export function isTiptapJson(value: unknown): boolean {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    typeof (value as { type?: unknown }).type === "string"
  );
}

/**
 * Converts a richtext value to the canonical HTML string. Strings pass
 * through (publish payloads already carry HTML); Tiptap JSON objects
 * (canvas props) are serialized with the Puck-matching extensions.
 * Anything else becomes an empty paragraph-free string the document
 * validator will judge.
 */
export function richTextToHtml(value: unknown): string {
  if (typeof value === "string") return value;
  if (isTiptapJson(value)) {
    try {
      return generateHTML(value as never, richTextExtensions);
    } catch (error) {
      console.warn("[builder] richtext JSON→HTML conversion failed", error, value);
      return "";
    }
  }
  return "";
}
