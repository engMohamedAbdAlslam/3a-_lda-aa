import { PaginatedResult } from '../common/pagination/paginated-result.type.js';
import { PaginationQueryDto } from '../common/pagination/pagination-query.dto.js';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, Repository } from 'typeorm';
import { Band } from './entities/band.entity.js';
import { BandMedia } from './entities/band-media.entity.js';
import { Song } from './entities/song.entity.js';
import { BandPackage } from './entities/band-package.entity.js';
import { Addon } from './entities/addon.entity.js';
import { BandContact } from './entities/band-contact.entity.js';
import { PerformanceType } from './entities/performance-type.entity.js';

import { CreateBandDto } from './dto/create-band.dto.js';
import { UpdateBandDto } from './dto/update-band.dto.js';

@Injectable()
export class BandsService {
  constructor(
    @InjectRepository(Band)
    private readonly bandsRepository: Repository<Band>,

    @InjectRepository(BandMedia)
    private readonly mediaRepository: Repository<BandMedia>,

    @InjectRepository(Song)
    private readonly songsRepository: Repository<Song>,

    @InjectRepository(BandPackage)
    private readonly packagesRepository: Repository<BandPackage>,

    @InjectRepository(Addon)
    private readonly addonsRepository: Repository<Addon>,

    @InjectRepository(BandContact)
    private readonly contactsRepository: Repository<BandContact>,

    @InjectRepository(PerformanceType)
    private readonly performanceTypesRepository: Repository<PerformanceType>,
  ) {}

  async findAll(
    query: PaginationQueryDto,
  ): Promise<PaginatedResult<Band>> {
    const { page = 1, limit = 20, search } = query;

    const where = search?.trim()
      ? {
          name: ILike(
            `%${search.trim().replace(/[\%_]/g, '\$&')}%`,
          ),
        }
      : {};

    const [bands, total] = await this.bandsRepository.findAndCount({
      where,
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
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items: bands,
      total,
      page,
      limit,
    };
  }


  async findOne(id: string): Promise<Band> {
    const band = await this.bandsRepository.findOne({
      where: { id },
      relations: {
        media: true,
        songs: true,
        packages: true,
        addons: true,
        contacts: true,
        performanceTypes: true,
      },
    });

    if (!band) {
      throw new NotFoundException('Band not found');
    }

    return band;
  }

  private validateMedia(media?: CreateBandDto['media']): void {
    if (!media) return;

    const images = media.filter((item) => item.mediaType === 'image').length;
    const videos = media.filter((item) => item.mediaType === 'video').length;

    if (media.some((item) => !['image', 'video'].includes(item.mediaType))) {
      throw new ConflictException('Media type must be image or video');
    }

    if (images > 3) {
      throw new ConflictException('A band can have up to 3 images');
    }

    if (videos > 1) {
      throw new ConflictException('A band can have only 1 video');
    }
  }

  private async resolvePerformanceTypes(ids?: string[]): Promise<PerformanceType[]> {
    if (!ids?.length) return [];

    const types = await this.performanceTypesRepository.findBy({
      id: In(ids),
    });

    if (types.length !== new Set(ids).size) {
      throw new BadRequestException('One or more performance types were not found');
    }

    return types;
  }

  async create(dto: CreateBandDto): Promise<Band> {
    this.validateMedia(dto.media);

    const performanceTypes = await this.resolvePerformanceTypes(dto.performanceTypeIds);

    const band = this.bandsRepository.create({
      name: dto.name,
      description: dto.description,
      bandType: dto.bandType,
      basePrice: String(dto.basePrice ?? 0),
      genreId: dto.genreId ?? null,
      categoryId: dto.categoryId ?? null,
      bandComposition: dto.bandComposition ?? null,
      memberCount: dto.memberCount ?? null,
      properties: dto.properties ?? {},
      performanceTypes,
    });

    const saved = await this.bandsRepository.save(band);

    await this.saveChildren(saved.id, dto);

    return this.findOne(saved.id);
  }

  private async saveChildren(
    bandId: string,
    dto: CreateBandDto,
  ): Promise<void> {
    if (dto.media?.length) {
      await this.mediaRepository.save(
        dto.media.map((item) =>
          this.mediaRepository.create({ ...item, bandId }),
        ),
      );
    }

    if (dto.songs?.length) {
      await this.songsRepository.save(
        dto.songs.map((item) =>
          this.songsRepository.create({ ...item, bandId }),
        ),
      );
    }

    if (dto.packages?.length) {
      await this.packagesRepository.save(
        dto.packages.map((item) =>
          this.packagesRepository.create({
            ...item,
            bandId,
            price: String(item.price),
            includedSongsCount: item.includedSongsCount ?? 0,
          }),
        ),
      );
    }

    if (dto.addons?.length) {
      await this.addonsRepository.save(
        dto.addons.map((item) =>
          this.addonsRepository.create({
            ...item,
            bandId,
            price: String(item.price),
          }),
        ),
      );
    }

    if (dto.contacts?.length) {
      await this.contactsRepository.save(
        dto.contacts.map((item) =>
          this.contactsRepository.create({ ...item, bandId }),
        ),
      );
    }
  }

  async update(id: string, dto: UpdateBandDto): Promise<Band> {
    const band = await this.findOne(id);

    this.validateMedia(dto.media);

    const {
      media,
      songs,
      packages,
      addons,
      contacts,
      performanceTypeIds,
      ...fields
    } = dto;

    Object.assign(band, fields);

    if (performanceTypeIds !== undefined) {
      band.performanceTypes = await this.resolvePerformanceTypes(performanceTypeIds);
    }

    if (dto.basePrice !== undefined) {
      band.basePrice = String(dto.basePrice);
    }

    await this.bandsRepository.save(band);

    if (media !== undefined) {
      await this.mediaRepository.delete({ bandId: id });

      if (media.length) {
        await this.mediaRepository.save(
          media.map((item) =>
            this.mediaRepository.create({ ...item, bandId: id }),
          ),
        );
      }
    }

    if (songs !== undefined) {
      await this.songsRepository.delete({ bandId: id });

      if (songs.length) {
        await this.songsRepository.save(
          songs.map((item) =>
            this.songsRepository.create({ ...item, bandId: id }),
          ),
        );
      }
    }

    if (packages !== undefined) {
      await this.packagesRepository.delete({ bandId: id });

      if (packages.length) {
        await this.packagesRepository.save(
          packages.map((item) =>
            this.packagesRepository.create({
              ...item,
              bandId: id,
              price: String(item.price),
              includedSongsCount: item.includedSongsCount ?? 0,
            }),
          ),
        );
      }
    }

    if (addons !== undefined) {
      await this.addonsRepository.delete({ bandId: id });

      if (addons.length) {
        await this.addonsRepository.save(
          addons.map((item) =>
            this.addonsRepository.create({
              ...item,
              bandId: id,
              price: String(item.price),
            }),
          ),
        );
      }
    }

    if (contacts !== undefined) {
      await this.contactsRepository.delete({ bandId: id });

      if (contacts.length) {
        await this.contactsRepository.save(
          contacts.map((item) =>
            this.contactsRepository.create({ ...item, bandId: id }),
          ),
        );
      }
    }

    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    const band = await this.findOne(id);
    await this.bandsRepository.remove(band);
  }
}
