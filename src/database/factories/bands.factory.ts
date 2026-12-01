export interface FakeBand {
  name: string;
  description: string;
  bandType: string;
  basePrice: string;
  bandComposition: string;
  memberCount: number;
  properties: Record<string, unknown>;
  mediaUrl: string | null;
}

export function createFakeBands(): FakeBand[] {
  return [
    {
      name: 'فرقة أصايل الشام',
      description:
        'فرقة فنية تقدم عروض الدبكة الشامية والفلكلور الشعبي بإيقاعات حماسية تناسب الأعراس والمناسبات.',
      bandType: 'تراثية',
      basePrice: '400',
      bandComposition: 'mixed',
      memberCount: 8,
      properties: { rating: 4.7, reviewCount: 86 },
      mediaUrl:
        '/uploads/bands/5e0b80ab-6d58-4c44-a51e-9477dd3b72bd.png',
    },
    {
      name: 'فرقة نغم',
      description:
        'فرقة موسيقية متنوعة تقدم باقة من الأغاني العربية والطربية لإضفاء أجواء مميزة على مناسبتك.',
      bandType: 'موسيقية',
      basePrice: '500',
      bandComposition: 'mixed',
      memberCount: 6,
      properties: { rating: 4.9, reviewCount: 112 },
      mediaUrl:
        '/uploads/bands/0183767a-95ea-4c68-bc17-d8db8f747d8b.png',
    },
    {
      name: 'فرقة إيقاع الفرح',
      description:
        'فرقة شبابية تقدم عروضاً تفاعلية وإيقاعات حيوية تناسب حفلات الزفاف والاحتفالات.',
      bandType: 'شبابية',
      basePrice: '450',
      bandComposition: 'mixed',
      memberCount: 7,
      properties: { rating: 4.6, reviewCount: 74 },
      mediaUrl: null,
    },
  ];
}
