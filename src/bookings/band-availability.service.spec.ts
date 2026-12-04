import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Availability } from '../integrations/bands/availability.entity.js';
import { Band } from '../bands/entities/band.entity.js';
import { BandPackage } from '../bands/entities/band-package.entity.js';
import { BandAvailabilityService } from './band-availability.service.js';

const BAND_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_BAND_ID = '22222222-2222-4222-8222-222222222222';
const PACKAGE_ID = '33333333-3333-4333-8333-333333333333';

function packageFixture(overrides: Partial<BandPackage> = {}): BandPackage {
  return {
    id: PACKAGE_ID,
    bandId: BAND_ID,
    name: 'Test package',
    description: null,
    price: '1000.00',
    durationMinutes: 120,
    includedSongsCount: 0,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as BandPackage;
}

function availabilityFixture(startsAt: string, endsAt: string, bandId = BAND_ID): Availability {
  return {
    id: `${startsAt}-${endsAt}`,
    bandId,
    startsAt: new Date(startsAt),
    endsAt: new Date(endsAt),
    bookingId: 'booking-1',
  } as Availability;
}

describe('BandAvailabilityService', () => {
  let service: BandAvailabilityService;

  const bandsRepository = { findOne: vi.fn() };
  const packagesRepository = { findOne: vi.fn() };
  let availabilityRows: Availability[] = [];

  const availabilityRepository = {
    createQueryBuilder: vi.fn(() => {
      const filters: { bandId?: string; windowStart?: Date; windowEnd?: Date } = {};
      const qb: any = {
        where: vi.fn((_sql: string, params: any) => {
          filters.bandId = params.bandId;
          return qb;
        }),
        andWhere: vi.fn((sql: string, params: any) => {
          if (sql.includes('availability.startsAt < :windowEnd')) filters.windowEnd = params.windowEnd;
          if (sql.includes('availability.endsAt > :windowStart')) filters.windowStart = params.windowStart;
          return qb;
        }),
        getMany: vi.fn(async () =>
          availabilityRows.filter(
            (row) =>
              row.bandId === filters.bandId &&
              row.startsAt < (filters.windowEnd as Date) &&
              row.endsAt > (filters.windowStart as Date),
          ),
        ),
      };
      return qb;
    }),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    availabilityRows = [];
    bandsRepository.findOne.mockResolvedValue({ id: BAND_ID } as Band);
    packagesRepository.findOne.mockResolvedValue(packageFixture());

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BandAvailabilityService,
        { provide: getRepositoryToken(Band), useValue: bandsRepository },
        { provide: getRepositoryToken(BandPackage), useValue: packagesRepository },
        { provide: getRepositoryToken(Availability), useValue: availabilityRepository },
      ],
    }).compile();

    service = module.get(BandAvailabilityService);
  });

  it('returns slots every 15 minutes within working hours', async () => {
    const result = await service.getAvailability(BAND_ID, '2026-12-25', PACKAGE_ID, new Date('2026-12-24T00:00:00+03:00'));

    expect(result.date).toBe('2026-12-25');
    expect(result.durationMinutes).toBe(120);
    expect(result.availableSlots).toHaveLength(49); // 09:00..21:00 inclusive in 15-min steps
    expect(result.availableSlots[0]).toEqual({
      startsAt: '2026-12-25T09:00:00+03:00',
      endsAt: '2026-12-25T11:00:00+03:00',
    });
    expect(result.availableSlots[1].startsAt).toBe('2026-12-25T09:15:00+03:00');
    expect(result.availableSlots.at(-1)).toEqual({
      startsAt: '2026-12-25T21:00:00+03:00',
      endsAt: '2026-12-25T23:00:00+03:00',
    });
  });

  it('does not return a slot that would exceed the end of working hours', async () => {
    packagesRepository.findOne.mockResolvedValue(packageFixture({ durationMinutes: 180 }));
    const result = await service.getAvailability(BAND_ID, '2026-12-25', PACKAGE_ID, new Date('2026-12-24T00:00:00+03:00'));

    expect(result.availableSlots.at(-1)).toEqual({
      startsAt: '2026-12-25T20:00:00+03:00',
      endsAt: '2026-12-25T23:00:00+03:00',
    });
    expect(result.availableSlots.some((s) => s.startsAt === '2026-12-25T20:15:00+03:00')).toBe(false);
  });

  it('excludes slots that overlap an availability record', async () => {
    availabilityRows = [availabilityFixture('2026-12-25T16:00:00.000Z', '2026-12-25T18:00:00.000Z')]; // 19:00-21:00 +03
    const result = await service.getAvailability(BAND_ID, '2026-12-25', PACKAGE_ID, new Date('2026-12-24T00:00:00+03:00'));

    const starts = result.availableSlots.map((s) => s.startsAt);
    expect(starts).not.toContain('2026-12-25T17:15:00+03:00');
    expect(starts).not.toContain('2026-12-25T19:00:00+03:00');
    expect(starts).not.toContain('2026-12-25T20:45:00+03:00');
  });

  it('allows adjacent slots around a reservation', async () => {
    availabilityRows = [availabilityFixture('2026-12-25T16:00:00.000Z', '2026-12-25T18:00:00.000Z')]; // 19:00-21:00 +03
    const result = await service.getAvailability(BAND_ID, '2026-12-25', PACKAGE_ID, new Date('2026-12-24T00:00:00+03:00'));

    const starts = result.availableSlots.map((s) => s.startsAt);
    expect(starts).toContain('2026-12-25T17:00:00+03:00'); // ends 19:00
    expect(starts).toContain('2026-12-25T21:00:00+03:00'); // starts 21:00
  });

  it('does not treat pending bookings as busy because only availability rows are read', async () => {
    availabilityRows = [];
    const result = await service.getAvailability(BAND_ID, '2026-12-25', PACKAGE_ID, new Date('2026-12-24T00:00:00+03:00'));
    expect(result.availableSlots).toHaveLength(49);
    expect(availabilityRepository.createQueryBuilder).toHaveBeenCalledTimes(1);
  });

  it('excludes a slot when a reservation starts before it and ends inside it', async () => {
    availabilityRows = [availabilityFixture('2026-12-25T06:30:00.000Z', '2026-12-25T07:30:00.000Z')]; // 09:30-10:30 +03
    const result = await service.getAvailability(BAND_ID, '2026-12-25', PACKAGE_ID, new Date('2026-12-24T00:00:00+03:00'));
    const starts = result.availableSlots.map((s) => s.startsAt);
    expect(starts).not.toContain('2026-12-25T09:00:00+03:00'); // 09:00-11:00 overlaps
    expect(starts).not.toContain('2026-12-25T09:15:00+03:00');
  });

  it('excludes a slot when a reservation starts inside it and ends after it', async () => {
    availabilityRows = [availabilityFixture('2026-12-25T07:30:00.000Z', '2026-12-25T08:30:00.000Z')]; // 10:30-11:30 +03
    const result = await service.getAvailability(BAND_ID, '2026-12-25', PACKAGE_ID, new Date('2026-12-24T00:00:00+03:00'));
    const starts = result.availableSlots.map((s) => s.startsAt);
    expect(starts).not.toContain('2026-12-25T09:00:00+03:00'); // 09:00-11:00 overlaps
    expect(starts).not.toContain('2026-12-25T10:15:00+03:00');
  });

  it('does not return past slots for today using +03:00 boundary', async () => {
    const result = await service.getAvailability(
      BAND_ID,
      '2026-12-25',
      PACKAGE_ID,
      new Date('2026-12-25T06:05:00.000Z'), // 09:05 +03:00
    );

    expect(result.availableSlots[0].startsAt).toBe('2026-12-25T09:15:00+03:00');
    expect(result.availableSlots.some((s) => s.startsAt === '2026-12-25T09:00:00+03:00')).toBe(false);
  });

  it('returns an empty array when no slots are available', async () => {
    availabilityRows = [availabilityFixture('2026-12-25T06:00:00.000Z', '2026-12-25T20:00:00.000Z')]; // 09:00-23:00 +03
    const result = await service.getAvailability(BAND_ID, '2026-12-25', PACKAGE_ID, new Date('2026-12-24T00:00:00+03:00'));
    expect(result.availableSlots).toEqual([]);
  });

  it('rejects an invalid calendar date', async () => {
    await expect(service.getAvailability(BAND_ID, '2026-02-30', PACKAGE_ID)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects a missing band', async () => {
    bandsRepository.findOne.mockResolvedValue(null);
    await expect(service.getAvailability(BAND_ID, '2026-12-25', PACKAGE_ID)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a missing package', async () => {
    packagesRepository.findOne.mockResolvedValue(null);
    await expect(service.getAvailability(BAND_ID, '2026-12-25', PACKAGE_ID)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a package that does not belong to the band', async () => {
    packagesRepository.findOne.mockResolvedValue(packageFixture({ bandId: OTHER_BAND_ID }));
    await expect(service.getAvailability(BAND_ID, '2026-12-25', PACKAGE_ID)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an inactive package', async () => {
    packagesRepository.findOne.mockResolvedValue(packageFixture({ isActive: false }));
    await expect(service.getAvailability(BAND_ID, '2026-12-25', PACKAGE_ID)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('handles +03:00 boundary when checking if date is today', async () => {
    const result = await service.getAvailability(
      BAND_ID,
      '2026-12-25',
      PACKAGE_ID,
      new Date('2026-12-24T21:30:00.000Z'), // 00:30 +03:00, already 2026-12-25 in app timezone
    );
    expect(result.availableSlots[0].startsAt).toBe('2026-12-25T09:00:00+03:00');
  });
});
