<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'category_id', 'title', 'slug', 'author', 'isbn',
    'publisher', 'description', 'purchase_price',
    'selling_price', 'stock_quantity', 'cover_image',
    'language', 'publication_date', 'status',
    'format', 'digital_file_path', 'digital_download_limit',
    'digital_access_days'
])]
class Book extends Model
{
    use SoftDeletes;

    protected function casts(): array
    {
        return [
            'purchase_price' => 'decimal:2',
            'selling_price' => 'decimal:2',
            'stock_quantity' => 'integer',
            'publication_date' => 'date',
            'digital_download_limit' => 'integer',
            'digital_access_days' => 'integer',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function favorites(): HasMany
    {
        return $this->hasMany(Favorite::class);
    }

    public function reviews(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(Review::class);
    }
    public function packItems(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(BookPackItem::class);
    }

    public function promotionItems(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(BookPromotionItem::class);
    }

    public function promotions(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(BookPromotion::class, 'book_promotion_items')
            ->withTimestamps();
    }

    public function packs(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(BookPack::class, 'book_pack_items')
            ->withPivot('quantity')
            ->withTimestamps();
    }
}