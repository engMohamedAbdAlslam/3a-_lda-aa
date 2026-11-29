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
import { BOOKING_TYPES } from '../../common/constants/app.constants.js';

export class BookingAddonInputDto {
  @IsUUID()
  addonId: string;

  @IsInt()
  @Min(1)
  quantity: number;
}

export class CreateBookingDto {
  @IsIn(BOOKING_TYPES)
  bookingType: 'package' | 'custom';

  @IsUUID()
  bandId: string;

  @IsOptional()
  @IsUUID()
  packageId?: string;

  @IsUUID()
  eventTypeId: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  eventDate: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime: string;

  @IsInt()
  @Min(1)
  guestCount: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  durationMinutes?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  venueType: string;

  @IsString()
  @IsNotEmpty()
  venueAddress: string;

  @IsOptional()
  @IsString()
  specialRequest?: string;

  @IsOptional()
  @IsString()
  extraSongRequest?: string;

  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID(undefined, { each: true })
  songIds?: string[];

  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => BookingAddonInputDto)
  addons?: BookingAddonInputDto[];
}
