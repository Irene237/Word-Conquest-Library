<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Response;

class AdminInvoiceController extends Controller
{
    public function download(Order $order): Response
    {
        $order->load([
            'user',
            'items',
            'packItems',
            'payments',
        ]);

        $logoPath = dirname(base_path())
            . DIRECTORY_SEPARATOR . 'frontend'
            . DIRECTORY_SEPARATOR . 'public'
            . DIRECTORY_SEPARATOR . 'world-conquest-library-logo.png';

        $logo = is_file($logoPath)
            ? 'data:image/png;base64,' . base64_encode(file_get_contents($logoPath))
            : null;

        $pdf = Pdf::loadView('pdf.invoice', [
            'order' => $order,
            'logo' => $logo,
            'generatedAt' => now(),
        ])->setPaper('a4', 'portrait');

        return $pdf->download('facture-' . $order->order_number . '.pdf');
    }
}
