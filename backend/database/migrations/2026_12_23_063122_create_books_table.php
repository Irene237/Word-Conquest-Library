<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('books', function (Blueprint $table) {
            $table->id();

            $table->foreignId('category_id')
                ->constrained()
                ->restrictOnDelete();

            $table->string('title', 255);
            $table->string('slug')->unique();
            $table->string('author', 255);
            $table->string('isbn', 20)->nullable()->unique();
            $table->string('publisher')->nullable();

            $table->text('description')->nullable();

            $table->decimal('purchase_price', 12, 2)->default(0);
            $table->decimal('selling_price', 12, 2);

            $table->unsignedInteger('stock_quantity')->default(0);
            $table->string('cover_image')->nullable();

            $table->string('language', 50)->default('Français');
            $table->date('publication_date')->nullable();

            $table->string('status', 30)->default('available');

            $table->timestamps();
            $table->softDeletes();

            $table->index(['category_id', 'status']);
            $table->index('title');
            $table->index('author');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('books');
    }
};