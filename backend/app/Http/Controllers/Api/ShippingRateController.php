<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ShippingRate;
use Illuminate\Http\Request;

class ShippingRateController extends Controller
{
    public function index()
    {
        return response()->json(
            ShippingRate::where('is_active', true)->orderBy('country')->orderBy('city')->get()
        );
    }

    public function store(Request $request)
    {
        abort_unless($request->user()->role === 'admin', 403);

        $data = $request->validate([
            'country_code' => 'required|string|size:2',
            'country' => 'required|string|max:100',
            'city' => 'nullable|string|max:100',
            'price' => 'required|numeric|min:0',
            'currency' => 'required|string|size:3',
            'estimated_days' => 'nullable|integer|min:1',
            'is_active' => 'sometimes|boolean',
        ]);

        $data['country_code'] = strtoupper($data['country_code']);

        return response()->json(ShippingRate::create($data), 201);
    }

    public function update(Request $request, ShippingRate $shippingRate)
    {
        abort_unless($request->user()->role === 'admin', 403);

        $data = $request->validate([
            'country_code' => 'sometimes|string|size:2',
            'country' => 'sometimes|string|max:100',
            'city' => 'nullable|string|max:100',
            'price' => 'sometimes|numeric|min:0',
            'currency' => 'sometimes|string|size:3',
            'estimated_days' => 'nullable|integer|min:1',
            'is_active' => 'sometimes|boolean',
        ]);

        if (isset($data['country_code'])) {
            $data['country_code'] = strtoupper($data['country_code']);
        }

        $shippingRate->update($data);

        return response()->json($shippingRate);
    }

    public function destroy(Request $request, ShippingRate $shippingRate)
    {
        abort_unless($request->user()->role === 'admin', 403);

        $shippingRate->update(['is_active' => false]);

        return response()->json(['message' => 'Tarif désactivé.']);
    }
}