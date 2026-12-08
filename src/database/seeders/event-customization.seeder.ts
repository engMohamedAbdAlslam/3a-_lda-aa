import type { EntityManager } from 'typeorm';
import { Theme } from '../../event-customization/entities/theme.entity.js';
import { Style } from '../../event-customization/entities/style.entity.js';
import { EventPerformance } from '../../event-customization/entities/event-performance.entity.js';

const THEME_NAMES = [
  'عربي وشرق أوسطي',
  'أفريقي',
  'لاتيني',
  'أوروبي',
  'آسيوي',
] as const;

const STYLE_DATA = [
  { theme: 'عربي وشرق أوسطي', styles: ['شامي', 'مصري', 'عراقي', 'خليجي'] },
  { theme: 'لاتيني', styles: ['لاتيني'] },
  { theme: 'آسيوي', styles: ['هندي', 'كوري', 'صيني', 'باكستاني'] },
] as const;

const PERFORMANCE_DATA = [
  {
    style: 'شامي',
    name: 'عراضة شامية',
    durationMinutes: 30,
    performers: 6,
    price: '350',
  },
  {
    style: 'شامي',
    name: 'دبكة',
    durationMinutes: 30,
    performers: 6,
    price: '250',
  },
  {
    style: 'شامي',
    name: 'عزف شرقي',
    durationMinutes: 30,
    performers: 4,
    price: null,
  },
  {
    style: 'لاتيني',
    name: 'سالسا',
    durationMinutes: 30,
    performers: 4,
    price: '250',
  },
  {
    style: 'هندي',
    name: 'بوليوود',
    durationMinutes: 30,
    performers: 4,
    price: null,
  },
] as const;

export async function seedEventCustomization(
  manager: EntityManager,
): Promise<void> {
  const themesRepo = manager.getRepository(Theme);
  const stylesRepo = manager.getRepository(Style);
  const performancesRepo = manager.getRepository(EventPerformance);

  const themes = new Map<string, Theme>();

  for (const name of THEME_NAMES) {
    let theme = await themesRepo.findOne({ where: { name } });

    if (!theme) {
      theme = await themesRepo.save(themesRepo.create({ name }));
    }

    themes.set(name, theme);
  }

  const styles = new Map<string, Style>();

  for (const group of STYLE_DATA) {
    const theme = themes.get(group.theme);

    if (!theme) {
      throw new Error(`Theme not found: ${group.theme}`);
    }

    for (const name of group.styles) {
      let style = await stylesRepo.findOne({
        where: { name, theme: { id: theme.id } },
      });

      if (!style) {
        style = await stylesRepo.save(
          stylesRepo.create({ name, theme }),
        );
      }

      styles.set(name, style);
    }
  }

  for (const data of PERFORMANCE_DATA) {
    const style = styles.get(data.style);

    if (!style) {
      throw new Error(`Style not found: ${data.style}`);
    }

    let performance = await performancesRepo.findOne({
      where: { name: data.name, style: { id: style.id } },
    });

    if (!performance) {
      performance = performancesRepo.create({
        name: data.name,
        style,
        durationMinutes: data.durationMinutes,
        defaultPerformersCount: data.performers,
        estimatedPrice: data.price,
      });
    } else {
      performance.durationMinutes = data.durationMinutes;
      performance.defaultPerformersCount = data.performers;
      performance.estimatedPrice = data.price;
    }

    await performancesRepo.save(performance);
  }
}
