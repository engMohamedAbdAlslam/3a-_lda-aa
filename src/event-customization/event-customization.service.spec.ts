import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';

import { EventCustomizationService } from './event-customization.service.js';
import { Theme } from './entities/theme.entity.js';
import { Style } from './entities/style.entity.js';
import { EventPerformance } from './entities/event-performance.entity.js';
import { RedisService } from '../redis/redis.service.js';

describe('EventCustomizationService', () => {
  let service: EventCustomizationService;

  const themesRepository = {
    find: vi.fn(),
  };

  const stylesRepository = {
    find: vi.fn(),
    findOne: vi.fn(),
  };

  const performancesRepository = {
    find: vi.fn(),
  };

  const redisService = {
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    redisService.get.mockResolvedValue(null);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventCustomizationService,
        {
          provide: getRepositoryToken(Theme),
          useValue: themesRepository,
        },
        {
          provide: getRepositoryToken(Style),
          useValue: stylesRepository,
        },
        {
          provide: getRepositoryToken(EventPerformance),
          useValue: performancesRepository,
        },
        {
          provide: RedisService,
          useValue: redisService,
        },
      ],
    }).compile();

    service = module.get<EventCustomizationService>(
      EventCustomizationService,
    );
  });

  describe('findThemes', () => {
    it('returns an empty array when no themes exist', async () => {
      themesRepository.find.mockResolvedValue([]);

      await expect(service.findThemes()).resolves.toEqual([]);

      expect(stylesRepository.find).not.toHaveBeenCalled();
    });

    it('returns themes with their related styles', async () => {
      const themes = [
        { id: 'theme-1', name: 'Arabic' },
        { id: 'theme-2', name: 'Asian' },
      ];

      const styles = [
        {
          id: 'style-1',
          name: 'Shami',
          theme: themes[0],
        },
        {
          id: 'style-2',
          name: 'Egyptian',
          theme: themes[0],
        },
        {
          id: 'style-3',
          name: 'Indian',
          theme: themes[1],
        },
      ];

      themesRepository.find.mockResolvedValue(themes);
      stylesRepository.find.mockResolvedValue(styles);

      const result = await service.findThemes();

      expect(result).toEqual([
        {
          ...themes[0],
          styles: [styles[0], styles[1]],
        },
        {
          ...themes[1],
          styles: [styles[2]],
        },
      ]);

      expect(themesRepository.find).toHaveBeenCalledWith({
        order: { name: 'ASC' },
      });

      expect(stylesRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          relations: { theme: true },
          order: { name: 'ASC' },
        }),
      );
    });
  });

  describe('findPerformancesByStyle', () => {
    it('returns performances belonging to the requested style', async () => {
      const style = { id: 'style-1', name: 'Shami' };
      const performances = [
        { id: 'performance-1', name: 'Dabkeh' },
        { id: 'performance-2', name: 'Arada' },
      ];

      stylesRepository.findOne.mockResolvedValue(style);
      performancesRepository.find.mockResolvedValue(performances);

      await expect(
        service.findPerformancesByStyle('style-1'),
      ).resolves.toEqual(performances);

      expect(stylesRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'style-1' },
      });

      expect(performancesRepository.find).toHaveBeenCalledWith({
        where: { style: { id: 'style-1' } },
        order: { name: 'ASC' },
      });
    });

    it('throws NotFoundException when the style does not exist', async () => {
      stylesRepository.findOne.mockResolvedValue(null);

      await expect(
        service.findPerformancesByStyle('unknown-style'),
      ).rejects.toThrow(NotFoundException);

      expect(performancesRepository.find).not.toHaveBeenCalled();
    });
  });

  describe('findAllPerformances', () => {
    it('returns all performances with their style and theme relations', async () => {
      const performances = [
        {
          id: 'performance-1',
          name: 'Dabkeh',
          style: {
            id: 'style-1',
            name: 'Shami',
            theme: {
              id: 'theme-1',
              name: 'Arabic',
            },
          },
        },
      ];

      performancesRepository.find.mockResolvedValue(performances);

      await expect(service.findAllPerformances()).resolves.toEqual(
        performances,
      );

      expect(performancesRepository.find).toHaveBeenCalledWith({
        relations: { style: { theme: true } },
        order: { name: 'ASC' },
      });
    });

    it('returns an empty array when no performances exist', async () => {
      performancesRepository.find.mockResolvedValue([]);

      await expect(service.findAllPerformances()).resolves.toEqual([]);
    });
  });

  describe('Redis caching', () => {
    it('returns cached themes without querying the database', async () => {
      const cachedThemes = [
        { id: 'theme-1', name: 'Arabic', styles: [] },
      ];

      redisService.get.mockResolvedValue(cachedThemes);

      await expect(service.findThemes()).resolves.toEqual(cachedThemes);

      expect(themesRepository.find).not.toHaveBeenCalled();
      expect(stylesRepository.find).not.toHaveBeenCalled();
    });

    it('returns cached style performances without querying repositories', async () => {
      const cachedPerformances = [
        { id: 'performance-1', name: 'Dabkeh' },
      ];

      redisService.get.mockResolvedValue(cachedPerformances);

      await expect(
        service.findPerformancesByStyle('style-1'),
      ).resolves.toEqual(cachedPerformances);

      expect(stylesRepository.findOne).not.toHaveBeenCalled();
      expect(performancesRepository.find).not.toHaveBeenCalled();
    });

    it('returns cached performances without querying the database', async () => {
      const cachedPerformances = [
        { id: 'performance-1', name: 'Salsa' },
      ];

      redisService.get.mockResolvedValue(cachedPerformances);

      await expect(
        service.findAllPerformances(),
      ).resolves.toEqual(cachedPerformances);

      expect(performancesRepository.find).not.toHaveBeenCalled();
    });

    it('stores themes in Redis for 300 seconds after a cache miss', async () => {
      const themes = [{ id: 'theme-1', name: 'Arabic' }];

      themesRepository.find.mockResolvedValue(themes);
      stylesRepository.find.mockResolvedValue([]);

      await service.findThemes();

      expect(redisService.set).toHaveBeenCalledWith(
        'event-customization:themes',
        [{ ...themes[0], styles: [] }],
        300,
      );
    });
  });

});
