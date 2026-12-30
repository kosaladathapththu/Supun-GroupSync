<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('periods', function ($t) {
            $t->foreignId('requested_by')->nullable()->constrained('users');
            $t->boolean('locked')->default(false);
        });
        Schema::table('companies', function ($t) {
            $t->string('code', 32)->nullable()->unique();
            $t->string('reporting_group')->nullable();
            $t->unsignedTinyInteger('year_start')->default(1);
        });
        Schema::table('entries', function ($t) {
            $t->foreignId('buyer')->nullable()->constrained('companies');
            $t->date('due_date')->nullable();
            $t->string('invoice_key')->nullable()->unique();
            $t->string('batch', 32)->nullable()->index();
            $t->json('metadata')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('entries', function ($t) {
            $t->dropConstrainedForeignId('buyer');
            $t->dropUnique(['invoice_key']);
            $t->dropIndex(['batch']);
            $t->dropColumn(['due_date', 'invoice_key', 'batch', 'metadata']);
        });
        Schema::table('companies', function ($t) {
            $t->dropUnique(['code']);
            $t->dropColumn(['code', 'reporting_group', 'year_start']);
        });
        Schema::table('periods', function ($t) {
            $t->dropConstrainedForeignId('requested_by');
            $t->dropColumn('locked');
        });
    }
};
