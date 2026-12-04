import { Test, TestingModule } from '@nestjs/testing';
import { BandAvailabilityController } from './band-availability.controller.js';
import { BandAvailabilityService } from './band-availability.service.js';

describe('BandAvailabilityController', () => {
  let controller: BandAvailabilityController;
  const service = { getAvailability: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BandAvailabilityController],
      providers: [{ provide: BandAvailabilityService, useValue: service }],
    }).compile();
    controller = module.get(BandAvailabilityController);
  });

  it('delegates to the service with bandId, date, and packageId', async () => {
    service.getAvailability.mockResolvedValue({ date: '2026-12-25', durationMinutes: 120, availableSlots: [] });
    const result = await controller.getAvailability('band-1', { date: '2026-12-25', packageId: 'pkg-1' } as any);
    expect(service.getAvailability).toHaveBeenCalledWith('band-1', '2026-12-25', 'pkg-1');
    expect(result.availableSlots).toEqual([]);
  });
});
