<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function ($t) {
            $t->string('role')->default('viewer');
            $t->json('scope')->nullable();
        });
        Schema::create('companies', function ($t) {
            $t->id();
            $t->string('name')->unique();
            $t->string('category')->default('Unclassified');
            $t->boolean('active')->default(true);
            $t->json('details')->nullable();
        });
        Schema::create('periods', function ($t) {
            $t->char('month', 7)->primary();
            $t->boolean('closed')->default(false);
        });
        Schema::create('entries', function ($t) {
            $t->id();
            $t->foreignId('company')->constrained('companies');
            $t->foreignId('author')->constrained('users');
            $t->string('kind');
            $t->date('date');
            $t->string('reference');
            $t->decimal('amount', 19, 4);
            $t->foreignId('parent')->nullable()->constrained('entries');
            $t->string('state')->default('Draft');
            $t->string('slot')->nullable()->unique();
            $t->json('source')->nullable();
            $t->timestamps();
            $t->index(['company', 'date', 'kind', 'state']);
        });
        Schema::create('events', function ($t) {
            $t->id();
            $t->foreignId('actor')->constrained('users');
            $t->string('action');
            $t->json('details');
            $t->timestamp('at')->useCurrent();
        });
    }

    public function down(): void
    {
        foreach (['events', 'entries', 'periods', 'companies'] as $n) {
            Schema::drop($n);
        }Schema::table('users', fn ($t) => $t->dropColumn(['role', 'scope']));
    }
};
