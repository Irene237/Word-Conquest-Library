<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('book_packs', function (Blueprint $table) {
            $table->timestamp('notification_sent_at')->nullable();
        });

        Schema::table('book_promotions', function (Blueprint $table) {
            $table->timestamp('notification_sent_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('book_packs', function (Blueprint $table) {
            $table->dropColumn('notification_sent_at');
        });

        Schema::table('book_promotions', function (Blueprint $table) {
            $table->dropColumn('notification_sent_at');
        });
    }
};