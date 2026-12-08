import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Band } from '../bands/entities/band.entity.js';
import type { User } from '../users/entities/user.entity.js';
import { CreateFavoriteDto } from './dto/create-favorite.dto.js';
import { UserFavoriteBand } from './entities/user-favorite-band.entity.js';
import { FavoritesService } from './favorites.service.js';

const IDS = {
  user: '11111111-1111-4111-8111-111111111111',
  otherUser: '12111111-1111-4111-8111-111111111111',
  band: '22222222-2222-4222-8222-222222222222',
  media: '33333333-3333-4333-8333-333333333333',
  performanceType: '44444444-4444-4444-8444-444444444444',
};

const CREATED_AT = new Date('2026-12-04T10:00:00.000Z');

function createFavoritesRepository() {
  return {
    insert: vi.fn(),
    findOne: vi.fn(),
    delete: vi.fn(),
    findAndCount: vi.fn(),
  };
}

function createReadRepository() {
  return {
    findOne: vi.fn(),
  };
}

function favoriteFixture(
  overrides: Partial<UserFavoriteBand> = {},
): UserFavoriteBand {
  return {
    userId: IDS.user,
    bandId: IDS.band,
    createdAt: CREATED_AT,
    user: {
      id: IDS.user,
      fullName: 'اسم المستخدم',
      phone: '0999000000',
      passwordHash: 'stored-hash',
    } as unknown as User,
    band: {
      id: IDS.band,
      name: 'ليالي الشام',
      description: 'فرقة موسيقية شامية',
      bandType: 'Traditional',
      basePrice: '350.00',
      media: [
        {
          id: IDS.media,
          bandId: IDS.band,
          mediaUrl: '/uploads/bands/example.png',
          mediaType: 'image',
          createdAt: CREATED_AT,
        },
      ],
      performanceTypes: [
        {
          id: IDS.performanceType,
          name: 'Traditional',
          description: null,
          bands: [],
        },
      ],
      songs: [{ id: 'song-1', title: 'internal song' }],
      packages: [{ id: 'package-1', name: 'internal package' }],
      addons: [{ id: 'addon-1', name: 'internal addon' }],
      contacts: [{ id: 'contact-1', contactValue: 'private contact' }],
    } as unknown as Band,
    ...overrides,
  } as UserFavoriteBand;
}

function expectedFavoriteResponse() {
  return {
    favoritedAt: CREATED_AT,
    band: {
      id: IDS.band,
      name: 'ليالي الشام',
      description: 'فرقة موسيقية شامية',
      bandType: 'Traditional',
      basePrice: '350.00',
      media: [
        {
          id: IDS.media,
          mediaUrl: '/uploads/bands/example.png',
          mediaType: 'image',
        },
      ],
      performanceTypes: [
        {
          id: IDS.performanceType,
          name: 'Traditional',
        },
      ],
    },
  };
}

function createDto(overrides: Partial<CreateFavoriteDto> = {}): CreateFavoriteDto {
  return {
    bandId: IDS.band,
    ...overrides,
  };
}

