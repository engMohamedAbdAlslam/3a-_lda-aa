import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Band } from '../bands/entities/band.entity.js';
import { PaginatedResult } from '../common/pagination/paginated-result.type.js';
import { CreateFavoriteDto } from './dto/create-favorite.dto.js';
import {
  CreateFavoriteResponseDto,
  FavoriteBandResponseDto,
} from './dto/favorite-band-response.dto.js';
import { FavoriteListQueryDto } from './dto/favorite-list-query.dto.js';
import { UserFavoriteBand } from './entities/user-favorite-band.entity.js';

const FAVORITE_PRIMARY_KEY_CONSTRAINT = 'PK_user_favorite_bands';
const FAVORITE_ALREADY_EXISTS_MESSAGE = 'Band already in favorites';
const FAVORITE_NOT_FOUND_MESSAGE = 'Favorite not found';
const BAND_NOT_FOUND_MESSAGE = 'Band not found';
const POSTGRES_UNIQUE_VIOLATION = '23505';

interface PostgresErrorShape {
  code?: string;
  constraint?: string;
  driverError?: {
    code?: string;
    constraint?: string;
  };
}

@Injectable()
export class FavoritesService {
  constructor(
    @InjectRepository(UserFavoriteBand)
    private readonly favoritesRepository: Repository<UserFavoriteBand>,
    @InjectRepository(Band)
    private readonly bandsRepository: Repository<Band>,
  ) {}

  async add(
    userId: string,
    dto: CreateFavoriteDto,
  ): Promise<CreateFavoriteResponseDto> {
    await this.assertBandExists(dto.bandId);

    try {
      await this.favoritesRepository.insert({
        userId,
        bandId: dto.bandId,
      });
    } catch (error) {
      if (this.isDuplicateFavorite(error)) {
        throw new ConflictException(FAVORITE_ALREADY_EXISTS_MESSAGE);
      }

      throw error;
    }

    const favorite = await this.favoritesRepository.findOne({
      where: { userId, bandId: dto.bandId },
      relations: {
        band: {
          media: true,
          performanceTypes: true,
        },
      },
    });

    if (!favorite) {
      throw new NotFoundException(FAVORITE_NOT_FOUND_MESSAGE);
    }

    return this.toResponse(favorite);
  }

  async remove(userId: string, bandId: string): Promise<void> {
    const result = await this.favoritesRepository.delete({ userId, bandId });

    if (!result.affected) {
      throw new NotFoundException(FAVORITE_NOT_FOUND_MESSAGE);
    }
  }

  async findAll(
    userId: string,
    query: FavoriteListQueryDto,
  ): Promise<PaginatedResult<FavoriteBandResponseDto>> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const [favorites, total] = await this.favoritesRepository.findAndCount({
      where: { userId },
      relations: {
        band: {
          media: true,
          performanceTypes: true,
        },
      },
      relationLoadStrategy: 'query',
      order: { createdAt: 'DESC', bandId: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items: favorites.map((favorite) => this.toResponse(favorite)),
      total,
      page,
      limit,
    };
  }

  private async assertBandExists(bandId: string): Promise<void> {
    const band = await this.bandsRepository.findOne({
      where: { id: bandId },
      select: { id: true },
    });

    if (!band) {
      throw new NotFoundException(BAND_NOT_FOUND_MESSAGE);
    }
  }

  private toResponse(favorite: UserFavoriteBand): FavoriteBandResponseDto {
    return {
      favoritedAt: favorite.createdAt,
      band: {
        id: favorite.band.id,
        name: favorite.band.name,
        description: favorite.band.description,
        bandType: favorite.band.bandType,
        basePrice: favorite.band.basePrice,
        media: (favorite.band.media ?? []).map((media) => ({
          id: media.id,
          mediaUrl: media.mediaUrl,
          mediaType: media.mediaType,
        })),
        performanceTypes: (favorite.band.performanceTypes ?? []).map(
          (performanceType) => ({
            id: performanceType.id,
            name: performanceType.name,
          }),
        ),
      },
    };
  }

  private isDuplicateFavorite(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }

    const candidate = error as PostgresErrorShape;
    const code = candidate.code ?? candidate.driverError?.code;
    const constraint = candidate.constraint ?? candidate.driverError?.constraint;

    return (
      code === POSTGRES_UNIQUE_VIOLATION &&
      constraint === FAVORITE_PRIMARY_KEY_CONSTRAINT
    );
  }
}
