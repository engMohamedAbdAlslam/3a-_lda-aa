import { PartialType } from '@nestjs/swagger';
import { CreateBandDto } from './create-band.dto.js';

export class UpdateBandDto extends PartialType(CreateBandDto) {}
