<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'user_id', 'order_number', 'subtotal', 'discount_amount',
    'delivery_fee', 'total_amount', 'currency',
    'delivery_method', 'delivery_status',
    'recipient_name', 'recipient_phone',
    'delivery_address', 'delivery_city', 'delivery_notes',
    'country_code', 'country', 'state', 'postal_code',
    'shipping_provider', 'tracking_number', 'tracking_url',
    'status', 'payment_status', 'customer_notes', 'admin_notes',
    'confirmed_at', 'shipped_at', 'delivered_at', 'cancelled_at'
])]
class Order extends Model
{
    use SoftDeletes;

    protected function casts(): array
    {
        return [
            'subtotal' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'delivery_fee' => 'decimal:2',
            'total_amount' => 'decimal:2',
            'confirmed_at' => 'datetime',
            'shipped_at' => 'datetime',
            'delivered_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }
    public function refundRequests(): HasMany
    {
        return $this->hasMany(RefundRequest::class);
    }

    public function packItems(): HasMany
    {
        return $this->hasMany(OrderPackItem::class);
    }
}
