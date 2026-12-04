import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Band } from '../bands/entities/band.entity.js';
import { Booking } from '../bookings/entities/booking.entity.js';
import { User } from '../users/entities/user.entity.js';
import { CreateReviewDto } from './dto/create-review.dto.js';
import { Review } from './entities/review.entity.js';
import { ReviewsService } from './reviews.service.js';

const IDS = {
  user: '11111111-1111-4111-8111-111111111111',
  otherUser: '12111111-1111-4111-8111-111111111111',
  band: '22222222-2222-4222-8222-222222222222',
  otherBand: '23222222-2222-4222-8222-222222222222',
  booking: '66666666-6666-4666-8666-666666666666',
  status: '55555555-5555-4555-8555-555555555555',
  review: '99999999-9999-4999-8999-999999999999',
};

const CREATED_AT = new Date('2026-12-04T10:00:00.000Z');

function createReviewsRepository() {
  return {
    findOne: vi.fn(),
    create: vi.fn(),
    save: vi.fn(),
    findAndCount: vi.fn(),
    createQueryBuilder: vi.fn(),
  };
}

function createReadRepository() {
  return {
    findOne: vi.fn(),
  };
}

function createQueryBuilderMock() {
  return {
    select: vi.fn().mockReturnThis(),
    addSelect: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    getRawOne: vi.fn(),
  };
}

function bookingFixture(overrides: Partial<Booking> = {}): Booking {
  return {
    id: IDS.booking,
    userId: IDS.user,
    bandId: IDS.band,
    status: { id: IDS.status, name: 'completed' } as Booking['status'],
    ...overrides,
  } as Booking;
}

function reviewFixture(overrides: Partial<Review> = {}): Review {
  return {
    id: IDS.review,
    userId: IDS.user,
    bandId: IDS.band,
    bookingId: IDS.booking,
    rating: 5,
    comment: 'خدمة ممتازة',
    createdAt: CREATED_AT,
    user: {
      id: IDS.user,
      fullName: 'اسم صاحب التقييم',
      phone: '0999000000',
      passwordHash: 'stored-hash',
      role: { id: '33333333-3333-4333-8333-333333333333', name: 'user' },
    } as unknown as User,
    ...overrides,
  } as Review;
}

function createDto(overrides: Partial<CreateReviewDto> = {}): CreateReviewDto {
  return {
    bookingId: IDS.booking,
    rating: 5,
    comment: 'خدمة ممتازة',
    ...overrides,
  };
}

