import { Type } from 'class-transformer';
import {
  IsArray, IsInt, IsNumber, IsObject, IsOptional, IsString,
  IsUrl, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class BandMediaDto {
  @ApiProperty({ example: 'https://example.com/band-image.jpg' })
  @IsUrl({ require_tld: false })
  mediaUrl: string;

  @ApiProperty({ enum: ['image', 'video'], example: 'image' })
  @IsString()
  mediaType: 'image' | 'video';
}

class BandSongDto {
  @ApiProperty({ example: 'Ya Sham', minLength: 1, maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;
}

class BandPackageDto {
  @ApiProperty({ example: 'Premium Package', minLength: 1, maxLength: 150 })
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ example: 'Includes a full traditional performance' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 350, minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price: number;

  @ApiProperty({ example: 120, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  durationMinutes: number;

  @ApiPropertyOptional({ example: 8, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  includedSongsCount?: number;
}

class BandAddonDto {
  @ApiProperty({ example: 'Stage Lighting', minLength: 1, maxLength: 150 })
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ example: 'Professional stage lighting setup' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 100, minimum: 0 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  price: number;
}

class BandContactDto {
  @ApiProperty({ example: 'phone', maxLength: 50 })
  @IsString()
  @MaxLength(50)
  contactType: string;

  @ApiProperty({ example: '0999999999', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  contactValue: string;
}

export class CreateBandDto {
  @ApiProperty({ example: 'Layali Al Sham', minLength: 2, maxLength: 150 })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional({ example: 'Traditional Levantine music band' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 'Traditional', maxLength: 50 })
  @IsString()
  @MaxLength(50)
  bandType: string;

  @ApiPropertyOptional({ example: 350, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  basePrice?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  genreId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  categoryId?: string;

  @ApiPropertyOptional({ example: '6 musicians and 4 dancers' })
  @IsOptional()
  @IsString()
  bandComposition?: string;

  @ApiPropertyOptional({ example: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  memberCount?: number;

  @ApiPropertyOptional({
    type: 'object',
    example: { rating: 4.8, reviewCount: 128 },
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  properties?: Record<string, unknown>;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    example: ['550e8400-e29b-41d4-a716-446655440000'],
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  performanceTypeIds?: string[];

  @ApiPropertyOptional({ type: [BandMediaDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BandMediaDto)
  media?: BandMediaDto[];

  @ApiPropertyOptional({ type: [BandSongDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BandSongDto)
  songs?: BandSongDto[];

  @ApiPropertyOptional({ type: [BandPackageDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BandPackageDto)
  packages?: BandPackageDto[];

  @ApiPropertyOptional({ type: [BandAddonDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BandAddonDto)
  addons?: BandAddonDto[];

  @ApiPropertyOptional({ type: [BandContactDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BandContactDto)
  contacts?: BandContactDto[];
}
