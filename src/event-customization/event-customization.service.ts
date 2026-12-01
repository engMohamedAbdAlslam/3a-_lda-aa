import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Theme } from './entities/theme.entity.js';
import { Style } from './entities/style.entity.js';
import { EventPerformance } from './entities/event-performance.entity.js';

@Injectable()
export class EventCustomizationService {
  constructor(
    @InjectRepository(Theme)
    private readonly themesRepository: Repository<Theme>,
    @InjectRepository(Style)
    private readonly stylesRepository: Repository<Style>,
    @InjectRepository(EventPerformance)
    private readonly performancesRepository: Repository<EventPerformance>,
  ) {}

  async findThemes() {
    const themes = await this.themesRepository.find({
      order: { name: 'ASC' },
    });

    if (themes.length === 0) {
      return [];
    }

    const styles = await this.stylesRepository.find({
      where: { theme: { id: In(themes.map((theme) => theme.id)) } },
      relations: { theme: true },
      order: { name: 'ASC' },
    });

    return themes.map((theme) => ({
      ...theme,
      styles: styles.filter((style) => style.theme.id === theme.id),
    }));
  }

  async findPerformancesByStyle(styleId: string) {
    const style = await this.stylesRepository.findOne({
      where: { id: styleId },
    });

    if (!style) {
      throw new NotFoundException('Style not found');
    }

    return this.performancesRepository.find({
      where: { style: { id: styleId } },
      order: { name: 'ASC' },
    });
  }

  findAllPerformances() {
    return this.performancesRepository.find({
      relations: { style: { theme: true } },
      order: { name: 'ASC' },
    });
  }
}
