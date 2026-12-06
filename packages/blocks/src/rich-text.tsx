import type { BlockComponent, RichTextProps } from "@baxela/block-kit";

export const RichText: BlockComponent = ({ props }) => {
  const p = props as unknown as RichTextProps;
  if (!p.body) return null;
  return (
    <section className="prose max-w-none py-6" dangerouslySetInnerHTML={{ __html: p.body }} />
  );
};
