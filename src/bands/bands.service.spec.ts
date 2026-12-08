import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';

import { BandsService } from './bands.service.js';
import { Band } from './entities/band.entity.js';
import { BandMedia } from './entities/band-media.entity.js';
import { Song } from './entities/song.entity.js';
import { BandPackage } from './entities/band-package.entity.js';
import { Addon } from './entities/addon.entity.js';
import { BandContact } from './entities/band-contact.entity.js';
import { PerformanceType } from './entities/performance-type.entity.js';

describe('BandsService', () => {
  let service: BandsService;

  const bandsRepository = {
    findAndCount: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
  };

  const mediaRepository = {
    create: vi.fn((data) => data),
    save: vi.fn(),
    delete: vi.fn(),
  };

  const songsRepository = {
    create: vi.fn((data) => data),
    save: vi.fn(),
    delete: vi.fn(),
  };

  const packagesRepository = {
    create: vi.fn((data) => data),
    save: vi.fn(),
    delete: vi.fn(),
  };

  const addonsRepository = {
    create: vi.fn((data) => data),
    save: vi.fn(),
    delete: vi.fn(),
  };

  const contactsRepository = {
    create: vi.fn((data) => data),
    save: vi.fn(),
    delete: vi.fn(),
  };

  const performanceTypesRepository = {
    findBy: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BandsService,
        { provide: getRepositoryToken(Band), useValue: bandsRepository },
        { provide: getRepositoryToken(BandMedia), useValue: mediaRepository },
        { provide: getRepositoryToken(Song), useValue: songsRepository },
        {
          provide: getRepositoryToken(BandPackage),
          useValue: packagesRepository,
        },
        { provide: getRepositoryToken(Addon), useValue: addonsRepository },
        {
          provide: getRepositoryToken(BandContact),
          useValue: contactsRepository,
        },
        {
          provide: getRepositoryToken(PerformanceType),
          useValue: performanceTypesRepository,
        },
      ],
    }).compile();

    service = module.get(BandsService);
  });

  const mockBand = (overrides = {}): Band =>
    ({
      id: 'band-1',
      name: 'فرقة ليالي الشام',
      description: 'فرقة تراثية شامية',
      bandType: 'تراثية شامية',
      basePrice: '350.00',
      genreId: null,
      categoryId: null,
      bandComposition: null,
      memberCount: 5,
      properties: {},
      media: [],
      songs: [],
      packages: [],
      addons: [],
      contacts: [],
      performanceTypes: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    }) as Band;

  describe('findAll', () => {
    it('returns paginated bands with their relations ordered by creation date', async () => {
      const bands = [mockBand()];
      bandsRepository.findAndCount.mockResolvedValue([bands, 1]);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(result).toEqual({
        items: bands,
        total: 1,
        page: 1,
        limit: 20,
      });

      expect(bandsRepository.findAndCount).toHaveBeenCalledWith({
        where: {},
        relationLoadStrategy: 'query',
        relations: {
          media: true,
          songs: true,
          packages: true,
          addons: true,
          contacts: true,
          performanceTypes: true,
        },
        order: { createdAt: 'DESC' },
        skip: 0,
        take: 20,
      });
    });

    it('returns an empty paginated result when no bands exist', async () => {
      bandsRepository.findAndCount.mockResolvedValue([[], 0]);

      const result = await service.findAll({ page: 1, limit: 20 });

      expect(result).toEqual({
        items: [],
        total: 0,
        page: 1,
        limit: 20,
      });
    });
  });

  describe('create', () => {
    it('creates a band successfully and converts basePrice to string', async () => {
      const dto = {
        name: 'فرقة جديدة',
        bandType: 'تراثية شامية',
        basePrice: 350,
      };

      const createdBand = { ...dto, basePrice: '350' };
      const savedBand = mockBand({ name: dto.name, basePrice: '350' });

      bandsRepository.create.mockReturnValue(createdBand);
      bandsRepository.save.mockResolvedValue({ id: 'band-1' });
      bandsRepository.findOne.mockResolvedValue(savedBand);

      const result = await service.create(dto as any);

      expect(bandsRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: dto.name,
          bandType: dto.bandType,
          basePrice: '350',
          performanceTypes: [],
        }),
      );
      expect(bandsRepository.save).toHaveBeenCalledWith(createdBand);
      expect(result).toEqual(savedBand);
    });

    it('rejects creation when the band has more than three images', async () => {
      const dto = {
        name: 'فرقة جديدة',
        bandType: 'تراثية شامية',
        media: [
          { mediaUrl: '/1.png', mediaType: 'image' },
          { mediaUrl: '/2.png', mediaType: 'image' },
          { mediaUrl: '/3.png', mediaType: 'image' },
          { mediaUrl: '/4.png', mediaType: 'image' },
        ],
      };

      await expect(service.create(dto as any)).rejects.toThrow(
        'A band can have up to 3 images',
      );

      expect(bandsRepository.save).not.toHaveBeenCalled();
    });

    it('rejects creation when a performance type does not exist', async () => {
      performanceTypesRepository.findBy.mockResolvedValue([]);

      const dto = {
        name: 'فرقة جديدة',
        bandType: 'تراثية شامية',
        performanceTypeIds: ['missing-id'],
      };

      await expect(service.create(dto as any)).rejects.toThrow(
        'One or more performance types were not found',
      );

      expect(bandsRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('updates band fields and returns updated details', async () => {
      const band = mockBand();
      const updatedBand = mockBand({
        name: 'فرقة محدثة',
        basePrice: '450',
      });

      bandsRepository.findOne
        .mockResolvedValueOnce(band)
        .mockResolvedValueOnce(updatedBand);

      bandsRepository.save.mockResolvedValue(updatedBand);

      const result = await service.update('band-1', {
        name: 'فرقة محدثة',
        basePrice: 450,
      } as any);

      expect(bandsRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'فرقة محدثة',
          basePrice: '450',
        }),
      );
      expect(result).toEqual(updatedBand);
    });

    it('replaces songs when songs are provided', async () => {
      const band = mockBand();

      bandsRepository.findOne
        .mockResolvedValueOnce(band)
        .mockResolvedValueOnce(band);

      bandsRepository.save.mockResolvedValue(band);

      await service.update('band-1', {
        songs: [{ title: 'يا شام' }],
      } as any);

      expect(songsRepository.delete).toHaveBeenCalledWith({
        bandId: 'band-1',
      });

      expect(songsRepository.save).toHaveBeenCalledWith([
        { title: 'يا شام', bandId: 'band-1' },
      ]);
    });

    it('throws NotFoundException when updating an unknown band', async () => {
      bandsRepository.findOne.mockResolvedValue(null);

      await expect(
        service.update('unknown-band', { name: 'New name' } as any),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(bandsRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('removes an existing band', async () => {
      const band = mockBand();

      bandsRepository.findOne.mockResolvedValue(band);
      bandsRepository.remove = vi.fn().mockResolvedValue(band);

      await service.remove('band-1');

      expect(bandsRepository.remove).toHaveBeenCalledWith(band);
    });

    it('throws NotFoundException when removing an unknown band', async () => {
      bandsRepository.findOne.mockResolvedValue(null);

      await expect(
        service.remove('unknown-band'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('findOne', () => {
    it('returns a band with all its relations', async () => {
      const band = mockBand();
      bandsRepository.findOne.mockResolvedValue(band);

      const result = await service.findOne('band-1');

      expect(result).toEqual(band);

      expect(bandsRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'band-1' },
        relations: {
          media: true,
          songs: true,
          packages: true,
          addons: true,
          contacts: true,
          performanceTypes: true,
        },
      });
    });

    it('throws NotFoundException when the band does not exist', async () => {
      bandsRepository.findOne.mockResolvedValue(null);

      await expect(
        service.findOne('unknown-band'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
