import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BOOKING_TYPES } from '../../common/constants/app.constants.js';

export class BookingAddonInputDto {
  @ApiProperty({
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  addonId: string;

  @ApiProperty({ example: 2, minimum: 1 })
  @IsInt()
  @Min(1)
  quantity: number;
}

export class CreateBookingDto {
  @ApiProperty({ enum: BOOKING_TYPES, example: 'package' })
  @IsIn(BOOKING_TYPES)
  bookingType: 'package' | 'custom';

  @ApiProperty({
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  bandId: string;

  @ApiPropertyOptional({
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsUUID()
  packageId?: string;

  @ApiProperty({
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  eventTypeId: string;

  @ApiProperty({ example: '2026-12-20', pattern: '^\\d{4}-\\d{2}-\\d{2}$' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  eventDate: string;

  @ApiProperty({ example: '19:00', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime: string;

  @ApiProperty({ example: 150, minimum: 1 })
  @IsInt()
  @Min(1)
  guestCount: number;

  @ApiPropertyOptional({ example: 120, minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;

  @ApiProperty({ example: 'indoor', maxLength: 50 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  venueType: string;

  @ApiProperty({ example: 'Damascus, Syria' })
  @IsString()
  @IsNotEmpty()
  venueAddress: string;

  @ApiPropertyOptional({ example: 'Please arrive 30 minutes early' })
  @IsOptional()
  @IsString()
  specialRequest?: string;

  @ApiPropertyOptional({ example: 'Please include a traditional song' })
  @IsOptional()
  @IsString()
  extraSongRequest?: string;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    example: ['550e8400-e29b-41d4-a716-446655440000'],
  })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID(undefined, { each: true })
  songIds?: string[];

  @ApiPropertyOptional({ type: [BookingAddonInputDto] })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => BookingAddonInputDto)
  addons?: BookingAddonInputDto[];
}
