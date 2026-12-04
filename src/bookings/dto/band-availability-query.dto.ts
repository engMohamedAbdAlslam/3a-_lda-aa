import { IsUUID, Matches } from 'class-validator';

export class BandAvailabilityQueryDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate: string;

  @IsUUID()
  packageId: string;
}
