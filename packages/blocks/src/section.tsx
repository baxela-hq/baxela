import { BREAKPOINT_SPACING, type BlockComponent, type SectionProps } from "@baxela/block-kit";

const SPACING = BREAKPOINT_SPACING;

/**
 * Section container (Phase 4A): the one nesting level. Children are
 * leaf blocks rendered by the host renderer (BlockRenderer recursion
 * on the storefront, Puck slot on the canvas) and arrive as the
 * `children` input — never as raw props.
 */
export const Section: BlockComponent = ({ props, children }) => {
  const p = props as unknown as SectionProps;
  return (
    <section
      style={{
        paddingBlock: SPACING[p.padding ?? "md"] ?? SPACING.md,
        marginBlock: SPACING[p.margin ?? "none"] ?? SPACING.none,
        ...(p.background ? { backgroundColor: p.background } : {}),
      }}
    >
      {children}
    </section>
  );
};
