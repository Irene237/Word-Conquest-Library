<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CartPackItem extends Model
{
    protected $fillable = ['user_id', 'book_pack_id', 'quantity'];

    protected function casts(): array
    {
        return ['quantity' => 'integer'];
    }

    public function pack(): BelongsTo
    {
        return $this->belongsTo(BookPack::class, 'book_pack_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}