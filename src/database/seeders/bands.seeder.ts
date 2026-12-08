import type { EntityManager } from 'typeorm';
import { Band } from '../../bands/entities/band.entity.js';
import { BandMedia } from '../../bands/entities/band-media.entity.js';
import { createFakeBands } from '../factories/bands.factory.js';
import { PerformanceType } from '../../bands/entities/performance-type.entity.js';
import { Song } from '../../bands/entities/song.entity.js';
import { Addon } from '../../bands/entities/addon.entity.js';

const DEFAULT_BAND_NAME = 'فرقة ليالي الشام';

const PERFORMANCE_TYPE_NAMES = [
  'العراضة الشامية',
  'الفرقة الشبابية',
  'الدبكة التراثية',
] as const;

const SONG_TITLES = [
  'يا شام',
  'عهد العرب',
  'دبكة شامية',
  'موال الشام',
] as const;

const ADDONS = [
  { name: 'تصوير فوتوغرافي', price: '100' },
  { name: 'تصوير فيديو', price: '150' },
  { name: 'تجهيزات صوتية', price: '80' },
  { name: 'إضاءة مسرحية', price: '50' },
] as const;

export async function seedBands(manager: EntityManager): Promise<Band> {
  const bandsRepository = manager.getRepository(Band);
  const mediaRepository = manager.getRepository(BandMedia);
  const performanceTypesRepository = manager.getRepository(PerformanceType);
  const songsRepository = manager.getRepository(Song);
  const addonsRepository = manager.getRepository(Addon);

  const performanceTypes: PerformanceType[] = [];

  for (const name of PERFORMANCE_TYPE_NAMES) {
    let item = await performanceTypesRepository.findOne({
      where: { name },
    });

    if (!item) {
      item = await performanceTypesRepository.save(
        performanceTypesRepository.create({ name }),
      );
    }

    performanceTypes.push(item);
  }

  let band = await bandsRepository.findOne({
    where: { name: DEFAULT_BAND_NAME },
    relations: { performanceTypes: true },
  });

  if (!band) {
    band = bandsRepository.create({
      name: DEFAULT_BAND_NAME,
      bandType: 'تراثية شامية',
      basePrice: '350',
      description:
        'فرقة تراثية شامية تقدم عروضاً أصيلة تجمع بين العراضة الشامية والدبكة والإيقاعات الشعبية التقليدية، لتمنح مناسباتك أجواءً من الفرح والحماس بروح الشام الأصيلة.',
      properties: {},
      performanceTypes,
    });
  } else {
    band.bandType = 'تراثية شامية';
    band.basePrice = '350';
    band.description =
      'فرقة تراثية شامية تقدم عروضاً أصيلة تجمع بين العراضة الشامية والدبكة والإيقاعات الشعبية التقليدية، لتمنح مناسباتك أجواءً من الفرح والحماس بروح الشام الأصيلة.';
    band.performanceTypes = performanceTypes;
  }

  band.properties = {
    ...(band.properties ?? {}),
    rating: 4.8,
    reviewCount: 128,
    availability: 'متاح للحجز هذا الأسبوع',
  };

  band = await bandsRepository.save(band);

  for (const title of SONG_TITLES) {
    const existing = await songsRepository.findOne({
      where: { bandId: band.id, title },
    });

    if (!existing) {
      await songsRepository.save(
        songsRepository.create({ bandId: band.id, title }),
      );
    }
  }

  for (const item of ADDONS) {
    const existing = await addonsRepository.findOne({
      where: { bandId: band.id, name: item.name },
    });

    if (!existing) {
      await addonsRepository.save(
        addonsRepository.create({
          bandId: band.id,
          name: item.name,
          price: item.price,
          isActive: true,
        }),
      );
    } else {
      existing.price = item.price;
      existing.isActive = true;
      await addonsRepository.save(existing);
    }
  }

  const additionalBands = [
    {
      name: 'فرقة إيقاع لاتينو',
      description: 'عروض السالسا والرقص اللاتيني',
      bandType: 'لاتينية',
      basePrice: '325',
      properties: { rating: 4.7 },
    },
    {
      name: 'فرقة إيقاع بوليوود',
      description: 'عروض راقصة بطابع هندي',
      bandType: 'هندية',
      basePrice: '330',
      properties: { rating: 4.7 },
    },
  ];

  for (const data of additionalBands) {
    let item = await bandsRepository.findOne({
      where: { name: data.name },
    });

    if (!item) {
      item = bandsRepository.create(data);
    } else {
      item.description = data.description;
      item.bandType = data.bandType;
      item.basePrice = data.basePrice;
      item.properties = {
        ...(item.properties ?? {}),
        ...data.properties,
      };
    }

    await bandsRepository.save(item);
  }

  const fakeBands = createFakeBands();

  for (const fakeBand of fakeBands) {
    let item = await bandsRepository.findOne({
      where: { name: fakeBand.name },
    });

    if (!item) {
      item = bandsRepository.create({
        name: fakeBand.name,
        description: fakeBand.description,
        bandType: fakeBand.bandType,
        basePrice: fakeBand.basePrice,
        bandComposition: fakeBand.bandComposition,
        memberCount: fakeBand.memberCount,
        properties: fakeBand.properties,
      });
    } else {
      item.description = fakeBand.description;
      item.bandType = fakeBand.bandType;
      item.basePrice = fakeBand.basePrice;
      item.bandComposition = fakeBand.bandComposition;
      item.memberCount = fakeBand.memberCount;
      item.properties = fakeBand.properties;
    }

    item = await bandsRepository.save(item);

    if (!fakeBand.mediaUrl) {
      await mediaRepository.delete({ bandId: item.id });
      continue;
    }

    const existingMedia = await mediaRepository.findOne({
      where: { bandId: item.id },
    });

    if (existingMedia) {
      existingMedia.mediaUrl = fakeBand.mediaUrl;
      existingMedia.mediaType = 'image';
      await mediaRepository.save(existingMedia);
    } else {
      await mediaRepository.save(
        mediaRepository.create({
          bandId: item.id,
          mediaUrl: fakeBand.mediaUrl,
          mediaType: 'image',
        }),
      );
    }
  }

  return band;
}
