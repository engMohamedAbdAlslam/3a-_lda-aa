import { ApiProperty } from '@nestjs/swagger';

class BandMediaResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  bandId: string;

  @ApiProperty()
  mediaUrl: string;

  @ApiProperty({ enum: ['image', 'video'] })
  mediaType: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

class BandSongResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  bandId: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

class BandPackageResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  bandId: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ nullable: true })
  description: string | null;

  @ApiProperty({ example: '350.00' })
  price: string;

  @ApiProperty()
  durationMinutes: number;

  @ApiProperty()
  includedSongsCount: number;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}

class BandAddonResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  bandId: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ nullable: true })
  description: string | null;

  @ApiProperty({ example: '100.00' })
  price: string;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}

class BandContactResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  bandId: string;

  @ApiProperty()
  contactType: string;

  @ApiProperty()
  contactValue: string;
}

class PerformanceTypeResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ nullable: true })
  description: string | null;
}

export class BandResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ nullable: true })
  description: string | null;

  @ApiProperty()
  bandType: string;

  @ApiProperty({ example: '350.00' })
  basePrice: string;

  @ApiProperty({ format: 'uuid', nullable: true })
  genreId: string | null;

  @ApiProperty({ format: 'uuid', nullable: true })
  categoryId: string | null;

  @ApiProperty({ nullable: true })
  bandComposition: string | null;

  @ApiProperty({ nullable: true })
  memberCount: number | null;

  @ApiProperty({ type: 'object', additionalProperties: true })
  properties: Record<string, unknown>;

  @ApiProperty({ type: [BandMediaResponseDto] })
  media: BandMediaResponseDto[];

  @ApiProperty({ type: [BandSongResponseDto] })
  songs: BandSongResponseDto[];

  @ApiProperty({ type: [BandPackageResponseDto] })
  packages: BandPackageResponseDto[];

  @ApiProperty({ type: [BandAddonResponseDto] })
  addons: BandAddonResponseDto[];

  @ApiProperty({ type: [BandContactResponseDto] })
  contacts: BandContactResponseDto[];

  @ApiProperty({ type: [PerformanceTypeResponseDto] })
  performanceTypes: PerformanceTypeResponseDto[];

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;
}

export class BandUploadResponseDto {
  @ApiProperty({ example: '/uploads/bands/example.png' })
  mediaUrl: string;
}
