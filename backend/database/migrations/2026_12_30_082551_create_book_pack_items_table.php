<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('book_pack_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('book_pack_id')->constrained('book_packs')->cascadeOnDelete();
            $table->foreignId('book_id')->constrained('books')->restrictOnDelete();
            $table->unsignedInteger('quantity')->default(1);
            $table->timestamps();

            $table->unique(['book_pack_id', 'book_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('book_pack_items');
    }
};