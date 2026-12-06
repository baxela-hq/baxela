<?php

namespace Modules\Core\Contracts\Gateways\Layout;

use JsonException;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use stdClass;

/**
 * A canonical layout document (plan §3.1, §4.5). The decoded tree is
 * kept with objects as stdClass so {} and [] stay distinct; nothing in
 * the backend converts it to associative arrays.
 */
final readonly class LayoutDocument
{
    public const int ENCODE_FLAGS = JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION | JSON_THROW_ON_ERROR;

    private function __construct(
        public int $revision,
        public mixed $root,
    ) {}

    public static function fromJson(string $json): self
    {
        try {
            $root = json_decode($json, false, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw InvalidLayoutException::withCodes(['layout.malformed_json']);
        }

        return new self(0, $root);
    }

    /**
     * @param  list<LayoutBlock>  $blocks
     */
    public static function fromBlocks(array $blocks, int $revision = 0): self
    {
        $root = new stdClass;
        $root->version = 1;
        $root->blocks = [];
        foreach ($blocks as $block) {
            $row = new stdClass;
            $row->id = $block->id;
            $row->type = $block->type;
            $row->schemaVersion = $block->schemaVersion;
            $row->props = $block->props;
            $root->blocks[] = $row;
        }

        return new self($revision, $root);
    }

    public function withRevision(int $revision): self
    {
        return new self($revision, $this->root);
    }

    /** @return list<LayoutBlock> */
    public function blocks(): array
    {
        if (! $this->root instanceof stdClass || ! isset($this->root->blocks) || ! is_array($this->root->blocks)) {
            return [];
        }

        $blocks = [];
        foreach ($this->root->blocks as $item) {
            if (! $item instanceof stdClass) {
                continue;
            }
            $blocks[] = new LayoutBlock(
                id: is_string($item->id ?? null) ? $item->id : '',
                type: is_string($item->type ?? null) ? $item->type : '',
                schemaVersion: is_int($item->schemaVersion ?? null) ? $item->schemaVersion : 0,
                props: ($item->props ?? null) instanceof stdClass ? $item->props : new stdClass,
            );
        }

        return $blocks;
    }

    public function withRegeneratedBlockIds(): self
    {
        $root = json_decode($this->toJson(), false, 512, JSON_THROW_ON_ERROR);
        if (! $root instanceof stdClass || ! is_array($root->blocks ?? null)) {
            return new self($this->revision, $root);
        }

        $used = [];
        foreach ($root->blocks as $item) {
            if ($item instanceof stdClass && is_string($item->id ?? null)) {
                $used[$item->id] = true;
            }
        }

        foreach ($root->blocks as $item) {
            if (! $item instanceof stdClass) {
                continue;
            }
            do {
                $id = bin2hex(random_bytes(6));
            } while ($used[$id] ?? false);
            $used[$id] = true;
            $item->id = $id;
        }

        return new self($this->revision, $root);
    }

    public function toJson(): string
    {
        return json_encode($this->root, self::ENCODE_FLAGS);
    }
}
