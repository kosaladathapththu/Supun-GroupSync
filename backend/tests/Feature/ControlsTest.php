<?php

namespace Tests\Feature;

use App\Jobs\DeadlineReminders;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class ControlsTest extends TestCase
{
    use RefreshDatabase;

    private User $author;

    private User $reviewer;

    private array $base;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->author = User::factory()->create(['role' => 'admin']);
        $this->reviewer = User::factory()->create(['role' => 'cfo']);
        $this->base = ['op' => 'add', 'company' => DB::table('companies')->min('id'), 'date' => today()->toDateString(), 'reference' => 'Fictional test', 'amount' => '10'];
    }

    private function add(array $data): int
    {
        $this->actingAs($this->author)->postJson('/api/change', $data + $this->base)->assertOk();

        return DB::table('entries')->max('id');
    }

    private function publish(int $id, int $status = 200): void
    {
        foreach (['Submitted', 'Review', 'Approved', 'Published'] as $target) {
            $this->actingAs($target === 'Submitted' ? $this->author : $this->reviewer)->postJson('/api/change', ['op' => 'workflow', 'id' => $id, 'target' => $target])->assertStatus($target === 'Published' ? $status : 200);
        }
    }

    public function test_period_control(): void
    {
        $data = ['op' => 'period', 'month' => today()->format('Y-m')];
        $this->actingAs($this->author)->postJson('/api/change', $data)->assertOk();
        $this->postJson('/api/change', $data + ['action' => 'close'])->assertConflict();
        $this->actingAs($this->reviewer)->postJson('/api/change', $data + ['action' => 'close'])->assertOk();
        $this->postJson('/api/change', $data + ['action' => 'lock'])->assertOk();
        $this->postJson('/api/change', $data + ['action' => 'reopen', 'reason' => 'Test'])->assertConflict();
        $this->actingAs($this->author)->postJson('/api/change', $data + ['action' => 'reopen', 'reason' => 'Test'])->assertOk();
    }

    public function test_invoice_and_payment(): void
    {
        $invoice = ['kind' => 'Intercompany', 'buyer' => DB::table('companies')->max('id'), 'tax' => '1', 'description' => 'Test', 'due_date' => $this->base['date']];
        $id = $this->add($invoice);
        $this->postJson('/api/change', $invoice + $this->base)->assertConflict();
        $this->publish($id);
        $this->publish($this->add(['kind' => 'Payment', 'parent' => $id, 'amount' => '6']));
        $this->publish($this->add(['kind' => 'Payment', 'parent' => $id, 'amount' => '5']), 409);
    }

    public function test_return_and_plan(): void
    {
        $id = $this->add(['kind' => 'Tax', 'return_due' => $this->base['date']]);
        $this->publish($id);
        $this->publish($this->add(['kind' => 'Reschedule', 'parent' => $id, 'amount' => '0', 'date' => today()->addDays(40)->toDateString()]));
        (new DeadlineReminders)->handle();
        (new DeadlineReminders)->handle();
        $this->assertDatabaseCount('reminders', 2);
        $this->assertDatabaseHas('reminders', ['entry' => $id, 'category' => 'Tax', 'due' => $this->base['date']]);
        $this->publish($this->add(['kind' => 'Return filed', 'parent' => $id, 'amount' => '0']));
    }

    public function test_documents(): void
    {
        Storage::fake('local');
        $id = $this->add(['kind' => 'Expense']);
        $doc = $this->post('/api/entries/'.$id.'/documents', ['file' => UploadedFile::fake()->image('test.png')])->assertOk()->json('id');
        $this->get('/api/documents/'.$doc)->assertOk();
        $this->actingAs(User::factory()->create(['role' => 'auditor', 'scope' => '[]']))->getJson('/api/documents/'.$doc)->assertNotFound();
    }

    public function test_recurring_and_stock(): void
    {
        $this->add(['kind' => 'Calendar event', 'date' => '2026-01-31', 'category' => 'Audit', 'owner' => 'Test', 'direction' => 'None', 'repeat' => 1, 'occurrences' => 3]);
        $this->assertDatabaseHas('entries', ['date' => '2026-02-28', 'state' => 'Draft']);
        $id = $this->add(['kind' => 'Stock transfer', 'warehouse' => 'Test', 'receiving' => 'B', 'destination' => $this->base['company'], 'movement' => 'Internal', 'item' => 'Test', 'unit' => 'kg', 'quantity' => '5', 'cost' => '1.2']);
        $this->publish($id);
        $this->publish($this->add(['kind' => 'Stock receipt', 'quantity' => '6', 'amount' => 0, 'parent' => $id]), 409);
    }

    public function test_session(): void
    {
        $this->postJson('/api/login', ['email' => $this->author->email, 'password' => 'password'])->assertOk();
        $this->getJson('/api/data')->assertOk();
        $this->postJson('/api/logout')->assertOk();
        $this->assertGuest('web');
    }

    public function test_daily_source_and_correction(): void
    {
        $id = $this->add(['kind' => 'Revenue', 'frequency' => 'Daily']);
        $this->postJson('/api/change', ['kind' => 'Revenue'] + $this->base)->assertConflict();
        $this->postJson('/api/change', ['op' => 'correct', 'id' => $id, 'amount' => '11.5000', 'reason' => 'Test'])->assertOk();
        $this->assertDatabaseHas('entries', ['id' => $id, 'amount' => '11.5']);
        $this->publish($id);
        $this->actingAs($this->author)->postJson('/api/change', ['op' => 'correct', 'id' => $id, 'amount' => '9', 'reason' => 'Test'])->assertForbidden();
    }

    public function test_user_scope(): void
    {
        $data = ['op' => 'user', 'email' => 'fictional@example.invalid', 'role' => 'assistant', 'password' => 'FictionalTestOnly', 'scope' => [$this->base['company']], 'name' => 'Fictional'];
        $this->actingAs($this->reviewer)->postJson('/api/change', $data)->assertForbidden();
        $this->actingAs($this->author)->postJson('/api/change', $data)->assertOk();
        $u = User::whereEmail($data['email'])->firstOrFail();
        $this->actingAs($u)->getJson('/api/data')->assertJsonCount(1, 'companies')->assertJsonCount(0, 'users');
        $this->assertStringNotContainsString($data['password'], DB::table('events')->get()->toJson());
    }

    public function test_buyer_projection_and_independent_reconciliation(): void
    {
        $buyer = DB::table('companies')->max('id');
        $id = $this->add(['kind' => 'Opening balance', 'buyer' => $buyer, 'description' => 'Private seller note', 'due_date' => $this->base['date'], 'tax' => 0]);
        $this->publish($id);
        $this->publish($this->add(['kind' => 'Credit note', 'amount' => '6', 'parent' => $id]));
        $this->publish($this->add(['kind' => 'Payment', 'amount' => '5', 'parent' => $id]), 409);
        $accountant = User::factory()->create(['role' => 'accountant', 'scope' => json_encode([$buyer])]);
        $this->actingAs($accountant)->getJson('/api/data')->assertJsonCount(2, 'incoming')->assertJsonCount(0, 'entries')->assertJsonMissingPath('incoming.0.metadata');
        $request = ['op' => 'reconcile', 'entry' => $id, 'reason' => 'Test'];
        $this->postJson('/api/change', ['state' => 'Confirmed'] + $request)->assertOk();
        $this->actingAs($this->author)->postJson('/api/change', ['state' => 'Reconciled'] + $request)->assertForbidden();
        $this->actingAs($this->reviewer)->postJson('/api/change', ['state' => 'Reconciled'] + $request)->assertOk();
        $other = User::factory()->create(['role' => 'accountant', 'scope' => '[]']);
        $this->actingAs($other)->getJson('/api/data')->assertJsonCount(0, 'incoming')->assertJsonCount(0, 'reconciliations');
        $this->postJson('/api/change', ['state' => 'Disputed'] + $request)->assertForbidden();
    }

    public function test_authenticator_and_reset(): void
    {
        $this->actingAs($this->author);
        $key = $this->postJson('/api/authenticator', ['action' => 'begin', 'password' => 'password'])->assertOk()->json('key');
        $otp = new Google2FA;
        $code = $otp->getCurrentOtp($key);
        $this->postJson('/api/authenticator', ['action' => 'enable', 'code' => $code, 'password' => 'password'])->assertOk();
        $this->getJson('/api/data')->assertJsonMissingPath('users.0.otp_secret');
        $this->postJson('/api/logout')->assertOk();
        $creds = ['email' => $this->author->email, 'password' => 'password'];
        $this->postJson('/api/login', $creds)->assertUnprocessable();
        $this->postJson('/api/login', $creds + ['code' => $code])->assertUnprocessable();
        $reset = Password::createToken($this->author);
        $data = ['email' => $this->author->email, 'token' => $reset, 'password' => 'NewExampleOnly', 'password_confirmation' => 'NewExampleOnly'];
        $this->postJson('/api/reset', $data)->assertOk();
        $this->postJson('/api/reset', $data)->assertUnprocessable();
        $this->assertTrue($this->author->fresh()->mfa_enabled);
    }

    public function test_official_extension_needs_evidence(): void
    {
        Storage::fake('local');
        $id = $this->add(['kind' => 'Tax']);
        $this->publish($id);
        $extension = $this->add(['kind' => 'Official extension', 'parent' => $id, 'amount' => 0, 'date' => today()->addDays(7)->toDateString()]);
        $this->postJson('/api/change', ['op' => 'workflow', 'id' => $extension, 'target' => 'Submitted'])->assertUnprocessable();
        $this->post('/api/entries/'.$extension.'/documents', ['file' => UploadedFile::fake()->image('extension.png')])->assertOk();
        $this->publish($extension);
        (new DeadlineReminders)->handle();
        $this->assertDatabaseHas('entries', ['id' => $id, 'date' => today()->toDateString()]);
        $this->assertDatabaseHas('reminders', ['entry' => $id, 'due' => today()->addDays(7)->toDateString()]);
    }

    public function test_restricted_role(): void
    {
        $this->actingAs($this->author)->postJson('/api/change', ['op' => 'profile', 'name' => 'Test', 'role' => 'accountant', 'permissions' => ['workflow']])->assertOk();
        $profile = DB::table('access_profiles')->value('id');
        $u = User::factory()->create(['role' => 'accountant', 'profile_id' => $profile, 'scope' => json_encode([$this->base['company']])]);
        $this->actingAs($u)->postJson('/api/change', ['kind' => 'Expense'] + $this->base)->assertForbidden();
        $this->getJson('/api/export/csv?month=2026-10')->assertForbidden();
        $this->postJson('/api/change', ['op' => 'settings'])->assertForbidden();
    }

    public function test_cfo_policy_and_frozen_scope(): void
    {
        DB::table('companies')->whereIn('id', [$this->base['company'], DB::table('companies')->max('id')])->update(['reporting_group' => 'Test']);
        $line = ['kind' => 'Consolidation policy', 'amount' => '0', 'group' => 'Test', 'policy' => 'Test only', 'basis' => 'Manual'];
        $id = $this->add($line);
        $this->postJson('/api/change', $line + $this->base)->assertConflict();
        $data = ['op' => 'workflow', 'id' => $id];
        $this->postJson('/api/change', ['target' => 'Submitted'] + $data)->assertOk();
        $admin = User::factory()->create(['role' => 'admin']);
        $this->actingAs($admin)->postJson('/api/change', ['target' => 'Review'] + $data)->assertOk();
        $this->postJson('/api/change', ['target' => 'Approved'] + $data)->assertForbidden();
        $this->actingAs($this->reviewer)->postJson('/api/change', ['target' => 'Approved'] + $data)->assertOk();
    }

    public function test_bulk_revenue_is_atomic_and_independent(): void
    {
        $ids = [];
        foreach (['2026-05-01', '2026-06-01'] as $date) {
            $id = $this->add(['kind' => 'Revenue', 'date' => $date]);
            $this->postJson('/api/change', ['op' => 'workflow', 'id' => $id, 'target' => 'Submitted'])->assertOk();
            $ids[] = $id;
        }
        $data = ['op' => 'bulk', 'ids' => $ids, 'target' => 'Review'];
        $this->postJson('/api/change', $data)->assertForbidden();
        $this->actingAs($this->reviewer)->postJson('/api/change', ['ids' => [$ids[0], 99999999]] + $data)->assertForbidden();
        $this->assertDatabaseHas('entries', ['id' => $ids[0], 'state' => 'Submitted']);
        foreach (['Review', 'Approved', 'Published'] as $target) {
            $this->postJson('/api/change', ['target' => $target] + $data)->assertOk();
        }
        $this->assertEquals(2, DB::table('entries')->where('state', 'Published')->count());
    }

    public function test_finish_requires_independent_review_and_logs_all_steps(): void
    {
        $id = $this->add(['kind' => 'Revenue']);
        $this->postJson('/api/change', ['op' => 'workflow', 'id' => $id, 'target' => 'Submitted'])->assertOk();
        $action = ['op' => 'bulk', 'ids' => [$id], 'target' => 'Finish'];
        $this->postJson('/api/change', $action)->assertForbidden();
        $this->actingAs($this->reviewer)->postJson('/api/change', $action)->assertOk();
        $this->assertDatabaseHas('entries', ['id' => $id, 'state' => 'Published']);
        $this->assertEquals(3, DB::table('events')->where('action', 'bulk')->count());
    }
}
