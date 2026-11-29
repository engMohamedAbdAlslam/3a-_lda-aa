export interface BookingSongResponseDto {
  songId: string;
}

export interface BookingAddonResponseDto {
  addonId: string;
  quantity: number;
  unitPrice: string;
}

export interface BookingPaymentResponseDto {
  id: string;
  bookingId: string;
  amount: string;
  paymentType: string;
  status: string;
  providerReference: string | null;
  paidAt: Date | null;
  createdAt: Date;
}

export interface BookingResponseDto {
  id: string;
  userId: string;
  bandId: string;
  packageId: string | null;
  eventTypeId: string;
  status: string;
  bookingType: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  guestCount: number;
  durationMinutes: number;
  venueType: string;
  venueAddress: string;
  totalPrice: string;
  depositAmount: string;
  specialRequest: string | null;
  extraSongRequest: string | null;
  createdAt: Date;
  updatedAt: Date;
  songs?: BookingSongResponseDto[];
  addons?: BookingAddonResponseDto[];
  payments?: BookingPaymentResponseDto[];
}
