import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import { readFile, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';

import { BandsService } from './bands.service.js';
import { CreateBandDto } from './dto/create-band.dto.js';
import { UpdateBandDto } from './dto/update-band.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { RequirePermissions } from '../common/decorators/require-permissions.decorator.js';

const uploadDirectory = join(process.cwd(), 'uploads', 'bands');

const allowedMimeTypes: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

interface UploadedBandFile {
  path: string;
  mimetype: string;
}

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

  @Post('upload-media')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('bands.create')
  @UseInterceptors(
    FileInterceptor('file', {
      dest: uploadDirectory,
      limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
      },
      fileFilter: (_request, file, callback) => {
        if (
          !allowedMimeTypes[file.mimetype] &&
          file.mimetype !== 'application/octet-stream'
        ) {
          callback(
            new BadRequestException('Only JPEG, PNG and WebP images are allowed'),
            false,
          );
          return;
        }

        callback(null, true);
      },
    }),
  )
  @ApiOperation({ summary: 'Upload a band image and receive its media path' })
  async uploadMedia(
    @UploadedFile() file: UploadedBandFile | undefined,
  ): Promise<{ mediaUrl: string }> {
    if (!file) {
      throw new BadRequestException('Image file is required');
    }

    const contents = await readFile(file.path);

    let extension: string | undefined;

    if (
      contents.length >= 3 &&
      contents[0] === 0xff &&
      contents[1] === 0xd8 &&
      contents[2] === 0xff
    ) {
      extension = '.jpg';
    } else if (
      contents.length >= 8 &&
      contents.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      )
    ) {
      extension = '.png';
    } else if (
      contents.length >= 12 &&
      contents.toString('ascii', 0, 4) === 'RIFF' &&
      contents.toString('ascii', 8, 12) === 'WEBP'
    ) {
      extension = '.webp';
    }

    if (!extension) {
      await unlink(file.path);
      throw new BadRequestException('File content is not a supported image');
    }

    const filename = `${randomUUID()}${extension}`;
    const destination = join(uploadDirectory, filename);

    await rename(file.path, destination);

    return {
      mediaUrl: `/uploads/bands/${filename}`,
    };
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
