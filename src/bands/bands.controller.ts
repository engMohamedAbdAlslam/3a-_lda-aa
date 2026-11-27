import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import { BandsService } from './bands.service.js';
import { FindBandsQueryDto } from './dto/find-bands-query.dto.js';
import { CreateSongDto } from './dto/create-song.dto.js';
import { BandMediaDto } from './dto/band-media.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AdminGuard } from '../common/guards/admin.guard.js';

@ApiTags('Bands')
@Controller('bands')
export class BandsController {
  constructor(private readonly bandsService: BandsService) {}

  @Get()
  @ApiOperation({ summary: 'Browse bands' })
  findAll(@Query() query: FindBandsQueryDto) {
    return this.bandsService.findAll(query);
  }

  @Get(':bandId')
  @ApiOperation({ summary: 'Get band details' })
  @ApiParam({ name: 'bandId', format: 'uuid' })
  findOne(@Param('bandId', ParseUUIDPipe) bandId: string) {
    return this.bandsService.findOne(bandId);
  }

  @Get(':bandId/songs')
  @ApiOperation({ summary: "List a band's songs" })
  findSongs(@Param('bandId', ParseUUIDPipe) bandId: string) {
    return this.bandsService.findSongs(bandId);
  }

  @Post(':bandId/songs')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: "Add a song to a band's library (Admin only)" })
  createSong(
    @Param('bandId', ParseUUIDPipe) bandId: string,
    @Body() dto: CreateSongDto,
  ) {
    return this.bandsService.createSong(bandId, dto);
  }

  @Delete(':bandId/songs/:songId')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a song (Admin only)' })
  deleteSong(
    @Param('bandId', ParseUUIDPipe) bandId: string,
    @Param('songId', ParseUUIDPipe) songId: string,
  ): Promise<void> {
    return this.bandsService.deleteSong(bandId, songId);
  }

  @Get(':bandId/media')
  @ApiOperation({ summary: "List a band's media gallery" })
  findMedia(@Param('bandId', ParseUUIDPipe) bandId: string) {
    return this.bandsService.findMedia(bandId);
  }

  @Post(':bandId/media')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Add media to a band (Admin only)' })
  createMedia(
    @Param('bandId', ParseUUIDPipe) bandId: string,
    @Body() dto: BandMediaDto,
  ) {
    return this.bandsService.createMedia(bandId, dto);
  }

  @Patch(':bandId/media/:mediaId')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update band media (Admin only)' })
  updateMedia(
    @Param('bandId', ParseUUIDPipe) bandId: string,
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
    @Body() dto: BandMediaDto,
  ) {
    return this.bandsService.updateMedia(bandId, mediaId, dto);
  }

  @Delete(':bandId/media/:mediaId')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove band media (Admin only)' })
  deleteMedia(
    @Param('bandId', ParseUUIDPipe) bandId: string,
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
  ): Promise<void> {
    return this.bandsService.deleteMedia(bandId, mediaId);
  }
}
