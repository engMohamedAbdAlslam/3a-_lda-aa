import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BookingStatus } from './entities/booking-status.entity.js';
import { BookingStatusesService } from './booking-statuses.service.js';

describe('BookingStatusesService', () => {
  let service: BookingStatusesService;

  const repository = {
    find: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingStatusesService,
        { provide: getRepositoryToken(BookingStatus), useValue: repository },
      ],
    }).compile();

    service = module.get(BookingStatusesService);
  });

  it('returns all booking statuses ordered by name ascending', async () => {
    const statuses = [
      { id: 'bs-1', name: 'cancelled' },
      { id: 'bs-2', name: 'pending' },
    ];
    repository.find.mockResolvedValue(statuses);

    const result = await service.findAll();

    expect(result).toEqual(statuses);
    expect(repository.find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
  });
});
