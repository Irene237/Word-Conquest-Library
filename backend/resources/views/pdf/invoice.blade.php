<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<style>
    @page { margin: 35px 40px; }
    body { font-family: DejaVu Sans, sans-serif; color: #26352d; font-size: 11px; }
    .header { border-bottom: 3px solid #b99539; padding-bottom: 15px; }
    .logo { height: 65px; }
    h1 { color: #083121; font-size: 24px; margin-bottom: 5px; }
    h2 { color: #083121; font-size: 14px; margin-top: 25px; }
    .muted { color: #718078; }
    .columns { width: 100%; margin-top: 22px; }
    .columns td { width: 50%; vertical-align: top; }
    table.items { width: 100%; border-collapse: collapse; margin-top: 12px; }
    .items th { background: #083121; color: white; padding: 10px 7px; text-align: left; }
    .items td { border-bottom: 1px solid #e2e8e3; padding: 9px 7px; }
    .right { text-align: right; }
    .totals { width: 48%; margin-left: auto; margin-top: 20px; }
    .totals td { padding: 6px; }
    .grand-total { background: #083121; color: white; font-weight: bold; font-size: 13px; }
    .footer { margin-top: 40px; border-top: 1px solid #ddd; padding-top: 12px; text-align: center; color: #718078; }
</style>
</head>
<body>
<div class="header">
    @if($logo)<img class="logo" src="{{ $logo }}">@endif
    <h1>FACTURE</h1>
    <strong>{{ $order->order_number }}</strong><br>
    <span class="muted">Date : {{ $order->created_at->format('d/m/Y H:i') }}</span>
</div>

<table class="columns">
<tr>
<td>
    <h2>CLIENT</h2>
    <strong>{{ $order->user->name ?? $order->recipient_name }}</strong><br>
    {{ $order->user->email ?? '' }}<br>
    {{ $order->recipient_phone }}<br>
    {{ $order->delivery_address }}<br>
    {{ $order->delivery_city }}
</td>
<td>
    <h2>COMMANDE</h2>
    Statut : {{ $order->status }}<br>
    Paiement : {{ $order->payment_status }}<br>
    Livraison : {{ $order->delivery_method }}<br>
    Devise : {{ $order->currency }}
</td>
</tr>
</table>

<h2>DÉTAIL DES ARTICLES</h2>
<table class="items">
<thead>
<tr>
    <th>Désignation</th>
    <th>Format</th>
    <th class="right">Qté</th>
    <th class="right">Prix unitaire</th>
    <th class="right">Total</th>
</tr>
</thead>
<tbody>
@foreach($order->items as $item)
<tr>
    <td>{{ $item->book_title }}</td>
    <td>{{ $item->format ?? '-' }}</td>
    <td class="right">{{ $item->quantity }}</td>
    <td class="right">{{ number_format((float)$item->unit_price, 0, ',', ' ') }}</td>
    <td class="right">{{ number_format((float)$item->subtotal, 0, ',', ' ') }}</td>
</tr>
@endforeach
@foreach($order->packItems as $item)
<tr>
    <td>Pack : {{ $item->pack_name }}</td>
    <td>Pack</td>
    <td class="right">{{ $item->quantity }}</td>
    <td class="right">{{ number_format((float)$item->unit_price, 0, ',', ' ') }}</td>
    <td class="right">{{ number_format((float)$item->subtotal, 0, ',', ' ') }}</td>
</tr>
@endforeach
</tbody>
</table>

<table class="totals">
<tr><td>Sous-total</td><td class="right">{{ number_format((float)$order->subtotal, 0, ',', ' ') }} {{ $order->currency }}</td></tr>
<tr><td>Réduction</td><td class="right">- {{ number_format((float)$order->discount_amount, 0, ',', ' ') }} {{ $order->currency }}</td></tr>
<tr><td>Livraison</td><td class="right">{{ number_format((float)$order->delivery_fee, 0, ',', ' ') }} {{ $order->currency }}</td></tr>
<tr class="grand-total"><td>TOTAL</td><td class="right">{{ number_format((float)$order->total_amount, 0, ',', ' ') }} {{ $order->currency }}</td></tr>
</table>

<div class="footer">
    Word Conquest Library — Merci pour votre confiance.<br>
    Document généré le {{ $generatedAt->format('d/m/Y à H:i') }}.
</div>
</body>
</html>
