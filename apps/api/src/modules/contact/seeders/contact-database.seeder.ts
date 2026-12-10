// Port of Modules\Contact\Database\Seeders\ContactDatabaseSeeder.
// Reference/demo seed: one contact message per active language (iterated in
// core_languages insertion order — Laravel's unordered getActiveLanguages()
// scan follows heap order, which post-reseed IS insertion order), keyed on
// name+email+subject (firstOrCreate semantics → idempotent, preserves edits).
// Runs through the DI-free CLI DataSource (tsx-safe); see the seeder carve-out
// in eslint.config.mjs.
import { DataSource } from 'typeorm';

const SEED_NAME = 'Alex Morgan';
const SEED_EMAIL = 'alex.morgan@example.com';

// Verbatim from Modules/Contact/lang/<locale>/seeder.php ('post_comment').
const POST_COMMENT: Record<string, { subject: string; content: string }> = {
    en: {
        subject: 'Question about a post comment',
        content:
            'I left a comment on your latest post but cannot see it. Could you please check whether it was received?',
    },
    ar: {
        subject: 'استفسار بشأن تعليق على منشور',
        content: 'أضفت تعليقًا على أحدث منشوراتكم، لكنني لا أراه. هل يمكنكم التحقق من وصوله؟',
    },
    de: {
        subject: 'Frage zu einem Kommentar zu einem Beitrag',
        content:
            'Ich habe Ihren neuesten Beitrag kommentiert, kann meinen Kommentar aber nicht sehen. Können Sie bitte prüfen, ob er eingegangen ist?',
    },
    es: {
        subject: 'Consulta sobre un comentario en una publicación',
        content:
            'Dejé un comentario en su publicación más reciente, pero no aparece. ¿Podrían comprobar si se recibió?',
    },
    fa: {
        subject: 'پرسش درباره دیدگاه یک نوشته',
        content:
            'برای آخرین نوشته شما دیدگاهی گذاشتم، اما آن را نمی‌بینم. ممکن است بررسی کنید که دیدگاهم دریافت شده است؟',
    },
    fr: {
        subject: 'Question au sujet d’un commentaire sur un article',
        content:
            'J’ai laissé un commentaire sur votre dernière publication, mais je ne le vois pas. Pourriez-vous vérifier s’il a bien été reçu ?',
    },
};

export class ContactDatabaseSeeder {
    constructor(
        private readonly dataSource: DataSource,
        private readonly tenantId: number = Number(process.env['CONTACT_SEED_TENANT_ID'] ?? 1),
    ) {}

    async run(): Promise<void> {
        const languages = await this.dataSource.query<Array<{ code: string }>>(
            `SELECT code FROM core_languages WHERE is_active = true ORDER BY id`,
        );

        for (const { code } of languages) {
            const translation = POST_COMMENT[code];
            if (!translation) {
                throw new Error(`Missing post-comment contact seed translation for [${code}].`);
            }
            await this.dataSource.query(
                `INSERT INTO contact_messages (tenant_id, name, email, phone, subject, content, status, created_at, updated_at)
                 SELECT $1::bigint, $2::varchar, $3::varchar, NULL, $4::varchar, $5::text, 'unread', now(), now()
                 WHERE NOT EXISTS (
                     SELECT 1 FROM contact_messages
                     WHERE tenant_id = $1::bigint AND name = $2::varchar AND email = $3::varchar AND subject = $4::varchar
                 )`,
                [this.tenantId, SEED_NAME, SEED_EMAIL, translation.subject, translation.content],
            );
        }
    }
}
