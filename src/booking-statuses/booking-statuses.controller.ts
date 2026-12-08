import { Controller, Get, UseGuards } from '@nestjs/common';
import { BookingStatusesService } from './booking-statuses.service.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Booking Statuses')
@ApiBearerAuth()
@Controller('booking-statuses')
export class BookingStatusesController {
  constructor(private readonly bookingStatusesService: BookingStatusesService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  async findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.bookingStatusesService.findAll();
  }
}
