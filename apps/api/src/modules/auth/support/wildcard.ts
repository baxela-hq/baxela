// Port of Spatie\Permission\WildcardPermission (WildcardPermission.php:15-101)
// — the lookup used by `$user->can()` because config/permission.php enables
// wildcards (`enable_wildcard_permission => true`, class WildcardPermission).
// A STORED permission name may contain `*` segments (e.g. catalog.admin.*);
// a CHECKED name is implied when it walks the index along a matching path
// (an empty part marks a terminal). Comma sub-parts are supported.
export type WildcardIndex = { [segment: string]: WildcardIndex | true };

const WILDCARD = '*';
const PART = '.';
const SUBPART = ',';

/** WildcardPermission::getIndex() — index[guard][part][...] over the given names. */
export function buildWildcardIndex(names: string[], guard: string): Record<string, WildcardIndex> {
    const index: Record<string, WildcardIndex> = {};
    const top = (index[guard] ??= {});
    for (const name of names) buildInto(top, name.split(PART), name);
    return index;
}

/** WildcardPermission::buildIndex() — note the PHP fall-through: a comma-free
 * part is indexed once directly and once via the (single) sub-part loop.
 * PHP arrays are copy-on-write; `parts` is copied on entry so the two recursive
 * calls see the same post-shift slice (JS arrays pass by reference). */
function buildInto(index: WildcardIndex, partsInput: string[], permission: string): void {
    const parts = partsInput.slice();
    if (parts.length === 0) {
        index[''] = true;
        return;
    }
    const part = parts.shift() as string;
    if (part === '') throw new Error(`WildcardPermissionNotProperlyFormatted: ${permission}`);

    if (!part.includes(SUBPART)) {
        index[part] = (index[part] as WildcardIndex | undefined) ?? {};
        buildInto(index[part] as WildcardIndex, parts, permission);
    }

    for (const subPart of part.split(SUBPART)) {
        if (subPart === '') throw new Error(`WildcardPermissionNotProperlyFormatted: ${permission}`);
        index[subPart] = (index[subPart] as WildcardIndex | undefined) ?? {};
        buildInto(index[subPart] as WildcardIndex, parts, permission);
    }
}

/** WildcardPermission::implies(). */
export function impliesWildcard(permission: string, guard: string, index: Record<string, WildcardIndex>): boolean {
    const guardIndex = index[guard];
    if (guardIndex === undefined) return false;
    return checkIndex(permission.split(PART), guardIndex);
}

/** WildcardPermission::checkIndex() — `''` (strval(null)) is the terminal.
 * `parts` is copied on entry (PHP pass-by-value) so the first/path check does
 * not consume the slice the wildcard fallback still needs. */
function checkIndex(partsInput: string[], index: WildcardIndex): boolean {
    const parts = partsInput.slice();
    if (index[''] === true) return true;
    if (parts.length === 0) return false;

    const first = parts.shift() as string;
    const child = index[first];
    if (child !== undefined && child !== true && checkIndex(parts, child)) return true;
    const wildcard = index[WILDCARD];
    if (wildcard !== undefined && wildcard !== true) return checkIndex(parts, wildcard);
    return false;
}
