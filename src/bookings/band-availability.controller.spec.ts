import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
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

  it('delegates to the service with bandId, startDate, and packageId', async () => {
    service.getAvailability.mockResolvedValue({
      startDate: '2026-12-25',
      endDate: '2026-12-31',
      durationMinutes: 120,
      days: [],
    });

    const result = await controller.getAvailability('band-1', {
      startDate: '2026-12-25',
      packageId: 'pkg-1',
    } as any);

    expect(service.getAvailability).toHaveBeenCalledWith('band-1', '2026-12-25', 'pkg-1');
    expect(result.startDate).toBe('2026-12-25');
  });

  it('does not require JwtAuthGuard on the controller or endpoint', () => {
    const controllerGuards = Reflect.getMetadata('__guards__', BandAvailabilityController) ?? [];
    const methodGuards =
      Reflect.getMetadata('__guards__', BandAvailabilityController.prototype.getAvailability) ?? [];

    expect(controllerGuards).not.toContain(JwtAuthGuard);
    expect(methodGuards).not.toContain(JwtAuthGuard);
  });
});
