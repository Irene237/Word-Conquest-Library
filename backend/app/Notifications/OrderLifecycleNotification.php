<?php

namespace App\Notifications;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class OrderLifecycleNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(
        private Order $order,
        private string $event,
        private string $title,
        private string $message
    ) {}

    public function via(object $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject($this->title . ' - Word Conquest Library')
            ->greeting('Bonjour ' . $notifiable->name . ',')
            ->line($this->message)
            ->line('Référence de commande : ' . $this->order->order_number)
            ->action('Consulter mes commandes', rtrim(config('app.frontend_url', env('FRONTEND_URL')), '/') . '/mes-commandes')
            ->line('Merci de faire confiance à Word Conquest Library.');
    }

    public function toArray(object $notifiable): array
    {
        return [
            'event' => $this->event,
            'title' => $this->title,
            'message' => $this->message,
            'order_id' => $this->order->id,
            'order_number' => $this->order->order_number,
        ];
    }
}