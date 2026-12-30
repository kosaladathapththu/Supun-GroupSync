<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('import_batches', function ($t) {
            $t->char('id', 32)->primary();
            $t->foreignId('author')->constrained('users');
            $t->string('filename');
            $t->string('path');
            $t->json('preview');
            $t->timestamp('created_at')->useCurrent();
        });
        Schema::table('entries', function ($t) {
            $t->date('reversed_on')->nullable();
            $t->text('feedback')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('entries', fn ($t) => $t->dropColumn(['reversed_on', 'feedback']));
        Schema::dropIfExists('import_batches');
    }
};
