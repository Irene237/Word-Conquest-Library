<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['book_pack_id', 'book_id', 'quantity'])]
class BookPackItem extends Model
{
    protected function casts(): array
    {
        return ['quantity' => 'integer'];
    }

    public function pack(): BelongsTo
    {
        return $this->belongsTo(BookPack::class, 'book_pack_id');
    }

    public function book(): BelongsTo
    {
        return $this->belongsTo(Book::class);
    }
}