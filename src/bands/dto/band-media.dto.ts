import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsUrl } from 'class-validator';
import { BandMediaType } from '../../band-media/entities/band-media.entity.js';

export class BandMediaDto {
  @ApiProperty({ example: 'https://example.com/media/photo.jpg' })
  @IsUrl({ require_protocol: true })
  mediaUrl: string;

  @ApiProperty({ enum: BandMediaType, example: BandMediaType.IMAGE })
  @IsEnum(BandMediaType)
  mediaType: BandMediaType;
}
