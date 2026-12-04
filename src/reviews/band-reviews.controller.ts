import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiExtraModels,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { PaginatedResult } from '../common/pagination/paginated-result.type.js';
import { ReviewListQueryDto } from './dto/review-list-query.dto.js';
import { ReviewResponseDto } from './dto/review-response.dto.js';
import { ReviewSummaryResponseDto } from './dto/review-summary-response.dto.js';
import { ReviewsService } from './reviews.service.js';

@ApiTags('Reviews')
@ApiExtraModels(ReviewResponseDto)
@Controller('bands/:bandId/reviews')
export class BandReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  @ApiOperation({ summary: 'List public reviews for a band' })
  @ApiParam({ name: 'bandId', format: 'uuid' })
  @ApiOkResponse({
    description: 'Band reviews retrieved successfully.',
    schema: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: { $ref: getSchemaPath(ReviewResponseDto) },
        },
        total: { type: 'number', example: 1 },
        page: { type: 'number', example: 1 },
        limit: { type: 'number', example: 20 },
      },
    },
  })
  async findAll(
    @Param('bandId', ParseUUIDPipe) bandId: string,
    @Query() query: ReviewListQueryDto,
  ): Promise<PaginatedResult<ReviewResponseDto>> {
    return this.reviewsService.findByBand(bandId, query);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Get the public review summary for a band' })
  @ApiParam({ name: 'bandId', format: 'uuid' })
  @ApiOkResponse({
    description: 'Band review summary retrieved successfully.',
    type: ReviewSummaryResponseDto,
  })
  async getSummary(
    @Param('bandId', ParseUUIDPipe) bandId: string,
  ): Promise<ReviewSummaryResponseDto> {
    return this.reviewsService.getSummary(bandId);
  }
}
