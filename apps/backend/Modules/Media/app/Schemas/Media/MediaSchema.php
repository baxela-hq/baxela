<?php

namespace Modules\Media\Schemas\Media;

use Modules\Core\Schemas\Shared\PkAndTimestampsTrait;
use Modules\Media\Schemas\Module;

class MediaSchema
{
    use PkAndTimestampsTrait;

    public const string TABLE = Module::DB_PREFIX.'media';

    /**
     * Private trash disk (multi-tenancy §6.4, row 121). Deliberately not a
     * MediaDiskEnum case: no media record may ever point at trash, and no
     * URL/serve mapping may expose the storage root.
     */
    public const string TRASH_DISK = 'trash';

    public const string USER_ID = 'user_id';

    public const string FOLDER_ID = 'folder_id';

    public const string DISK = 'disk';

    public const string PATH = 'path';

    public const string NAME = 'name';

    public const string FILENAME = 'filename';

    public const string EXTENSION = 'extension';

    public const string MIME_TYPE = 'mime_type';

    public const string SIZE = 'size';

    public const string METADATA = 'metadata';

    public const string RES_URL = 'url';

    public const string RES_VARIANTS = 'variants';

    public const string REQ_FILE = 'file';
}
