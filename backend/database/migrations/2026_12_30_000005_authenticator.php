<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function ($t) {
            $t->text('otp_secret')->nullable();
            $t->unsignedBigInteger('otp_counter')->default(0);
            $t->boolean('mfa_enabled')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('users', fn ($t) => $t->dropColumn(['otp_secret', 'otp_counter', 'mfa_enabled']));
    }
};
