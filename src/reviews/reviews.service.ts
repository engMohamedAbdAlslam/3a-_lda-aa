import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Band } from '../bands/entities/band.entity.js';
import { Booking } from '../bookings/entities/booking.entity.js';
import { BOOKING_STATUS } from '../common/constants/app.constants.js';
import { PaginatedResult } from '../common/pagination/paginated-result.type.js';
import { CreateReviewDto } from './dto/create-review.dto.js';
import { ReviewListQueryDto } from './dto/review-list-query.dto.js';
import {
  CreateReviewResponseDto,
  ReviewResponseDto,
} from './dto/review-response.dto.js';
import { ReviewSummaryResponseDto } from './dto/review-summary-response.dto.js';
import { Review } from './entities/review.entity.js';

const COMPLETED_STATUS_NAME = BOOKING_STATUS.completed;
const BOOKING_REVIEW_UNIQUE_CONSTRAINT = 'UQ_reviews_booking_id';
const REVIEW_ALREADY_EXISTS_MESSAGE = 'Booking already has a review';
const POSTGRES_UNIQUE_VIOLATION = '23505';

interface PostgresErrorShape {
  code?: string;
  constraint?: string;
  driverError?: {
    code?: string;
    constraint?: string;
  };
}

@Injectable()
export class ReviewsService {
  constructor(
    @InjectRepository(Review)
    private readonly reviewsRepository: Repository<Review>,
    @InjectRepository(Booking)
    private readonly bookingsRepository: Repository<Booking>,
    @InjectRepository(Band)
    private readonly bandsRepository: Repository<Band>,
  ) {}

  async create(
    userId: string,
    dto: CreateReviewDto,
  ): Promise<CreateReviewResponseDto> {
    const booking = await this.bookingsRepository.findOne({
      where: { id: dto.bookingId },
      relations: { status: true },
    });

    if (!booking || booking.userId !== userId) {
      throw new NotFoundException('Booking not found');
    }

    if (booking.status?.name !== COMPLETED_STATUS_NAME) {
      throw new ConflictException('Booking is not completed');
    }

    const existingReview = await this.reviewsRepository.findOne({
      where: { bookingId: booking.id },
    });

    if (existingReview) {
      throw new ConflictException(REVIEW_ALREADY_EXISTS_MESSAGE);
    }

    const review = this.reviewsRepository.create({
      userId,
      bandId: booking.bandId,
      bookingId: booking.id,
      rating: dto.rating,
      comment: dto.comment ?? null,
    });

    try {
      const savedReview = await this.reviewsRepository.save(review);

      return {
        id: savedReview.id,
        bookingId: savedReview.bookingId,
        bandId: savedReview.bandId,
        rating: savedReview.rating,
        comment: savedReview.comment ?? null,
        createdAt: savedReview.createdAt,
      };
    } catch (error) {
      if (this.isDuplicateBookingReview(error)) {
        throw new ConflictException(REVIEW_ALREADY_EXISTS_MESSAGE);
      }

      throw error;
    }
  }

  async findByBand(
    bandId: string,
    query: ReviewListQueryDto,
  ): Promise<PaginatedResult<ReviewResponseDto>> {
    await this.assertBandExists(bandId);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const [reviews, total] = await this.reviewsRepository.findAndCount({
      where: { bandId },
      relations: { user: true },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items: reviews.map((review) => this.toResponse(review)),
      total,
      page,
      limit,
    };
  }

  async getSummary(bandId: string): Promise<ReviewSummaryResponseDto> {
    await this.assertBandExists(bandId);

    const summary = await this.reviewsRepository
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'average')
      .addSelect('COUNT(review.id)', 'count')
      .where('review.bandId = :bandId', { bandId })
      .getRawOne<{ average: string | null; count: string }>();

    const average = summary?.average;
    const averageRating =
      average === null || average === undefined
        ? null
        : Math.round(Number(average) * 100) / 100;

    return {
      averageRating,
      reviewCount: Number(summary?.count ?? 0),
    };
  }

  private async assertBandExists(bandId: string): Promise<void> {
    const band = await this.bandsRepository.findOne({ where: { id: bandId } });

    if (!band) {
      throw new NotFoundException('Band not found');
    }
  }

  private toResponse(review: Review): ReviewResponseDto {
    return {
      id: review.id,
      rating: review.rating,
      comment: review.comment ?? null,
      createdAt: review.createdAt,
      reviewer: {
        id: review.user?.id ?? review.userId,
        fullName: review.user?.fullName ?? '',
      },
    };
  }

  private isDuplicateBookingReview(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }

    const candidate = error as PostgresErrorShape;
    const code = candidate.code ?? candidate.driverError?.code;
    const constraint = candidate.constraint ?? candidate.driverError?.constraint;

    return (
      code === POSTGRES_UNIQUE_VIOLATION &&
      constraint === BOOKING_REVIEW_UNIQUE_CONSTRAINT
    );
  }
}
