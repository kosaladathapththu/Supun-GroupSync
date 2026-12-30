<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reconciliation_records', function ($t) {
            $t->id();
            $t->foreignId('entry')->constrained('entries');
            $t->foreignId('actor')->constrained('users');
            $t->string('state', 30);
            $t->string('reason', 500);
            $t->timestamp('created_at')->useCurrent();
            $t->index(['entry', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reconciliation_records');
    }
};
