
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Band } from './entities/band.entity.js';
import { Song } from '../songs/entities/song.entity.js';
import { BandMedia } from '../band-media/entities/band-media.entity.js';
import { PerformanceType } from '../performance-types/entities/performance-type.entity.js';
import { FindBandsQueryDto } from './dto/find-bands-query.dto.js';
import { CreateSongDto } from './dto/create-song.dto.js';
import { BandMediaDto } from './dto/band-media.dto.js';
import { RedisService } from '../redis/redis.service.js';

@Injectable()
export class BandsService {
  constructor(
    @InjectRepository(Band)
    private readonly bandsRepository: Repository<Band>,
    @InjectRepository(Song)
    private readonly songsRepository: Repository<Song>,
    @InjectRepository(BandMedia)
    private readonly mediaRepository: Repository<BandMedia>,
    @InjectRepository(PerformanceType)
    private readonly performanceTypesRepository: Repository<PerformanceType>,
    private readonly redisService: RedisService,
  ) {}

  async findAll(query: FindBandsQueryDto) {
    const { page, limit, genreId, categoryId, search } = query;

    const cacheKey = `bands:list:${JSON.stringify({
      page,
      limit,
      genreId: genreId ?? null,
      categoryId: categoryId ?? null,
      search: search ?? null,
    })}`;

    // Try Redis first
    try {
      const cachedResult = await this.redisService.get<{
        items: ReturnType<BandsService['toBandResponse']>[];
        page: number;
        limit: number;
        total: number;
      }>(cacheKey);

      if (cachedResult !== null) {
        return cachedResult;
      }
    } catch {
      // Continue with PostgreSQL if Redis is unavailable
    }

    // Get data from PostgreSQL
    const qb = this.bandsRepository
      .createQueryBuilder('band')
      .leftJoinAndSelect('band.genre', 'genre')
      .leftJoinAndSelect('band.category', 'category')
      .leftJoinAndSelect('band.performanceTypes', 'performanceType')
      .orderBy('band.name', 'ASC');

    if (genreId) {
      qb.andWhere('band.genreId = :genreId', { genreId });
    }

    if (categoryId) {
      qb.andWhere('band.categoryId = :categoryId', { categoryId });
    }

    if (search) {
      qb.andWhere('band.name ILIKE :search', {
        search: `%${search}%`,
      });
    }

    const [bands, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const result = {
      items: bands.map((band) => this.toBandResponse(band)),
      page,
      limit,
      total,
    };

    // Save result in Redis for 5 minutes
    try {
      await this.redisService.set(cacheKey, result, 300);
    } catch {
      // Do not fail the API if caching fails
    }

    return result;
  }

  async findOne(bandId: string) {
    const band = await this.bandsRepository.findOne({
      where: { id: bandId },
      relations: {
        genre: true,
        category: true,
        media: true,
        contacts: true,
        performanceTypes: true,
      },
    });

    if (!band) {
      throw new NotFoundException('Band not found');
    }

    return {
      ...this.toBandResponse(band),
      media: band.media.map((media) => ({
        id: media.id,
        bandId: media.bandId,
        mediaUrl: media.mediaUrl,
        mediaType: media.mediaType,
      })),
      contacts: band.contacts.map((contact) => ({
        id: contact.id,
        contactType: contact.contactType,
        contactValue: contact.contactValue,
      })),
    };
  }

  async findSongs(bandId: string) {
    await this.ensureBandExists(bandId);

    const songs = await this.songsRepository
      .createQueryBuilder('song')
      .innerJoinAndSelect('song.performanceType', 'performanceType')
      .innerJoin(
        'performanceType.bands',
        'band',
        'band.id = :bandId',
        { bandId },
      )
      .orderBy('performanceType.name', 'ASC')
      .addOrderBy('song.title', 'ASC')
      .getMany();

    return songs.map((song) => ({
      id: song.id,
      title: song.title,
      performanceTypeId: song.performanceTypeId,
      performanceTypeName: song.performanceType.name,
    }));
  }

  async createSong(bandId: string, dto: CreateSongDto) {
    await this.ensureBandExists(bandId);

    const performanceType = await this.performanceTypesRepository.findOne({
      where: { id: dto.performanceTypeId },
      relations: { bands: true },
    });

    if (!performanceType) {
      throw new NotFoundException('Performance type not found');
    }

    const belongsToBand = performanceType.bands.some(
      (band) => band.id === bandId,
    );

    if (!belongsToBand) {
      throw new BadRequestException(
        'Performance type does not belong to this band',
      );
    }

    const song = this.songsRepository.create({
      performanceTypeId: performanceType.id,
      title: dto.title,
    });

    const saved = await this.songsRepository.save(song);

    return {
      id: saved.id,
      title: saved.title,
      performanceTypeId: saved.performanceTypeId,
      performanceTypeName: performanceType.name,
    };
  }

  async deleteSong(bandId: string, songId: string): Promise<void> {
    await this.ensureBandExists(bandId);

    const song = await this.songsRepository
      .createQueryBuilder('song')
      .innerJoin('song.performanceType', 'performanceType')
      .innerJoin(
        'performanceType.bands',
        'band',
        'band.id = :bandId',
        { bandId },
      )
      .where('song.id = :songId', { songId })
      .getOne();

    if (!song) {
      throw new NotFoundException('Song not found for this band');
    }

    await this.songsRepository.remove(song);
  }

  async findMedia(bandId: string) {
    await this.ensureBandExists(bandId);

    const media = await this.mediaRepository.find({
      where: { bandId },
      order: { createdAt: 'DESC' },
    });

    return media.map((item) => this.toMediaResponse(item));
  }

  async createMedia(bandId: string, dto: BandMediaDto) {
    await this.ensureBandExists(bandId);

    const media = this.mediaRepository.create({
      bandId,
      mediaUrl: dto.mediaUrl,
      mediaType: dto.mediaType,
    });

    const saved = await this.mediaRepository.save(media);
    return this.toMediaResponse(saved);
  }

  async updateMedia(
    bandId: string,
    mediaId: string,
    dto: BandMediaDto,
  ) {
    const media = await this.mediaRepository.findOne({
      where: { id: mediaId, bandId },
    });

    if (!media) {
      throw new NotFoundException('Media not found for this band');
    }

    media.mediaUrl = dto.mediaUrl;
    media.mediaType = dto.mediaType;

    const saved = await this.mediaRepository.save(media);
    return this.toMediaResponse(saved);
  }

  async deleteMedia(bandId: string, mediaId: string): Promise<void> {
    const result = await this.mediaRepository.delete({
      id: mediaId,
      bandId,
    });

    if (!result.affected) {
      throw new NotFoundException('Media not found for this band');
    }
  }

  private async ensureBandExists(bandId: string): Promise<void> {
    const exists = await this.bandsRepository.exists({
      where: { id: bandId },
    });

    if (!exists) {
      throw new NotFoundException('Band not found');
    }
  }

  private toBandResponse(band: Band) {
    return {
      id: band.id,
      name: band.name,
      description: band.description,
      bandType: band.bandType,
      basePrice: Number(band.basePrice),
      ...(band.genre
        ? { genre: { id: band.genre.id, name: band.genre.name } }
        : {}),
      ...(band.category
        ? { category: { id: band.category.id, name: band.category.name } }
        : {}),
      performanceTypes: (band.performanceTypes ?? []).map((type) => ({
        id: type.id,
        name: type.name,
        description: type.description,
      })),
    };
  }

  private toMediaResponse(media: BandMedia) {
    return {
      id: media.id,
      bandId: media.bandId,
      mediaUrl: media.mediaUrl,
      mediaType: media.mediaType,
    };
  }
}
