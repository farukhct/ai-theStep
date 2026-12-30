import type {
  BlogPost,
  BrandProfile,
  CampaignCollection,
  FaqItem,
  StoreLocation
} from '../types/index.ts';

export const CAMPAIGNS_SEED: CampaignCollection[] = [
  {
    slug: 'super-deals',
    title: 'SuperDeals Bangladesh',
    kicker: 'Daily Markdowns',
    subtitle: 'Hand-picked electronics, audio, beauty, and home essentials at verified direct-import prices with 64-district delivery.',
    ctaLabel: 'Browse SuperDeals',
    accentColor: '#e62e04',
    discountHeadline: 'Up to 35% off',
    voucherCode: 'DEAL250',
    endsInHours: 14,
    filterMode: 'flash',
    highlights: [
      'Price-matched daily against major BD marketplaces',
      'Instant bKash, Nagad, Rocket & Card checkout via EPS',
      '7-day easy replacement on eligible items'
    ]
  },
  {
    slug: '11-11-mega-sale',
    title: 'Mega Campaign Sale',
    kicker: 'Seasonal Event',
    subtitle: 'Stack storewide vouchers with free nationwide delivery on qualifying orders across tech, lifestyle, and fashion.',
    ctaLabel: 'Shop Mega Sale',
    accentColor: '#ff4300',
    discountHeadline: 'Extra 10% with SMART10',
    voucherCode: 'SMART10',
    endsInHours: 36,
    filterMode: 'best-seller',
    highlights: [
      'Extra ৳600 cap off with voucher code SMART10',
      'Official brand warranty cards included inside parcels',
      'Express Dhaka & Savar same-day hub dispatch'
    ]
  },
  {
    slug: 'choice-free-delivery',
    title: 'Choice Free Delivery Picks',
    kicker: 'Buyer Protection',
    subtitle: 'Top-rated items shipped free anywhere in Bangladesh with inspected packaging and verified return support.',
    ctaLabel: 'Explore Free Delivery',
    accentColor: '#1b8a3a',
    discountHeadline: '৳0 shipping across 64 districts',
    endsInHours: 72,
    filterMode: 'free-delivery',
    highlights: [
      'Zero delivery fee regardless of division or district',
      'Quality-checked at Savar & Dhaka fulfillment hubs',
      'Cash on Delivery & EPS digital receipts included'
    ]
  },
  {
    slug: 'new-arrivals',
    title: 'Fresh Arrivals & Launches',
    kicker: 'Just Dropped',
    subtitle: 'Latest smart wearables, hot-swap keyboards, authentic skincare bundles, and heritage menswear newly stocked this season.',
    ctaLabel: 'See New Arrivals',
    accentColor: '#008ed2',
    discountHeadline: 'New season stock live',
    voucherCode: 'BEAUTY150',
    endsInHours: 48,
    filterMode: 'new-arrival',
    highlights: [
      'Batch-verified stock shipped straight from authorized distributors',
      'Bid-friendly pricing on select flagship bundles',
      'VAT-ready printable invoices for business buyers'
    ]
  }
];

