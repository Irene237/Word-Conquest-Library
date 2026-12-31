<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class CustomerAnnouncementNotification extends Notification
{
    use Queueable;

    public function __construct(
        private string $event,
        private string $title,
        private string $message,
        private array $data = []
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return array_merge([
            'event' => $this->event,
            'title' => $this->title,
            'message' => $this->message,
        ], $this->data);
    }
}
