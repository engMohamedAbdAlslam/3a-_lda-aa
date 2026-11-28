import { IsString, Matches } from 'class-validator';

const DECIMAL_STRING_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;

export class QuoteBookingDto {
  @IsString()
  @Matches(DECIMAL_STRING_PATTERN)
  totalPrice: string;

  @IsString()
  @Matches(DECIMAL_STRING_PATTERN)
  depositAmount: string;
}
