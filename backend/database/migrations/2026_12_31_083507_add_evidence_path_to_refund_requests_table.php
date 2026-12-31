<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('refund_requests', 'evidence_path')) {
            Schema::table('refund_requests', function (Blueprint $table) {
                $table->string('evidence_path')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('refund_requests', 'evidence_path')) {
            Schema::table('refund_requests', function (Blueprint $table) {
                $table->dropColumn('evidence_path');
            });
        }
    }
};