describe('ReviewsService', () => {
  let service: ReviewsService;
  let reviewsRepository: ReturnType<typeof createReviewsRepository>;
  let bookingsRepository: ReturnType<typeof createReadRepository>;
  let bandsRepository: ReturnType<typeof createReadRepository>;

  beforeEach(async () => {
    reviewsRepository = createReviewsRepository();
    bookingsRepository = createReadRepository();
    bandsRepository = createReadRepository();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReviewsService,
        { provide: getRepositoryToken(Review), useValue: reviewsRepository },
        { provide: getRepositoryToken(Booking), useValue: bookingsRepository },
        { provide: getRepositoryToken(Band), useValue: bandsRepository },
      ],
    }).compile();

    service = module.get(ReviewsService);
  });

  function mockSuccessfulInsert() {
    reviewsRepository.create.mockImplementation(
      (input: Partial<Review>) => input as Review,
    );
    reviewsRepository.save.mockImplementation(async (input: Partial<Review>) => ({
      ...input,
      id: IDS.review,
      createdAt: CREATED_AT,
    }));
  }

  describe('create', () => {
    it('creates a review for a completed booking owned by the user', async () => {
      bookingsRepository.findOne.mockResolvedValue(bookingFixture());
      reviewsRepository.findOne.mockResolvedValue(null);
      mockSuccessfulInsert();

      const result = await service.create(IDS.user, createDto());

      expect(bookingsRepository.findOne).toHaveBeenCalledWith({
        where: { id: IDS.booking },
        relations: { status: true },
      });
      expect(reviewsRepository.create).toHaveBeenCalledWith({
        userId: IDS.user,
        bandId: IDS.band,
        bookingId: IDS.booking,
        rating: 5,
        comment: 'خدمة ممتازة',
      });
      expect(result).toEqual({
        id: IDS.review,
        bookingId: IDS.booking,
        bandId: IDS.band,
        rating: 5,
        comment: 'خدمة ممتازة',
        createdAt: CREATED_AT,
      });
    });

    it('stores null when the comment is omitted', async () => {
      bookingsRepository.findOne.mockResolvedValue(bookingFixture());
      reviewsRepository.findOne.mockResolvedValue(null);
      mockSuccessfulInsert();

      await service.create(IDS.user, { bookingId: IDS.booking, rating: 4 });

      expect(reviewsRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ comment: null }),
      );
    });

    it('rejects a missing booking with 404', async () => {
      bookingsRepository.findOne.mockResolvedValue(null);

      await expect(service.create(IDS.user, createDto())).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(reviewsRepository.findOne).not.toHaveBeenCalled();
      expect(reviewsRepository.save).not.toHaveBeenCalled();
    });

    it('rejects a booking owned by another user with 404', async () => {
      bookingsRepository.findOne.mockResolvedValue(
        bookingFixture({ userId: IDS.otherUser }),
      );

      await expect(service.create(IDS.user, createDto())).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(reviewsRepository.save).not.toHaveBeenCalled();
    });

    it('rejects a booking that is not completed with 409', async () => {
      bookingsRepository.findOne.mockResolvedValue(
        bookingFixture({
          status: { id: IDS.status, name: 'confirmed' } as Booking['status'],
        }),
      );

      await expect(service.create(IDS.user, createDto())).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(reviewsRepository.save).not.toHaveBeenCalled();
    });

    it.each([1, 5])('accepts the rating %i', async (rating) => {
      bookingsRepository.findOne.mockResolvedValue(bookingFixture());
      reviewsRepository.findOne.mockResolvedValue(null);
      mockSuccessfulInsert();

      const result = await service.create(
        IDS.user,
        createDto({ rating }),
      );

      expect(result.rating).toBe(rating);
    });

    it('takes bandId from the booking instead of the request', async () => {
      bookingsRepository.findOne.mockResolvedValue(
        bookingFixture({ bandId: IDS.otherBand }),
      );
      reviewsRepository.findOne.mockResolvedValue(null);
      mockSuccessfulInsert();

      const result = await service.create(IDS.user, createDto());

      expect(reviewsRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ bandId: IDS.otherBand }),
      );
      expect(result.bandId).toBe(IDS.otherBand);
    });

    it('rejects a booking that already has a review with 409', async () => {
      bookingsRepository.findOne.mockResolvedValue(bookingFixture());
      reviewsRepository.findOne.mockResolvedValue(reviewFixture());

      await expect(service.create(IDS.user, createDto())).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(reviewsRepository.save).not.toHaveBeenCalled();
    });

    it('converts the unique violation on UQ_reviews_booking_id to 409', async () => {
      bookingsRepository.findOne.mockResolvedValue(bookingFixture());
      reviewsRepository.findOne.mockResolvedValue(null);
      reviewsRepository.create.mockImplementation(
        (input: Partial<Review>) => input as Review,
      );
      reviewsRepository.save.mockRejectedValue({
        code: '23505',
        constraint: 'UQ_reviews_booking_id',
      });

      await expect(service.create(IDS.user, createDto())).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('converts a driver-wrapped unique violation on UQ_reviews_booking_id to 409', async () => {
      bookingsRepository.findOne.mockResolvedValue(bookingFixture());
      reviewsRepository.findOne.mockResolvedValue(null);
      reviewsRepository.create.mockImplementation(
        (input: Partial<Review>) => input as Review,
      );
      reviewsRepository.save.mockRejectedValue({
        driverError: { code: '23505', constraint: 'UQ_reviews_booking_id' },
      });

      await expect(service.create(IDS.user, createDto())).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('does not convert other database errors to 409', async () => {
      bookingsRepository.findOne.mockResolvedValue(bookingFixture());
      reviewsRepository.findOne.mockResolvedValue(null);
      reviewsRepository.create.mockImplementation(
        (input: Partial<Review>) => input as Review,
      );
      reviewsRepository.save.mockRejectedValue({ code: '23503' });

      await expect(service.create(IDS.user, createDto())).rejects.not.toBeInstanceOf(
        ConflictException,
      );
    });
  });

  describe('findByBand', () => {
    beforeEach(() => {
      bandsRepository.findOne.mockResolvedValue({ id: IDS.band } as Band);
    });

    it('applies pagination and returns the total', async () => {
      reviewsRepository.findAndCount.mockResolvedValue([
        [reviewFixture()],
        1,
      ]);

      const result = await service.findByBand(IDS.band, { page: 2, limit: 5 });

      expect(reviewsRepository.findAndCount).toHaveBeenCalledWith({
        where: { bandId: IDS.band },
        relations: { user: true },
        order: { createdAt: 'DESC', id: 'DESC' },
        skip: 5,
        take: 5,
      });
      expect(result).toEqual({
        items: [
          {
            id: IDS.review,
            rating: 5,
            comment: 'خدمة ممتازة',
            createdAt: CREATED_AT,
            reviewer: { id: IDS.user, fullName: 'اسم صاحب التقييم' },
          },
        ],
        total: 1,
        page: 2,
        limit: 5,
      });
    });

    it('uses page 1 and limit 20 by default', async () => {
      reviewsRepository.findAndCount.mockResolvedValue([[], 0]);

      const result = await service.findByBand(IDS.band, {});

      expect(reviewsRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 0, take: 20 }),
      );
      expect(result).toEqual({ items: [], total: 0, page: 1, limit: 20 });
    });

    it('orders by createdAt descending then id descending', async () => {
      reviewsRepository.findAndCount.mockResolvedValue([
        [reviewFixture()],
        1,
      ]);

      await service.findByBand(IDS.band, {});

      expect(reviewsRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          order: { createdAt: 'DESC', id: 'DESC' },
        }),
      );
    });

    it('exposes only id and fullName for the reviewer', async () => {
      reviewsRepository.findAndCount.mockResolvedValue([
        [reviewFixture()],
        1,
      ]);

      const result = await service.findByBand(IDS.band, {});
      const item = result.items[0];

      expect(Object.keys(item).sort()).toEqual(
        ['comment', 'createdAt', 'id', 'rating', 'reviewer'].sort(),
      );
      expect(Object.keys(item.reviewer).sort()).toEqual(
        ['fullName', 'id'].sort(),
      );
      expect(JSON.stringify(item)).not.toContain('passwordHash');
      expect(JSON.stringify(item)).not.toContain('0999000000');
    });

    it('returns an empty list when the band has no reviews', async () => {
      reviewsRepository.findAndCount.mockResolvedValue([[], 0]);

      const result = await service.findByBand(IDS.band, {});

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('returns 404 when the band does not exist', async () => {
      bandsRepository.findOne.mockResolvedValue(null);

      await expect(
        service.findByBand(IDS.band, {}),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(reviewsRepository.findAndCount).not.toHaveBeenCalled();
    });
  });

  describe('getSummary', () => {
    let queryBuilder: ReturnType<typeof createQueryBuilderMock>;

    beforeEach(() => {
      bandsRepository.findOne.mockResolvedValue({ id: IDS.band } as Band);
      queryBuilder = createQueryBuilderMock();
      reviewsRepository.createQueryBuilder.mockReturnValue(queryBuilder);
    });

    it('returns the average rating and review count', async () => {
      queryBuilder.getRawOne.mockResolvedValue({ average: '4.5', count: '2' });

      const result = await service.getSummary(IDS.band);

      expect(reviewsRepository.createQueryBuilder).toHaveBeenCalledWith('review');
      expect(queryBuilder.where).toHaveBeenCalledWith(
        'review.bandId = :bandId',
        { bandId: IDS.band },
      );
      expect(result).toEqual({ averageRating: 4.5, reviewCount: 2 });
    });

    it('rounds the average to two decimal places', async () => {
      queryBuilder.getRawOne.mockResolvedValue({
        average: '4.3333333333333333',
        count: '3',
      });

      await expect(service.getSummary(IDS.band)).resolves.toEqual({
        averageRating: 4.33,
        reviewCount: 3,
      });
    });

    it('returns null and zero when there are no reviews', async () => {
      queryBuilder.getRawOne.mockResolvedValue({ average: null, count: '0' });

      await expect(service.getSummary(IDS.band)).resolves.toEqual({
        averageRating: null,
        reviewCount: 0,
      });
    });

    it('returns 404 when the band does not exist', async () => {
      bandsRepository.findOne.mockResolvedValue(null);

      await expect(service.getSummary(IDS.band)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(reviewsRepository.createQueryBuilder).not.toHaveBeenCalled();
    });
  });
});
