<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'order_id', 'provider', 'tx_ref', 'transaction_id',
    'amount', 'currency', 'payment_method', 'status',
    'gateway_response', 'failure_reason', 'paid_at', 'verified_at'
])]
class Payment extends Model
{
    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'gateway_response' => 'array',
            'paid_at' => 'datetime',
            'verified_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
    public function refundRequests(): \Illuminate\Database\Eloquent\Relations\HasMany
    {
        return $this->hasMany(RefundRequest::class);
    }
}