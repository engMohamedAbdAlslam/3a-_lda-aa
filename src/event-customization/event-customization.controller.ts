import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { EventCustomizationService } from './event-customization.service.js';

@ApiTags('Event Customization')
@Controller('event-customization')
export class EventCustomizationController {
  constructor(
    private readonly eventCustomizationService: EventCustomizationService,
  ) {}

  @Get('themes')
  @ApiOperation({ summary: 'Get all themes with their styles' })
  findThemes() {
    return this.eventCustomizationService.findThemes();
  }

  @Get('styles/:id/performances')
  @ApiOperation({ summary: 'Get performances for a specific style' })
  findPerformancesByStyle(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.eventCustomizationService.findPerformancesByStyle(id);
  }

  @Get('performances')
  @ApiOperation({ summary: 'Get all performances with style and theme' })
  findAllPerformances() {
    return this.eventCustomizationService.findAllPerformances();
  }
}
