import type { BlockComponent } from "@baxela/block-kit";

/**
 * Form-only block: its props are the label overrides of a semi-editable
 * site page (see contracts/site-pages.json). It renders nothing on the
 * storefront — the coded page reads the props directly. In the builder
 * canvas it shows a placeholder so the block stays visible and
 * selectable; the fields are edited in the properties panel.
 */
export const PageLabels: BlockComponent = ({ ctx }) => {
  if (!ctx.isEditing) return null;
  return (
    <div
      style={{
        border: "1px dashed #94a3b8",
        borderRadius: 8,
        padding: "12px 16px",
        color: "#64748b",
        fontSize: 13,
      }}
    >
      Page labels — edit the headings in the properties panel.
    </div>
  );
};
