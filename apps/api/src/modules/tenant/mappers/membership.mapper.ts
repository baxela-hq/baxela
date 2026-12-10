// Port of Admin\Membership\MembershipResource — the action returns this exact
// member shape (§10 row 104); the mapper only pins the interface.
export interface MembershipResponse {
    id: number;
    user_id: number;
    email: string | null;
    status: string;
    is_owner: boolean;
    joined_at: string | null;
}

export function toMembership(row: MembershipResponse): MembershipResponse {
    return {
        id: row.id,
        user_id: row.user_id,
        email: row.email,
        status: row.status,
        is_owner: row.is_owner,
        joined_at: row.joined_at,
    };
}