export const BRANDS_SEED: BrandProfile[] = [
  {
    slug: 'amazfit',
    name: 'Amazfit',
    origin: 'Global Wearable Lab',
    category: 'Mobile & Gadgets',
    description: 'Aerospace-grade AMOLED smartwatches built for endurance tracking, dual-band GPS, and multi-week battery reliability.',
    warrantyNote: '1 Year Official Replacement Warranty',
    verifiedSince: '2023',
    featuredCategories: ['mobile-gadgets']
  },
  {
    slug: 'mkb-audio',
    name: 'MKB Audio',
    origin: 'Acoustic Engineering',
    category: 'Audio & Headphones',
    description: 'Hybrid active noise-canceling earbuds and tuned dynamic drivers engineered for commuting, calls, and clear bass response.',
    warrantyNote: '6 Months Instant Replacement Warranty',
    verifiedSince: '2024',
    featuredCategories: ['audio-headphones']
  },
  {
    slug: 'lumina-korea',
    name: 'Lumina Korea',
    origin: 'Seoul, South Korea',
    category: 'Health & Beauty',
    description: 'Batch-verified dermatological skincare formulas pairing niacinamide, zinc, and barrier-repair ceramides for humid climates.',
    warrantyNote: '100% Authentic Import Seal Verified',
    verifiedSince: '2023',
    featuredCategories: ['health-beauty']
  },
  {
    slug: 'keychron',
    name: 'Keychron',
    origin: 'Global Studio Hardware',
    category: 'Computer & Office',
    description: 'Tri-mode wireless mechanical keyboards with hot-swappable sockets, Mac/Windows layouts, and durable PBT keycaps.',
    warrantyNote: '1 Year Official Hardware Warranty',
    verifiedSince: '2024',
    featuredCategories: ['computer-office']
  },
  {
    slug: 'regal-furniture',
    name: 'Regal Furniture',
    origin: 'Bangladesh',
    category: 'Furniture & Decor',
    description: 'Ergonomic mesh task chairs and workspace seating manufactured for long hours, breathable comfort, and structural durability.',
    warrantyNote: '2 Years Structural Frame Warranty',
    verifiedSince: '2022',
    featuredCategories: ['furniture-decor']
  },
  {
    slug: 'coway-fellow',
    name: 'Coway / Fellow',
    origin: 'Korea / USA Design',
    category: 'Home Appliances',
    description: 'True H13 HEPA air purification engineered for high-dust urban rooms paired with precision temperature-control kitchenware.',
    warrantyNote: '1 Year Local Service Warranty',
    verifiedSince: '2024',
    featuredCategories: ['home-appliances']
  },
  {
    slug: 'aarong-thesteps-atelier',
    name: 'Aarong / TheSteps Atelier',
    origin: 'Narayanganj & Dhaka',
    category: 'Fashion',
    description: 'Breathable cotton-viscose jacquard festive wear and shuttle-loom denim finished with local craft detailing.',
    warrantyNote: '7-Day Free Size Exchange Guarantee',
    verifiedSince: '2022',
    featuredCategories: ['fashion']
  },
  {
    slug: 'sony-amazfit',
    name: 'Sony / Amazfit',
    origin: 'Japan & Global Tech',
    category: 'Electronics Accessories',
    description: 'Curated creator and commuter bundles pairing hi-res ANC over-ear acoustics with smart wearable productivity.',
    warrantyNote: '1 Year TheSteps Care+ Coverage',
    verifiedSince: '2024',
    featuredCategories: ['electronics-accessories']
  }
];

