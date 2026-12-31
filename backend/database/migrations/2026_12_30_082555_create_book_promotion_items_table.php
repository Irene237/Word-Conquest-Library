<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('book_promotion_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('book_promotion_id')->constrained('book_promotions')->cascadeOnDelete();
            $table->foreignId('book_id')->constrained('books')->restrictOnDelete();
            $table->timestamps();

            $table->unique(['book_promotion_id', 'book_id']);
            $table->index('book_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('book_promotion_items');
    }
};