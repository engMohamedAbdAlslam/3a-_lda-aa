import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Band } from '../bands/entities/band.entity.js';
import { Booking } from '../bookings/entities/booking.entity.js';
import { Review } from '../reviews/entities/review.entity.js';
import { User } from '../users/entities/user.entity.js';
import { StatisticsService } from './statistics.service.js';

function createUsersQueryBuilderMock() {
  return {
    innerJoin: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    getCount: vi.fn(),
  };
}

function createReviewsQueryBuilderMock() {
  return {
    select: vi.fn().mockReturnThis(),
    getRawOne: vi.fn(),
  };
}

describe('StatisticsService', () => {
  let service: StatisticsService;

  const bandsRepository = {
    count: vi.fn(),
  };

  const bookingsRepository = {
    count: vi.fn(),
  };

  const usersRepository = {
    createQueryBuilder: vi.fn(),
  };

  const reviewsRepository = {
    createQueryBuilder: vi.fn(),
  };

  let usersQueryBuilder: ReturnType<typeof createUsersQueryBuilderMock>;
  let reviewsQueryBuilder: ReturnType<typeof createReviewsQueryBuilderMock>;

  beforeEach(async () => {
    vi.clearAllMocks();

    usersQueryBuilder = createUsersQueryBuilderMock();
    reviewsQueryBuilder = createReviewsQueryBuilderMock();
    usersRepository.createQueryBuilder.mockReturnValue(usersQueryBuilder);
    reviewsRepository.createQueryBuilder.mockReturnValue(reviewsQueryBuilder);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StatisticsService,
        { provide: getRepositoryToken(Band), useValue: bandsRepository },
        { provide: getRepositoryToken(Booking), useValue: bookingsRepository },
        { provide: getRepositoryToken(Review), useValue: reviewsRepository },
        { provide: getRepositoryToken(User), useValue: usersRepository },
      ],
    }).compile();

    service = module.get(StatisticsService);
  });

  it('returns all four home statistics from aggregate queries', async () => {
    bandsRepository.count.mockResolvedValue(6);
    bookingsRepository.count.mockResolvedValue(125);
    usersQueryBuilder.getCount.mockResolvedValue(98);
    reviewsQueryBuilder.getRawOne.mockResolvedValue({ average: '4.7' });

    await expect(service.getHomeStatistics()).resolves.toEqual({
      totalBands: 6,
      totalBookings: 125,
      totalCustomers: 98,
      averageRating: 4.7,
    });
  });

  it('counts only users with the user role', async () => {
    bandsRepository.count.mockResolvedValue(0);
    bookingsRepository.count.mockResolvedValue(0);
    usersQueryBuilder.getCount.mockResolvedValue(3);
    reviewsQueryBuilder.getRawOne.mockResolvedValue({ average: null });

    await service.getHomeStatistics();

    expect(usersQueryBuilder.innerJoin).toHaveBeenCalledWith(
      'user.role',
      'role',
    );
    expect(usersQueryBuilder.where).toHaveBeenCalledWith(
      'role.name = :roleName',
      { roleName: 'user' },
    );
  });

  it('counts every booking regardless of status', async () => {
    bandsRepository.count.mockResolvedValue(0);
    bookingsRepository.count.mockResolvedValue(7);
    usersQueryBuilder.getCount.mockResolvedValue(0);
    reviewsQueryBuilder.getRawOne.mockResolvedValue({ average: null });

    await service.getHomeStatistics();

    expect(bookingsRepository.count).toHaveBeenCalledWith();
  });

  it('returns 0 as the average rating when there are no reviews', async () => {
    bandsRepository.count.mockResolvedValue(0);
    bookingsRepository.count.mockResolvedValue(0);
    usersQueryBuilder.getCount.mockResolvedValue(0);
    reviewsQueryBuilder.getRawOne.mockResolvedValue({ average: null });

    await expect(service.getHomeStatistics()).resolves.toMatchObject({
      averageRating: 0,
    });
  });

  it('returns 0 as the average rating when the aggregate row is missing', async () => {
    bandsRepository.count.mockResolvedValue(0);
    bookingsRepository.count.mockResolvedValue(0);
    usersQueryBuilder.getCount.mockResolvedValue(0);
    reviewsQueryBuilder.getRawOne.mockResolvedValue(undefined);

    await expect(service.getHomeStatistics()).resolves.toMatchObject({
      averageRating: 0,
    });
  });
});
