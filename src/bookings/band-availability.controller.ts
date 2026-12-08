import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { BandAvailabilityService } from './band-availability.service.js';
import { BandAvailabilityQueryDto } from './dto/band-availability-query.dto.js';
import type { BandAvailabilityResponseDto } from './dto/band-availability-response.dto.js';

@ApiTags('Bands')
@Controller('bands')
export class BandAvailabilityController {
  constructor(private readonly bandAvailabilityService: BandAvailabilityService) {}

  @Get(':bandId/availability')
  @ApiOperation({ summary: 'Get available booking slots for a band over a 7-day window' })
  @ApiQuery({ name: 'startDate', required: true, example: '2026-12-25', description: 'YYYY-MM-DD' })
  @ApiQuery({ name: 'packageId', required: true, example: '6feefb21-d105-460c-93d7-e54b0506f7e5', description: 'Package UUID' })
  async getAvailability(
    @Param('bandId', ParseUUIDPipe) bandId: string,
    @Query() query: BandAvailabilityQueryDto,
  ): Promise<BandAvailabilityResponseDto> {
    return this.bandAvailabilityService.getAvailability(bandId, query.startDate, query.packageId);
  }
}
