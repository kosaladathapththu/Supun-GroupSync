<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('companies', function ($t) {
            $t->json('profile')->nullable();
            $t->foreignId('parent_id')->nullable()->constrained('companies');
        });
        Schema::create('system_settings', function ($t) {
            $t->string('key')->primary();
            $t->json('value');
        });
        Schema::create('access_profiles', function ($t) {
            $t->id();
            $t->string('name', 80)->unique();
            $t->string('role', 40);
            $t->json('permissions');
        });
        Schema::table('users', fn ($t) => $t->foreignId('profile_id')->nullable()->constrained('access_profiles'));
    }

    public function down(): void
    {
        Schema::table('users', fn ($t) => $t->dropConstrainedForeignId('profile_id'));
        Schema::dropIfExists('access_profiles');
        Schema::dropIfExists('system_settings');
        Schema::table('companies', function ($t) {
            $t->dropConstrainedForeignId('parent_id');
            $t->dropColumn('profile');
        });
    }
};
