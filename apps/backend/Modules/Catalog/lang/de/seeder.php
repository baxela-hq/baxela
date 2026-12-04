<?php

return [
    'product_comment' => [
        'body' => 'Die Qualität ist ausgezeichnet und das Produkt sieht genau wie auf den Fotos aus. Ich bin mit diesem Kauf sehr zufrieden!',
    ],
    'categories' => [
        // 1. Men's Fashion
        'mens-fashion' => [
            'translations' => [
                ['title' => "Men's Fashion", 'slug' => 'mens-fashion'],
            ],
            'children' => [
                'mens-t-shirts-tanks' => [
                    'translations' => [['title' => 'T-Shirts & Tanks', 'slug' => 'mens-t-shirts-tanks']],
                ],
                'mens-shirts' => [
                    'translations' => [['title' => 'Shirts', 'slug' => 'mens-shirts']],
                ],
                'mens-hoodies-sweatshirts' => [
                    'translations' => [['title' => 'Hoodies & Sweatshirts', 'slug' => 'mens-hoodies-sweatshirts']],
                ],
                'mens-jeans' => [
                    'translations' => [['title' => 'Jeans', 'slug' => 'mens-jeans']],
                ],
                'mens-trousers-chinos' => [
                    'translations' => [['title' => 'Trousers & Chinos', 'slug' => 'mens-trousers-chinos']],
                ],
                'mens-shorts' => [
                    'translations' => [['title' => 'Shorts', 'slug' => 'mens-shorts']],
                ],
                'mens-suits-blazers' => [
                    'translations' => [['title' => 'Suits & Blazers', 'slug' => 'mens-suits-blazers']],
                ],
                'mens-underwear-socks' => [
                    'translations' => [['title' => 'Underwear & Socks', 'slug' => 'mens-underwear-socks']],
                ],
                'mens-sleepwear' => [
                    'translations' => [['title' => 'Sleepwear', 'slug' => 'mens-sleepwear']],
                ],
            ],
        ],

        // 2. Women's Fashion
        'womens-fashion' => [
            'translations' => [
                ['title' => "Women's Fashion", 'slug' => 'womens-fashion'],
            ],
            'children' => [
                'womens-tops-blouses' => [
                    'translations' => [['title' => 'Tops & Blouses', 'slug' => 'womens-tops-blouses']],
                ],
                'womens-dresses' => [
                    'translations' => [['title' => 'Dresses', 'slug' => 'womens-dresses']],
                ],
                'womens-jumpsuits-rompers' => [
                    'translations' => [['title' => 'Jumpsuits & Rompers', 'slug' => 'womens-jumpsuits-rompers']],
                ],
                'womens-skirts' => [
                    'translations' => [['title' => 'Skirts', 'slug' => 'womens-skirts']],
                ],
                'womens-jeans-pants' => [
                    'translations' => [['title' => 'Jeans & Pants', 'slug' => 'womens-jeans-pants']],
                ],
                'womens-leggings' => [
                    'translations' => [['title' => 'Leggings', 'slug' => 'womens-leggings']],
                ],
                'womens-lingerie-sleepwear' => [
                    'translations' => [['title' => 'Lingerie & Sleepwear', 'slug' => 'womens-lingerie-sleepwear']],
                ],
                'womens-cardigans-sweaters' => [
                    'translations' => [['title' => 'Cardigans & Sweaters', 'slug' => 'womens-cardigans-sweaters']],
                ],
                'womens-swimwear' => [
                    'translations' => [['title' => 'Swimwear', 'slug' => 'womens-swimwear']],
                ],
            ],
        ],

        // 3. Kids & Baby
        'kids-baby' => [
            'translations' => [
                ['title' => 'Kids & Baby', 'slug' => 'kids-baby'],
            ],
            'children' => [
                'baby-0-24-months' => [
                    'translations' => [['title' => 'Baby (0–24 months)', 'slug' => 'baby-0-24-months']],
                ],
                'toddler-2-4-years' => [
                    'translations' => [['title' => 'Toddler (2–4 years)', 'slug' => 'toddler-2-4-years']],
                ],
                'kids-5-12-years' => [
                    'translations' => [['title' => 'Kids (5–12 years)', 'slug' => 'kids-5-12-years']],
                ],
                'school-uniforms' => [
                    'translations' => [['title' => 'School Uniforms', 'slug' => 'school-uniforms']],
                ],
                'kids-shoes' => [
                    'translations' => [['title' => 'Kids Shoes', 'slug' => 'kids-shoes']],
                ],
                'kids-accessories' => [
                    'translations' => [['title' => 'Kids Accessories', 'slug' => 'kids-accessories']],
                ],
            ],
        ],

        // 4. Shoes
        'shoes' => [
            'translations' => [
                ['title' => 'Shoes', 'slug' => 'shoes'],
            ],
            'featured' => true,
            'children' => [
                'sneakers' => [
                    'translations' => [['title' => 'Sneakers', 'slug' => 'sneakers']],
                ],
                'loafers-oxfords' => [
                    'translations' => [['title' => 'Loafers & Oxfords', 'slug' => 'loafers-oxfords']],
                ],
                'sandals-flipflops' => [
                    'translations' => [['title' => 'Sandals & Flip-Flops', 'slug' => 'sandals-flipflops']],
                ],
                'boots' => [
                    'translations' => [['title' => 'Boots', 'slug' => 'boots']],
                ],
                'heels' => [
                    'translations' => [['title' => 'Heels', 'slug' => 'heels']],
                ],
                'sports-shoes' => [
                    'translations' => [['title' => 'Sports Shoes', 'slug' => 'sports-shoes']],
                ],
                'slippers' => [
                    'translations' => [['title' => 'Slippers', 'slug' => 'slippers']],
                ],
                'formal-shoes' => [
                    'translations' => [['title' => 'Formal Shoes', 'slug' => 'formal-shoes']],
                ],
            ],
        ],

        // 5. Bags & Luggage
        'bags-luggage' => [
            'translations' => [
                ['title' => 'Bags & Luggage', 'slug' => 'bags-luggage'],
            ],
            'featured' => true,
            'children' => [
                'backpacks' => [
                    'translations' => [['title' => 'Backpacks', 'slug' => 'backpacks']],
                ],
                'handbags-totes' => [
                    'translations' => [['title' => 'Handbags & Totes', 'slug' => 'handbags-totes']],
                ],
                'wallets-cardholders' => [
                    'translations' => [['title' => 'Wallets & Cardholders', 'slug' => 'wallets-cardholders']],
                ],
                'gym-bags' => [
                    'translations' => [['title' => 'Gym Bags', 'slug' => 'gym-bags']],
                ],
                'travel-luggage' => [
                    'translations' => [['title' => 'Travel Luggage', 'slug' => 'travel-luggage']],
                ],
                'laptop-bags' => [
                    'translations' => [['title' => 'Laptop Bags', 'slug' => 'laptop-bags']],
                ],
                'crossbody-bags' => [
                    'translations' => [['title' => 'Crossbody Bags', 'slug' => 'crossbody-bags']],
                ],
            ],
        ],

        // 6. Accessories
        'accessories' => [
            'translations' => [
                ['title' => 'Accessories', 'slug' => 'accessories'],
            ],
            'featured' => true,
            'children' => [
                'watches' => [
                    'translations' => [['title' => 'Watches', 'slug' => 'watches']],
                ],
                'sunglasses' => [
                    'translations' => [['title' => 'Sunglasses', 'slug' => 'sunglasses']],
                ],
                'belts' => [
                    'translations' => [['title' => 'Belts', 'slug' => 'belts']],
                ],
                'hats-caps' => [
                    'translations' => [['title' => 'Hats & Caps', 'slug' => 'hats-caps']],
                ],
                'scarves-gloves' => [
                    'translations' => [['title' => 'Scarves & Gloves', 'slug' => 'scarves-gloves']],
                ],
                'jewelry' => [
                    'translations' => [['title' => 'Jewelry', 'slug' => 'jewelry']],
                ],
                'phone-cases' => [
                    'translations' => [['title' => 'Phone Cases', 'slug' => 'phone-cases']],
                ],
                'ties-bowties' => [
                    'translations' => [['title' => 'Ties & Bowties', 'slug' => 'ties-bowties']],
                ],
            ],
        ],

        // 7. Sportswear & Activewear
        'sportswear-activewear' => [
            'translations' => [
                ['title' => 'Sportswear & Activewear', 'slug' => 'sportswear-activewear'],
            ],
            'children' => [
                'sports-tops-tanks' => [
                    'translations' => [['title' => 'Sports Tops & Tanks', 'slug' => 'sports-tops-tanks']],
                ],
                'active-leggings-shorts' => [
                    'translations' => [['title' => 'Leggings & Shorts', 'slug' => 'active-leggings-shorts']],
                ],
                'tracksuits' => [
                    'translations' => [['title' => 'Tracksuits', 'slug' => 'tracksuits']],
                ],
                'sports-bras' => [
                    'translations' => [['title' => 'Sports Bras', 'slug' => 'sports-bras']],
                ],
                'yoga-pants' => [
                    'translations' => [['title' => 'Yoga Pants', 'slug' => 'yoga-pants']],
                ],
                'running-gear' => [
                    'translations' => [['title' => 'Running Gear', 'slug' => 'running-gear']],
                ],
                'active-swimwear' => [
                    'translations' => [['title' => 'Swimwear', 'slug' => 'active-swimwear']],
                ],
            ],
        ],

        // 8. Traditional & Cultural Wear
        'traditional-cultural-wear' => [
            'translations' => [
                ['title' => 'Traditional & Cultural Wear', 'slug' => 'traditional-cultural-wear'],
            ],
            'children' => [
                'kurtas-sherwanis' => [
                    'translations' => [['title' => 'Kurtas & Sherwanis', 'slug' => 'kurtas-sherwanis']],
                ],
                'sarees-lehengas' => [
                    'translations' => [['title' => 'Sarees & Lehengas', 'slug' => 'sarees-lehengas']],
                ],
                'kimonos-yukatas' => [
                    'translations' => [['title' => 'Kimonos & Yukatas', 'slug' => 'kimonos-yukatas']],
                ],
                'abayas-thobes' => [
                    'translations' => [['title' => 'Abayas & Thobes', 'slug' => 'abayas-thobes']],
                ],
                'dashikis-kaftans' => [
                    'translations' => [['title' => 'Dashikis & Kaftans', 'slug' => 'dashikis-kaftans']],
                ],
            ],
        ],

        // 9. Electronics
        'electronics' => [
            'translations' => [
                ['title' => 'Electronics', 'slug' => 'electronics'],
            ],
            'featured' => true,
            'children' => [
                'smartphones' => [
                    'translations' => [['title' => 'Smartphones', 'slug' => 'smartphones']],
                ],
                'laptops' => [
                    'translations' => [['title' => 'Laptops', 'slug' => 'laptops']],
                ],
                'headphones' => [
                    'translations' => [['title' => 'Headphones', 'slug' => 'headphones']],
                ],
                'smartwatches' => [
                    'translations' => [['title' => 'Smartwatches', 'slug' => 'smartwatches']],
                ],
                'tablets' => [
                    'translations' => [['title' => 'Tablets', 'slug' => 'tablets']],
                ],
                'electronics-accessories' => [
                    'translations' => [['title' => 'Accessories', 'slug' => 'electronics-accessories']],
                ],
            ],
        ],

        // 10. Home & Living
        'home-living' => [
            'translations' => [
                ['title' => 'Home & Living', 'slug' => 'home-living'],
            ],
            'children' => [
                'home-decor' => [
                    'translations' => [['title' => 'Home Decor', 'slug' => 'home-decor']],
                ],
                'bedding' => [
                    'translations' => [['title' => 'Bedding', 'slug' => 'bedding']],
                ],
                'bathroom' => [
                    'translations' => [['title' => 'Bathroom', 'slug' => 'bathroom']],
                ],
                'kitchen' => [
                    'translations' => [['title' => 'Kitchen', 'slug' => 'kitchen']],
                ],
                'furniture' => [
                    'translations' => [['title' => 'Furniture', 'slug' => 'furniture']],
                ],
                'lighting' => [
                    'translations' => [['title' => 'Lighting', 'slug' => 'lighting']],
                ],
            ],
        ],
    ],
    'options' => [
        'size' => [
            'translations' => [
                ['title' => 'Size', 'slug' => 'size'],
            ],
            'values' => [
                'xs' => ['translations' => [['title' => 'XS', 'slug' => 'xs']]],
                's' => ['translations' => [['title' => 'S', 'slug' => 's']]],
                'm' => ['translations' => [['title' => 'M', 'slug' => 'm']]],
                'l' => ['translations' => [['title' => 'L', 'slug' => 'l']]],
                'xl' => ['translations' => [['title' => 'XL', 'slug' => 'xl']]],
                '2xl' => ['translations' => [['title' => '2XL', 'slug' => '2xl']]],
                '4t' => ['translations' => [['title' => '4T', 'slug' => '4t']]],
                '5' => ['translations' => [['title' => '5', 'slug' => '5']]],
                '6' => ['translations' => [['title' => '6', 'slug' => '6']]],
                '7' => ['translations' => [['title' => '7', 'slug' => '7']]],
                'shoe-6' => ['translations' => [['title' => 'Shoe Size 6', 'slug' => 'shoe-6']]],
                'shoe-7' => ['translations' => [['title' => 'Shoe Size 7', 'slug' => 'shoe-7']]],
                'shoe-8' => ['translations' => [['title' => 'Shoe Size 8', 'slug' => 'shoe-8']]],
                'shoe-9' => ['translations' => [['title' => 'Shoe Size 9', 'slug' => 'shoe-9']]],
                'shoe-10' => ['translations' => [['title' => 'Shoe Size 10', 'slug' => 'shoe-10']]],
                'shoe-11' => ['translations' => [['title' => 'Shoe Size 11', 'slug' => 'shoe-11']]],
                'waist-30' => ['translations' => [['title' => 'Waist 30', 'slug' => 'waist-30']]],
                'waist-32' => ['translations' => [['title' => 'Waist 32', 'slug' => 'waist-32']]],
                'waist-34' => ['translations' => [['title' => 'Waist 34', 'slug' => 'waist-34']]],
                'waist-36' => ['translations' => [['title' => 'Waist 36', 'slug' => 'waist-36']]],
                'one-size' => ['translations' => [['title' => 'One Size', 'slug' => 'one-size']]],
            ],
        ],
        'color' => [
            'translations' => [
                ['title' => 'Color', 'slug' => 'color'],
            ],
            'values' => [
                'black' => ['translations' => [['title' => 'Black', 'slug' => 'black']]],
                'white' => ['translations' => [['title' => 'White', 'slug' => 'white']]],
                'navy-blue' => ['translations' => [['title' => 'Navy Blue', 'slug' => 'navy-blue']]],
                'charcoal' => ['translations' => [['title' => 'Charcoal', 'slug' => 'charcoal']]],
                'gray' => ['translations' => [['title' => 'Gray', 'slug' => 'gray']]],
                'tan' => ['translations' => [['title' => 'Tan', 'slug' => 'tan']]],
                'brown' => ['translations' => [['title' => 'Brown', 'slug' => 'brown']]],
                'red' => ['translations' => [['title' => 'Red', 'slug' => 'red']]],
                'blue' => ['translations' => [['title' => 'Blue', 'slug' => 'blue']]],
                'green' => ['translations' => [['title' => 'Green', 'slug' => 'green']]],
                'burgundy' => ['translations' => [['title' => 'Burgundy', 'slug' => 'burgundy']]],
                'camel' => ['translations' => [['title' => 'Camel', 'slug' => 'camel']]],
                'ivory' => ['translations' => [['title' => 'Ivory', 'slug' => 'ivory']]],
                'light-blue' => ['translations' => [['title' => 'Light Blue', 'slug' => 'light-blue']]],
                'pink' => ['translations' => [['title' => 'Pink', 'slug' => 'pink']]],
                'purple' => ['translations' => [['title' => 'Purple', 'slug' => 'purple']]],
                'olive' => ['translations' => [['title' => 'Olive', 'slug' => 'olive']]],
                'coral' => ['translations' => [['title' => 'Coral', 'slug' => 'coral']]],
                'teal' => ['translations' => [['title' => 'Teal', 'slug' => 'teal']]],
                'mustard' => ['translations' => [['title' => 'Mustard', 'slug' => 'mustard']]],
            ],
        ],
        'material' => [
            'translations' => [
                ['title' => 'Material', 'slug' => 'material'],
            ],
            'values' => [
                'cotton' => ['translations' => [['title' => 'Cotton', 'slug' => 'cotton']]],
                'polyester' => ['translations' => [['title' => 'Polyester', 'slug' => 'polyester']]],
                'wool' => ['translations' => [['title' => 'Wool', 'slug' => 'wool']]],
                'cashmere' => ['translations' => [['title' => 'Cashmere', 'slug' => 'cashmere']]],
                'silk' => ['translations' => [['title' => 'Silk', 'slug' => 'silk']]],
                'leather' => ['translations' => [['title' => 'Leather', 'slug' => 'leather']]],
                'vegan-leather' => ['translations' => [['title' => 'Vegan Leather', 'slug' => 'vegan-leather']]],
                'denim' => ['translations' => [['title' => 'Denim', 'slug' => 'denim']]],
                'linen' => ['translations' => [['title' => 'Linen', 'slug' => 'linen']]],
                'rayon' => ['translations' => [['title' => 'Rayon', 'slug' => 'rayon']]],
                'spandex' => ['translations' => [['title' => 'Spandex', 'slug' => 'spandex']]],
                'nylon' => ['translations' => [['title' => 'Nylon', 'slug' => 'nylon']]],
                'fleece' => ['translations' => [['title' => 'Fleece', 'slug' => 'fleece']]],
            ],
        ],
    ],
    'brands' => [
        'nike' => ['featured' => true, 'translations' => [['title' => 'Nike', 'slug' => 'nike', 'description' => 'Athletic footwear, apparel and gear — Just Do It.']]],
        'adidas' => ['featured' => true, 'translations' => [['title' => 'Adidas', 'slug' => 'adidas', 'description' => 'Sportswear built around the three stripes.']]],
        'levis' => ['featured' => true, 'translations' => [['title' => "Levi's", 'slug' => 'levis', 'description' => 'Inventors of the blue jean since 1873.']]],
        'the-north-face' => ['featured' => true, 'translations' => [['title' => 'The North Face', 'slug' => 'the-north-face', 'description' => 'Outdoor equipment and apparel for exploration.']]],
        'zara' => ['translations' => [['title' => 'Zara', 'slug' => 'zara', 'description' => 'Fast-fashion trends from Spain.']]],
        'converse' => ['translations' => [['title' => 'Converse', 'slug' => 'converse', 'description' => 'Home of the iconic Chuck Taylor All Star.']]],
        'dr-martens' => ['translations' => [['title' => 'Dr. Martens', 'slug' => 'dr-martens', 'description' => 'Unmistakable boots since 1960.']]],
        'michael-kors' => ['translations' => [['title' => 'Michael Kors', 'slug' => 'michael-kors', 'description' => 'American luxury handbags and accessories.']]],
        'ray-ban' => ['translations' => [['title' => 'Ray-Ban', 'slug' => 'ray-ban', 'description' => 'Timeless sunglasses and eyewear.']]],
        'puma' => ['translations' => [['title' => 'Puma', 'slug' => 'puma', 'description' => 'Forever Faster — sportswear and sneakers.']]],
    ],
    'attribute_groups' => [
        'General' => [
            'translations' => [
                ['title' => 'General'],
            ],
            'attributes' => [
                'gender' => [
                    'data_type' => 'select',
                    'is_filterable' => true,
                    'values' => [
                        'Men' => ['translations' => [['title' => 'Men']]],
                        'Women' => ['translations' => [['title' => 'Women']]],
                        'Unisex' => ['translations' => [['title' => 'Unisex']]],
                    ],
                    'translations' => [
                        ['title' => 'Gender'],
                    ],
                ],
            ],
        ],
        'Specifications' => [
            'translations' => [
                ['title' => 'Specifications'],
            ],
            'attributes' => [
                'material' => [
                    'data_type' => 'select',
                    'is_filterable' => true,
                    'values' => [
                        'Cotton' => ['translations' => [['title' => 'Cotton']]],
                        'Cotton-Polyester Fleece' => ['translations' => [['title' => 'Cotton-Polyester Fleece']]],
                        'Polyester-Spandex' => ['translations' => [['title' => 'Polyester-Spandex']]],
                        'Rayon' => ['translations' => [['title' => 'Rayon']]],
                        'Denim' => ['translations' => [['title' => 'Denim']]],
                        'Leather' => ['translations' => [['title' => 'Leather']]],
                        'Vegan Leather' => ['translations' => [['title' => 'Vegan Leather']]],
                        'Polycarbonate' => ['translations' => [['title' => 'Polycarbonate']]],
                        'Engineered Mesh' => ['translations' => [['title' => 'Engineered Mesh']]],
                    ],
                    'translations' => [
                        ['title' => 'Material'],
                    ],
                ],
                'water_resistant' => [
                    'data_type' => 'boolean',
                    'is_filterable' => true,
                    'translations' => [
                        ['title' => 'Water Resistant'],
                    ],
                ],
                'breathable' => [
                    'data_type' => 'boolean',
                    'is_filterable' => true,
                    'translations' => [
                        ['title' => 'Breathable'],
                    ],
                ],
            ],
        ],
        'Fit & Style' => [
            'translations' => [
                ['title' => 'Fit & Style'],
            ],
            'attributes' => [
                'fit' => [
                    'data_type' => 'select',
                    'is_filterable' => true,
                    'values' => [
                        'Slim' => ['translations' => [['title' => 'Slim']]],
                        'Regular' => ['translations' => [['title' => 'Regular']]],
                        'Relaxed' => ['translations' => [['title' => 'Relaxed']]],
                        'High-Waist' => ['translations' => [['title' => 'High-Waist']]],
                        'One Size' => ['translations' => [['title' => 'One Size']]],
                    ],
                    'translations' => [
                        ['title' => 'Fit'],
                    ],
                ],
                'closure' => [
                    'data_type' => 'select',
                    'is_filterable' => true,
                    'values' => [
                        'Pull-On' => ['translations' => [['title' => 'Pull-On']]],
                        'Button' => ['translations' => [['title' => 'Button']]],
                        'Zip' => ['translations' => [['title' => 'Zip']]],
                        'Lace-Up' => ['translations' => [['title' => 'Lace-Up']]],
                        'Snapback' => ['translations' => [['title' => 'Snapback']]],
                        'Buckle' => ['translations' => [['title' => 'Buckle']]],
                    ],
                    'translations' => [
                        ['title' => 'Closure'],
                    ],
                ],
            ],
        ],
        'Footwear' => [
            'translations' => [
                ['title' => 'Footwear'],
            ],
            'attributes' => [
                'sole' => [
                    'data_type' => 'select',
                    'is_filterable' => true,
                    'values' => [
                        'Rubber' => ['translations' => [['title' => 'Rubber']]],
                        'EVA Foam' => ['translations' => [['title' => 'EVA Foam']]],
                        'Block Heel' => ['translations' => [['title' => 'Block Heel']]],
                    ],
                    'translations' => [
                        ['title' => 'Sole'],
                    ],
                ],
                'insole' => [
                    'data_type' => 'select',
                    'is_filterable' => false,
                    'values' => [
                        'Memory Foam' => ['translations' => [['title' => 'Memory Foam']]],
                        'Cushioned' => ['translations' => [['title' => 'Cushioned']]],
                        'Removable' => ['translations' => [['title' => 'Removable']]],
                    ],
                    'translations' => [
                        ['title' => 'Insole'],
                    ],
                ],
                'heel_height' => [
                    'data_type' => 'number',
                    'is_filterable' => false,
                    'translations' => [
                        ['title' => 'Heel Height'],
                    ],
                ],
            ],
        ],
    ],
    'attribute_templates' => [
        'Default' => [
            'description' => 'Standard attributes for all products.',
            'groups' => ['General', 'Specifications'],
        ],
        'Apparel' => [
            'description' => 'Attributes for clothing and fashion products.',
            'groups' => ['General', 'Specifications', 'Fit & Style'],
        ],
        'Footwear' => [
            'description' => 'Attributes for shoes and boots.',
            'groups' => ['General', 'Specifications', 'Footwear'],
        ],
    ],
    'products' => [
        // 1. Men's Slim Fit Cotton T-Shirt (Variable)
        'mens-slim-fit-cotton-t-shirt' => [
            'type' => 'variable',
            'brand' => 'nike',
            'categories' => ['mens-fashion', 'mens-t-shirts-tanks'],
            'attributes' => [
                ['code' => 'gender', 'value' => 'Men'],
                ['code' => 'material', 'value' => 'Cotton'],
                ['code' => 'fit', 'value' => 'Slim'],
                ['code' => 'closure', 'value' => 'Pull-On'],
            ],
            'shipping' => [
                'requires_shipping' => true,
                'weight' => '0.20',
                'weight_unit' => 'kg',
                'package_length' => '30.00',
                'package_width' => '22.00',
                'package_height' => '3.00',
                'dimension_unit' => 'cm',
            ],
            'variants' => [
                ['sku' => 'MTS-BLK-S', 'barcode' => '8901234560011', 'price' => 29.99, 'is_default' => true, 'option_values' => ['color' => 'black', 'size' => 's']],
                ['sku' => 'MTS-BLK-M', 'price' => 29.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'm']],
                ['sku' => 'MTS-BLK-L', 'price' => 29.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'l']],
                ['sku' => 'MTS-BLK-XL', 'price' => 29.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'xl']],
                ['sku' => 'MTS-NAVY-S', 'price' => 29.99, 'is_default' => false, 'option_values' => ['color' => 'navy-blue', 'size' => 's']],
                ['sku' => 'MTS-NAVY-M', 'price' => 29.99, 'is_default' => false, 'option_values' => ['color' => 'navy-blue', 'size' => 'm']],
                ['sku' => 'MTS-NAVY-L', 'price' => 29.99, 'is_default' => false, 'option_values' => ['color' => 'navy-blue', 'size' => 'l']],
                ['sku' => 'MTS-NAVY-XL', 'price' => 29.99, 'is_default' => false, 'option_values' => ['color' => 'navy-blue', 'size' => 'xl']],
            ],
            'translations' => [
                [
                    'title' => 'Men\'s Slim Fit Cotton T-Shirt',
                    'slug' => 'mens-slim-fit-cotton-t-shirt',
                    'description' => 'Premium slim fit cotton t-shirt with reinforced seams. Breathable, durable, and pre-shrunk for the perfect fit every time.',
                    'content' => '<p>This premium cotton t-shirt offers exceptional comfort and durability. The slim fit design provides a modern silhouette without restricting movement. Perfect for casual outings, layering under jackets, or wearing on its own.</p><ul><li>100% combed ring-spun cotton</li><li>Fabric weight: 180 GSM</li><li>Reinforced shoulder seams</li><li>Machine wash cold, tumble dry low</li><li>Pre-shrunk to minimize shrinkage</li></ul>',
                    'seo' => [
                        'meta_title' => 'Men\'s Slim Fit Cotton T-Shirt',
                        'meta_description' => 'Premium slim fit cotton t-shirt with reinforced seams. Breathable, durable, and pre-shrunk for the perfect fit every time.',
                    ],
                ],
            ],
        ],

        // 2. Women's High-Waist Yoga Leggings (Variable)
        'womens-high-waist-yoga-leggings' => [
            'type' => 'variable',
            'brand' => 'adidas',
            'categories' => ['womens-fashion', 'womens-leggings', 'sportswear-activewear'],
            'attributes' => [
                ['code' => 'gender', 'value' => 'Women'],
                ['code' => 'material', 'value' => 'Polyester-Spandex'],
                ['code' => 'fit', 'value' => 'High-Waist'],
                ['code' => 'closure', 'value' => 'Pull-On'],
                ['code' => 'breathable', 'value' => true],
            ],
            'shipping' => [
                'requires_shipping' => true,
                'weight' => '0.25',
                'weight_unit' => 'kg',
                'package_length' => '30.00',
                'package_width' => '22.00',
                'package_height' => '3.00',
                'dimension_unit' => 'cm',
            ],
            'variants' => [
                ['sku' => 'WYL-BLK-XS', 'barcode' => '8901234560028', 'price' => 59.99, 'is_default' => true, 'option_values' => ['color' => 'black', 'size' => 'xs']],
                ['sku' => 'WYL-BLK-S', 'price' => 59.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 's']],
                ['sku' => 'WYL-BLK-M', 'price' => 59.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'm']],
                ['sku' => 'WYL-BLK-L', 'price' => 59.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'l']],
                ['sku' => 'WYL-CHAR-XS', 'price' => 59.99, 'is_default' => false, 'option_values' => ['color' => 'charcoal', 'size' => 'xs']],
                ['sku' => 'WYL-CHAR-S', 'price' => 59.99, 'is_default' => false, 'option_values' => ['color' => 'charcoal', 'size' => 's']],
                ['sku' => 'WYL-CHAR-M', 'price' => 59.99, 'is_default' => false, 'option_values' => ['color' => 'charcoal', 'size' => 'm']],
                ['sku' => 'WYL-CHAR-L', 'price' => 59.99, 'is_default' => false, 'option_values' => ['color' => 'charcoal', 'size' => 'l']],
            ],
            'translations' => [
                [
                    'title' => 'Women\'s High-Waist Yoga Leggings',
                    'slug' => 'womens-high-waist-yoga-leggings',
                    'description' => 'Buttery-soft squat-proof leggings with high-waist support and hidden pocket. Moisture-wicking and four-way stretch for ultimate comfort.',
                    'content' => '<p>Buttery-soft, squat-proof leggings designed for maximum comfort during yoga, running, or lounging. The high-waist band provides core support and stays in place during any movement.</p><ul><li>82% polyester, 18% spandex</li><li>Moisture-wicking fabric</li><li>Four-way stretch technology</li><li>Hidden waistband pocket</li><li>Flat-lock seams to prevent chafing</li></ul>',
                    'seo' => [
                        'meta_title' => 'Women\'s High-Waist Yoga Leggings',
                        'meta_description' => 'Buttery-soft squat-proof leggings with high-waist support and hidden pocket. Moisture-wicking and four-way stretch for ultimate comfort.',
                    ],
                ],
            ],
        ],

        // 3. Classic Denim Jacket (Variable)
        'classic-denim-jacket' => [
            'type' => 'variable',
            'brand' => 'levis',
            'categories' => ['mens-fashion', 'womens-fashion'],
            'attributes' => [
                ['code' => 'gender', 'value' => 'Unisex'],
                ['code' => 'material', 'value' => 'Denim'],
                ['code' => 'fit', 'value' => 'Regular'],
                ['code' => 'closure', 'value' => 'Button'],
            ],
            'shipping' => [
                'requires_shipping' => true,
                'weight' => '0.80',
                'weight_unit' => 'kg',
                'package_length' => '38.00',
                'package_width' => '30.00',
                'package_height' => '5.00',
                'dimension_unit' => 'cm',
            ],
            'variants' => [
                ['sku' => 'CDJ-LIGHT-S', 'barcode' => '8901234560035', 'price' => 89.99, 'is_default' => true, 'option_values' => ['color' => 'light-blue', 'size' => 's']],
                ['sku' => 'CDJ-LIGHT-M', 'price' => 89.99, 'is_default' => false, 'option_values' => ['color' => 'light-blue', 'size' => 'm']],
                ['sku' => 'CDJ-LIGHT-L', 'price' => 89.99, 'is_default' => false, 'option_values' => ['color' => 'light-blue', 'size' => 'l']],
                ['sku' => 'CDJ-LIGHT-XL', 'price' => 89.99, 'is_default' => false, 'option_values' => ['color' => 'light-blue', 'size' => 'xl']],
                ['sku' => 'CDJ-DARK-M', 'price' => 89.99, 'is_default' => false, 'option_values' => ['color' => 'navy-blue', 'size' => 'm']],
                ['sku' => 'CDJ-DARK-L', 'price' => 89.99, 'is_default' => false, 'option_values' => ['color' => 'navy-blue', 'size' => 'l']],
            ],
            'translations' => [
                [
                    'title' => 'Classic Denim Jacket',
                    'slug' => 'classic-denim-jacket',
                    'description' => 'Timeless 100% cotton denim jacket with button closure and chest pockets. Perfect layering piece for any season.',
                    'content' => '<p>A timeless denim jacket that never goes out of style. Made from 100% cotton denim with button-front closure and multiple pockets. Perfect for layering over hoodies or t-shirts.</p><ul><li>100% cotton denim</li><li>Button-front closure</li><li>Chest flap pockets with buttons</li><li>Adjustable side tabs</li><li>Machine washable</li></ul>',
                    'seo' => [
                        'meta_title' => 'Classic Denim Jacket',
                        'meta_description' => 'Timeless 100% cotton denim jacket with button closure and chest pockets. Perfect layering piece for any season.',
                    ],
                ],
            ],
        ],

        // 4. Men's Hooded Sweatshirt (Variable)
        'mens-hooded-sweatshirt' => [
            'type' => 'variable',
            'brand' => 'the-north-face',
            'categories' => ['mens-fashion', 'mens-hoodies-sweatshirts'],
            'attributes' => [
                ['code' => 'gender', 'value' => 'Men'],
                ['code' => 'material', 'value' => 'Cotton-Polyester Fleece'],
                ['code' => 'fit', 'value' => 'Regular'],
                ['code' => 'closure', 'value' => 'Pull-On'],
            ],
            'shipping' => [
                'requires_shipping' => true,
                'weight' => '0.60',
                'weight_unit' => 'kg',
                'package_length' => '35.00',
                'package_width' => '28.00',
                'package_height' => '5.00',
                'dimension_unit' => 'cm',
            ],
            'variants' => [
                ['sku' => 'MHS-GRY-S', 'barcode' => '8901234560042', 'price' => 79.99, 'is_default' => true, 'option_values' => ['color' => 'gray', 'size' => 's', 'material' => 'fleece']],
                ['sku' => 'MHS-GRY-M', 'price' => 79.99, 'is_default' => false, 'option_values' => ['color' => 'gray', 'size' => 'm', 'material' => 'fleece']],
                ['sku' => 'MHS-GRY-L', 'price' => 79.99, 'is_default' => false, 'option_values' => ['color' => 'gray', 'size' => 'l', 'material' => 'fleece']],
                ['sku' => 'MHS-GRY-XL', 'price' => 79.99, 'is_default' => false, 'option_values' => ['color' => 'gray', 'size' => 'xl', 'material' => 'fleece']],
                ['sku' => 'MHS-BLK-M', 'price' => 79.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'm', 'material' => 'fleece']],
                ['sku' => 'MHS-BLK-L', 'price' => 79.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'l', 'material' => 'fleece']],
                ['sku' => 'MHS-GRY-M-WOOL', 'price' => 99.99, 'is_default' => false, 'option_values' => ['color' => 'gray', 'size' => 'm', 'material' => 'wool']],
                ['sku' => 'MHS-GRY-L-WOOL', 'price' => 99.99, 'is_default' => false, 'option_values' => ['color' => 'gray', 'size' => 'l', 'material' => 'wool']],
            ],
            'translations' => [
                [
                    'title' => 'Men\'s Hooded Sweatshirt',
                    'slug' => 'mens-hooded-sweatshirt',
                    'description' => 'Premium heavyweight fleece hoodie with kangaroo pocket and adjustable hood. Ribbed cuffs for a snug, comfortable fit.',
                    'content' => '<p>Stay warm and stylish with this premium fleece hoodie. Features a large front pocket, adjustable drawstring hood, and ribbed cuffs for a snug fit.</p><ul><li>80% cotton, 20% polyester fleece</li><li>Kangaroo pocket</li><li>Double-lined hood</li><li>Ribbed hem and cuffs</li><li>Heavyweight fabric for cold weather</li></ul>',
                    'seo' => [
                        'meta_title' => 'Men\'s Hooded Sweatshirt',
                        'meta_description' => 'Premium heavyweight fleece hoodie with kangaroo pocket and adjustable hood. Ribbed cuffs for a snug, comfortable fit.',
                    ],
                ],
            ],
        ],

        // 5. Women's Floral Summer Dress (Variable)
        'womens-floral-summer-dress' => [
            'type' => 'variable',
            'brand' => 'zara',
            'categories' => ['womens-fashion', 'womens-dresses'],
            'attributes' => [
                ['code' => 'gender', 'value' => 'Women'],
                ['code' => 'material', 'value' => 'Rayon'],
                ['code' => 'fit', 'value' => 'Relaxed'],
                ['code' => 'closure', 'value' => 'Pull-On'],
            ],
            'shipping' => [
                'requires_shipping' => true,
                'weight' => '0.30',
                'weight_unit' => 'kg',
                'package_length' => '32.00',
                'package_width' => '24.00',
                'package_height' => '3.00',
                'dimension_unit' => 'cm',
            ],
            'variants' => [
                ['sku' => 'WFSD-FL1-XS', 'barcode' => '8901234560059', 'price' => 49.99, 'is_default' => true, 'option_values' => ['color' => 'pink', 'size' => 'xs']],
                ['sku' => 'WFSD-FL1-S', 'price' => 49.99, 'is_default' => false, 'option_values' => ['color' => 'pink', 'size' => 's']],
                ['sku' => 'WFSD-FL1-M', 'price' => 49.99, 'is_default' => false, 'option_values' => ['color' => 'pink', 'size' => 'm']],
                ['sku' => 'WFSD-FL1-L', 'price' => 49.99, 'is_default' => false, 'option_values' => ['color' => 'pink', 'size' => 'l']],
                ['sku' => 'WFSD-FL2-S', 'price' => 49.99, 'is_default' => false, 'option_values' => ['color' => 'blue', 'size' => 's']],
                ['sku' => 'WFSD-FL2-M', 'price' => 49.99, 'is_default' => false, 'option_values' => ['color' => 'blue', 'size' => 'm']],
            ],
            'translations' => [
                [
                    'title' => 'Women\'s Floral Summer Dress',
                    'slug' => 'womens-floral-summer-dress',
                    'description' => 'Lightweight floral maxi dress with a flowy skirt and hidden side pockets. Perfect for warm days.',
                    'content' => '<p>Light and airy summer dress featuring a beautiful floral print. Flowing skirt and hidden pockets make it perfect for beach days or brunch dates.</p><ul><li>100% rayon</li><li>Flowy maxi skirt</li><li>Hidden side pockets</li><li>Hand wash recommended</li></ul>',
                    'seo' => [
                        'meta_title' => 'Women\'s Floral Summer Dress',
                        'meta_description' => 'Lightweight floral maxi dress with a flowy skirt and hidden side pockets. Perfect for warm days.',
                    ],
                ],
            ],
        ],

        // 6. Men's Knit Sneakers (Variable)
        'mens-knit-sneakers' => [
            'type' => 'variable',
            'brand' => 'converse',
            'categories' => ['shoes', 'sneakers'],
            'attributes' => [
                ['code' => 'gender', 'value' => 'Men'],
                ['code' => 'material', 'value' => 'Polyester'],
                ['code' => 'closure', 'value' => 'Lace-Up'],
                ['code' => 'sole', 'value' => 'Rubber'],
                ['code' => 'insole', 'value' => 'Memory Foam'],
                ['code' => 'heel_height', 'value' => 1],
            ],
            'shipping' => [
                'requires_shipping' => true,
                'weight' => '0.90',
                'weight_unit' => 'kg',
                'package_length' => '33.00',
                'package_width' => '21.00',
                'package_height' => '12.00',
                'dimension_unit' => 'cm',
            ],
            'variants' => [
                ['sku' => 'MKS-WHT-7', 'barcode' => '8901234560066', 'price' => 119.99, 'is_default' => true, 'option_values' => ['color' => 'white', 'size' => 'shoe-7']],
                ['sku' => 'MKS-WHT-8', 'price' => 119.99, 'is_default' => false, 'option_values' => ['color' => 'white', 'size' => 'shoe-8']],
                ['sku' => 'MKS-WHT-9', 'price' => 119.99, 'is_default' => false, 'option_values' => ['color' => 'white', 'size' => 'shoe-9']],
                ['sku' => 'MKS-WHT-10', 'price' => 119.99, 'is_default' => false, 'option_values' => ['color' => 'white', 'size' => 'shoe-10']],
                ['sku' => 'MKS-WHT-11', 'price' => 119.99, 'is_default' => false, 'option_values' => ['color' => 'white', 'size' => 'shoe-11']],
                ['sku' => 'MKS-MNT-8', 'price' => 119.99, 'is_default' => false, 'option_values' => ['color' => 'teal', 'size' => 'shoe-8']],
                ['sku' => 'MKS-MNT-9', 'price' => 119.99, 'is_default' => false, 'option_values' => ['color' => 'teal', 'size' => 'shoe-9']],
                ['sku' => 'MKS-MNT-10', 'price' => 119.99, 'is_default' => false, 'option_values' => ['color' => 'teal', 'size' => 'shoe-10']],
            ],
            'translations' => [
                [
                    'title' => 'Men\'s Knit Sneakers',
                    'slug' => 'mens-knit-sneakers',
                    'description' => 'Lightweight knit sneakers with a breathable upper, memory foam insole and durable rubber sole. Classic style meets all-day comfort.',
                    'content' => '<p>Lightweight knit sneakers that combine classic style with modern comfort. Breathable knit upper and cushioned outsole for all-day wear.</p><ul><li>Flexible knit upper</li><li>Breathable textile lining</li><li>Memory foam insole</li><li>Rubber cupsole construction</li><li>Includes extra set of laces</li></ul>',
                    'seo' => [
                        'meta_title' => 'Men\'s Knit Sneakers',
                        'meta_description' => 'Lightweight knit sneakers with a breathable upper, memory foam insole and durable rubber sole. Classic style meets all-day comfort.',
                    ],
                ],
            ],
        ],

        // 7. Unisex Baseball Cap (Simple)
        'unisex-baseball-cap' => [
            'type' => 'simple',
            'brand' => 'the-north-face',
            'categories' => ['accessories', 'hats-caps'],
            'attributes' => [
                ['code' => 'gender', 'value' => 'Unisex'],
                ['code' => 'material', 'value' => 'Cotton'],
                ['code' => 'fit', 'value' => 'One Size'],
                ['code' => 'closure', 'value' => 'Snapback'],
            ],
            'variants' => [
                ['sku' => 'UBC-BLK-OS', 'barcode' => '8901234560073', 'price' => 34.99, 'is_default' => true, 'option_values' => []],
            ],
            'translations' => [
                [
                    'title' => 'Unisex Two-Tone Trucker Cap',
                    'slug' => 'unisex-baseball-cap',
                    'description' => 'Classic two-tone trucker cap with structured cotton front, breathable mesh back, adjustable snapback and pre-curved visor.',
                    'content' => '<p>Classic two-tone trucker cap with a structured front panel and breathable mesh back. Adjustable snapback closure and pre-curved visor for everyday wear.</p><ul><li>Cotton front panels with polyester mesh back</li><li>Adjustable snapback closure</li><li>Pre-curved visor</li><li>One size fits most</li></ul>',
                    'seo' => [
                        'meta_title' => 'Unisex Two-Tone Trucker Cap',
                        'meta_description' => 'Classic two-tone trucker cap with structured cotton front, breathable mesh back, adjustable snapback and pre-curved visor.',
                    ],
                ],
            ],
        ],

        // 8. Women's Ankle Boots (Variable)
        'womens-ankle-boots' => [
            'type' => 'variable',
            'brand' => 'dr-martens',
            'categories' => ['shoes', 'boots'],
            'attributes' => [
                ['code' => 'gender', 'value' => 'Women'],
                ['code' => 'material', 'value' => 'Leather'],
                ['code' => 'closure', 'value' => 'Lace-Up'],
                ['code' => 'sole', 'value' => 'Rubber'],
                ['code' => 'insole', 'value' => 'Cushioned'],
                ['code' => 'heel_height', 'value' => 0],
            ],
            'shipping' => [
                'requires_shipping' => true,
                'weight' => '1.00',
                'weight_unit' => 'kg',
                'package_length' => '33.00',
                'package_width' => '21.00',
                'package_height' => '13.00',
                'dimension_unit' => 'cm',
            ],
            'variants' => [
                ['sku' => 'WAB-BLK-6', 'barcode' => '8901234560080', 'price' => 149.99, 'is_default' => true, 'option_values' => ['color' => 'black', 'size' => 'shoe-6', 'material' => 'leather']],
                ['sku' => 'WAB-BLK-7', 'price' => 149.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'shoe-7', 'material' => 'leather']],
                ['sku' => 'WAB-BLK-8', 'price' => 149.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'shoe-8', 'material' => 'leather']],
                ['sku' => 'WAB-BLK-9', 'price' => 149.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'shoe-9', 'material' => 'leather']],
                ['sku' => 'WAB-TAN-7', 'price' => 149.99, 'is_default' => false, 'option_values' => ['color' => 'tan', 'size' => 'shoe-7', 'material' => 'leather']],
                ['sku' => 'WAB-TAN-8', 'price' => 149.99, 'is_default' => false, 'option_values' => ['color' => 'tan', 'size' => 'shoe-8', 'material' => 'leather']],
                ['sku' => 'WAB-BLK-7-VL', 'price' => 119.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'shoe-7', 'material' => 'vegan-leather']],
                ['sku' => 'WAB-BLK-8-VL', 'price' => 119.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'shoe-8', 'material' => 'vegan-leather']],
                ['sku' => 'WAB-BLK-9-VL', 'price' => 119.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'shoe-9', 'material' => 'vegan-leather']],
            ],
            'translations' => [
                [
                    'title' => 'Women\'s Ankle Boots',
                    'slug' => 'womens-ankle-boots',
                    'description' => 'Flat lace-up leather ankle boots with chunky lug sole, side zipper and cushioned insole. Comfortable for all-day wear.',
                    'content' => '<p>Chic flat leather ankle boots with lace-up front and side zipper for easy on/off. Chunky rubber lug sole and cushioned insole for comfort. Versatile enough for office or weekend wear.</p><ul><li>Genuine leather upper</li><li>Lace-up front with side zipper</li><li>Chunky rubber lug sole</li><li>Padded footbed</li></ul>',
                    'seo' => [
                        'meta_title' => 'Women\'s Ankle Boots',
                        'meta_description' => 'Flat lace-up leather ankle boots with chunky lug sole, side zipper and cushioned insole. Comfortable for all-day wear.',
                    ],
                ],
            ],
        ],

        // 9. Leather Belt (Variable)
        'leather-belt' => [
            'type' => 'variable',
            'brand' => 'levis',
            'categories' => ['accessories', 'belts'],
            'attributes' => [
                ['code' => 'gender', 'value' => 'Men'],
                ['code' => 'material', 'value' => 'Leather'],
                ['code' => 'closure', 'value' => 'Buckle'],
            ],
            'shipping' => [
                'requires_shipping' => true,
                'weight' => '0.15',
                'weight_unit' => 'kg',
                'package_length' => '30.00',
                'package_width' => '10.00',
                'package_height' => '3.00',
                'dimension_unit' => 'cm',
            ],
            'variants' => [
                ['sku' => 'LB-BLK-30', 'barcode' => '8901234560097', 'price' => 39.99, 'is_default' => true, 'option_values' => ['color' => 'black', 'size' => 'waist-30']],
                ['sku' => 'LB-BLK-32', 'price' => 39.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'waist-32']],
                ['sku' => 'LB-BLK-34', 'price' => 39.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'waist-34']],
                ['sku' => 'LB-BLK-36', 'price' => 39.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'waist-36']],
                ['sku' => 'LB-BRN-32', 'price' => 39.99, 'is_default' => false, 'option_values' => ['color' => 'brown', 'size' => 'waist-32']],
                ['sku' => 'LB-BRN-34', 'price' => 39.99, 'is_default' => false, 'option_values' => ['color' => 'brown', 'size' => 'waist-34']],
            ],
            'translations' => [
                [
                    'title' => 'Leather Belt',
                    'slug' => 'leather-belt',
                    'description' => 'Genuine leather belt with polished brass buckle. Durable and classic design for everyday wear.',
                    'content' => '<p>Genuine leather belt with classic pin buckle. Available in multiple sizes and colors. Durable construction with reinforced stitching.</p><ul><li>100% genuine leather</li><li>Polished brass buckle</li><li>5 holes for adjustability</li><li>Strap width: 1.25 inches</li><li>Spot clean only</li></ul>',
                    'seo' => [
                        'meta_title' => 'Leather Belt',
                        'meta_description' => 'Genuine leather belt with polished brass buckle. Durable and classic design for everyday wear.',
                    ],
                ],
            ],
        ],

        // 10. Women's Crossbody Bag (Simple)
        'womens-crossbody-bag' => [
            'type' => 'simple',
            'brand' => 'michael-kors',
            'categories' => ['bags-luggage', 'handbags-totes'],
            'attributes' => [
                ['code' => 'gender', 'value' => 'Women'],
                ['code' => 'material', 'value' => 'Vegan Leather'],
                ['code' => 'closure', 'value' => 'Zip'],
            ],
            'shipping' => [
                'requires_shipping' => true,
                'weight' => '0.40',
                'weight_unit' => 'kg',
                'package_length' => '28.00',
                'package_width' => '20.00',
                'package_height' => '8.00',
                'dimension_unit' => 'cm',
            ],
            'variants' => [
                ['sku' => 'WCB-BLK-OS', 'barcode' => '8901234560103', 'price' => 69.99, 'is_default' => true, 'option_values' => []],
            ],
            'translations' => [
                [
                    'title' => 'Women\'s Crossbody Bag',
                    'slug' => 'womens-crossbody-bag',
                    'description' => 'Vegan leather crossbody bag with adjustable strap and multiple compartments. Compact yet spacious for daily essentials.',
                    'content' => '<p>Stylish vegan leather crossbody bag perfect for daily essentials. Adjustable strap and multiple compartments for organization.</p><ul><li>Vegan leather exterior</li><li>Polyester lining</li><li>Adjustable strap (20-25 inches)</li><li>Main zip compartment + front pocket</li><li>Interior card slots</li></ul>',
                    'seo' => [
                        'meta_title' => 'Women\'s Crossbody Bag',
                        'meta_description' => 'Vegan leather crossbody bag with adjustable strap and multiple compartments. Compact yet spacious for daily essentials.',
                    ],
                ],
            ],
        ],

        // 11. Unisex Polarized Sunglasses (Simple)
        'unisex-polarized-sunglasses' => [
            'type' => 'simple',
            'brand' => 'ray-ban',
            'categories' => ['accessories', 'sunglasses'],
            'attributes' => [
                ['code' => 'gender', 'value' => 'Unisex'],
                ['code' => 'material', 'value' => 'Polycarbonate'],
            ],
            'shipping' => [
                'requires_shipping' => true,
                'weight' => '0.10',
                'weight_unit' => 'kg',
                'package_length' => '18.00',
                'package_width' => '10.00',
                'package_height' => '5.00',
                'dimension_unit' => 'cm',
            ],
            'variants' => [
                ['sku' => 'UPS-BLK-OS', 'barcode' => '8901234560110', 'price' => 44.99, 'is_default' => true, 'option_values' => []],
            ],
            'translations' => [
                [
                    'title' => 'Unisex Polarized Sunglasses',
                    'slug' => 'unisex-polarized-sunglasses',
                    'description' => 'Polarized wayfarer sunglasses with UV400 protection. Lightweight frame with spring hinges for all-day comfort.',
                    'content' => '<p>Classic wayfarer sunglasses with polarized lenses for UV400 protection. Lightweight frame suitable for all face shapes.</p><ul><li>Polycarbonate polarized lenses</li><li>UV400 protection</li><li>TR90 lightweight frame</li><li>Includes microfiber pouch</li><li>Spring hinges for flexibility</li></ul>',
                    'seo' => [
                        'meta_title' => 'Unisex Polarized Sunglasses',
                        'meta_description' => 'Polarized wayfarer sunglasses with UV400 protection. Lightweight frame with spring hinges for all-day comfort.',
                    ],
                ],
            ],
        ],

        // 12. Men's Running Shoes (Variable)
        'mens-running-shoes' => [
            'type' => 'variable',
            'brand' => 'puma',
            'categories' => ['shoes', 'sports-shoes', 'sportswear-activewear'],
            'attributes' => [
                ['code' => 'gender', 'value' => 'Men'],
                ['code' => 'material', 'value' => 'Engineered Mesh'],
                ['code' => 'closure', 'value' => 'Lace-Up'],
                ['code' => 'sole', 'value' => 'EVA Foam'],
                ['code' => 'insole', 'value' => 'Removable'],
                ['code' => 'heel_height', 'value' => 0.8],
                ['code' => 'breathable', 'value' => true],
            ],
            'shipping' => [
                'requires_shipping' => true,
                'weight' => '0.85',
                'weight_unit' => 'kg',
                'package_length' => '33.00',
                'package_width' => '21.00',
                'package_height' => '12.00',
                'dimension_unit' => 'cm',
            ],
            'variants' => [
                ['sku' => 'MRS-BLK-8', 'barcode' => '8901234560127', 'price' => 159.99, 'is_default' => true, 'option_values' => ['color' => 'black', 'size' => 'shoe-8']],
                ['sku' => 'MRS-BLK-9', 'price' => 159.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'shoe-9']],
                ['sku' => 'MRS-BLK-10', 'price' => 159.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'shoe-10']],
                ['sku' => 'MRS-BLK-11', 'price' => 159.99, 'is_default' => false, 'option_values' => ['color' => 'black', 'size' => 'shoe-11']],
                ['sku' => 'MRS-BLU-9', 'price' => 159.99, 'is_default' => false, 'option_values' => ['color' => 'blue', 'size' => 'shoe-9']],
                ['sku' => 'MRS-BLU-10', 'price' => 159.99, 'is_default' => false, 'option_values' => ['color' => 'blue', 'size' => 'shoe-10']],
            ],
            'translations' => [
                [
                    'title' => 'Men\'s Running Shoes',
                    'slug' => 'mens-running-shoes',
                    'description' => 'Breathable mesh running shoes with responsive cushioning. Designed for neutral pronation and daily training comfort.',
                    'content' => '<p>Performance running shoes with responsive cushioning and breathable mesh upper. Designed for neutral pronation and daily training.</p><ul><li>Engineered mesh upper</li><li>Responsive EVA foam midsole</li><li>Rubber outsole with grip pattern</li><li>Removable foam insole</li><li>Reflective accents for night runs</li></ul>',
                    'seo' => [
                        'meta_title' => 'Men\'s Running Shoes',
                        'meta_description' => 'Breathable mesh running shoes with responsive cushioning. Designed for neutral pronation and daily training comfort.',
                    ],
                ],
            ],
        ],
    ],
];
