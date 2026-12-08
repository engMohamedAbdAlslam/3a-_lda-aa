import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiExtraModels, ApiOkResponse, ApiTags, getSchemaPath } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PERMISSION_CODES } from '../common/constants/app.constants.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { PaginatedResult } from '../common/pagination/paginated-result.type.js';
import { BookingsService } from './bookings.service.js';
import { AdminBookingListQueryDto } from './dto/booking-list-query.dto.js';
import { BookingResponseDto } from './dto/booking-response.dto.js';
import { QuoteBookingDto } from './dto/quote-booking.dto.js';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto.js';

@ApiTags('Admin - Bookings')
@ApiBearerAuth()
@ApiExtraModels(BookingResponseDto)
@Controller('admin/bookings')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AdminBookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get()
  @RequirePermissions(PERMISSION_CODES.bookingsRead)
  @ApiOkResponse({ description: 'Bookings retrieved successfully.', schema: { type: 'object', properties: { items: { type: 'array', items: { $ref: getSchemaPath(BookingResponseDto) } }, total: { type: 'number', example: 12 }, page: { type: 'number', example: 1 }, limit: { type: 'number', example: 10 } } } })
  async findAll(
    @Query() query: AdminBookingListQueryDto,
  ): Promise<PaginatedResult<BookingResponseDto>> {
    return this.bookingsService.findAllAdmin(query);
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSION_CODES.bookingsUpdate)
  @ApiOkResponse({ description: 'Booking updated successfully.', type: BookingResponseDto })
  async updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBookingStatusDto,
  ): Promise<BookingResponseDto> {
    return this.bookingsService.changeStatus(id, dto.status);
  }

  @Patch(':id/quote')
  @RequirePermissions(PERMISSION_CODES.bookingsUpdate)
  @ApiOkResponse({ description: 'Booking updated successfully.', type: BookingResponseDto })
  async quote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: QuoteBookingDto,
  ): Promise<BookingResponseDto> {
    return this.bookingsService.quoteBooking(id, dto);
  }
}
