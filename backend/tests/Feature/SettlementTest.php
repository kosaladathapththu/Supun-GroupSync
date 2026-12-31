<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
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
        foreach ([1 => ['kind' => 'Tax', 'amount' => '100'], 2 => ['kind' => 'Payment', 'amount' => '75', 'parent' => 1], 3 => ['kind' => 'Payment', 'amount' => '26', 'parent' => 1]] as $index => $line) {
            if ($index > 1) {
                $line['parent'] = $tax;
            }
            $this->actingAs($a)->postJson('/api/change', $line + ['op' => 'add', 'company' => DB::table('companies')->min('id'), 'date' => '2026-10-10', 'reference' => 'control'])->assertOk();
            $id = DB::table('entries')->max('id');
            if ($index === 1) {
                $tax = $id;
            }
            foreach (['Submitted', 'Review', 'Approved', 'Published'] as $target) {
                $this->actingAs($target == 'Submitted' ? $a : $b)->postJson('/api/change', compact('id', 'target') + ['op' => 'workflow'])->assertStatus($index == 3 && $target == 'Published' ? 409 : 200);
            }
        }
    }

    public function test_import(): void
    {
        $this->seed();
        $this->actingAs(User::factory()->create(['role' => 'cfo']));
        Storage::fake('local');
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
        $data = ['op' => 'import', 'mapping' => ['One' => DB::table('companies')->min('id')], 'key' => $a['key'], 'selected' => [0]];
        $this->postJson('/api/change', $data)->assertOk();
        $this->assertDatabaseHas('entries', ['batch' => $a['key'], 'state' => 'Published']);
        $this->postJson('/api/change', $data)->assertStatus(409);
        $this->assertDatabaseCount('entries', 1);
        $this->actingAs(User::factory()->create(['role' => 'admin']))->postJson('/api/change', ['op' => 'rollback', 'batch' => $a['key'], 'reason' => 'Test'])->assertOk();
        $this->assertDatabaseHas('entries', ['state' => 'Reversed', 'slot' => null]);
        $this->get('/api/export/pdf?month=2025-01')->assertOk();
        $this->get('/api/export/xlsx?month=2025-01')->assertOk();
    }

    public function test_mapped_budget(): void
    {
        $this->seed();
        Storage::fake('local');
        $this->actingAs(User::factory()->create(['role' => 'cfo']));
        $book = new Spreadsheet;
        $sheet = $book->getActiveSheet();
        $sheet->setTitle('Plan');
        $sheet->fromArray([['Name', 'Plan', 'Period', 'Type', 'Account', 'Revision', 'Ref'], ['Test', 12, '2026-10', 'Budget', 'Expense', 'V2', 'Sample'], ['Test', null, '2026-10', 'Expense', 'Transport', null, 'Other']]);
        $file = UploadedFile::fake()->create('budget.xlsx');
        (new Xlsx($book))->save($file->path());
        $columns = ['Company' => 'A', 'Amount' => 'B', 'Month' => 'C', 'Kind' => 'D', 'Category' => 'E', 'Version' => 'F', 'Reference' => 'G'];
        $batch = $this->post('/api/change', ['op' => 'preview', 'file' => $file, 'sheet' => 'Plan', 'columns' => $columns], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('rows.1.amount', null)->json();
        $this->postJson('/api/change', ['op' => 'import', 'selected' => [0], 'key' => $batch['key'], 'mapping' => ['Test' => DB::table('companies')->min('id')]])->assertOk();
        $this->assertDatabaseHas('entries', ['kind' => 'Budget', 'reference' => 'Sample', 'state' => 'Published']);
        $this->get('/api/imports/'.$batch['key'])->assertOk();
        $sheet->setCellValue('B2', '=1+1');
        (new Xlsx($book))->save($file->path());
        $this->post('/api/change', ['op' => 'preview', 'file' => $file, 'sheet' => 'Plan', 'columns' => $columns], ['Accept' => 'application/json'])->assertUnprocessable();
    }
}
