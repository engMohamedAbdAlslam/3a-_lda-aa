import type { EntityManager } from 'typeorm';
import { Band } from '../../bands/entities/band.entity.js';
import { PerformanceType } from '../../performance-types/entities/performance-type.entity.js';

const PERFORMANCE_TYPES = [
  // Shami
  {
    bandName: 'Shami',
    name: 'العراضة الشامية',
    description: 'عرض جماعي احتفالي يتضمن الطبول والأهازيج والاستعراض باللباس التراثي.',
  },
  {
    bandName: 'Shami',
    name: 'الدبكة',
    description: 'رقصة شعبية جماعية تعتمد على الحركات الإيقاعية المتناسقة.',
  },
  {
    bandName: 'Shami',
    name: 'الأهازيج',
    description: 'أغانٍ وهتافات شعبية تؤدى في المناسبات والاحتفالات.',
  },
  {
    bandName: 'Shami',
    name: 'الزفّة',
    description: 'استعراض احتفالي موسيقي لمرافقة العروسين في مناسبات الزواج.',
  },

  // Circassian
  {
    bandName: 'Circassian',
    name: 'الرقص الشركسي',
    description: 'رقصات تراثية شركسية تتميز بالحركات المنضبطة والإيقاع المميز.',
  },
  {
    bandName: 'Circassian',
    name: 'الموسيقى الشركسية',
    description: 'مقطوعات موسيقية مستوحاة من التراث والثقافة الشركسية.',
  },
  {
    bandName: 'Circassian',
    name: 'اليسلامي (Islamey)',
    description: 'رقصة شركسية سريعة تتميز بالحركات الحيوية والإيقاع المتسارع.',
  },
  {
    bandName: 'Circassian',
    name: 'الوِج (Wuj)',
    description: 'رقصة جماعية شركسية تقليدية تؤدى بإيقاع وحركات متناسقة.',
  },

  // Turkish
  {
    bandName: 'Turkish',
    name: 'الهالاي (Halay)',
    description: 'رقصة شعبية تركية جماعية تؤدى في صف أو دائرة.',
  },
  {
    bandName: 'Turkish',
    name: 'الهورون (Horon)',
    description: 'رقصة شعبية من منطقة البحر الأسود تتميز بالحركات السريعة.',
  },
  {
    bandName: 'Turkish',
    name: 'الزايبك (Zeybek)',
    description: 'رقصة تركية تقليدية تتميز بحركاتها الواسعة والواثقة.',
  },
  {
    bandName: 'Turkish',
    name: 'الرقص الشعبي التركي',
    description: 'مجموعة من الرقصات المستوحاة من مناطق وتقاليد تركيا المختلفة.',
  },

  // Indian
  {
    bandName: 'Indian',
    name: 'بوليوود (Bollywood)',
    description: 'استعراضات راقصة مستوحاة من الأغاني والأفلام الهندية.',
  },
  {
    bandName: 'Indian',
    name: 'البنغرا (Bhangra)',
    description: 'رقصة شعبية بنجابية حيوية تعتمد على الإيقاع والحركات النشطة.',
  },
  {
    bandName: 'Indian',
    name: 'الغاربا (Garba)',
    description: 'رقصة جماعية تقليدية تؤدى غالباً ضمن تشكيلات دائرية.',
  },
  {
    bandName: 'Indian',
    name: 'بارات (Baraat)',
    description: 'موكب احتفالي راقص وموسيقي يرافق مناسبات الزواج الهندية.',
  },

  // Korean
  {
    bandName: 'K-Pop',
    name: 'الكيبوب (K-pop)',
    description: 'استعراضات راقصة مستوحاة من موسيقى البوب الكورية.',
  },
  {
    bandName: 'K-Pop',
    name: 'سامولنوري (Samulnori)',
    description: 'فن موسيقي كوري تقليدي يعتمد على أربعة أنواع من آلات الإيقاع.',
  },
  {
    bandName: 'K-Pop',
    name: 'رقصة المراوح (Buchaechum)',
    description: 'رقصة كورية تقليدية تستخدم المراوح في تشكيلات وحركات فنية.',
  },
  {
    bandName: 'K-Pop',
    name: 'الرقص التقليدي الكوري',
    description: 'رقصات مستوحاة من الفنون والحركات الكورية التراثية.',
  },
] as const;

export async function seedPerformanceTypes(
  manager: EntityManager,
): Promise<PerformanceType[]> {
  const bandRepository = manager.getRepository(Band);
  const typeRepository = manager.getRepository(PerformanceType);
  const result: PerformanceType[] = [];

  for (const data of PERFORMANCE_TYPES) {
    const band = await bandRepository.findOne({
      where: { name: data.bandName },
      relations: { performanceTypes: true },
    });

    if (!band) {
      throw new Error(`Band "${data.bandName}" was not found.`);
    }

    let performanceType = await typeRepository.findOne({
      where: { name: data.name },
    });

    if (!performanceType) {
      performanceType = typeRepository.create({
        name: data.name,
        description: data.description,
      });
      performanceType = await typeRepository.save(performanceType);
    } else if (performanceType.description !== data.description) {
      performanceType.description = data.description;
      performanceType = await typeRepository.save(performanceType);
    }

    const alreadyLinked = band.performanceTypes.some(
      (item) => item.id === performanceType.id,
    );

    if (!alreadyLinked) {
      band.performanceTypes.push(performanceType);
      await bandRepository.save(band);
    }

    result.push(performanceType);
  }

  return result;
}
