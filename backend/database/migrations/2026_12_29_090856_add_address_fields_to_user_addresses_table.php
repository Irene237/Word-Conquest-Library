<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_addresses', function (Blueprint $table) {
            $table->foreignId('user_id')->after('id')->constrained('users')->cascadeOnDelete();
            $table->string('label')->default('Domicile');
            $table->string('recipient_name');
            $table->string('phone');
            $table->string('address_line');
            $table->string('city');
            $table->string('country')->default('Cameroun');
            $table->boolean('is_default')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('user_addresses', function (Blueprint $table) {
            $table->dropForeign(['user_id']);
            $table->dropColumn([
                'user_id',
                'label',
                'recipient_name',
                'phone',
                'address_line',
                'city',
                'country',
                'is_default',
            ]);
        });
    }
};