<?php

namespace Modules\Contact\Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Lang;
use Modules\Contact\Models\ContactMessage;
use Modules\Contact\Schemas\ContactMessage\ContactMessageSchema;
use Modules\Contact\Schemas\ContactMessage\ContactMessageStatusEnum;
use Modules\Contact\Schemas\Module;
use Modules\Core\Contracts\Gateways\Core\CoreGatewayInterface;
use Modules\Core\Schemas\Language\LanguageSchema;
use Modules\Tenant\Database\Seeders\Concerns\SeedsDefaultTenant;

class ContactDatabaseSeeder extends Seeder
{
    use SeedsDefaultTenant;

    /**
     * Run the database seeds.
     */
    public function run(CoreGatewayInterface $coreGateway): void
    {
        $this->inDefaultTenant(function () use ($coreGateway): void {
            $moduleKey = Module::NAME_LOWER.'::seeder.post_comment';
            $languages = $coreGateway->getActiveLanguages()->pluck(LanguageSchema::CODE);

            foreach ($languages as $language) {
                $message = Lang::get($moduleKey, [], $language);

                if (! is_array($message) || ! isset($message['name'], $message['email'], $message['subject'], $message['content'])) {
                    throw new \RuntimeException("Missing post-comment contact seed translation for [{$language}].");
                }

                ContactMessage::query()->firstOrCreate(
                    [
                        ContactMessageSchema::NAME => $message['name'],
                        ContactMessageSchema::EMAIL => $message['email'],
                        ContactMessageSchema::SUBJECT => $message['subject'],
                    ],
                    [
                        ContactMessageSchema::CONTENT => $message['content'],
                        ContactMessageSchema::STATUS => ContactMessageStatusEnum::UNREAD,
                    ],
                );
            }
        });
    }
}