export const BLOG_POSTS_SEED: BlogPost[] = [
  {
    slug: 'choose-right-smartwatch-bangladesh-2026',
    title: 'How to Choose an Everyday Smartwatch in Bangladesh (AMOLED, GPS & Battery Guide)',
    category: 'Buying Guides',
    author: 'Rafiqul Islam',
    publishedAt: '2026-11-18',
    readMinutes: 5,
    excerpt: 'Compare display brightness, Bluetooth calling quality, water resistance, and real-world battery backup before placing your order.',
    paragraphs: [
      'Shopping for a smartwatch in Bangladesh means prioritizing readability in strong daylight, dependable battery life through busy weeks, and water resistance suited for monsoon commutes.',
      'An Always-On AMOLED panel makes glancing at notifications and pace metrics effortless without draining charge unnecessarily when paired with efficient dual-band GPS tracking.',
      'Always verify whether the seller includes an official replacement warranty card and printable VAT-ready invoice so service claims remain straightforward across Dhaka, Savar, and outside districts.'
    ],
    tips: [
      'Aim for at least 5ATM water resistance for daily rain and workout protection.',
      'Check strap width (20mm or 22mm) so replacement bands are easy to source locally.',
      'Keep your invoice number handy from Order History for warranty verification.'
    ],
    relatedCategoryId: 'mobile-gadgets'
  },
  {
    slug: 'spotting-authentic-skincare-serums',
    title: '5 Quick Checks to Verify Authentic K-Beauty Skincare Before Using It',
    category: 'Beauty & Care',
    author: 'Nusrat Jahan',
    publishedAt: '2026-11-12',
    readMinutes: 4,
    excerpt: 'Protect your skin barrier by checking batch codes, outer seals, ingredient labeling, and distributor storage standards.',
    paragraphs: [
      'Active ingredients such as Niacinamide 10%, Zinc 1%, and Ceramides perform reliably only when freshly imported, sealed properly, and kept away from extreme heat during transit.',
      'Before breaking the tamper seal, match the embossed batch code on the bottle bottom with the outer box and inspect typography spacing, dropper clarity, and scent neutrality.',
      'Buying from authorized local importers eliminates guesswork and ensures you can submit a return request quickly if a parcel ever arrives damaged.'
    ],
    tips: [
      'Match batch codes printed on both the carton and the glass dropper bottle.',
      'Patch-test new serums behind the ear or inner wrist for 24 hours.',
      'Store niacinamide and ceramide formulas out of direct afternoon sunlight.'
    ],
    relatedCategoryId: 'health-beauty'
  },
  {
    slug: 'eps-online-payments-explained-bd',
    title: 'EPS Online Payments in Bangladesh: bKash, Nagad, Rocket & Cards Explained',
    category: 'Shopping Tips',
    author: 'Mahmud Hasan',
    publishedAt: '2026-11-05',
    readMinutes: 4,
    excerpt: 'Understand instant payment confirmation, EMI eligibility, corporate bank slips, and Cash on Delivery rules in BDT.',
    paragraphs: [
      'Paying in Bangladeshi Taka (৳) via EPS gives shoppers instant order confirmation without manual screenshot chasing across bKash, Nagad, Rocket, Upay, Visa, Mastercard, and local banks.',
      'Orders paid online move directly into packing and hub dispatch with a verified transaction reference printed on both your Order Confirmation page and downloadable invoice.',
      'Prefer paying at your doorstep? Cash on Delivery remains available across all 64 districts with transparent inside-Dhaka and outside-Dhaka shipping rates calculated upfront in your cart.'
    ],
    tips: [
      'Save your EPS transaction ID shown on the confirmation screen for fast support.',
      'Orders above the free delivery threshold waive shipping fees automatically.',
      'You can verify any payment status anytime using your SD-26 order number.'
    ],
    relatedCategoryId: 'electronics-accessories'
  },
  {
    slug: 'building-ergonomic-home-office-dhaka',
    title: 'Building a Cool, Ergonomic Home Office Setup for Humid Weather',
    category: 'Home & Office',
    author: 'Farhana Karim',
    publishedAt: '2026-10-29',
    readMinutes: 6,
    excerpt: 'Why breathable Korean mesh seating, gasket-mount wireless keyboards, and HEPA air filtration transform daily focus.',
    paragraphs: [
      'Long remote work shifts in Dhaka or Chattogram quickly expose poor lumbar support and heat-trapping synthetic leather chairs.',
      'Pairing a breathable mesh task chair with a tri-mode wireless mechanical keyboard cleans up desk cable clutter while keeping wrist angles comfortable across laptop and desktop setups.',
      'Adding a quiet H13 HEPA air purifier captures fine urban dust indoors so both your workspace and sensitive electronics stay cleaner year-round.'
    ],
    tips: [
      'Adjust seat height so your knees stay close to 90 degrees and feet rest flat.',
      'Choose hot-swappable brown switches for quieter shared-room typing.',
      'Vacuum HEPA pre-filters gently every 3–4 weeks during dry winter months.'
    ],
    relatedCategoryId: 'furniture-decor'
  },
  {
    slug: 'anc-earbuds-commute-comparison',
    title: 'TWS Earbuds Buying Guide: Hybrid ANC vs. Standard ENC Explained',
    category: 'Buying Guides',
    author: 'Tariqul Islam',
    publishedAt: '2026-10-22',
    readMinutes: 4,
    excerpt: 'Decode decibel ratings, quad-mic call pickup, IPX5 sweat ratings, and realistic playtime before choosing your next earbuds.',
    paragraphs: [
      'Active Noise Cancellation (ANC) uses outward-facing microphones to cancel low-frequency traffic rumble for the listener, while Environmental Noise Cancellation (ENC) isolates your voice during phone calls.',
      'For crowded city commutes and online meetings, look for hybrid ANC rated around 40–45dB paired with quad-mic ENC and Bluetooth 5.3+ stability.',
      'Always compare total case playtime alongside single-charge hours so weekend trips never leave you scrambling for a USB-C cable.'
    ],
    tips: [
      'Use snug silicone ear tips for proper bass seal and passive isolation.',
      'IPX5 resistance protects comfortably against sweat and light splashes.',
      'Compare multiple models side by side using our Compare tool before checkout.'
    ],
    relatedCategoryId: 'audio-headphones'
  },
  {
    slug: 'festive-panjabi-sizing-and-care',
    title: 'Panjabi & Selvedge Denim Sizing Guide: Getting the Fit Right First Time',
    category: 'Style & Care',
    author: 'Sadia Afrin',
    publishedAt: '2026-10-14',
    readMinutes: 3,
    excerpt: 'How to measure chest, length, and shoulder width cleanly at home so your festive outfit arrives ready to wear.',
    paragraphs: [
      'Jacquard cotton-viscose blends offer crisp drape with breathable comfort during long family gatherings, and measuring your best-fitting Panjabi flat on a table takes less than a minute.',
      'Always compare chest circumference (armpit to armpit doubled) and back length rather than relying on generic letter sizes across brands.',
      'If a garment still feels slightly tight or long, our 7-day size exchange window lets you initiate an exchange request directly from the Returns & Refunds page.'
    ],
    tips: [
      'Wash dark indigo selvedge denim cold and inside out to preserve weave color.',
      'Air-dry jacquard Panjabis in shade rather than wringing tightly.',
      'Keep original hangtags attached until you confirm the final fit.'
    ],
    relatedCategoryId: 'fashion'
  }
];

