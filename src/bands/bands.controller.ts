import {
  Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BandsService } from './bands.service.js';
import { CreateBandDto } from './dto/create-band.dto.js';
import { UpdateBandDto } from './dto/update-band.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';

@ApiTags('Bands')
@ApiBearerAuth()
@Controller('bands')
export class BandsController {
  constructor(private readonly bandsService: BandsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'List bands' })
  findAll() {
    return this.bandsService.findAll();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get band details with media, songs, packages and addons' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.bandsService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('bands.create')
  create(@Body() dto: CreateBandDto) {
    return this.bandsService.create(dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('bands.update')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBandDto,
  ) {
    return this.bandsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('bands.delete')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.bandsService.remove(id);
  }
}
