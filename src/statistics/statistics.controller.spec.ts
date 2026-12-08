import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { StatisticsController } from './statistics.controller.js';
import { StatisticsService } from './statistics.service.js';

describe('StatisticsController', () => {
  let controller: StatisticsController;

  const service = {
    getHomeStatistics: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [StatisticsController],
      providers: [{ provide: StatisticsService, useValue: service }],
    }).compile();

    controller = module.get(StatisticsController);
  });

  it('returns the home statistics', async () => {
    const statistics = {
      totalBands: 6,
      totalBookings: 125,
      totalCustomers: 98,
      averageRating: 4.7,
    };
    service.getHomeStatistics.mockResolvedValue(statistics);

    await expect(controller.getHomeStatistics()).resolves.toEqual(statistics);
    expect(service.getHomeStatistics).toHaveBeenCalledWith();
  });

  it('is public and does not require authentication', () => {
    const handler = Object.getOwnPropertyDescriptor(
      StatisticsController.prototype,
      'getHomeStatistics',
    )?.value;

    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toBeUndefined();
  });
});