describe('FavoritesService', () => {
  let service: FavoritesService;
  let favoritesRepository: ReturnType<typeof createFavoritesRepository>;
  let bandsRepository: ReturnType<typeof createReadRepository>;

  beforeEach(async () => {
    favoritesRepository = createFavoritesRepository();
    bandsRepository = createReadRepository();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FavoritesService,
        {
          provide: getRepositoryToken(UserFavoriteBand),
          useValue: favoritesRepository,
        },
        { provide: getRepositoryToken(Band), useValue: bandsRepository },
      ],
    }).compile();

    service = module.get(FavoritesService);
  });

  describe('add', () => {
    beforeEach(() => {
      bandsRepository.findOne.mockResolvedValue({ id: IDS.band } as Band);
      favoritesRepository.insert.mockResolvedValue({});
      favoritesRepository.findOne.mockResolvedValue(favoriteFixture());
    });

    it('inserts the authenticated user id and the requested band id', async () => {
      await service.add(IDS.user, createDto());

      expect(bandsRepository.findOne).toHaveBeenCalledWith({
        where: { id: IDS.band },
        select: { id: true },
      });
      expect(favoritesRepository.insert).toHaveBeenCalledWith({
        userId: IDS.user,
        bandId: IDS.band,
      });
    });

    it('re-reads the favorite with only media and performance types', async () => {
      await service.add(IDS.user, createDto());

      expect(favoritesRepository.findOne).toHaveBeenCalledWith({
        where: { userId: IDS.user, bandId: IDS.band },
        relations: {
          band: {
            media: true,
            performanceTypes: true,
          },
        },
      });
    });

    it('returns the light band response with the database timestamp', async () => {
      const result = await service.add(IDS.user, createDto());

      expect(result).toEqual(expectedFavoriteResponse());
      expect(favoritesRepository.findOne).toHaveBeenCalledTimes(1);
    });

    it('rejects a missing band with 404 and does not insert', async () => {
      bandsRepository.findOne.mockResolvedValue(null);

      await expect(service.add(IDS.user, createDto())).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(favoritesRepository.insert).not.toHaveBeenCalled();
      expect(favoritesRepository.findOne).not.toHaveBeenCalled();
    });

    it('rejects a favorite that disappeared before the re-read with 404', async () => {
      favoritesRepository.findOne.mockResolvedValue(null);

      await expect(service.add(IDS.user, createDto())).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('converts the direct PK_user_favorite_bands unique violation to 409', async () => {
      const error = {
        code: '23505',
        constraint: 'PK_user_favorite_bands',
      };
      favoritesRepository.insert.mockRejectedValue(error);

      await expect(service.add(IDS.user, createDto())).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(favoritesRepository.findOne).not.toHaveBeenCalled();
    });

    it('converts a driver-wrapped PK_user_favorite_bands unique violation to 409', async () => {
      favoritesRepository.insert.mockRejectedValue({
        driverError: {
          code: '23505',
          constraint: 'PK_user_favorite_bands',
        },
      });

      await expect(service.add(IDS.user, createDto())).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('rethrows a unique violation on another constraint', async () => {
      const error = {
        code: '23505',
        constraint: 'UQ_user_favorite_bands_other',
      };
      favoritesRepository.insert.mockRejectedValue(error);

      await expect(service.add(IDS.user, createDto())).rejects.toBe(error);
      await expect(service.add(IDS.user, createDto())).rejects.not.toBeInstanceOf(
        ConflictException,
      );
    });

    it('rethrows a foreign key violation without converting it', async () => {
      const error = { code: '23503', constraint: 'FK_user_favorite_bands_band' };
      favoritesRepository.insert.mockRejectedValue(error);

      await expect(service.add(IDS.user, createDto())).rejects.toBe(error);
    });

    it('rethrows other database errors without converting them', async () => {
      const error = new Error('connection terminated');
      favoritesRepository.insert.mockRejectedValue(error);

      await expect(service.add(IDS.user, createDto())).rejects.toBe(error);
    });
  });

  describe('remove', () => {
    it('deletes the favorite scoped by user id and band id', async () => {
      favoritesRepository.delete.mockResolvedValue({ affected: 1 });

      await expect(service.remove(IDS.user, IDS.band)).resolves.toBeUndefined();
      expect(favoritesRepository.delete).toHaveBeenCalledWith({
        userId: IDS.user,
        bandId: IDS.band,
      });
    });

    it('rejects a missing favorite with 404', async () => {
      favoritesRepository.delete.mockResolvedValue({ affected: 0 });

      await expect(service.remove(IDS.user, IDS.band)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('never deletes another user favorite', async () => {
      favoritesRepository.delete.mockResolvedValue({ affected: 0 });

      await expect(
        service.remove(IDS.user, IDS.band),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(favoritesRepository.delete).toHaveBeenCalledWith({
        userId: IDS.user,
        bandId: IDS.band,
      });
      expect(favoritesRepository.delete).not.toHaveBeenCalledWith({
        bandId: IDS.band,
      });
    });
  });

  describe('findAll', () => {
    it('applies pagination, ordering and returns the total', async () => {
      favoritesRepository.findAndCount.mockResolvedValue([
        [favoriteFixture()],
        1,
      ]);

      const result = await service.findAll(IDS.user, { page: 2, limit: 5 });

      expect(favoritesRepository.findAndCount).toHaveBeenCalledWith({
        where: { userId: IDS.user },
        relations: {
          band: {
            media: true,
            performanceTypes: true,
          },
        },
        relationLoadStrategy: 'query',
        order: { createdAt: 'DESC', bandId: 'DESC' },
        skip: 5,
        take: 5,
      });
      expect(result).toEqual({
        items: [expectedFavoriteResponse()],
        total: 1,
        page: 2,
        limit: 5,
      });
    });

    it('uses page 1 and limit 20 by default', async () => {
      favoritesRepository.findAndCount.mockResolvedValue([[], 0]);

      const result = await service.findAll(IDS.user, {});

      expect(favoritesRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 20 }),
      );
      expect(result).toEqual({ items: [], total: 0, page: 1, limit: 20 });
    });

    it('orders by createdAt descending then bandId descending', async () => {
      favoritesRepository.findAndCount.mockResolvedValue([
        [favoriteFixture()],
        1,
      ]);

      await service.findAll(IDS.user, {});

      expect(favoritesRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          order: { createdAt: 'DESC', bandId: 'DESC' },
        }),
      );
    });

    it('returns an empty list when the user has no favorites', async () => {
      favoritesRepository.findAndCount.mockResolvedValue([[], 0]);

      const result = await service.findAll(IDS.user, {});

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('does not expose user data or other band relations', async () => {
      favoritesRepository.findAndCount.mockResolvedValue([
        [favoriteFixture()],
        1,
      ]);

      const result = await service.findAll(IDS.user, {});
      const item = result.items[0];

      expect(Object.keys(item).sort()).toEqual(['band', 'favoritedAt'].sort());
      expect(Object.keys(item.band).sort()).toEqual(
        [
          'bandType',
          'basePrice',
          'description',
          'id',
          'media',
          'name',
          'performanceTypes',
        ].sort(),
      );
      expect(Object.keys(item.band.media[0]).sort()).toEqual(
        ['id', 'mediaType', 'mediaUrl'].sort(),
      );

      const serialized = JSON.stringify(result);
      expect(serialized).not.toContain('passwordHash');
      expect(serialized).not.toContain('0999000000');
      expect(serialized).not.toContain('internal song');
      expect(serialized).not.toContain('internal package');
      expect(serialized).not.toContain('internal addon');
      expect(serialized).not.toContain('private contact');
    });

    it('loads only media and performance types from the band', async () => {
      favoritesRepository.findAndCount.mockResolvedValue([
        [favoriteFixture()],
        1,
      ]);

      await service.findAll(IDS.user, {});

      const call = favoritesRepository.findAndCount.mock.calls[0][0] as {
        relations: { band: Record<string, boolean> };
      };

      expect(call.relations.band).toEqual({
        media: true,
        performanceTypes: true,
      });
    });
  });
});
