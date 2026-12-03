import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { EventTypesService } from './event-types.service.js';
import { CreateEventTypeDto } from './dto/create-event-type.dto.js';
import { UpdateEventTypeDto } from './dto/update-event-type.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { ParseUUIDPipe } from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { EventTypeResponseDto } from './dto/event-type-response.dto.js';

@ApiTags('Event Types')
@ApiBearerAuth()
@Controller('event-types')
export class EventTypesController {
  constructor(private readonly eventTypesService: EventTypesService) {}

  @Get()
  @ApiOperation({ summary: 'Get all event types' })
  @ApiOkResponse({ description: 'List of event types', type: EventTypeResponseDto, isArray: true })
  @UseGuards(JwtAuthGuard)
  async findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.eventTypesService.findAll();
  }

  @Post()
  @ApiOperation({ summary: 'Create an event type' })
  @ApiCreatedResponse({ description: 'Event type created successfully', type: EventTypeResponseDto })
  @ApiConflictResponse({ description: 'Event type name already exists' })
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('event_types.create')
  async create(@Body() dto: CreateEventTypeDto) {
    return this.eventTypesService.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an event type' })
  @ApiOkResponse({ description: 'Event type updated successfully', type: EventTypeResponseDto })
  @ApiNotFoundResponse({ description: 'Event type not found' })
  @ApiConflictResponse({ description: 'Event type name already exists' })
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('event_types.update')
  async update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateEventTypeDto,
  ) {
    return this.eventTypesService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an event type' })
  @ApiNoContentResponse({ description: 'Event type deleted successfully' })
  @ApiNotFoundResponse({ description: 'Event type not found' })
  @ApiConflictResponse({ description: 'Event type is used by existing bookings' })
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('event_types.delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', new ParseUUIDPipe()) id: string): Promise<void> {
    return this.eventTypesService.remove(id);
  }
}
