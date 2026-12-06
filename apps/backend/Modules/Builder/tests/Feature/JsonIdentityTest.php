<?php

use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Modules\Builder\Models\BuilderBlock;
use Modules\Builder\Schemas\BuilderBlock\BuilderBlockSchema;
use Modules\Builder\Tests\Feature\HelperTrait;
use Modules\Core\Contracts\Gateways\Layout\LayoutDocument;
use Modules\Core\Contracts\Gateways\Layout\LayoutTarget;
use Modules\Core\Support\Layout\Exceptions\InvalidLayoutException;
use Modules\Core\Support\Layout\Exceptions\LayoutCorruptedException;

uses(RefreshDatabase::class);
uses(HelperTrait::class);

it('round-trips empty objects and arrays with their types (J1-J6)', function (string $propsJson, string $label) {
    $gateway = $this->probeGateway();
    $target = LayoutTarget::pageLanguage(12, 2);

    $saved = DB::transaction(fn () => $gateway->save($target, $this->probeDocument($propsJson), 0));
    $reloaded = $gateway->find($target);

    expect($reloaded)->not->toBeNull()
        ->and($reloaded->revision)->toBe(1);
    $this->assertJsonIdentical(
        json_decode($propsJson, false),
        $reloaded->blocks()[0]->props
    );
    $this->assertJsonIdentical(
        json_decode($this->probeDocument($propsJson)->toJson(), false),
        json_decode($reloaded->toJson(), false)
    );
})->with([
    'J1 box empty object' => ['{"box":{}}', 'J1'],
    'J2 tags empty array' => ['{"tags":[]}', 'J2'],
    'J3 nested empty object' => ['{"box":{"inner":{}}}', 'J3'],
    'J4 matrix of empties' => ['{"matrix":[[],["a"],[]]}', 'J4'],
    'J5 items of empty objects' => ['{"items":[{},{}]}', 'J5'],
    'J6 sent key order' => ['{"items":[],"box":{},"tags":[]}', 'J6'],
]);

it('keeps integers and floats distinct (J7)', function () {
    $gateway = $this->probeGateway();
    $target = LayoutTarget::pageLanguage(12, 2);

    DB::transaction(fn () => $gateway->save($target, $this->probeDocument('{"count":1,"ratio":1.0}'), 0));
    $props = $gateway->find($target)->blocks()[0]->props;
    expect($props->count)->toBeInt()->toBe(1)
        ->and($props->ratio)->toBeFloat()->toBe(1.0);

    DB::transaction(fn () => $gateway->save($target, $this->probeDocument('{"count":-3,"ratio":0}'), 1));
    $props = $gateway->find($target)->blocks()[0]->props;
    expect($props->count)->toBeInt()->toBe(-3)
        ->and($props->ratio)->toBeInt()->toBe(0);
});

it('stores the canonical props text byte for byte (J8)', function () {
    $gateway = $this->probeGateway();
    $target = LayoutTarget::pageLanguage(12, 2);
    $propsJson = '{"box":{},"tags":[],"items":[{},{}]}';

    DB::transaction(fn () => $gateway->save($target, $this->probeDocument($propsJson), 0));

    $stored = DB::table(BuilderBlockSchema::TABLE)->value(BuilderBlockSchema::PROPS);
    expect($stored)->toBe($propsJson);
});

it('round-trips unicode and special characters (J9)', function () {
    $gateway = $this->probeGateway();
    $target = LayoutTarget::pageLanguage(12, 2);
    $body = "دو زبانه 😀 e\u{0301} </script> \" \\ \n \u{2028}x";
    $document = $this->probeDocument('{"body":'.json_encode($body, JSON_UNESCAPED_UNICODE).'}');

    DB::transaction(fn () => $gateway->save($target, $document, 0));

    expect($gateway->find($target)->blocks()[0]->props->body)->toBe($body);
});

it('round-trips a 300-block document with empties (J13)', function () {
    $gateway = $this->probeGateway();
    $target = LayoutTarget::pageLanguage(12, 2);

    $blocks = [];
    for ($i = 0; $i < 300; $i++) {
        $blocks[] = '{"id":"b'.$i.'","type":"identity-probe","schemaVersion":1,"props":{"box":{},"tags":[]}}';
    }
    $document = LayoutDocument::fromJson('{"version":1,"blocks":['.implode(',', $blocks).']}');

    DB::transaction(fn () => $gateway->save($target, $document, 0));

    $reloaded = $gateway->find($target);
    expect($reloaded->blocks())->toHaveCount(300);
    $this->assertJsonIdentical(json_decode('{"box":{},"tags":[]}', false), $reloaded->blocks()[299]->props);
});

it('fails corrupted stored props instead of returning empty (J14)', function () {
    $gateway = $this->probeGateway();
    $target = LayoutTarget::pageLanguage(12, 2);

    DB::transaction(fn () => $gateway->save($target, $this->probeDocument('{"box":{}}'), 0));

    $driver = DB::connection()->getDriverName();
    if ($driver === 'pgsql') {
        expect(fn () => DB::table(BuilderBlockSchema::TABLE)->update([
            BuilderBlockSchema::PROPS => '{not json',
        ]))->toThrow(QueryException::class);

        return;
    }

    DB::table(BuilderBlockSchema::TABLE)->update([BuilderBlockSchema::PROPS => '{not json']);

    expect(fn () => $gateway->find($target))->toThrow(LayoutCorruptedException::class);
});

it('has no cast on props and exposes it as a string (J15)', function () {
    $model = new BuilderBlock;
    $casts = $model->getCasts();

    expect($casts)->not->toHaveKey(BuilderBlockSchema::PROPS);

    $gateway = $this->probeGateway();
    $target = LayoutTarget::pageLanguage(12, 2);
    DB::transaction(fn () => $gateway->save($target, $this->probeDocument('{"box":{}}'), 0));

    $loaded = BuilderBlock::query()->first();
    expect($loaded->{BuilderBlockSchema::PROPS})->toBeString();
});

it('accepts the largest safe integer ratio and rejects beyond it (J21)', function () {
    $gateway = $this->probeGateway();
    $target = LayoutTarget::pageLanguage(12, 2);

    DB::transaction(fn () => $gateway->save($target, $this->probeDocument('{"ratio":9007199254740991}'), 0));
    expect($gateway->find($target)->blocks()[0]->props->ratio)->toBe(9007199254740991);

    expect(function () use ($gateway, $target): void {
        DB::transaction(fn () => $gateway->save($target, $this->probeDocument('{"ratio":9007199254740992}'), 1));
    })->toThrow(InvalidLayoutException::class);
});
