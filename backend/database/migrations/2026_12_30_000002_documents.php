<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attachments', function ($t) {
            $t->id();
            $t->foreignId('entry')->constrained('entries');
            $t->foreignId('author')->constrained('users');
            $t->string('path')->unique();
            $t->string('extension', 8);
            $t->timestamp('created_at')->useCurrent();
        });
        Schema::create('reminders', function ($t) {
            $t->id();
            $t->foreignId('entry')->constrained('entries');
            $t->string('category', 40);
            $t->date('due');
            $t->date('sent');
            $t->unique(['entry', 'category', 'sent']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reminders');
        Schema::dropIfExists('attachments');
    }
};
