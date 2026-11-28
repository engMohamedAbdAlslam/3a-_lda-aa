import { Test, TestingModule } from '@nestjs/testing';
import { BookingStatusesController } from './booking-statuses.controller.js';
import { BookingStatusesService } from './booking-statuses.service.js';

describe('BookingStatusesController', () => {
  let controller: BookingStatusesController;

  const service = {
    findAll: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [BookingStatusesController],
      providers: [{ provide: BookingStatusesService, useValue: service }],
    }).compile();

    controller = module.get(BookingStatusesController);
  });

  it('returns all booking statuses', async () => {
    const statuses = [{ id: 'bs-1', name: 'pending' }, { id: 'bs-2', name: 'confirmed' }];
    service.findAll.mockResolvedValue(statuses);

    const result = await controller.findAll({ id: 'u1', phone: '0999', role: 'user' } as any);

    expect(result).toEqual(statuses);
    expect(service.findAll).toHaveBeenCalledTimes(1);
  });
});
