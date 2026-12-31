<?php

namespace App\Console\Commands;

use App\Models\BookPack;
use App\Models\BookPromotion;
use App\Models\User;
use App\Notifications\CustomerAnnouncementNotification;
use Illuminate\Console\Command;

class SendScheduledCommercialNotifications extends Command
{
    protected $signature = 'notifications:send-scheduled';

    protected $description = 'Envoie les notifications des packs et promotions à leur date de début';

    public function handle(): int
    {
        $now = now();
        $sent = 0;

        BookPack::query()
            ->where('is_active', true)
            ->whereNull('notification_sent_at')
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', $now))
            ->chunkById(100, function ($packs) use (&$sent) {
                foreach ($packs as $pack) {
                    User::query()->where('role', 'client')
                        ->chunkById(200, function ($clients) use ($pack) {
                            foreach ($clients as $client) {
                                $client->notify(new CustomerAnnouncementNotification(
                                    'new_pack',
                                    'Nouveau pack disponible',
                                    "Découvrez notre nouveau pack : {$pack->name}.",
                                    [
                                        'pack_id' => $pack->id,
                                        'pack_name' => $pack->name,
                                        'pack_slug' => $pack->slug,
                                    ]
                                ));
                            }
                        });

                    $pack->forceFill(['notification_sent_at' => now()])->save();
                    $sent++;
                }
            });

        BookPromotion::query()
            ->where('is_active', true)
            ->whereNull('notification_sent_at')
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', $now))
            ->chunkById(100, function ($promotions) use (&$sent) {
                foreach ($promotions as $promotion) {
                    User::query()->where('role', 'client')
                        ->chunkById(200, function ($clients) use ($promotion) {
                            foreach ($clients as $client) {
                                $client->notify(new CustomerAnnouncementNotification(
                                    'new_promotion',
                                    'Nouvelle promotion',
                                    "Profitez de {$promotion->discount_percentage}% de réduction : {$promotion->name}.",
                                    [
                                        'promotion_id' => $promotion->id,
                                        'promotion_name' => $promotion->name,
                                        'discount_percentage' => $promotion->discount_percentage,
                                    ]
                                ));
                            }
                        });

                    $promotion->forceFill(['notification_sent_at' => now()])->save();
                    $sent++;
                }
            });

        $this->info("Notifications commerciales envoyées : {$sent}.");

        return self::SUCCESS;
    }
}