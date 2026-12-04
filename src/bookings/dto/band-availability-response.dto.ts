export interface AvailableSlotDto {
  startsAt: string;
  endsAt: string;
}

export interface BandAvailabilityResponseDto {
  date: string;
  durationMinutes: number;
  availableSlots: AvailableSlotDto[];
}
