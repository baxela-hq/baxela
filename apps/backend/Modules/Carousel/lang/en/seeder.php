<?php

return [
    'home-hero' => [
        'title' => 'Home Hero',
        'description' => 'Homepage main banner carousel',
        'slides' => [
            'summer-sale' => [
                'image' => 'summer-sale-campaign.jpg',
                'url' => '/products',
                'target' => '_self',
                'title' => 'Summer Sale',
                'description' => 'Up to 40% off selected styles, this week only.',
                'button_text' => 'Shop now',
                'alt_text' => 'Summer sale campaign banner',
            ],
            'new-arrivals' => [
                'image' => 'new-arrivals-campaign.jpg',
                'url' => '/products?sort=newest',
                'target' => '_self',
                'title' => 'New Arrivals',
                'description' => 'The latest drops, fresh in every category.',
                'button_text' => 'See what\'s new',
                'alt_text' => 'New arrivals campaign banner',
            ],
            'free-shipping' => [
                'image' => 'free-shipping-campaign.jpg',
                'url' => null,
                'target' => null,
                'title' => 'Free Shipping',
                'description' => 'Free shipping on every order over $75.',
                'button_text' => null,
                'alt_text' => 'Free shipping campaign banner',
            ],
        ],
    ],
];
