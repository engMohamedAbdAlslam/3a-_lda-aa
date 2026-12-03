import { ConflictException } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { Addon } from '../../bands/entities/addon.entity.js';
import { Band } from '../../bands/entities/band.entity.js';
import { BandPackage } from '../../bands/entities/band-package.entity.js';
import { Song } from '../../bands/entities/song.entity.js';
import { Availability } from './availability.entity.js';
import { RealBandsGateway } from './real-bands.gateway.js';

const BAND_ID = 'd6265dd2-48a6-4db4-88cf-6878b69d1732';
const PACKAGE_ID = '6feefb21-d105-460c-93d7-e54b0506f7e5';
const OTHER_BAND_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ADDON_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SONG_ONE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SONG_TWO = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const SONG_THREE = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const BOOKING_ONE = '11111111-1111-4111-8111-111111111111';
const BOOKING_TWO = '22222222-2222-4222-8222-222222222222';

const RANGE = {
  startsAt: new Date('2031-01-10T15:00:00.000Z'),
  endsAt: new Date('2031-01-10T18:00:00.000Z'),
};

interface AvailabilityRow extends Availability {
  bandId: string;
  startsAt: Date;
  endsAt: Date;
  bookingId: string | null;
}

function createAvailabilityRepository(rows: AvailabilityRow[]) {
  const repository = {
    createQueryBuilder: vi.fn(() => {
      let query: { bandId?: string; startsAt?: Date; endsAt?: Date } = {};

      const builder = {
        where: vi.fn((_sql: string, params: Record<string, unknown>) => {
          query = { ...query, ...params } as typeof query;
          return builder;
        }),
        andWhere: vi.fn((_sql: string, params: Record<string, unknown>) => {
          query = { ...query, ...params } as typeof query;
          return builder;
        }),
        getOne: vi.fn(async () => {
          if (!query.bandId || !query.startsAt || !query.endsAt) {
            return null;
          }

          return (
            rows.find(
              (row) =>
                row.bandId === query.bandId &&
                row.startsAt.getTime() < query.endsAt!.getTime() &&
                row.endsAt.getTime() > query.startsAt!.getTime(),
            ) ?? null
          );
        }),
      };

      return builder;
    }),
    insert: vi.fn(async (row: Partial<Availability>) => {
      rows.push({
        id: `availability-${rows.length + 1}`,
        bandId: row.bandId!,
        startsAt: row.startsAt!,
        endsAt: row.endsAt!,
        bookingId: row.bookingId ?? null,
      });

      return { identifiers: [], generatedMaps: [], raw: [] };
    }),
    delete: vi.fn(async (criteria: { bookingId: string }) => {
      const index = rows.findIndex((row) => row.bookingId === criteria.bookingId);

      if (index >= 0) {
        rows.splice(index, 1);
      }

      return { affected: index >= 0 ? 1 : 0, raw: [] };
    }),
  };

  return repository;
}

