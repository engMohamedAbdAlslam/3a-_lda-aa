import { ConflictException, Injectable, InternalServerErrorException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { Addon } from '../../bands/entities/addon.entity.js';
import { Band } from '../../bands/entities/band.entity.js';
import { BandPackage } from '../../bands/entities/band-package.entity.js';
import { Song } from '../../bands/entities/song.entity.js';
import { Availability } from './availability.entity.js';
import { BANDS_GATEWAY } from './bands.gateway.js';
import type { BandsGateway } from './bands.gateway.js';

function numericToNumber(value: string | number): number {
  const parsed = typeof value === 'number' ? value : Number(value);

  if (!Number.isFinite(parsed)) {
    throw new InternalServerErrorException('Invalid numeric value returned by the database');
  }

  return parsed;
}

@Injectable()
export class RealBandsGateway implements BandsGateway {
  constructor(
    @InjectRepository(Band)
    private readonly bandsRepository: Repository<Band>,
    @InjectRepository(BandPackage)
    private readonly packagesRepository: Repository<BandPackage>,
    @InjectRepository(Addon)
    private readonly addonsRepository: Repository<Addon>,
    @InjectRepository(Song)
    private readonly songsRepository: Repository<Song>,
    @InjectRepository(Availability)
    private readonly availabilityRepository: Repository<Availability>,
    private readonly dataSource: DataSource,
  ) {}

  async bandExists(bandId: string): Promise<boolean> {
    return (await this.bandsRepository.count({ where: { id: bandId } })) > 0;
  }

  async getPackage(packageId: string) {
    const bandPackage = await this.packagesRepository.findOne({
      where: { id: packageId },
    });

    if (!bandPackage) {
      return null;
    }

    return {
      id: bandPackage.id,
      bandId: bandPackage.bandId,
      name: bandPackage.name,
      price: numericToNumber(bandPackage.price),
      durationMinutes: bandPackage.durationMinutes,
      includedSongsCount: bandPackage.includedSongsCount,
      isActive: bandPackage.isActive,
    };
  }

  async getBandAddonPrice(bandId: string, addonId: string) {
    const addon = await this.addonsRepository.findOne({
      where: { id: addonId, bandId },
    });

    if (!addon || !addon.isActive) {
      return null;
    }

    return { price: numericToNumber(addon.price) };
  }

  async songsBelongToBand(bandId: string, songIds: string[]): Promise<boolean> {
    if (songIds.length === 0) {
      return true;
    }

    const count = await this.songsRepository.count({
      where: { id: In(songIds), bandId },
    });

    return count === songIds.length;
  }

  async isBandAvailable(
    bandId: string,
    startsAt: Date,
    endsAt: Date,
    manager?: EntityManager,
  ): Promise<boolean> {
    const repository = manager
      ? manager.getRepository(Availability)
      : this.availabilityRepository;

    const overlap = await repository
      .createQueryBuilder('availability')
      .where('availability.bandId = :bandId', { bandId })
      .andWhere('availability.startsAt < :endsAt', { endsAt })
      .andWhere('availability.endsAt > :startsAt', { startsAt })
      .getOne();

    return overlap === null;
  }

  async reserveSlot(
    bandId: string,
    startsAt: Date,
    endsAt: Date,
    bookingId: string,
    manager?: EntityManager,
  ): Promise<void> {
    const reserve = async (entityManager: EntityManager): Promise<void> => {
      await entityManager.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1::text, 0))',
        [bandId],
      );

      const repository = entityManager.getRepository(Availability);
      const overlap = await repository
        .createQueryBuilder('availability')
        .where('availability.bandId = :bandId', { bandId })
        .andWhere('availability.startsAt < :endsAt', { endsAt })
        .andWhere('availability.endsAt > :startsAt', { startsAt })
        .getOne();

      if (overlap) {
        throw new ConflictException('Band is not available at the requested time');
      }

      await repository.insert({ bandId, startsAt, endsAt, bookingId });
    };

    if (manager) {
      await reserve(manager);
      return;
    }

    await this.dataSource.transaction(reserve);
  }

  async releaseSlot(bookingId: string, manager?: EntityManager): Promise<void> {
    const repository = manager
      ? manager.getRepository(Availability)
      : this.availabilityRepository;

    await repository.delete({ bookingId });
  }
}

export const realBandsGatewayProvider = {
  provide: BANDS_GATEWAY,
  useClass: RealBandsGateway,
};
