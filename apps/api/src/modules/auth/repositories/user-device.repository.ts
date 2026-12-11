// Port of RegisterDevice (CompleteAuthenticationAction::registerDevice) —
// insert-if-absent decided by the RETURNING rows, so the unique
// (user_id, device_name) constraint arbitrates concurrent first registration
// (S.4 D5/F3); a zero-row insert means "already seen" → update last_seen_at
// and report not-new.
import { TenantRepository } from '../../../core/db/tenant.repository';
import { UserDevice, USER_DEVICE_COLUMNS } from '../entities/user-device.entity';
import type { Tx } from '../support/tx';

const T = USER_DEVICE_COLUMNS.TABLE;

export class UserDeviceRepository extends TenantRepository<UserDevice> {
    /** @returns true when this is the first sighting of (user, device). */
    async register(userId: number, deviceName: string, manager?: Tx): Promise<boolean> {
        const q = (sql: string, params: unknown[]): Promise<unknown> =>
            manager ? manager.query(sql, params) : this.query(sql, params);
        const inserted = (await q(
            `INSERT INTO ${T} (${USER_DEVICE_COLUMNS.USER_ID}, ${USER_DEVICE_COLUMNS.DEVICE_NAME},
                ${USER_DEVICE_COLUMNS.FIRST_SEEN_AT}, ${USER_DEVICE_COLUMNS.LAST_SEEN_AT}, created_at, updated_at)
             VALUES ($1, $2, now(), now(), now(), now())
             ON CONFLICT (${USER_DEVICE_COLUMNS.USER_ID}, ${USER_DEVICE_COLUMNS.DEVICE_NAME}) DO NOTHING
             RETURNING id`,
            [userId, deviceName],
        )) as Array<{ id: string }>;

        if (inserted.length > 0) return true;

        await q(
            `UPDATE ${T} SET ${USER_DEVICE_COLUMNS.LAST_SEEN_AT} = now(), updated_at = now()
             WHERE ${USER_DEVICE_COLUMNS.USER_ID} = $1 AND ${USER_DEVICE_COLUMNS.DEVICE_NAME} = $2`,
            [userId, deviceName],
        );
        return false;
    }
}
