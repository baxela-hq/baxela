<?php

namespace Modules\Core\Support\Transfer;

use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use stdClass;
use Throwable;

/**
 * Envelope signing for module transfer files (plan §7.4, F64/F65) —
 * self-trust only. The signing key is derived on demand from the
 * application key and the signing installation's uuid and is stored
 * nowhere:
 *
 *   K = HMAC-SHA-256(key = APP_KEY,
 *                    message = "baxela.module-export/signing-key/v1" + uuid)
 *   signature = HMAC-SHA-256(key = K,
 *                    message = "baxela.module-export/v1" + canonical JSON)
 *
 * Verification always uses the IMPORTING installation's own uuid
 * (read through `InstallationIdentity::find()`, which creates
 * nothing), never the uuid the file claims — so a file from another
 * installation can never verify here, and rotating the identity (or
 * the APP_KEY) revokes every earlier signature at once. The uuid is
 * bound twice: as a key input and inside the signed message as
 * `source_installation`.
 */
final class TransferEnvelopeSignature
{
    private const string SIGNING_KEY_MESSAGE = 'baxela.module-export/signing-key/v1';

    private const string SIGNATURE_MESSAGE_PREFIX = 'baxela.module-export/v1';

    public function __construct(private InstallationIdentity $installation) {}

    /**
     * Sign an envelope array (WITHOUT relying on any signature key
     * already inside it — one is stripped before signing).
     *
     * @param  array<string, mixed>  $envelope
     */
    public function sign(array $envelope): string
    {
        unset($envelope[TransferFormat::KEY_SIGNATURE]);

        return $this->signatureFor($this->canonicalize($envelope), $this->installation->current());
    }

    /**
     * Verify an uploaded file's raw content. Decodes a second time
     * with objects kept distinct from arrays (the canonical form),
     * so reformatting or key reordering does not change the result
     * but changing any value does.
     */
    public function verify(string $content): bool
    {
        $uuid = $this->installation->find();
        if ($uuid === null) {
            return false;
        }

        try {
            $decoded = json_decode($content, false, 512, JSON_THROW_ON_ERROR);
        } catch (Throwable) {
            return false;
        }

        if (! $decoded instanceof stdClass) {
            return false;
        }

        $signature = $decoded->{TransferFormat::KEY_SIGNATURE} ?? null;
        if (! is_string($signature) || $signature === '') {
            return false;
        }
        unset($decoded->{TransferFormat::KEY_SIGNATURE});

        $expected = $this->signatureFor($this->canonicalize($decoded), $uuid);

        return hash_equals($expected, $signature);
    }

    /**
     * The derived signing key for one installation uuid. Derived when
     * needed and dropped; its inputs (APP_KEY, the uuid row) are the
     * only secrets involved.
     */
    private function signingKey(string $uuid): string
    {
        return hash_hmac('sha256', self::SIGNING_KEY_MESSAGE.$uuid, (string) config('app.key'));
    }

    private function signatureFor(mixed $canonical, string $uuid): string
    {
        $json = json_encode($canonical, LayoutDocument::ENCODE_FLAGS);

        return hash_hmac('sha256', self::SIGNATURE_MESSAGE_PREFIX.$json, $this->signingKey($uuid));
    }

    /**
     * Canonical form: object keys sorted (recursively), lists left in
     * order, scalars untouched. Associative arrays become objects;
     * decoded stdClass trees keep their shape. Empty containers keep
     * the list/object distinction their source form carried.
     */
    private function canonicalize(mixed $value): mixed
    {
        if ($value instanceof stdClass) {
            $sorted = [];
            $vars = get_object_vars($value);
            ksort($vars);
            foreach ($vars as $key => $item) {
                $sorted[$key] = $this->canonicalize($item);
            }

            return (object) $sorted;
        }

        if (is_array($value)) {
            if (array_is_list($value)) {
                return array_map(fn (mixed $item): mixed => $this->canonicalize($item), $value);
            }

            $sorted = $value;
            ksort($sorted);
            $object = new stdClass;
            foreach ($sorted as $key => $item) {
                $object->{$key} = $this->canonicalize($item);
            }

            return $object;
        }

        return $value;
    }
}
