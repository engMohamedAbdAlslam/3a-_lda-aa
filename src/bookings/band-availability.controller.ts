import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { BandAvailabilityService } from './band-availability.service.js';
import { BandAvailabilityQueryDto } from './dto/band-availability-query.dto.js';
import type { BandAvailabilityResponseDto } from './dto/band-availability-response.dto.js';

@ApiTags('Bands')
@ApiBearerAuth()
@Controller('bands')
export class BandAvailabilityController {
  constructor(private readonly bandAvailabilityService: BandAvailabilityService) {}

  @Get(':bandId/availability')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get available booking slots for a band on a given date' })
  async getAvailability(
    @Param('bandId', ParseUUIDPipe) bandId: string,
    @Query() query: BandAvailabilityQueryDto,
  ): Promise<BandAvailabilityResponseDto> {
    return this.bandAvailabilityService.getAvailability(bandId, query.date, query.packageId);
  }
}
