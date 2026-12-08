import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Theme } from './entities/theme.entity.js';
import { Style } from './entities/style.entity.js';
import { EventPerformance } from './entities/event-performance.entity.js';
import { RedisService } from '../redis/redis.service.js';

@Injectable()
export class EventCustomizationService {
  private readonly cacheTtlSeconds = 300;

  constructor(
    @InjectRepository(Theme)
    private readonly themesRepository: Repository<Theme>,
    @InjectRepository(Style)
    private readonly stylesRepository: Repository<Style>,
    @InjectRepository(EventPerformance)
    private readonly performancesRepository: Repository<EventPerformance>,
    private readonly redisService: RedisService,
  ) {}

  async findThemes() {
    const cacheKey = 'event-customization:themes';

    const cached = await this.redisService.get<unknown[]>(cacheKey);

    if (cached !== null) {
      return cached;
    }

    const themes = await this.themesRepository.find({
      order: { name: 'ASC' },
    });

    if (themes.length === 0) {
      await this.redisService.set(cacheKey, [], this.cacheTtlSeconds);
      return [];
    }

    const styles = await this.stylesRepository.find({
      where: { theme: { id: In(themes.map((theme) => theme.id)) } },
      relations: { theme: true },
      order: { name: 'ASC' },
    });

    const stylesByTheme = new Map<string, Style[]>();

    for (const style of styles) {
      const themeId = style.theme.id;
      const themeStyles = stylesByTheme.get(themeId) ?? [];

      themeStyles.push(style);
      stylesByTheme.set(themeId, themeStyles);
    }

    const result = themes.map((theme) => ({
      ...theme,
      styles: stylesByTheme.get(theme.id) ?? [],
    }));

    await this.redisService.set(
      cacheKey,
      result,
      this.cacheTtlSeconds,
    );

    return result;
  }

  async findPerformancesByStyle(styleId: string) {
    const cacheKey = `event-customization:style:${styleId}:performances`;

    const cached = await this.redisService.get<unknown[]>(cacheKey);

    if (cached !== null) {
      return cached;
    }

    const style = await this.stylesRepository.findOne({
      where: { id: styleId },
    });

    if (!style) {
      throw new NotFoundException('Style not found');
    }

    const performances = await this.performancesRepository.find({
      where: { style: { id: styleId } },
      order: { name: 'ASC' },
    });

    await this.redisService.set(
      cacheKey,
      performances,
      this.cacheTtlSeconds,
    );

    return performances;
  }

  async findAllPerformances() {
    const cacheKey = 'event-customization:performances';

    const cached = await this.redisService.get<unknown[]>(cacheKey);

    if (cached !== null) {
      return cached;
    }

    const performances = await this.performancesRepository.find({
      relations: { style: { theme: true } },
      order: { name: 'ASC' },
    });

    await this.redisService.set(
      cacheKey,
      performances,
      this.cacheTtlSeconds,
    );

    return performances;
  }
}
