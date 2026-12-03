import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

const DECIMAL_STRING_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;

export class QuoteBookingDto {
  @ApiProperty({ example: '850.00', pattern: '^\\d{1,10}(\\.\\d{1,2})?$' })
  @IsString()
  @Matches(DECIMAL_STRING_PATTERN)
  totalPrice: string;

  @ApiProperty({ example: '255.00', pattern: '^\\d{1,10}(\\.\\d{1,2})?$' })
  @IsString()
  @Matches(DECIMAL_STRING_PATTERN)
  depositAmount: string;
}