export const STORE_LOCATIONS_SEED: StoreLocation[] = [
  {
    id: 'hub-savar',
    name: 'TheSteps HQ & Savar Fulfillment Center',
    division: 'Dhaka',
    district: 'Dhaka (Savar)',
    type: 'Headquarters & Hub',
    address: 'Anandopur, Pukurpar, Ganda, Savar-1340',
    phone: '01875381027',
    hours: 'Sat–Thu, 9:00 AM – 7:00 PM',
    services: ['Order Pickup', 'Warranty Drop-Off', 'Returns Counter', 'B2B Bulk Orders']
  },
  {
    id: 'hub-uttara',
    name: 'Dhaka North Experience & Pickup Hub',
    division: 'Dhaka',
    district: 'Dhaka City',
    type: 'Experience Store',
    address: 'House 18, Road 7, Sector-11, Uttara, Dhaka-1230',
    phone: '01726427751',
    hours: 'Daily, 10:00 AM – 8:30 PM',
    services: ['Product Demo', 'Order Pickup', 'Same-Day Express']
  },
  {
    id: 'hub-gulshan',
    name: 'Gulshan Corporate & Warranty Desk',
    division: 'Dhaka',
    district: 'Dhaka City',
    type: 'Service Center',
    address: 'Level 3, Navana Tower Annex, Gulshan-1, Dhaka-1212',
    phone: '01875381027',
    hours: 'Sun–Thu, 10:00 AM – 6:30 PM',
    services: ['Warranty Inspection', 'Corporate Invoices', 'Returns Counter']
  },
  {
    id: 'hub-rajshahi',
    name: 'Rajshahi Regional Dispatch Point',
    division: 'Rajshahi',
    district: 'Rajshahi City',
    type: 'Pickup Point',
    address: 'Horogram Bazar, Rajpara, Rajshahi-6000',
    phone: '01726427751',
    hours: 'Sat–Thu, 9:30 AM – 6:30 PM',
    services: ['Order Pickup', 'COD Collection', 'Return Drop-Off']
  },
  {
    id: 'hub-ctg',
    name: 'Chattogram Port City Pickup Center',
    division: 'Chittagong',
    district: 'Chittagong City',
    type: 'Pickup Point',
    address: 'Agrabad Access Road, Double Mooring, Chattogram-4100',
    phone: '01875381027',
    hours: 'Sat–Thu, 10:00 AM – 7:00 PM',
    services: ['Order Pickup', 'COD Collection', 'Warranty Drop-Off']
  },
  {
    id: 'hub-sylhet',
    name: 'Sylhet Zindabazar Service Desk',
    division: 'Sylhet',
    district: 'Sylhet City',
    type: 'Service Center',
    address: 'Blue Water Arcade, Zindabazar, Sylhet-3100',
    phone: '01726427751',
    hours: 'Sat–Thu, 10:00 AM – 7:00 PM',
    services: ['Order Pickup', 'Return Drop-Off', 'Product Verification']
  }
];

