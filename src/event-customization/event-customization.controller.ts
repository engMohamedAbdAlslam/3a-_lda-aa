import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import {
  ApiOperation,
  ApiTags,
  ApiOkResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { ThemeWithStylesResponseDto } from './dto/theme-with-styles-response.dto.js';
import { EventPerformanceResponseDto } from './dto/event-performance-response.dto.js';
import { EventPerformanceWithRelationsResponseDto } from './dto/event-performance-with-relations-response.dto.js';
import { EventCustomizationService } from './event-customization.service.js';

@ApiTags('Event Customization')
@Controller('event-customization')
export class EventCustomizationController {
  constructor(
    private readonly eventCustomizationService: EventCustomizationService,
  ) {}

  @Get('themes')
  @ApiOperation({ summary: 'Get all themes with their styles' })
  @ApiOkResponse({ description: 'Themes and their styles', type: ThemeWithStylesResponseDto, isArray: true })
  findThemes() {
    return this.eventCustomizationService.findThemes();
  }

  @Get('styles/:id/performances')
  @ApiOperation({ summary: 'Get performances for a specific style' })
  @ApiOkResponse({ description: 'Performances for the requested style', type: EventPerformanceResponseDto, isArray: true })
  @ApiNotFoundResponse({ description: 'Style not found' })
  findPerformancesByStyle(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.eventCustomizationService.findPerformancesByStyle(id);
  }

  @Get('performances')
  @ApiOperation({ summary: 'Get all performances with style and theme' })
  @ApiOkResponse({ description: 'Performances with their style and theme', type: EventPerformanceWithRelationsResponseDto, isArray: true })
  findAllPerformances() {
    return this.eventCustomizationService.findAllPerformances();
  }
}
