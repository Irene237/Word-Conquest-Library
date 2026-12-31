<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class FlutterwaveService
{
    private function baseUrl(): string
    {
        return rtrim(config('services.flutterwave.base_url'), '/');
    }

    private function request()
    {
        $key = config('services.flutterwave.secret_key');

        if (!$key) {
            throw new RuntimeException('Flutterwave API key non configuree.');
        }

        return Http::withToken($key)
            ->acceptJson()
            ->timeout(30);
    }

    public function createPayment(array $data): array
    {
        $response = $this->request()
            ->post($this->baseUrl() . '/payments', $data);

        $response->throw();

        $result = $response->json();

        if (($result['status'] ?? '') !== 'success' || empty($result['data']['link'])) {
            throw new RuntimeException('Impossible de creer le paiement Flutterwave.');
        }

        return $result['data'];
    }

    public function verifyTransaction(string $transactionId): array
    {
        $response = $this->request()
            ->get($this->baseUrl() . '/transactions/' . urlencode($transactionId) . '/verify');

        $response->throw();

        return $response->json();
    }

    public function verifyWebhook(string $signature): bool
    {
        $secret = config('services.flutterwave.secret_hash');

        return is_string($secret)
            && $secret !== ''
            && hash_equals($secret, $signature);
    }
}