<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['book_promotion_id', 'book_id'])]
class BookPromotionItem extends Model
{
    public function promotion(): BelongsTo
    {
        return $this->belongsTo(BookPromotion::class, 'book_promotion_id');
    }

    public function book(): BelongsTo
    {
        return $this->belongsTo(Book::class);
    }
}