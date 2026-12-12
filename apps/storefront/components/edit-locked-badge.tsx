// Edit-mode marker (Phase 3C): shown on semi-editable pages next to
// the coded content that live editing cannot change (only the zones
// above/below and the declared labels move). Rendered only when an
// edit session is present — absent cookie, absent badge.
export function EditLockedBadge() {
  return (
    <span
      data-edit-locked
      className="mb-3 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800"
    >
      Coded content — locked
    </span>
  );
}
