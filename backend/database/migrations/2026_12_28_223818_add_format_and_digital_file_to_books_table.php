<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void {
        Schema::table('books', function (Blueprint $table) {
            $table->string('format', 20)->default('physical');
            $table->string('digital_file_path')->nullable();
            $table->unsignedSmallInteger('digital_download_limit')->default(5);
            $table->unsignedSmallInteger('digital_access_days')->nullable();
        });
    }

    public function down(): void {
        Schema::table('books', function (Blueprint $table) {
            $table->dropColumn(['format', 'digital_file_path', 'digital_download_limit', 'digital_access_days']);
        });
    }
};