export const FAQ_ITEMS_SEED: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'Shipping & Delivery',
    question: 'How long does delivery take inside Dhaka vs. outside Dhaka?',
    answer: 'Orders inside Dhaka City and Savar typically arrive within 24–48 hours. Orders to Chattogram, Rajshahi, Sylhet, Khulna, Barisal, Rangpur, and Mymensingh take 2–4 business days via our courier partners.'
  },
  {
    id: 'faq-2',
    category: 'Shipping & Delivery',
    question: 'How do I qualify for free delivery across Bangladesh?',
    answer: 'Items labeled Free Delivery always ship for ৳0. You also receive automatic free shipping whenever your cart subtotal meets the current free-delivery threshold displayed in the header and cart summary.'
  },
  {
    id: 'faq-3',
    category: 'Shipping & Delivery',
    question: 'Can I pick up my order directly from a hub?',
    answer: 'Yes. Visit our Store Locator page to view pickup addresses and opening hours in Savar, Uttara, Gulshan, Rajshahi, Chattogram, and Sylhet.'
  },
  {
    id: 'faq-4',
    category: 'Payments & EPS',
    question: 'Which Bangladeshi payment methods are supported?',
    answer: 'All checkout payments run in BDT (৳) through EPS Bangladesh, supporting bKash, Nagad, Rocket, Upay, OK Wallet, Tap, Visa, Mastercard, AMEX, DBBL cards, Internet Banking, Corporate Bank Transfer, and Cash on Delivery (COD).'
  },
  {
    id: 'faq-5',
    category: 'Payments & EPS',
    question: 'Is Cash on Delivery (COD) available nationwide?',
    answer: 'Yes, Cash on Delivery is supported across all 64 districts of Bangladesh. Please inspect outer packaging seal integrity before signing and keep the invoice for warranty records.'
  },
  {
    id: 'faq-6',
    category: 'Payments & EPS',
    question: 'What if my bKash or card amount was deducted without confirming?',
    answer: 'EPS automatically reconciles pending authorizations. Contact Support with your phone number and EPS transaction reference (or order number) so our finance team can confirm or initiate an immediate reversal.'
  },
  {
    id: 'faq-7',
    category: 'Returns & Refunds',
    question: 'What is the return and exchange window?',
    answer: 'Eligible unused items in original packaging with tags and invoice can be returned or exchanged within 7 calendar days of delivery. Defective electronics qualify for warranty replacement per product terms.'
  },
  {
    id: 'faq-8',
    category: 'Returns & Refunds',
    question: 'How do I submit a return or refund request?',
    answer: 'Open the Returns & Refunds page, enter your order number (for example SD-26-8891), choose refund, exchange, or store credit, and explain the issue. You will receive a RET tracking number immediately.'
  },
  {
    id: 'faq-9',
    category: 'Returns & Refunds',
    question: 'How long do approved refunds take to reach me?',
    answer: 'Approved bKash, Nagad, and Rocket refunds typically settle within 2–4 working days after inspection. Card and bank refunds may take 5–7 banking days depending on the issuing bank.'
  },
  {
    id: 'faq-10',
    category: 'Sizing & Authenticity',
    question: 'Are skincare and electronics items 100% authentic?',
    answer: 'Yes. We source directly from verified official distributors and batch-check imported cosmetics and electronics before stocking them in our fulfillment hubs.'
  },
  {
    id: 'faq-11',
    category: 'Sizing & Authenticity',
    question: 'How do I pick the right apparel size?',
    answer: 'Open the Size Chart directly on any Product Detail page and measure chest, shoulder, and length on a flat garment you already wear comfortably.'
  },
  {
    id: 'faq-12',
    category: 'Orders & Account',
    question: 'Do I need an account to place or track an order?',
    answer: 'No. Guest checkout is supported, and anyone can track an order using their SD-26 order number or tracking ID. Creating an account lets you save wishlist items, view full order history, and manage returns faster.'
  },
  {
    id: 'faq-13',
    category: 'Orders & Account',
    question: 'How do I download or print a VAT-ready invoice?',
    answer: 'Open My Orders or Track Order, select your order, and click View / Print Invoice. You can print A4 Portrait, A4 Landscape, or thermal receipt formats with optional SKU and tax lines.'
  }
];

