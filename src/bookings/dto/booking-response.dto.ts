import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class BookingSongResponseDto {
  @ApiProperty({ format: 'uuid' })
  songId: string;
}

export class BookingAddonResponseDto {
  @ApiProperty({ format: 'uuid' })
  addonId: string;

  @ApiProperty({ example: 2 })
  quantity: number;

  @ApiProperty({ example: '100.00' })
  unitPrice: string;
}

export class BookingPaymentResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  bookingId: string;

  @ApiProperty({ example: '255.00' })
  amount: string;

  @ApiProperty({ enum: ['deposit', 'full'] })
  paymentType: string;

  @ApiProperty({ enum: ['pending', 'paid', 'failed'] })
  status: string;

  @ApiProperty({ nullable: true, example: 'PAY-123456' })
  providerReference: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  paidAt: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;
}

export class BookingResponseDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'uuid' })
  userId: string;

  @ApiProperty({ format: 'uuid' })
  bandId: string;

  @ApiProperty({ format: 'uuid', nullable: true })
  packageId: string | null;

  @ApiProperty({ format: 'uuid' })
  eventTypeId: string;

  @ApiProperty({ example: 'pending' })
  status: string;

  @ApiProperty({ enum: ['package', 'custom'] })
  bookingType: string;

  @ApiProperty({ example: '2026-12-20', format: 'date' })
  eventDate: string;

  @ApiProperty({ example: '19:00' })
  startTime: string;

  @ApiProperty({ example: '21:00' })
  endTime: string;

  @ApiProperty({ example: 150 })
  guestCount: number;

  @ApiProperty({ example: 120 })
  durationMinutes: number;

  @ApiProperty({ example: 'indoor' })
  venueType: string;

  @ApiProperty({ example: 'Damascus, Syria' })
  venueAddress: string;

  @ApiProperty({ example: '850.00' })
  totalPrice: string;

  @ApiProperty({ example: '255.00' })
  depositAmount: string;

  @ApiProperty({ nullable: true, example: 'Please arrive early' })
  specialRequest: string | null;

  @ApiProperty({ nullable: true, example: 'Traditional song request' })
  extraSongRequest: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    example: '2026-12-21T10:00:00.000Z',
    description: 'Deposit deadline for a booking awaiting its deposit.',
  })
  depositDueAt: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: Date;

  @ApiPropertyOptional({ type: [BookingSongResponseDto] })
  songs?: BookingSongResponseDto[];

  @ApiPropertyOptional({ type: [BookingAddonResponseDto] })
  addons?: BookingAddonResponseDto[];

  @ApiPropertyOptional({ type: [BookingPaymentResponseDto] })
  payments?: BookingPaymentResponseDto[];
}
