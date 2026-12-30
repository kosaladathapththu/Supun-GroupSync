<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    public function test_finance(): void
    {
        $this->seed();
        $this->getJson('/api/data')->assertUnauthorized();
        $a = User::factory()->create(['role' => 'accountant', 'scope' => '[1]']);
        $b = User::factory()->create(['role' => 'cfo']);
        $this->actingAs($a)->getJson('/api/data')->assertJsonCount(1, 'companies');
        $d = ['op' => 'add', 'company' => 1, 'kind' => 'Revenue', 'date' => '2025-01-01', 'amount' => '0.0000', 'reference' => 'test'];
        $this->postJson('/api/change', ['company' => 2] + $d)->assertForbidden();
        $this->postJson('/api/change', $d)->assertOk();
        $this->postJson('/api/change', $d)->assertStatus(409);
        $w = ['op' => 'workflow', 'id' => 1];
        $this->postJson('/api/change', $w + ['target' => 'Submitted'])->assertOk();
        $this->postJson('/api/change', $w + ['target' => 'Review'])->assertForbidden();
        foreach (['Review', 'Approved', 'Published'] as $t) {
            $this->actingAs($b)->postJson('/api/change', $w + ['target' => $t])->assertOk();
        }
        $this->postJson('/api/change', ['op' => 'period', 'month' => '2025-01'])->assertOk();
        $this->postJson('/api/change', ['company' => 2] + $d)->assertStatus(409);
    }
}
