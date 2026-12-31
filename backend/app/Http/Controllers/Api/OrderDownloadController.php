<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\OrderItem;
use App\Models\OrderDownload;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class OrderDownloadController extends Controller
{
    public function download(Request $request, OrderItem $item): StreamedResponse
    {
        $result = DB::transaction(function () use ($request, $item) {
            // Verrouille la ligne pour empêcher deux téléchargements simultanés.
            $lockedItem = OrderItem::whereKey($item->id)
                ->lockForUpdate()
                ->firstOrFail();

            $order = $lockedItem->order;

            abort_unless(
                $order && (int) $order->user_id === (int) $request->user()->id,
                403,
                'Accès refusé à cette commande.'
            );

            abort_unless(
                $order->payment_status === 'paid',
                403,
                'Le paiement doit être confirmé avant le téléchargement.'
            );

            abort_unless(
                $lockedItem->format === 'digital',
                403,
                'Ce livre ne possède pas de téléchargement numérique.'
            );

            $book = $lockedItem->book;

            abort_unless(
                $book && $book->digital_file_path,
                404,
                'Fichier numérique introuvable.'
            );

            $path = $book->digital_file_path;
            $disk = Storage::disk('local');

            abort_unless(
                $disk->exists($path),
                404,
                'Le fichier numérique est indisponible.'
            );

            $download = OrderDownload::firstOrCreate(
                ['order_item_id' => $lockedItem->id],
                [
                    'user_id' => $request->user()->id,
                    'download_count' => 0,
                    'expires_at' => $book->digital_access_days
                        ? now()->addDays($book->digital_access_days)
                        : null,
                ]
            );

            abort_unless(
                (int) $download->user_id === (int) $request->user()->id,
                403,
                'Accès refusé.'
            );

            abort_if(
                $download->expires_at && now()->greaterThan($download->expires_at),
                403,
                'La période de téléchargement a expiré.'
            );

            abort_if(
                $download->download_count >= $book->digital_download_limit,
                403,
                'Votre limite de téléchargements est atteinte.'
            );

            $download->increment('download_count');
            $download->update(['last_downloaded_at' => now()]);

            $filename = Str::slug($lockedItem->book_title) ?: 'livre';
            $extension = pathinfo($path, PATHINFO_EXTENSION) ?: 'pdf';

            return [
                'disk' => $disk,
                'path' => $path,
                'filename' => $filename . '.' . $extension,
            ];
        });

        return $result['disk']->download(
            $result['path'],
            $result['filename']
        );
    }
}
