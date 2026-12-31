<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_pack_item_books', function (Blueprint $table) {
            $table->id();

            $table->foreignId('order_pack_item_id')
                ->constrained('order_pack_items')
                ->cascadeOnDelete();

            $table->foreignId('book_id')
                ->nullable()
                ->constrained('books')
                ->nullOnDelete();

            $table->string('book_title');
            $table->string('format')->nullable();
            $table->unsignedInteger('quantity_per_pack');
            $table->unsignedInteger('total_quantity');

            $table->timestamps();

            $table->index(['order_pack_item_id', 'book_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_pack_item_books');
    }
};