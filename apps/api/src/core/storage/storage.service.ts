// Storage abstraction — port of the Laravel filesystem surface this
// codebase uses (Modules/Media goes through Storage::disk($disk)):
// local (private), public, trash (staging for deletion, §6.4), s3-ready.
// Local driver keeps Laravel's on-disk layout so volumes/backup tooling
// is unchanged across the cutover.
import { Injectable } from '@nestjs/common';
import { mkdir, readFile, writeFile, rm, copyFile, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

export const MEDIA_DISKS = ['local', 'public', 's3'] as const;
export type MediaDisk = (typeof MEDIA_DISKS)[number];
export type StorageDisk = MediaDisk | 'trash';

export interface StorageDriver {
    put(path: string, contents: Buffer): Promise<void>;
    get(path: string): Promise<Buffer>;
    exists(path: string): Promise<boolean>;
    delete(path: string): Promise<void>;
    copy(from: string, to: string): Promise<void>;
    /** Local drivers: absolute path; s3: the object URL. */
    url(path: string): string;
}

export class LocalDriver implements StorageDriver {
    constructor(
        private readonly root: string,
        private readonly baseUrl?: string,
    ) {}

    private full(path: string): string {
        return resolve(this.root, path);
    }

    async put(path: string, contents: Buffer): Promise<void> {
        const target = this.full(path);
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, contents);
    }

    async get(path: string): Promise<Buffer> {
        return readFile(this.full(path));
    }

    async exists(path: string): Promise<boolean> {
        try {
            await stat(this.full(path));
            return true;
        } catch {
            return false;
        }
    }

    async delete(path: string): Promise<void> {
        await rm(this.full(path), { force: true });
    }

    async copy(from: string, to: string): Promise<void> {
        const target = this.full(to);
        await mkdir(dirname(target), { recursive: true });
        await copyFile(this.full(from), target);
    }

    url(path: string): string {
        return this.baseUrl ? `${this.baseUrl.replace(/\/$/, '')}/${path}` : join(this.root, path);
    }
}

@Injectable()
export class StorageService {
    // Laravel filesystems.php parity: local = storage/app/private,
    // public = storage/app/public (APP_URL/storage), trash = storage/app/trash.
    private readonly drivers = new Map<StorageDisk, StorageDriver>([
        ['local', new LocalDriver(process.env['STORAGE_PRIVATE_ROOT'] ?? 'storage/app/private')],
        ['public', new LocalDriver(process.env['STORAGE_PUBLIC_ROOT'] ?? 'storage/app/public', `${process.env['APP_URL'] ?? 'http://localhost'}/storage`)],
        ['trash', new LocalDriver(process.env['STORAGE_TRASH_ROOT'] ?? 'storage/app/trash')],
        // s3 registers in the Media phase (AWS SDK wiring) — until then
        // resolving 's3' throws a clear error, not a silent fallback.
    ]);

    disk(name: StorageDisk): StorageDriver {
        const driver = this.drivers.get(name);
        if (!driver) {
            throw new Error(`StorageService: driver "${name}" is not registered`);
        }
        return driver;
    }
}