export interface PolicySection {
  heading: string;
  body: string[];
}

export interface PolicyDocument {
  slug: 'terms' | 'privacy' | 'shipping-policy' | 'refund-policy';
  title: string;
  shortTitle: string;
  updatedAt: string;
  summary: string;
  sections: PolicySection[];
}

export const POLICY_DOCS: Record<PolicyDocument['slug'], PolicyDocument> = {
  terms: {
    slug: 'terms',
    title: 'Terms and Conditions',
    shortTitle: 'Terms & Conditions',
    updatedAt: 'December 2026',
    summary: 'These terms govern your browsing, purchasing, bidding, payment, and account use on the storefront across Bangladesh.',
    sections: [
      {
        heading: '1. Orders, Pricing & Currency',
        body: [
          'All listed prices, promotional discounts, shipping fees, and invoices are denominated in Bangladeshi Taka (৳ BDT).',
          'An order becomes binding once payment is confirmed via EPS Bangladesh or Cash on Delivery verification is completed by our dispatch desk. We reserve the right to cancel orders in rare pricing-error or out-of-stock events with a full refund.'
        ]
      },
      {
        heading: '2. Product Information & Authenticity',
        body: [
          'We strive to keep product specifications, variant colors, stock counts, and warranty terms accurate. Minor display color differences may occur across phone and monitor screens.',
          'All warranty claims require a valid order number or printable invoice issued through our platform.'
        ]
      },
      {
        heading: '3. Account Security & Acceptable Use',
        body: [
          'Account holders are responsible for keeping login credentials confidential and reporting suspected unauthorized access promptly to our support team.',
          'Voucher codes and bidding offers may not be abused via automated scripts, fraudulent orders, or duplicate accounts.'
        ]
      },
      {
        heading: '4. Governing Law',
        body: [
          'These terms are governed by the applicable e-commerce and consumer protection laws of Bangladesh.'
        ]
      }
    ]
  },
  privacy: {
    slug: 'privacy',
    title: 'Privacy Policy',
    shortTitle: 'Privacy Policy',
    updatedAt: 'December 2026',
    summary: 'How we collect, secure, and honor your privacy choices when you shop, track orders, or contact support.',
    sections: [
      {
        heading: '1. Information We Collect',
        body: [
          'When you place an order, register an account, or submit a support/return request, we collect contact details such as your name, email address, phone number, and Bangladesh delivery address.',
          'Card numbers, MFS PINs, and OTP codes are handled strictly within encrypted EPS payment authorization steps and are never stored in plain text.'
        ]
      },
      {
        heading: '2. How We Use Data',
        body: [
          'Order and contact details are used solely to fulfill deliveries, issue invoices, process returns/refunds, provide warranty assistance, and detect fraudulent transactions.',
          'Promotional emails are sent only when you opt in via the newsletter form, and you may opt out at any time.'
        ]
      },
      {
        heading: '3. Data Protection & Your Rights',
        body: [
          'Administrative dashboards enforce role-based access controls, audit logs, and CSRF protections so customer records stay restricted to authorized staff.',
          'You may request an export or anonymization of your personal order data through our GDPR & Privacy Center or by emailing support.'
        ]
      }
    ]
  },
  'shipping-policy': {
    slug: 'shipping-policy',
    title: 'Shipping and Delivery Policy',
    shortTitle: 'Shipping Policy',
    updatedAt: 'December 2026',
    summary: 'Delivery timelines, dynamic shipping fees, hub pickups, and inspection guidelines across all 64 districts.',
    sections: [
      {
        heading: '1. Nationwide Coverage',
        body: [
          'We deliver to every division and district in Bangladesh including Dhaka, Chattogram, Rajshahi, Sylhet, Khulna, Barisal, Rangpur, and Mymensingh.',
          'Inside Dhaka City & Savar orders usually arrive within 24–48 hours; outside Dhaka orders arrive within 2–4 business days.'
        ]
      },
      {
        heading: '2. Shipping Rates & Free Delivery',
        body: [
          'Shipping fees are calculated transparently in your Shopping Cart and Checkout pages before payment based on your selected division and current store settings.',
          'Orders containing Free Delivery products or exceeding the free-delivery subtotal threshold automatically qualify for ৳0 shipping.'
        ]
      },
      {
        heading: '3. Parcel Inspection & Delays',
        body: [
          'Please verify that the outer seal is intact before signing for a COD parcel. If a parcel appears visibly damaged, note it with the rider and contact support immediately.',
          'Severe weather, national holidays, or regional strikes may temporarily extend courier transit times.'
        ]
      }
    ]
  },
  'refund-policy': {
    slug: 'refund-policy',
    title: 'Return and Refund Policy',
    shortTitle: 'Return & Refund Policy',
    updatedAt: 'December 2026',
    summary: 'Clear rules for initiating returns, size exchanges, warranty replacements, and BDT refund timelines.',
    sections: [
      {
        heading: '1. 7-Day Eligibility Window',
        body: [
          'Unopened, unused items returned with original packaging, hangtags, accessories, and invoice qualify for return or exchange within 7 calendar days of delivery.',
          'For hygiene reasons, opened cosmetics/serums are eligible for return only if damaged in transit, expired on arrival, or incorrect.'
        ]
      },
      {
        heading: '2. Initiating a Return Request',
        body: [
          'Submit a request directly from our Returns & Refunds page using your SD-26 order number, selecting Refund, Exchange, or Store Credit.',
          'Once our support team approves your request, a courier pickup or hub drop-off instruction will be assigned.'
        ]
      },
      {
        heading: '3. Refund Timelines',
        body: [
          'After quality inspection confirms the returned item condition, MFS refunds (bKash, Nagad, Rocket) complete within 2–4 working days.',
          'Credit/debit card and bank transfer refunds settle within 5–7 banking days according to bank processing cycles.'
        ]
      }
    ]
  }
};
