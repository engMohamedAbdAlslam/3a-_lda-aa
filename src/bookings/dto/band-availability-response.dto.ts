export interface AvailableSlotDto {
  startAt: string;
  endAt: string;
}

export interface BandAvailabilityDayDto {
  date: string;
  availableSlots: AvailableSlotDto[];
}

export interface BandAvailabilityResponseDto {
  startDate: string;
  endDate: string;
  durationMinutes: number;
  days: BandAvailabilityDayDto[];
}
