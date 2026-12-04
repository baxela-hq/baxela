<?php

return [
    'product_comment' => [
        'body' => 'کیفیت محصول عالی است و ظاهر آن دقیقاً مانند تصاویر است. از خریدم بسیار راضی هستم!',
    ],
    'categories' => [
        'mens-fashion' => [
            'translations' => [
                ['title' => 'مد و پوشاک مردانه', 'slug' => 'mens-fashion'],
            ],
            'children' => [
                'mens-t-shirts-tanks' => ['translations' => [['title' => 'تی‌شرت و تاپ مردانه', 'slug' => 'mens-t-shirts-tanks']]],
                'mens-shirts' => ['translations' => [['title' => 'پیراهن مردانه', 'slug' => 'mens-shirts']]],
                'mens-hoodies-sweatshirts' => ['translations' => [['title' => 'هودی و سویشرت مردانه', 'slug' => 'mens-hoodies-sweatshirts']]],
                'mens-jeans' => ['translations' => [['title' => 'شلوار جین مردانه', 'slug' => 'mens-jeans']]],
                'mens-trousers-chinos' => ['translations' => [['title' => 'شلوار و چینو مردانه', 'slug' => 'mens-trousers-chinos']]],
                'mens-shorts' => ['translations' => [['title' => 'شلوارک مردانه', 'slug' => 'mens-shorts']]],
                'mens-suits-blazers' => ['translations' => [['title' => 'کت‌وشلوار و بلیزر مردانه', 'slug' => 'mens-suits-blazers']]],
                'mens-underwear-socks' => ['translations' => [['title' => 'لباس زیر و جوراب مردانه', 'slug' => 'mens-underwear-socks']]],
                'mens-sleepwear' => ['translations' => [['title' => 'لباس خواب مردانه', 'slug' => 'mens-sleepwear']]],
            ],
        ],

        'womens-fashion' => [
            'translations' => [
                ['title' => 'مد و پوشاک زنانه', 'slug' => 'womens-fashion'],
            ],
            'children' => [
                'womens-tops-blouses' => ['translations' => [['title' => 'تاپ و بلوز زنانه', 'slug' => 'womens-tops-blouses']]],
                'womens-dresses' => ['translations' => [['title' => 'پیراهن زنانه', 'slug' => 'womens-dresses']]],
                'womens-jumpsuits-rompers' => ['translations' => [['title' => 'جامپ‌سوت و رومپر زنانه', 'slug' => 'womens-jumpsuits-rompers']]],
                'womens-skirts' => ['translations' => [['title' => 'دامن آقایان', 'slug' => 'womens-skirts']]],
                'womens-jeans-pants' => ['translations' => [['title' => 'شلوار جین و شلوار زنانه', 'slug' => 'womens-jeans-pants']]],
                'womens-leggings' => ['translations' => [['title' => 'لگینگ زنانه', 'slug' => 'womens-leggings']]],
                'womens-lingerie-sleepwear' => ['translations' => [['title' => 'لباس زیر و لباس خواب زنانه', 'slug' => 'womens-lingerie-sleepwear']]],
                'womens-cardigans-sweaters' => ['translations' => [['title' => 'کاردیگان و پلیور زنانه', 'slug' => 'womens-cardigans-sweaters']]],
                'womens-swimwear' => ['translations' => [['title' => 'لباس شنا زنانه', 'slug' => 'womens-swimwear']]],
            ],
        ],

        'kids-baby' => [
            'translations' => [
                ['title' => 'کودک و نوزاد', 'slug' => 'kids-baby'],
            ],
            'children' => [
                'baby-0-24-months' => ['translations' => [['title' => 'نوزاد (۰ تا ۲۴ ماه)', 'slug' => 'baby-0-24-months']]],
                'toddler-2-4-years' => ['translations' => [['title' => 'نوپا (۲ تا ۴ سال)', 'slug' => 'toddler-2-4-years']]],
                'kids-5-12-years' => ['translations' => [['title' => 'کودک (۵ تا ۱۲ سال)', 'slug' => 'kids-5-12-years']]],
                'school-uniforms' => ['translations' => [['title' => 'لباس فرم مدرسه', 'slug' => 'school-uniforms']]],
                'kids-shoes' => ['translations' => [['title' => 'کفش کودک', 'slug' => 'kids-shoes']]],
                'kids-accessories' => ['translations' => [['title' => 'اکسسوری کودک', 'slug' => 'kids-accessories']]],
            ],
        ],

        'shoes' => [
            'translations' => [
                ['title' => 'کفش', 'slug' => 'shoes'],
            ],
            'children' => [
                'sneakers' => ['translations' => [['title' => 'کتانی', 'slug' => 'sneakers']]],
                'loafers-oxfords' => ['translations' => [['title' => 'لافر و آکسفورد', 'slug' => 'loafers-oxfords']]],
                'sandals-flipflops' => ['translations' => [['title' => 'صندل و دمپایی انگشتی', 'slug' => 'sandals-flipflops']]],
                'boots' => ['translations' => [['title' => 'چکمه و بوت', 'slug' => 'boots']]],
                'heels' => ['translations' => [['title' => 'کفش پاشنه‌بلند', 'slug' => 'heels']]],
                'sports-shoes' => ['translations' => [['title' => 'کفش ورزشی', 'slug' => 'sports-shoes']]],
                'slippers' => ['translations' => [['title' => 'دمپایی', 'slug' => 'slippers']]],
                'formal-shoes' => ['translations' => [['title' => 'کفش رسمی', 'slug' => 'formal-shoes']]],
            ],
        ],

        'bags-luggage' => [
            'translations' => [
                ['title' => 'کیف و چمدان', 'slug' => 'bags-luggage'],
            ],
            'children' => [
                'backpacks' => ['translations' => [['title' => 'کوله‌پشتی', 'slug' => 'backpacks']]],
                'handbags-totes' => ['translations' => [['title' => 'کیف دستی و توتبگ', 'slug' => 'handbags-totes']]],
                'wallets-cardholders' => ['translations' => [['title' => 'کیف پول و جای کارت', 'slug' => 'wallets-cardholders']]],
                'gym-bags' => ['translations' => [['title' => 'کیف باشگاه', 'slug' => 'gym-bags']]],
                'travel-luggage' => ['translations' => [['title' => 'چمدان مسافرتی', 'slug' => 'travel-luggage']]],
                'laptop-bags' => ['translations' => [['title' => 'کیف لپ‌تاپ', 'slug' => 'laptop-bags']]],
                'crossbody-bags' => ['translations' => [['title' => 'کیف دوشی', 'slug' => 'crossbody-bags']]],
            ],
        ],

        'accessories' => [
            'translations' => [
                ['title' => 'اکسسوری', 'slug' => 'accessories'],
            ],
            'children' => [
                'watches' => ['translations' => [['title' => 'ساعت', 'slug' => 'watches']]],
                'sunglasses' => ['translations' => [['title' => 'عینک آفتابی', 'slug' => 'sunglasses']]],
                'belts' => ['translations' => [['title' => 'کمربند', 'slug' => 'belts']]],
                'hats-caps' => ['translations' => [['title' => 'کلاه', 'slug' => 'hats-caps']]],
                'scarves-gloves' => ['translations' => [['title' => 'شال و دستکش', 'slug' => 'scarves-gloves']]],
                'jewelry' => ['translations' => [['title' => 'زیورآلات', 'slug' => 'jewelry']]],
                'phone-cases' => ['translations' => [['title' => 'قاب موبایل', 'slug' => 'phone-cases']]],
                'ties-bowties' => ['translations' => [['title' => 'کراوات و پاپیون', 'slug' => 'ties-bowties']]],
            ],
        ],

        'sportswear-activewear' => [
            'translations' => [
                ['title' => 'پوشاک ورزشی', 'slug' => 'sportswear-activewear'],
            ],
            'children' => [
                'sports-tops-tanks' => ['translations' => [['title' => 'تاپ ورزشی', 'slug' => 'sports-tops-tanks']]],
                'active-leggings-shorts' => ['translations' => [['title' => 'لگینگ و شلوارک ورزشی', 'slug' => 'active-leggings-shorts']]],
                'tracksuits' => ['translations' => [['title' => 'ست ورزشی', 'slug' => 'tracksuits']]],
                'sports-bras' => ['translations' => [['title' => 'سوتین ورزشی', 'slug' => 'sports-bras']]],
                'yoga-pants' => ['translations' => [['title' => 'شلوار یوگا', 'slug' => 'yoga-pants']]],
                'running-gear' => ['translations' => [['title' => 'لوازم دویدن', 'slug' => 'running-gear']]],
                'active-swimwear' => ['translations' => [['title' => 'مایو ورزشی', 'slug' => 'active-swimwear']]],
            ],
        ],

        'traditional-cultural-wear' => [
            'translations' => [
                ['title' => 'پوشاک سنتی و فرهنگی', 'slug' => 'traditional-cultural-wear'],
            ],
            'children' => [
                'kurtas-sherwanis' => ['translations' => [['title' => 'کورتا و شیروانی', 'slug' => 'kurtas-sherwanis']]],
                'sarees-lehengas' => ['translations' => [['title' => 'ساری و لِهنگا', 'slug' => 'sarees-lehengas']]],
                'kimonos-yukatas' => ['translations' => [['title' => 'کیمونو و یوکاتا', 'slug' => 'kimonos-yukatas']]],
                'abayas-thobes' => ['translations' => [['title' => 'عبایا و توب', 'slug' => 'abayas-thobes']]],
                'dashikis-kaftans' => ['translations' => [['title' => 'داشیکی و کافتان', 'slug' => 'dashikis-kaftans']]],
            ],
        ],

        'electronics' => [
            'translations' => [
                ['title' => 'لوازم الکترونیکی', 'slug' => 'electronics'],
            ],
            'children' => [
                'smartphones' => ['translations' => [['title' => 'گوشی هوشمند', 'slug' => 'smartphones']]],
                'laptops' => ['translations' => [['title' => 'لپ‌تاپ', 'slug' => 'laptops']]],
                'headphones' => ['translations' => [['title' => 'هدفون و هدست', 'slug' => 'headphones']]],
                'smartwatches' => ['translations' => [['title' => 'ساعت هوشمند', 'slug' => 'smartwatches']]],
                'tablets' => ['translations' => [['title' => 'تبلت', 'slug' => 'tablets']]],
                'electronics-accessories' => ['translations' => [['title' => 'لوازم جانبی', 'slug' => 'electronics-accessories']]],
            ],
        ],

        'home-living' => [
            'translations' => [
                ['title' => 'خانه و دکوراسیون', 'slug' => 'home-living'],
            ],
            'children' => [
                'home-decor' => ['translations' => [['title' => 'دکوراسیون منزل', 'slug' => 'home-decor']]],
                'bedding' => ['translations' => [['title' => 'لوازم خواب', 'slug' => 'bedding']]],
                'bathroom' => ['translations' => [['title' => 'حمام', 'slug' => 'bathroom']]],
                'kitchen' => ['translations' => [['title' => 'آشپزخانه', 'slug' => 'kitchen']]],
                'furniture' => ['translations' => [['title' => 'مبلمان', 'slug' => 'furniture']]],
                'lighting' => ['translations' => [['title' => 'روشنایی', 'slug' => 'lighting']]],
            ],
        ],
    ],
    'options' => [
        'size' => [
            'translations' => [
                ['title' => 'سایز', 'slug' => 'size'],
            ],
            'values' => [
                'xs' => ['translations' => [['title' => 'XS', 'slug' => 'xs']]],
                's' => ['translations' => [['title' => 'S', 'slug' => 's']]],
                'm' => ['translations' => [['title' => 'M', 'slug' => 'm']]],
                'l' => ['translations' => [['title' => 'L', 'slug' => 'l']]],
                'xl' => ['translations' => [['title' => 'XL', 'slug' => 'xl']]],
                '2xl' => ['translations' => [['title' => '2XL', 'slug' => '2xl']]],
                '4t' => ['translations' => [['title' => '4T', 'slug' => '4t']]],
                '5' => ['translations' => [['title' => '۵', 'slug' => '5']]],
                '6' => ['translations' => [['title' => '۶', 'slug' => '6']]],
                '7' => ['translations' => [['title' => '۷', 'slug' => '7']]],
                'shoe-6' => ['translations' => [['title' => 'سایز کفش ۶', 'slug' => 'shoe-6']]],
                'shoe-7' => ['translations' => [['title' => 'سایز کفش ۷', 'slug' => 'shoe-7']]],
                'shoe-8' => ['translations' => [['title' => 'سایز کفش ۸', 'slug' => 'shoe-8']]],
                'shoe-9' => ['translations' => [['title' => 'سایز کفش ۹', 'slug' => 'shoe-9']]],
                'shoe-10' => ['translations' => [['title' => 'سایز کفش ۱۰', 'slug' => 'shoe-10']]],
                'shoe-11' => ['translations' => [['title' => 'سایز کفش ۱۱', 'slug' => 'shoe-11']]],
                'waist-30' => ['translations' => [['title' => 'دور کمر ۳۰', 'slug' => 'waist-30']]],
                'waist-32' => ['translations' => [['title' => 'دور کمر ۳۲', 'slug' => 'waist-32']]],
                'waist-34' => ['translations' => [['title' => 'دور کمر ۳۴', 'slug' => 'waist-34']]],
                'waist-36' => ['translations' => [['title' => 'دور کمر ۳۶', 'slug' => 'waist-36']]],
                'one-size' => ['translations' => [['title' => 'سایز یکتا', 'slug' => 'one-size']]],
            ],
        ],
        'color' => [
            'translations' => [
                ['title' => 'رنگ', 'slug' => 'color'],
            ],
            'values' => [
                'black' => ['translations' => [['title' => 'مشکی', 'slug' => 'black']]],
                'white' => ['translations' => [['title' => 'سفید', 'slug' => 'white']]],
                'navy-blue' => ['translations' => [['title' => 'سرمه‌ای', 'slug' => 'navy-blue']]],
                'charcoal' => ['translations' => [['title' => 'زغالی', 'slug' => 'charcoal']]],
                'gray' => ['translations' => [['title' => 'خاکستری', 'slug' => 'gray']]],
                'tan' => ['translations' => [['title' => 'بژ', 'slug' => 'tan']]],
                'brown' => ['translations' => [['title' => 'قهوه‌ای', 'slug' => 'brown']]],
                'red' => ['translations' => [['title' => 'قرمز', 'slug' => 'red']]],
                'blue' => ['translations' => [['title' => 'آبی', 'slug' => 'blue']]],
                'green' => ['translations' => [['title' => 'سبز', 'slug' => 'green']]],
                'burgundy' => ['translations' => [['title' => 'شرابی', 'slug' => 'burgundy']]],
                'camel' => ['translations' => [['title' => 'کرم', 'slug' => 'camel']]],
                'ivory' => ['translations' => [['title' => 'عاجی', 'slug' => 'ivory']]],
                'light-blue' => ['translations' => [['title' => 'آبی روشن', 'slug' => 'light-blue']]],
                'pink' => ['translations' => [['title' => 'صورتی', 'slug' => 'pink']]],
                'purple' => ['translations' => [['title' => 'بنفش', 'slug' => 'purple']]],
                'olive' => ['translations' => [['title' => 'زیتونی', 'slug' => 'olive']]],
                'coral' => ['translations' => [['title' => 'مرجانی', 'slug' => 'coral']]],
                'teal' => ['translations' => [['title' => 'فیروزه‌ای', 'slug' => 'teal']]],
                'mustard' => ['translations' => [['title' => 'خردلی', 'slug' => 'mustard']]],
            ],
        ],
        'material' => [
            'translations' => [
                ['title' => 'جنس', 'slug' => 'material'],
            ],
            'values' => [
                'cotton' => ['translations' => [['title' => 'پنبه', 'slug' => 'cotton']]],
                'polyester' => ['translations' => [['title' => 'پلی‌استر', 'slug' => 'polyester']]],
                'wool' => ['translations' => [['title' => 'پشم', 'slug' => 'wool']]],
                'cashmere' => ['translations' => [['title' => 'کشمیر', 'slug' => 'cashmere']]],
                'silk' => ['translations' => [['title' => 'ابریشم', 'slug' => 'silk']]],
                'leather' => ['translations' => [['title' => 'چرم', 'slug' => 'leather']]],
                'vegan-leather' => ['translations' => [['title' => 'چرم مصنوعی', 'slug' => 'vegan-leather']]],
                'denim' => ['translations' => [['title' => 'دنیم', 'slug' => 'denim']]],
                'linen' => ['translations' => [['title' => 'کتان', 'slug' => 'linen']]],
                'rayon' => ['translations' => [['title' => 'ریون', 'slug' => 'rayon']]],
                'spandex' => ['translations' => [['title' => 'اسپندکس', 'slug' => 'spandex']]],
                'nylon' => ['translations' => [['title' => 'نایلون', 'slug' => 'nylon']]],
                'fleece' => ['translations' => [['title' => 'فلیس', 'slug' => 'fleece']]],
            ],
        ],
    ],
    'brands' => [
        'nike' => ['translations' => [['title' => 'نایک', 'slug' => 'nike', 'description' => 'کفش و پوشاک ورزشی — تازه‌ترین‌های دنیای ورزش.']]],
        'adidas' => ['translations' => [['title' => 'آدیداس', 'slug' => 'adidas', 'description' => 'پوشاک ورزشی با سه خط معروف.']]],
        'levis' => ['translations' => [['title' => 'لِوایز', 'slug' => 'levis', 'description' => 'مخترع شلوار جین از سال ۱۸۷۳.']]],
        'the-north-face' => ['translations' => [['title' => 'نورث فیس', 'slug' => 'the-north-face', 'description' => 'تجهیزات و پوشاک کوهنوردی و طبیعت‌گردی.']]],
        'zara' => ['translations' => [['title' => 'زارا', 'slug' => 'zara', 'description' => 'مدهای سریع از اسپانیا.']]],
        'converse' => ['translations' => [['title' => 'کانورس', 'slug' => 'converse', 'description' => 'خانه کتانی‌های افسانه‌ای چاک تیلور.']]],
        'dr-martens' => ['translations' => [['title' => 'دکتر مارتینز', 'slug' => 'dr-martens', 'description' => 'بوت‌های شاخص از سال ۱۹۶۰.']]],
        'michael-kors' => ['translations' => [['title' => 'مایکل کورس', 'slug' => 'michael-kors', 'description' => 'کیف و اکسسوری لوکس آمریکایی.']]],
        'ray-ban' => ['translations' => [['title' => 'ری‌بن', 'slug' => 'ray-ban', 'description' => 'عینک‌های آفتابی بی‌زمان.']]],
        'puma' => ['translations' => [['title' => 'پوما', 'slug' => 'puma', 'description' => 'پوشاک و کفش ورزشی.']]],
    ],
    'attribute_groups' => [
        'General' => [
            'translations' => [
                ['title' => 'عمومی'],
            ],
            'attributes' => [
                'gender' => [
                    'values' => [
                        'Men' => ['translations' => [['title' => 'مردانه']]],
                        'Women' => ['translations' => [['title' => 'زنانه']]],
                        'Unisex' => ['translations' => [['title' => 'یونیسکس']]],
                    ],
                    'translations' => [
                        ['title' => 'جنسیت'],
                    ],
                ],
            ],
        ],
        'Specifications' => [
            'translations' => [
                ['title' => 'مشخصات فنی'],
            ],
            'attributes' => [
                'material' => [
                    'values' => [
                        'Cotton' => ['translations' => [['title' => 'پنبه']]],
                        'Cotton-Polyester Fleece' => ['translations' => [['title' => 'فلیس پنبه-پلی‌استر']]],
                        'Polyester-Spandex' => ['translations' => [['title' => 'پلی‌استر-اسپندکس']]],
                        'Rayon' => ['translations' => [['title' => 'ریون']]],
                        'Denim' => ['translations' => [['title' => 'دنیم']]],
                        'Leather' => ['translations' => [['title' => 'چرم']]],
                        'Vegan Leather' => ['translations' => [['title' => 'چرم مصنوعی']]],
                        'Polycarbonate' => ['translations' => [['title' => 'پلی‌کربنات']]],
                        'Engineered Mesh' => ['translations' => [['title' => 'مش مهندسی‌شده']]],
                    ],
                    'translations' => [
                        ['title' => 'جنس'],
                    ],
                ],
                'water_resistant' => [
                    'translations' => [
                        ['title' => 'ضدآب'],
                    ],
                ],
                'breathable' => [
                    'translations' => [
                        ['title' => 'تنفس‌پذیر'],
                    ],
                ],
            ],
        ],
        'Fit & Style' => [
            'translations' => [
                ['title' => 'فرم و استایل'],
            ],
            'attributes' => [
                'fit' => [
                    'values' => [
                        'Slim' => ['translations' => [['title' => 'اسلیم']]],
                        'Regular' => ['translations' => [['title' => 'معمولی']]],
                        'Relaxed' => ['translations' => [['title' => 'راحت']]],
                        'High-Waist' => ['translations' => [['title' => 'کمر بلند']]],
                        'One Size' => ['translations' => [['title' => 'سایز یکتا']]],
                    ],
                    'translations' => [
                        ['title' => 'فرم'],
                    ],
                ],
                'closure' => [
                    'values' => [
                        'Pull-On' => ['translations' => [['title' => 'پوشیدنی']]],
                        'Button' => ['translations' => [['title' => 'دکمه‌ای']]],
                        'Zip' => ['translations' => [['title' => 'زیپی']]],
                        'Lace-Up' => ['translations' => [['title' => 'بنددار']]],
                        'Snapback' => ['translations' => [['title' => 'کلیپسی']]],
                        'Buckle' => ['translations' => [['title' => 'سگکی']]],
                    ],
                    'translations' => [
                        ['title' => 'نوع بست'],
                    ],
                ],
            ],
        ],
        'Footwear' => [
            'translations' => [
                ['title' => 'کفش'],
            ],
            'attributes' => [
                'sole' => [
                    'values' => [
                        'Rubber' => ['translations' => [['title' => 'لاستیکی']]],
                        'EVA Foam' => ['translations' => [['title' => 'فوم EVA']]],
                        'Block Heel' => ['translations' => [['title' => 'پاشنه بلوکی']]],
                    ],
                    'translations' => [
                        ['title' => 'زیره'],
                    ],
                ],
                'insole' => [
                    'values' => [
                        'Memory Foam' => ['translations' => [['title' => 'فوم حافظه']]],
                        'Cushioned' => ['translations' => [['title' => 'بالشتکی']]],
                        'Removable' => ['translations' => [['title' => 'جداشدنی']]],
                    ],
                    'translations' => [
                        ['title' => 'کفی'],
                    ],
                ],
                'heel_height' => [
                    'translations' => [
                        ['title' => 'ارتفاع پاشنه'],
                    ],
                ],
            ],
        ],
    ],
    'products' => [
        'mens-slim-fit-cotton-t-shirt' => [
            'translations' => [
                [
                    'title' => 'تی‌شرت نخی اسلیم مردانه',
                    'slug' => 'mens-slim-fit-cotton-t-shirt',
                    'description' => 'تی‌شرت نخی ممتاز با دوخت تقویت‌شده و فرم اسلیم. تنفس‌پذیر، بادوام و از قبل جمع‌شده برای تناسب عالی هر بار.',
                    'content' => '<p>این تی‌شرت نخی درجه‌یک راحتی و دوام فوق‌العاده‌ای ارائه می‌دهد. طراحی فرم اسلیم بدون محدود کردن حرکت، سیلوئتی مدرن ایجاد می‌کند. برای مهمانی‌های غیررسمی، لایه‌لایه شدن زیر کت یا پوشیدن به‌تنهایی عالی است.</p><ul><li>۱۰۰٪ پنبه رینگ‌اسپان نرم‌شده</li><li>وزن پارچه: ۱۸۰ گرم بر متر مربع</li><li>درزهای شانه تقویت‌شده</li><li>شست‌وشو با آب سرد ماشین‌لباسشویی، خشک‌کن با حرارت پایین</li><li>از قبل جمع‌شده برای کاهش آب‌رفتگی</li></ul>',
                    'seo' => [
                        'meta_title' => 'تی‌شرت نخی اسلیم مردانه',
                        'meta_description' => 'تی‌شرت نخی ممتاز با دوخت تقویت‌شده و فرم اسلیم. تنفس‌پذیر، بادوام و از قبل جمع‌شده برای تناسب عالی هر بار.',
                    ],
                ],
            ],
        ],

        'womens-high-waist-yoga-leggings' => [
            'translations' => [
                [
                    'title' => 'لگینگ یوگا کمر بلند زنانه',
                    'slug' => 'womens-high-waist-yoga-leggings',
                    'description' => 'لگینگ ابریشم‌نرم و ضدشفاف با پشتیبانی کمر بلند و جیب مخفی. عرق‌گیر و چهارجهته انعطاف‌پذیر برای حداکثر راحتی.',
                    'content' => '<p>لگینگ‌های نرم‌ابریشمی و ضدشفاف که برای حداکثر راحتی در یوگا، دویدن یا استراحت طراحی شده‌اند. نوار کمر بلند پشتیبانی ناحیه مرکزی بدن را فراهم کرده و در هر حرکتی سر جای خود می‌ماند.</p><ul><li>۸۲٪ پلی‌استر، ۱۸٪ اسپندکس</li><li>پارچه عرق‌گیر</li><li>تکنولوژی کشش در چهار جهت</li><li>جیب مخفی در نوار کمر</li><li>درزهای تخت برای جلوگیری از سایش</li></ul>',
                    'seo' => [
                        'meta_title' => 'لگینگ یوگا کمر بلند زنانه',
                        'meta_description' => 'لگینگ ابریشم‌نرم و ضدشفاف با پشتیبانی کمر بلند و جیب مخفی. عرق‌گیر و چهارجهته انعطاف‌پذیر برای حداکثر راحتی.',
                    ],
                ],
            ],
        ],

        'classic-denim-jacket' => [
            'translations' => [
                [
                    'title' => 'کاپشن جین کلاسیک',
                    'slug' => 'classic-denim-jacket',
                    'description' => 'کاپشن جین کلاسیک با ۱۰۰٪ پنبه و بست دکمه‌ای و جیب‌های سینه. قطعه ایده‌آل برای لایه‌لایه شدن در هر فصل.',
                    'content' => '<p>کاپشن جینی جاودانه که هیچ‌وقت از مد نمی‌افتد. ساخته‌شده از جین ۱۰۰٪ پنبه با بست جلوی دکمه‌ای و جیب‌های متعدد. برای لایه‌لایه شدن روی هودی یا تی‌شرت عالی است.</p><ul><li>جین ۱۰۰٪ پنبه</li><li>بست جلوی دکمه‌ای</li><li>جیب‌های چاک‌دار سینه با دکمه</li><li>بندهای جانبی قابل تنظیم</li><li>قابل شست‌وشو با ماشین‌لباسشویی</li></ul>',
                    'seo' => [
                        'meta_title' => 'کاپشن جین کلاسیک',
                        'meta_description' => 'کاپشن جین کلاسیک با ۱۰۰٪ پنبه و بست دکمه‌ای و جیب‌های سینه. قطعه ایده‌آل برای لایه‌لایه شدن در هر فصل.',
                    ],
                ],
            ],
        ],

        'mens-hooded-sweatshirt' => [
            'translations' => [
                [
                    'title' => 'هودی کلاه‌دار مردانه',
                    'slug' => 'mens-hooded-sweatshirt',
                    'description' => 'هودی فلیس سنگین و ممتاز با جیب کانگورویی و کلاه قابل تنظیم. مچ و لبه آجدار برای تناسب راحت و محکم.',
                    'content' => '<p>با این هودی فلیس درجه‌یک گرم و خوش‌استایل بمانید. دارای جیب جلو بزرگ، کلاه بنددار قابل تنظیم و مچ آجدار برای تناسب محکم.</p><ul><li>۸۰٪ پنبه، ۲۰٪ پلی‌استر فلیس</li><li>جیب کانگورویی</li><li>کلاه دولایه</li><li>لبه و مچ آجدار</li><li>پارچه سنگین برای هوای سرد</li></ul>',
                    'seo' => [
                        'meta_title' => 'هودی کلاه‌دار مردانه',
                        'meta_description' => 'هودی فلیس سنگین و ممتاز با جیب کانگورویی و کلاه قابل تنظیم. مچ و لبه آجدار برای تناسب راحت و محکم.',
                    ],
                ],
            ],
        ],

        'womens-floral-summer-dress' => [
            'translations' => [
                [
                    'title' => 'پیراهن گلدار تابستانی زنانه',
                    'slug' => 'womens-floral-summer-dress',
                    'description' => 'پیراهن ماکسی گلدار سبک با دامن روان و جیب‌های کناری مخفی. برای روزهای گرم عالی است.',
                    'content' => '<p>پیراهن تابستانی سبک و خوش‌تنفس با طرح گلدار زیبا. دامن روان و جیب‌های مخفی آن را برای روزهای ساحلی یا قرارهای ناهار عالی می‌کند.</p><ul><li>۱۰۰٪ ریون</li><li>دامن ماکسی روان</li><li>جیب‌های مخفی کناری</li><li>شست‌وشوی دستی توصیه می‌شود</li></ul>',
                    'seo' => [
                        'meta_title' => 'پیراهن گلدار تابستانی زنانه',
                        'meta_description' => 'پیراهن ماکسی گلدار سبک با دامن روان و جیب‌های کناری مخفی. برای روزهای گرم عالی است.',
                    ],
                ],
            ],
        ],

        'mens-knit-sneakers' => [
            'translations' => [
                [
                    'title' => 'کتانی بافت مردانه',
                    'slug' => 'mens-knit-sneakers',
                    'description' => 'کتانی بافتِ سبک با رویه تنفس‌پذیر، کفی فوم حافظه و زیره لاستیکی بادوام. استایل کلاسیک در کنار راحتی تمام‌روز.',
                    'content' => '<p>کتانی‌های بافتِ سبکی که استایل کلاسیک را با راحتی مدرن ترکیب می‌کنند. رویه بافتِ تنفس‌پذیر و زیره لاستیکی ضربه‌گیر برای استفاده تمام‌روز.</p><ul><li>رویه بافت انعطاف‌پذیر</li><li>آستر نساجی تنفس‌پذیر</li><li>کفی فوم حافظه</li><li>پاشنه و زیره یکپارچه لاستیکی</li><li>شامل یک جفت بند اضافی</li></ul>',
                    'seo' => [
                        'meta_title' => 'کتانی بافت مردانه',
                        'meta_description' => 'کتانی بافتِ سبک با رویه تنفس‌پذیر، کفی فوم حافظه و زیره لاستیکی بادوام. استایل کلاسیک در کنار راحتی تمام‌روز.',
                    ],
                ],
            ],
        ],

        'unisex-baseball-cap' => [
            'translations' => [
                [
                    'title' => 'کلاه دونرده کامیونیتی یونیسکس',
                    'slug' => 'unisex-baseball-cap',
                    'description' => 'کلاه کامیونیتی کلاسیک دونرده با بخش جلوی نخی ساختاریافته، مش تنفس‌پذیر پشت، بست اسنپ‌بک قابل تنظیم و لبه از پیش خمیده.',
                    'content' => '<p>کلاه کامیونیتی دونرده کلاسیک با پنل‌های جلویی ساختاریافته و مش تنفس‌پذیر پشت. بست اسنپ‌بک قابل تنظیم و لبه از پیش خمیده برای استفاده روزمره.</p><ul><li>پنل‌های جلویی نخی با مش پلی‌استر</li><li>بست اسنپ‌بک قابل تنظیم</li><li>لبه از پیش خمیده</li><li>یک سایز مناسب اکثر افراد</li></ul>',
                    'seo' => [
                        'meta_title' => 'کلاه دونرده کامیونیتی یونیسکس',
                        'meta_description' => 'کلاه کامیونیتی کلاسیک دونرده با بخش جلوی نخی ساختاریافته، مش تنفس‌پذیر پشت، بست اسنپ‌بک قابل تنظیم و لبه از پیش خمیده.',
                    ],
                ],
            ],
        ],

        'womens-ankle-boots' => [
            'translations' => [
                [
                    'title' => 'بوت نیمه‌ساق زنانه',
                    'slug' => 'womens-ankle-boots',
                    'description' => 'بوت نیمه‌ساق تخت چرم طبیعی با بند، زیره لاستیکی ضخیم، زیپ کناری و کفی بالشتکی. راحت برای استفاده تمام‌روز.',
                    'content' => '<p>بوت‌های نیمه‌ساق چرمی شیک تخت با بند جلو و زیپ کناری برای پوشیدن و درآوردن آسان. زیره لاستیکی ضخیم و کفی ضربه‌گیر برای راحتی. به‌اندازه کافی چندمنظوره برای محل کار یا آخر هفته.</p><ul><li>رویه چرم طبیعی</li><li>بند جلو با زیپ کناری</li><li>زیره لاستیکی ضخیم</li><li>کفی بالشتک‌دار</li></ul>',
                    'seo' => [
                        'meta_title' => 'بوت نیمه‌ساق زنانه',
                        'meta_description' => 'بوت نیمه‌ساق تخت چرم طبیعی با بند، زیره لاستیکی ضخیم، زیپ کناری و کفی بالشتکی. راحت برای استفاده تمام‌روز.',
                    ],
                ],
            ],
        ],

        'leather-belt' => [
            'translations' => [
                [
                    'title' => 'کمربند چرمی',
                    'slug' => 'leather-belt',
                    'description' => 'کمربند چرم طبیعی با سگک برنجی پرداخت‌شده. طرح بادوام و کلاسیک برای استفاده روزمره.',
                    'content' => '<p>کمربند چرم طبیعی با سگک کلاسیک. موجود در چندین سایز و رنگ. ساخت بادوام با دوخت تقویت‌شده.</p><ul><li>۱۰۰٪ چرم طبیعی</li><li>سگک برنجی پرداخت‌شده</li><li>۵ سوراخ برای تنظیم</li><li>عرض بند: ۳.۲ سانتی‌متر</li><li>فقط لکه‌گیری</li></ul>',
                    'seo' => [
                        'meta_title' => 'کمربند چرمی',
                        'meta_description' => 'کمربند چرم طبیعی با سگک برنجی پرداخت‌شده. طرح بادوام و کلاسیک برای استفاده روزمره.',
                    ],
                ],
            ],
        ],

        'womens-crossbody-bag' => [
            'translations' => [
                [
                    'title' => 'کیف دوشی زنانه',
                    'slug' => 'womens-crossbody-bag',
                    'description' => 'کیف دوشی چرم مصنوعی با بند قابل تنظیم و بخش‌های متعدد. جمع‌وجور اما جادار برای وسایل ضروری روزمره.',
                    'content' => '<p>کیف دوشی شیک از چرم مصنوعی، مناسب وسایل ضروری روزانه. بند قابل تنظیم و چند بخش برای سازماندهی.</p><ul><li>روکش چرم مصنوعی</li><li>آستر پلی‌استر</li><li>بند قابل تنظیم (۵۰ تا ۶۳ سانتی‌متر)</li><li>محفظه اصلی زیپ‌دار + جیب جلو</li><li>جای کارت‌ها در داخل</li></ul>',
                    'seo' => [
                        'meta_title' => 'کیف دوشی زنانه',
                        'meta_description' => 'کیف دوشی چرم مصنوعی با بند قابل تنظیم و بخش‌های متعدد. جمع‌وجور اما جادار برای وسایل ضروری روزمره.',
                    ],
                ],
            ],
        ],

        'unisex-polarized-sunglasses' => [
            'translations' => [
                [
                    'title' => 'عینک آفتابی پلاریزه یونیسکس',
                    'slug' => 'unisex-polarized-sunglasses',
                    'description' => 'عینک آفتابی وایفرر پلاریزه با محافظت UV400. قاب سبک با لولاهای فنری برای راحتی تمام‌روز.',
                    'content' => '<p>عینک آفتابی وایفرر کلاسیک با لنزهای پلاریزه برای محافظت UV400. قاب سبک مناسب همه فرم‌های صورت.</p><ul><li>لنزهای پلاریزه پلی‌کربنات</li><li>محافظت UV400</li><li>قاب سبک TR90</li><li>شامل کیسه میکروفیبر</li><li>لولاهای فنری برای انعطاف</li></ul>',
                    'seo' => [
                        'meta_title' => 'عینک آفتابی پلاریزه یونیسکس',
                        'meta_description' => 'عینک آفتابی وایفرر پلاریزه با محافظت UV400. قاب سبک با لولاهای فنری برای راحتی تمام‌روز.',
                    ],
                ],
            ],
        ],

        'mens-running-shoes' => [
            'translations' => [
                [
                    'title' => 'کفش دویدن مردانه',
                    'slug' => 'mens-running-shoes',
                    'description' => 'کفش دویدن با رویه مش تنفس‌پذیر و ضربه‌گیری واکنش‌گرا. طراحی‌شده برای پرونیشن خنثی و راحتی تمرین روزانه.',
                    'content' => '<p>کفش دویدن پرقدرت با ضربه‌گیری واکنش‌گرا و رویه مش تنفس‌پذیر. طراحی‌شده برای پرونیشن خنثی و تمرین روزانه.</p><ul><li>رویه مش مهندسی‌شده</li><li>کف میانی فوم EVA واکنش‌گرا</li><li>زیره لاستیکی با الگوی چسبندگی</li><li>کفی فومی جداشدنی</li><li>جزئیات بازتابنده برای دویدن شبانه</li></ul>',
                    'seo' => [
                        'meta_title' => 'کفش دویدن مردانه',
                        'meta_description' => 'کفش دویدن با رویه مش تنفس‌پذیر و ضربه‌گیری واکنش‌گرا. طراحی‌شده برای پرونیشن خنثی و راحتی تمرین روزانه.',
                    ],
                ],
            ],
        ],
    ],
];
