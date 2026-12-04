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
const FUTURE_START_DATE = '2026-12-25';
const DAY_BEFORE_FUTURE_START = new Date('2026-12-24T00:00:00+03:00');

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
      const filters: { bandId?: string; rangeStart?: Date; rangeEnd?: Date } = {};
      const qb: any = {
        where: vi.fn((_sql: string, params: any) => {
          filters.bandId = params.bandId;
          return qb;
        }),
        andWhere: vi.fn((sql: string, params: any) => {
          if (sql.includes('availability.startsAt < :rangeEnd')) filters.rangeEnd = params.rangeEnd;
          if (sql.includes('availability.endsAt > :rangeStart')) filters.rangeStart = params.rangeStart;
          return qb;
        }),
        getMany: vi.fn(async () =>
          availabilityRows.filter(
            (row) =>
              row.bandId === filters.bandId &&
              row.startsAt < (filters.rangeEnd as Date) &&
              row.endsAt > (filters.rangeStart as Date),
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

  it('rejects a startDate earlier than the server date in APP_TIMEZONE', async () => {
    await expect(
      service.getAvailability(BAND_ID, '2026-12-23', PACKAGE_ID, new Date('2026-12-24T00:00:00+03:00')),
    ).rejects.toMatchObject({
      status: 400,
      message: 'startDate must not be earlier than the current date in APP_TIMEZONE',
    });
  });

  it('accepts today as startDate using APP_TIMEZONE', async () => {
    const result = await service.getAvailability(
      BAND_ID,
      '2026-12-24',
      PACKAGE_ID,
      new Date('2026-12-23T22:00:00.000Z'),
    );

    expect(result.startDate).toBe('2026-12-24');
    expect(result.days).toHaveLength(7);
  });

  it('accepts a future startDate using APP_TIMEZONE', async () => {
    const result = await service.getAvailability(BAND_ID, FUTURE_START_DATE, PACKAGE_ID, DAY_BEFORE_FUTURE_START);

    expect(result.startDate).toBe(FUTURE_START_DATE);
    expect(result.days[0].date).toBe(FUTURE_START_DATE);
  });

  it('rejects a startDate that is not a real calendar date', async () => {
    await expect(
      service.getAvailability(BAND_ID, '2026-02-30', PACKAGE_ID, new Date('2026-02-01T00:00:00+03:00')),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns exactly seven calendar days including the start date', async () => {
    const result = await service.getAvailability(BAND_ID, FUTURE_START_DATE, PACKAGE_ID, DAY_BEFORE_FUTURE_START);

    expect(result.startDate).toBe('2026-12-25');
    expect(result.endDate).toBe('2026-12-31');
    expect(result.durationMinutes).toBe(120);
    expect(result.days.map((day) => day.date)).toEqual([
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
    ]);
  });

  it('returns an empty availableSlots array for a day with no available slots', async () => {
    availabilityRows = [availabilityFixture('2026-12-25T06:00:00.000Z', '2026-12-25T20:00:00.000Z')];
    const result = await service.getAvailability(BAND_ID, FUTURE_START_DATE, PACKAGE_ID, DAY_BEFORE_FUTURE_START);

    expect(result.days[0].availableSlots).toEqual([]);
    expect(result.days[1].availableSlots).toHaveLength(49);
  });

  it('calculates slots every 15 minutes for each day in the seven-day window', async () => {
    const result = await service.getAvailability(BAND_ID, FUTURE_START_DATE, PACKAGE_ID, DAY_BEFORE_FUTURE_START);

    expect(result.days).toHaveLength(7);
    for (const day of result.days) {
      expect(day.availableSlots).toHaveLength(49);
      expect(day.availableSlots[0]).toEqual({
        startAt: `${day.date}T09:00:00+03:00`,
        endAt: `${day.date}T11:00:00+03:00`,
      });
      expect(day.availableSlots[1].startAt).toBe(`${day.date}T09:15:00+03:00`);
      expect(day.availableSlots.at(-1)).toEqual({
        startAt: `${day.date}T21:00:00+03:00`,
        endAt: `${day.date}T23:00:00+03:00`,
      });
    }
  });

  it('crosses a month boundary when building the seven calendar days', async () => {
    const result = await service.getAvailability(BAND_ID, '2026-12-29', PACKAGE_ID, new Date('2026-12-28T00:00:00+03:00'));

    expect(result.days.map((day) => day.date)).toEqual([
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
      '2027-01-04',
    ]);
    expect(result.endDate).toBe('2027-01-04');
    expect(result.days[3].availableSlots[0].startAt).toBe('2027-01-01T09:00:00+03:00');
  });

  it('does not return past slots on the current day using APP_TIMEZONE', async () => {
    const result = await service.getAvailability(
      BAND_ID,
      '2026-12-24',
      PACKAGE_ID,
      new Date('2026-12-24T06:05:00.000Z'),
    );

    expect(result.days[0].availableSlots[0].startAt).toBe('2026-12-24T09:15:00+03:00');
    expect(result.days[0].availableSlots.some((slot) => slot.startAt === '2026-12-24T09:00:00+03:00')).toBe(false);
    expect(result.days[1].availableSlots[0].startAt).toBe('2026-12-25T09:00:00+03:00');
  });

  it('excludes slots that overlap an availability record', async () => {
    availabilityRows = [availabilityFixture('2026-12-25T16:00:00.000Z', '2026-12-25T18:00:00.000Z')];
    const result = await service.getAvailability(BAND_ID, FUTURE_START_DATE, PACKAGE_ID, DAY_BEFORE_FUTURE_START);

    const starts = result.days[0].availableSlots.map((slot) => slot.startAt);
    expect(starts).not.toContain('2026-12-25T17:15:00+03:00');
    expect(starts).not.toContain('2026-12-25T19:00:00+03:00');
    expect(starts).not.toContain('2026-12-25T20:45:00+03:00');
    expect(starts).toContain('2026-12-25T17:00:00+03:00');
    expect(starts).toContain('2026-12-25T21:00:00+03:00');
  });

  it('does not treat pending bookings as busy because only availability rows are read', async () => {
    const result = await service.getAvailability(BAND_ID, FUTURE_START_DATE, PACKAGE_ID, DAY_BEFORE_FUTURE_START);

    expect(result.days).toHaveLength(7);
    expect(availabilityRepository.createQueryBuilder).toHaveBeenCalledTimes(1);
  });

  it('does not return a slot that would exceed the end of working hours', async () => {
    packagesRepository.findOne.mockResolvedValue(packageFixture({ durationMinutes: 180 }));
    const result = await service.getAvailability(BAND_ID, FUTURE_START_DATE, PACKAGE_ID, DAY_BEFORE_FUTURE_START);

    expect(result.days[0].availableSlots.at(-1)).toEqual({
      startAt: '2026-12-25T20:00:00+03:00',
      endAt: '2026-12-25T23:00:00+03:00',
    });
    expect(result.days[0].availableSlots.some((slot) => slot.startAt === '2026-12-25T20:15:00+03:00')).toBe(false);
  });

  it('rejects a missing band', async () => {
    bandsRepository.findOne.mockResolvedValue(null);

    await expect(
      service.getAvailability(BAND_ID, FUTURE_START_DATE, PACKAGE_ID, DAY_BEFORE_FUTURE_START),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a missing package', async () => {
    packagesRepository.findOne.mockResolvedValue(null);

    await expect(
      service.getAvailability(BAND_ID, FUTURE_START_DATE, PACKAGE_ID, DAY_BEFORE_FUTURE_START),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a package that does not belong to the band', async () => {
    packagesRepository.findOne.mockResolvedValue(packageFixture({ bandId: OTHER_BAND_ID }));

    await expect(
      service.getAvailability(BAND_ID, FUTURE_START_DATE, PACKAGE_ID, DAY_BEFORE_FUTURE_START),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an inactive package', async () => {
    packagesRepository.findOne.mockResolvedValue(packageFixture({ isActive: false }));

    await expect(
      service.getAvailability(BAND_ID, FUTURE_START_DATE, PACKAGE_ID, DAY_BEFORE_FUTURE_START),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