describe('RealBandsGateway', () => {
  let gateway: RealBandsGateway;
  let bandsRepository: { count: ReturnType<typeof vi.fn> };
  let packagesRepository: { findOne: ReturnType<typeof vi.fn> };
  let addonsRepository: { findOne: ReturnType<typeof vi.fn> };
  let songsRepository: { count: ReturnType<typeof vi.fn> };
  let availabilityRepository: ReturnType<typeof createAvailabilityRepository>;
  let manager: { query: ReturnType<typeof vi.fn>; getRepository: ReturnType<typeof vi.fn> };
  let dataSource: { transaction: ReturnType<typeof vi.fn> };
  let rows: AvailabilityRow[];

  beforeEach(() => {
    rows = [];
    bandsRepository = { count: vi.fn() };
    packagesRepository = { findOne: vi.fn() };
    addonsRepository = { findOne: vi.fn() };
    songsRepository = { count: vi.fn() };
    availabilityRepository = createAvailabilityRepository(rows);
    manager = {
      query: vi.fn().mockResolvedValue([]),
      getRepository: vi.fn(() => availabilityRepository),
    };
    dataSource = {
      transaction: vi.fn(async (callback: (entityManager: EntityManager) => unknown) =>
        callback(manager as unknown as EntityManager),
      ),
    };

    gateway = new RealBandsGateway(
      bandsRepository as unknown as Repository<Band>,
      packagesRepository as unknown as Repository<BandPackage>,
      addonsRepository as unknown as Repository<Addon>,
      songsRepository as unknown as Repository<Song>,
      availabilityRepository as unknown as Repository<Availability>,
      dataSource as unknown as DataSource,
    );
  });

  describe('bandExists', () => {
    it('returns true when the band row exists', async () => {
      bandsRepository.count.mockResolvedValue(1);

      await expect(gateway.bandExists(BAND_ID)).resolves.toBe(true);
      expect(bandsRepository.count).toHaveBeenCalledWith({ where: { id: BAND_ID } });
    });

    it('returns false when the band row does not exist', async () => {
      bandsRepository.count.mockResolvedValue(0);

      await expect(gateway.bandExists(BAND_ID)).resolves.toBe(false);
    });
  });

  describe('getPackage', () => {
    it('returns the package with numeric price and keeps isActive false', async () => {
      packagesRepository.findOne.mockResolvedValue({
        id: PACKAGE_ID,
        bandId: BAND_ID,
        name: 'الباقة التجريبية',
        price: '1500.00',
        durationMinutes: 120,
        includedSongsCount: 4,
        isActive: false,
      });

      await expect(gateway.getPackage(PACKAGE_ID)).resolves.toEqual({
        id: PACKAGE_ID,
        bandId: BAND_ID,
        name: 'الباقة التجريبية',
        price: 1500,
        durationMinutes: 120,
        includedSongsCount: 4,
        isActive: false,
      });
      expect(packagesRepository.findOne).toHaveBeenCalledWith({
        where: { id: PACKAGE_ID },
      });
    });

    it('returns null when the package is missing', async () => {
      packagesRepository.findOne.mockResolvedValue(null);

      await expect(gateway.getPackage(PACKAGE_ID)).resolves.toBeNull();
    });
  });

  describe('getBandAddonPrice', () => {
    it('returns the numeric price of an active addon offered by the band', async () => {
      addonsRepository.findOne.mockResolvedValue({
        id: ADDON_ID,
        bandId: BAND_ID,
        isActive: true,
        price: '200.50',
      });

      await expect(gateway.getBandAddonPrice(BAND_ID, ADDON_ID)).resolves.toEqual({
        price: 200.5,
      });
      expect(addonsRepository.findOne).toHaveBeenCalledWith({
        where: { id: ADDON_ID, bandId: BAND_ID },
      });
    });

    it('returns null for an inactive addon', async () => {
      addonsRepository.findOne.mockResolvedValue({
        id: ADDON_ID,
        bandId: BAND_ID,
        isActive: false,
        price: '200.50',
      });

      await expect(gateway.getBandAddonPrice(BAND_ID, ADDON_ID)).resolves.toBeNull();
    });

    it('returns null for an addon that does not belong to the band', async () => {
      addonsRepository.findOne.mockResolvedValue(null);

      await expect(gateway.getBandAddonPrice(OTHER_BAND_ID, ADDON_ID)).resolves.toBeNull();
      expect(addonsRepository.findOne).toHaveBeenCalledWith({
        where: { id: ADDON_ID, bandId: OTHER_BAND_ID },
      });
    });
  });

  describe('songsBelongToBand', () => {
    it('returns true for an empty list without querying the database', async () => {
      await expect(gateway.songsBelongToBand(BAND_ID, [])).resolves.toBe(true);
      expect(songsRepository.count).not.toHaveBeenCalled();
    });

    it('returns true when every song belongs to the band', async () => {
      songsRepository.count.mockResolvedValue(2);

      await expect(gateway.songsBelongToBand(BAND_ID, [SONG_ONE, SONG_TWO])).resolves.toBe(true);
      expect(songsRepository.count).toHaveBeenCalledTimes(1);
    });

    it('returns false when at least one song does not belong to the band', async () => {
      songsRepository.count.mockResolvedValue(1);

      await expect(
        gateway.songsBelongToBand(BAND_ID, [SONG_ONE, SONG_THREE]),
      ).resolves.toBe(false);
    });
  });

  describe('isBandAvailable', () => {
    it('returns true when no stored slot overlaps the requested range', async () => {
      await expect(
        gateway.isBandAvailable(BAND_ID, RANGE.startsAt, RANGE.endsAt),
      ).resolves.toBe(true);
    });

    it('returns false when a stored slot overlaps the requested range', async () => {
      rows.push({
        id: 'availability-1',
        bandId: BAND_ID,
        startsAt: new Date('2031-01-10T16:00:00.000Z'),
        endsAt: new Date('2031-01-10T19:00:00.000Z'),
        bookingId: BOOKING_ONE,
      });

      await expect(
        gateway.isBandAvailable(BAND_ID, RANGE.startsAt, RANGE.endsAt),
      ).resolves.toBe(false);
    });

    it('treats touching ranges as available using half-open intervals', async () => {
      rows.push({
        id: 'availability-1',
        bandId: BAND_ID,
        startsAt: new Date('2031-01-10T18:00:00.000Z'),
        endsAt: new Date('2031-01-10T20:00:00.000Z'),
        bookingId: BOOKING_ONE,
      });

      await expect(
        gateway.isBandAvailable(BAND_ID, RANGE.startsAt, RANGE.endsAt),
      ).resolves.toBe(true);
    });

    it('reads through the provided transaction manager', async () => {
      await gateway.isBandAvailable(
        BAND_ID,
        RANGE.startsAt,
        RANGE.endsAt,
        manager as unknown as EntityManager,
      );

      expect(manager.getRepository).toHaveBeenCalledWith(Availability);
    });
  });

  describe('reserveSlot', () => {
    it('opens a transaction, locks the band and inserts the slot', async () => {
      await gateway.reserveSlot(BAND_ID, RANGE.startsAt, RANGE.endsAt, BOOKING_ONE);

      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(manager.query).toHaveBeenCalledWith(
        'SELECT pg_advisory_xact_lock(hashtextextended($1::text, 0))',
        [BAND_ID],
      );
      expect(availabilityRepository.insert).toHaveBeenCalledWith({
        bandId: BAND_ID,
        startsAt: RANGE.startsAt,
        endsAt: RANGE.endsAt,
        bookingId: BOOKING_ONE,
      });
      expect(rows).toHaveLength(1);
    });

    it('uses the provided transaction manager without opening another transaction', async () => {
      await gateway.reserveSlot(
        BAND_ID,
        RANGE.startsAt,
        RANGE.endsAt,
        BOOKING_ONE,
        manager as unknown as EntityManager,
      );

      expect(dataSource.transaction).not.toHaveBeenCalled();
      expect(manager.query).toHaveBeenCalledTimes(1);
      expect(availabilityRepository.insert).toHaveBeenCalledTimes(1);
    });

    it('rejects an overlapping reservation with ConflictException', async () => {
      rows.push({
        id: 'availability-1',
        bandId: BAND_ID,
        startsAt: new Date('2031-01-10T16:00:00.000Z'),
        endsAt: new Date('2031-01-10T19:00:00.000Z'),
        bookingId: BOOKING_ONE,
      });

      await expect(
        gateway.reserveSlot(BAND_ID, RANGE.startsAt, RANGE.endsAt, BOOKING_TWO),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(availabilityRepository.insert).not.toHaveBeenCalled();
    });

    it('serializes two concurrent reservations for the same band and rejects the second', async () => {
      let tail = Promise.resolve();
      dataSource.transaction.mockImplementation(
        async (callback: (entityManager: EntityManager) => Promise<unknown>) => {
          const run = tail.then(() => callback(manager as unknown as EntityManager));
          tail = run.then(
            () => undefined,
            () => undefined,
          );
          return run;
        },
      );

      const results = await Promise.allSettled([
        gateway.reserveSlot(BAND_ID, RANGE.startsAt, RANGE.endsAt, BOOKING_ONE),
        gateway.reserveSlot(BAND_ID, RANGE.startsAt, RANGE.endsAt, BOOKING_TWO),
      ]);

      expect(results[0].status).toBe('fulfilled');
      expect(results[1].status).toBe('rejected');

      if (results[1].status === 'rejected') {
        expect(results[1].reason).toBeInstanceOf(ConflictException);
      }

      expect(rows).toHaveLength(1);
      expect(rows[0].bookingId).toBe(BOOKING_ONE);
      expect(manager.query).toHaveBeenCalledTimes(2);
    });
  });

  describe('releaseSlot', () => {
    it('deletes the stored slot by booking id', async () => {
      rows.push({
        id: 'availability-1',
        bandId: BAND_ID,
        startsAt: RANGE.startsAt,
        endsAt: RANGE.endsAt,
        bookingId: BOOKING_ONE,
      });

      await gateway.releaseSlot(BOOKING_ONE);

      expect(availabilityRepository.delete).toHaveBeenCalledWith({
        bookingId: BOOKING_ONE,
      });
      expect(rows).toHaveLength(0);
    });

    it('uses the provided transaction manager when deleting', async () => {
      const managerRepository = createAvailabilityRepository(rows);

      manager.getRepository.mockReturnValue(managerRepository);

      await gateway.releaseSlot(BOOKING_ONE, manager as unknown as EntityManager);

      expect(manager.getRepository).toHaveBeenCalledWith(Availability);
      expect(managerRepository.delete).toHaveBeenCalledWith({ bookingId: BOOKING_ONE });
      expect(availabilityRepository.delete).not.toHaveBeenCalled();
    });

    it('does nothing when no slot exists for the booking', async () => {
      await expect(gateway.releaseSlot(BOOKING_TWO)).resolves.toBeUndefined();
      expect(availabilityRepository.delete).toHaveBeenCalledWith({
        bookingId: BOOKING_TWO,
      });
    });
  });
});
