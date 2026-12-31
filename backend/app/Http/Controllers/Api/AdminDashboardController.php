<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Book;
use App\Models\Category;
use App\Models\Order;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class AdminDashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $paidOrders = Order::query()->where('payment_status', 'paid');

        $recentOrders = Order::query()
            ->with('user:id,name,email')
            ->latest()
            ->limit(8)
            ->get();

        $monthlySales = collect(range(5, 0))->map(function ($monthsAgo) {
            $month = now()->startOfMonth()->subMonths($monthsAgo);

            return [
                'month' => $month->format('M Y'),
                'revenue' => (float) Order::query()
                    ->where('payment_status', 'paid')
                    ->whereYear('created_at', $month->year)
                    ->whereMonth('created_at', $month->month)
                    ->sum('total_amount'),
                'orders' => Order::query()
                    ->whereYear('created_at', $month->year)
                    ->whereMonth('created_at', $month->month)
                    ->count(),
            ];
        })->values();

        return response()->json([
            'statistics' => [
                'total_books' => Book::count(),
                'total_categories' => Category::count(),
                'available_stock_books' => Book::where('stock_quantity', '>', 5)->count(),
                'low_stock_books' => Book::whereBetween('stock_quantity', [1, 5])->count(),
                'out_of_stock_books' => Book::where('stock_quantity', 0)->count(),
                'total_customers' => User::where('role', 'client')->count(),
                'total_orders' => Order::count(),
                'pending_orders' => Order::where('status', 'pending')->count(),
                'confirmed_orders' => Order::where('status', 'confirmed')->count(),
                'preparing_orders' => Order::where('status', 'preparing')->count(),
                'shipped_orders' => Order::where('status', 'shipped')->count(),
                'delivered_orders' => Order::where('status', 'delivered')->count(),
                'cancelled_orders' => Order::where('status', 'cancelled')->count(),
                'paid_orders' => (clone $paidOrders)->count(),
                'unpaid_orders' => Order::where('payment_status', 'unpaid')->count(),
                'total_revenue' => (clone $paidOrders)->sum('total_amount'),
                'monthly_revenue' => (clone $paidOrders)
                    ->whereMonth('created_at', now()->month)
                    ->whereYear('created_at', now()->year)
                    ->sum('total_amount'),
            ],
            'monthly_sales' => $monthlySales,
            'recent_orders' => $recentOrders,
        ]);
    }
}
