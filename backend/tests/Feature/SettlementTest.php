<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Tests\TestCase;

class SettlementTest extends TestCase
{
    use RefreshDatabase;

    public function test_payment_limit(): void
    {
        $this->seed();
        $a = User::factory()->create(['role' => 'admin']);
        $b = User::factory()->create(['role' => 'cfo']);
        foreach ([1 => ['kind' => 'Tax', 'amount' => '100'], 2 => ['kind' => 'Payment', 'amount' => '75', 'parent' => 1], 3 => ['kind' => 'Payment', 'amount' => '26', 'parent' => 1]] as $id => $line) {
            $this->actingAs($a)->postJson('/api/change', $line + ['op' => 'add', 'company' => 1, 'date' => '2026-10-10', 'reference' => 'control'])->assertOk();
            foreach (['Submitted', 'Review', 'Approved', 'Published'] as $target) {
                $this->actingAs($target == 'Submitted' ? $a : $b)->postJson('/api/change', compact('id', 'target') + ['op' => 'workflow'])->assertStatus($id == 3 && $target == 'Published' ? 409 : 200);
            }
        }
    }

    public function test_import(): void
    {
        $this->seed();
        $this->actingAs(User::factory()->create(['role' => 'cfo']));
        $book = new Spreadsheet;
        $s = $book->getActiveSheet();
        $s->setTitle('GROUP REV');
        $s->setCellValue('B4', 'COMPANY');
        $s->setCellValue('B6', 'One');
        $s->setCellValue('C6', 0);
        foreach (range('C', 'N') as $i => $c) {
            $s->setCellValue($c.'5', strtoupper(date('M', mktime(0, 0, 0, $i + 1, 1, 2025))).' 25');
        }
        $file = UploadedFile::fake()->create('sample.xlsx');
        (new Xlsx($book))->save($file->path());
        $a = $this->post('/api/change', ['op' => 'preview', 'file' => $file], ['Accept' => 'application/json'])->assertOk()->json();
        $data = ['op' => 'import', 'mapping' => ['One' => 1], 'key' => $a['key'], 'selected' => [0]];
        $this->postJson('/api/change', $data)->assertOk();
        $this->postJson('/api/change', $data)->assertStatus(409);
        $this->assertDatabaseCount('entries', 1);
        $this->get('/api/export/pdf?month=2025-01')->assertOk();
        $this->get('/api/export/xlsx?month=2025-01')->assertOk();
    }
}
