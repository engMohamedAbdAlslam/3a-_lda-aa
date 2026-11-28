import type { EntityManager } from 'typeorm';
import { Song } from '../../songs/entities/song.entity.js';
import { PerformanceType } from '../../performance-types/entities/performance-type.entity.js';

const SONGS = [
  {
    performanceType: 'العراضة الشامية',
    titles: ['اول ما بدينا', 'سيف و ترس', 'عريس الزين', 'صلوا على محمد'],
  },
  {
    performanceType: 'الدبكة',
    titles: ['على العين موليتين', 'دق الماني', 'دبكة و دبيكة', 'عالهوارة'],
  },
  {
    performanceType: 'الأهازيج',
    titles: [
      'ياسمين الشام على خدك',
      'بالورد و الحنة رشوا الوسايد',
      'اويها شامية',
      'يا قضامة',
    ],
  },
  {
    performanceType: 'الزفّة',
    titles: ['زفو العرسان زفوها', 'طلو الاحباب طلو', 'شالت شالت', 'زفة العروس'],
  },
  {
    performanceType: 'الرقص الشركسي',
    titles: ['Şeşen / Adiga Shshan', 'Qafa / Kafa-Chikh', "Syqefenu Syqek'uash", 'gandagana'],
  },
  {
    performanceType: 'الموسيقى الشركسية',
    titles: ['Wij / Удж', 'Zighalat / Зыгъэлъат', 'Lhaperiysew / Лъапэрисэ', 'Schible Wered'],
  },
  {
    performanceType: 'اليسلامي (Islamey)',
    titles: [
      'Bjadough Yislameh',
      'Kabarley Eslameh / Kabardey Islamey',
      'Islamey – Circassian Folk Dance',
      'Islamey – Circassian Lezginka Dance',
    ],
  },
  {
    performanceType: 'الوِج (Wuj)',
    titles: ['Wuj Xesh / Удж хэш', 'Wuj Pykhu / Удж-пыху', 'Wuj Khuray / Удж Хъурей', 'Adyghe Wuj / Адыгэ Удж'],
  },
  {
    performanceType: 'الهالاي (Halay)',
    titles: ['Sivas Halayı / Çekin Halay Dizilsin', 'Delilo / Deliloy', 'Lorke Lorke', 'شيمامي (Şemmame'],
  },
  {
    performanceType: 'الهورون (Horon)',
    titles: ['Sıksara Horon', 'Oyna Horon', 'Akçaabat Horonu', 'Hemşin Horonu'],
  },
  {
    performanceType: 'الزايبك (Zeybek)',
    titles: ['Harmandalı', 'Çökertme', 'Kerimoğlu Zeybeği', "İzmir'in Kavakları"],
  },
  {
    performanceType: 'الرقص الشعبي التركي',
    titles: ["Ankara'nın Bağları", 'Kolbastı / Hoptek', 'Erzurum Barı', 'Şiki Şiki Baba'],
  },
  {
    performanceType: 'بوليوود (Bollywood)',
    titles: ['palam pichkari', 'badtameez dil', 'neshe si chadh gayi', 'swag se swaget'],
  },
  {
    performanceType: 'البنغرا (Bhangra)',
    titles: ['Dhol Jageero Da', 'Ho Jayegi Balle Balle', 'Mundian To Bach Ke', 'Dhol Vajda'],
  },
  {
    performanceType: 'الغاربا (Garba)',
    titles: ['Nagada Nagada', 'nagada sang dhol', 'lahu munh lag gaya', 'Gallan Goodiyaan'],
  },
  {
    performanceType: 'بارات (Baraat)',
    titles: ['Tenu Leke', 'Sauda Khara Khara', 'Sadi Gali', 'Badri Ki Dulhania'],
  },
  {
    performanceType: 'الكيبوب (K-pop)',
    titles: ['bang bang bang', 'fancy', 'gangam style', '2ne1 i am the best'],
  },
  {
    performanceType: 'سامولنوري (Samulnori)',
    titles: ['Samdo Samulnori', 'Pangut', 'Binari', 'Samdo Seoljanggu'],
  },
  {
    performanceType: 'رقصة المراوح (Buchaechum)',
    titles: ['Buchaechum Banju-eum', 'Hangangsu Taryeong', 'Cheongseonggok', 'Gyeonggi Minyo Medley'],
  },
  {
    performanceType: 'الرقص التقليدي الكوري',
    titles: ['Ganggangsullae', 'Arirang', 'Hwagwanmu', 'Doraji Taryeong'],
  },
] as const;

export async function seedSongs(manager: EntityManager): Promise<number> {
  const typeRepository = manager.getRepository(PerformanceType);
  const songRepository = manager.getRepository(Song);
  let inserted = 0;

  for (const group of SONGS) {
    const performanceType = await typeRepository.findOne({
      where: { name: group.performanceType },
    });

    if (!performanceType) {
      throw new Error(
        `Performance type not found: ${group.performanceType}. Run the performance-types seeder first.`,
      );
    }

    for (const title of group.titles) {
      const existing = await songRepository.findOne({
        where: { performanceTypeId: performanceType.id, title },
      });

      if (!existing) {
        await songRepository.save(
          songRepository.create({
            performanceTypeId: performanceType.id,
            title,
          }),
        );
        inserted++;
      }
    }
  }

  return inserted;
}
